const sharetribeSdk = require('sharetribe-flex-sdk');
const { transactionLineItems } = require('../api-util/lineItems');
const {
  addOfferToMetadata,
  getAmountFromPreviousOffer,
  isIntentionToMakeCounterOffer,
  isIntentionToMakeOffer,
  isIntentionToRevokeCounterOffer,
  isIntentionToUpdateOffer,
  throwErrorIfNegotiationOfferHasInvalidHistory,
} = require('../api-util/negotiation');
const { enforceBookingGates, isBookingRequestTransition } = require('../api-util/bookingGates');
const {
  isProviderAcceptTransition,
  enforceProviderMayAccept,
} = require('../api-util/providerAcceptGate');
const {
  getSdk,
  getTrustedSdk,
  handleError,
  serialize,
  fetchCommission,
} = require('../api-util/sdk');

const { Money } = sharetribeSdk.types;

// The provider is included so the booking gates can resolve it from the transaction itself.
const transactionPromise = (sdk, id) =>
  sdk.transactions.show({ id, include: ['listing', 'provider'] });
const getListingRelationShip = transactionShowAPIData => {
  const { data, included } = transactionShowAPIData;
  const { relationships } = data;
  const { listing: listingRef } = relationships;
  return included.find(i => i.id.uuid === listingRef.data.id.uuid);
};
// The transaction's provider (the model being booked), read from the transaction the
// Marketplace API returned, never from the request body.
const getProviderId = transaction => transaction?.relationships?.provider?.data?.id?.uuid;

// When a provider is making an offer, make sure that customer related
// protected data is not being saved
const getRoleBasedBodyParams = (orderData, bodyParams) => {
  const { offerInSubunits } = orderData || {};
  const transitionName = bodyParams?.transition;
  const isProviderOffer =
    isIntentionToMakeOffer(offerInSubunits, transitionName) ||
    isIntentionToUpdateOffer(offerInSubunits, transitionName);

  if (!isProviderOffer) {
    return bodyParams;
  } else {
    const protectedData = bodyParams?.params?.protectedData || {};

    const filteredProtectedData = Object.entries(protectedData).reduce(
      (validEntries, [key, value]) => {
        if (key === 'customerDefaultMessage' || key.startsWith('customer_')) {
          return validEntries;
        } else {
          return { ...validEntries, [key]: value };
        }
      },
      {}
    );

    return {
      ...bodyParams,
      params: {
        ...bodyParams.params,
        protectedData: filteredProtectedData,
      },
    };
  }
};

const getFullOrderData = (orderData, bodyParams, currency, offers) => {
  const { offerInSubunits } = orderData || {};
  const transitionName = bodyParams.transition;

  const roleBasedBodyParams = getRoleBasedBodyParams(orderData, bodyParams);
  const orderDataAndParams = { ...orderData, ...roleBasedBodyParams.params, currency };

  const isNewOffer =
    isIntentionToMakeOffer(offerInSubunits, transitionName) ||
    isIntentionToMakeCounterOffer(offerInSubunits, transitionName) ||
    isIntentionToUpdateOffer(offerInSubunits, transitionName);

  return isNewOffer
    ? {
        ...orderDataAndParams,
        offer: new Money(offerInSubunits, currency),
      }
    : isIntentionToRevokeCounterOffer(transitionName)
    ? {
        ...orderDataAndParams,
        offer: new Money(getAmountFromPreviousOffer(offers), currency),
      }
    : orderDataAndParams;
};

const getUpdatedMetadata = (orderData, transition, existingMetadata) => {
  const { actor, offerInSubunits } = orderData || {};
  // NOTE: for default-negotiation process, the actor is always "provider" when making an offer.
  const hasActor = ['provider', 'customer'].includes(actor);
  const by = hasActor ? actor : null;

  const isNewOffer =
    isIntentionToMakeOffer(offerInSubunits, transition) ||
    isIntentionToMakeCounterOffer(offerInSubunits, transition) ||
    isIntentionToUpdateOffer(offerInSubunits, transition);

  return isNewOffer
    ? addOfferToMetadata(existingMetadata, {
        offerInSubunits,
        by,
        transition,
      })
    : isIntentionToRevokeCounterOffer(transition)
    ? addOfferToMetadata(existingMetadata, {
        offerInSubunits: getAmountFromPreviousOffer(existingMetadata.offers),
        by,
        transition,
      })
    : addOfferToMetadata(existingMetadata, null);
};

const sendTransitResponse = (res, apiResponse) => {
  const { status, statusText, data } = apiResponse;
  res
    .status(status)
    .set('Content-Type', 'application/transit+json')
    .send(
      serialize({
        status,
        statusText,
        data,
      })
    )
    .end();
};

// SAFETY (Fable review 29/11/2026, finding 3): the model's Accept. transition/accept is
// privileged in the booking process, so it only works through here. The gate refuses a model with
// an open safety concern (api-util/providerAcceptGate.js). MONEY: the transition is sent with NO
// params (no line items, no metadata), so it captures exactly the payment intent created when the
// request was made; nothing about fees, capture amount, refunds or payouts changes.
const providerAccept = ({ req, res, sdk, bodyParams, queryParams, isSpeculative }) =>
  enforceProviderMayAccept({ sdk })
    .then(() => getTrustedSdk(req))
    .then(trustedSdk => {
      const body = { id: bodyParams.id, transition: bodyParams.transition, params: {} };
      return isSpeculative
        ? trustedSdk.transactions.transitionSpeculative(body, queryParams)
        : trustedSdk.transactions.transition(body, queryParams);
    })
    .then(apiResponse => sendTransitResponse(res, apiResponse))
    .catch(e => {
      handleError(res, e);
    });

module.exports = (req, res) => {
  const { isSpeculative, orderData, bodyParams, queryParams } = req.body || {};

  const sdk = getSdk(req, res);
  const transitionName = bodyParams.transition;

  if (isProviderAcceptTransition(transitionName)) {
    return providerAccept({ req, res, sdk, bodyParams, queryParams, isSpeculative });
  }
  let lineItems = null;
  let metadataMaybe = {};

  Promise.all([transactionPromise(sdk, bodyParams?.id), fetchCommission(sdk)])
    .then(responses => {
      const [showTransactionResponse, fetchAssetsResponse] = responses;
      const transaction = showTransactionResponse.data.data;
      const listing = getListingRelationShip(showTransactionResponse.data);
      const commissionAsset = fetchAssetsResponse.data.data[0];

      const existingMetadata = transaction?.attributes?.metadata;
      const existingOffers = existingMetadata?.offers || [];
      const transitions = transaction.attributes.transitions;

      // Check if the transition is related to negotiation offers and if the offers are valid
      throwErrorIfNegotiationOfferHasInvalidHistory(transitionName, existingOffers, transitions);

      const currency =
        transaction.attributes.payinTotal?.currency ||
        listing.attributes.price?.currency ||
        orderData.currency;
      const { providerCommission, customerCommission } =
        commissionAsset?.type === 'jsonAsset' ? commissionAsset.attributes.data : {};

      lineItems = transactionLineItems(
        listing,
        getFullOrderData(orderData, bodyParams, currency, existingOffers),
        providerCommission,
        customerCommission
      );

      metadataMaybe = getUpdatedMetadata(orderData, transitionName, existingMetadata);

      // SAFETY: a transition that turns an existing transaction into a payable booking
      // request (booking after an enquiry) runs the SAME booking gates as
      // initiate-privileged, in the same order, with the same speculative/fail-open/
      // fail-closed rules (api-util/bookingGates.js). Listing, provider and protectedData
      // come from the transaction fetched above with the caller's own session; the customer
      // is the caller (Sharetribe only lets the transaction's customer perform these
      // transitions). Every other privileged transition is unaffected.
      if (isBookingRequestTransition(transitionName)) {
        return enforceBookingGates({
          sdk,
          listing,
          providerId: getProviderId(transaction),
          existingProtectedData: transaction?.attributes?.protectedData,
          orderData,
          bodyParams,
          isSpeculative,
        }).then(() => getTrustedSdk(req));
      }

      return getTrustedSdk(req);
    })
    .then(trustedSdk => {
      // Pass role based params to make sure that protectedData only contains protected data
      // for the correct role.
      // - For the default-negotiation process, this removes any customer
      //   related protected data fields if the transition is from a provider
      // - If you customize the transaction process to allow customers to update protected data
      //   after a provider's offer, you can add that logic in this same function.
      const roleBasedBodyParams = getRoleBasedBodyParams(orderData, bodyParams);
      // Omit listingId from params (transition/request-payment-after-inquiry does not need it)
      const { listingId, ...restParams } = roleBasedBodyParams?.params || {};

      // Add lineItems to the body params
      const body = {
        ...bodyParams,
        params: {
          ...restParams,
          lineItems,
          ...metadataMaybe,
        },
      };

      if (isSpeculative) {
        return trustedSdk.transactions.transitionSpeculative(body, queryParams);
      }
      return trustedSdk.transactions.transition(body, queryParams);
    })
    .then(apiResponse => sendTransitResponse(res, apiResponse))
    .catch(e => {
      handleError(res, e);
    });
};
