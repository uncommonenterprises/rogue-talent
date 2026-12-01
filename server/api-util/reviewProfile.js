/**
 * server/api-util/reviewProfile.js
 * ---------------------------------------------------------------------------
 * Review tool (stage 1, READ-ONLY): what the review page shows for one person (R02 model, R04
 * client). See docs/specs/review-tool-spike.md §6.
 *
 * The Marketplace API cannot show a pendingApproval or closed listing to anyone but its author,
 * so the server reads it through the Integration API (any state, images included) and returns an
 * ALLOW-LISTED copy. Integration API responses include the user's email, privateData,
 * protectedData and the listing's privateData; none of that is forwarded except the few
 * business fields R04 needs to check a client. Never forwarded: email, phone numbers
 * (business_phone, phoneNumber), date of birth, Stripe details beyond status words, identity
 * session ids, the decline note.
 *
 * Model payload: the listing as clients will see it (title, description, public listing fields
 * except internal stamps, price, images as variant URLs), the author's display name, bio and
 * profile photo (PC-19 Fable 5), and
 * the review panel facts (decision, submitted date, Stripe identity + bank words, resubmission).
 * Client payload: name, bio, profile photo (PC-19: hasPhoto plus variant URLs), company, company number, business
 * type, industry, website, business address, identity + 18+ flags, current transaction rights,
 * sign-up and submission dates.
 *
 * Anything not reviewable (unknown id, banned or deleted, staff, a model with only a draft, a
 * client who has not submitted) resolves to { kind: 'not-waiting' } (R07 state 4). Only callers
 * who have already passed the reviewer check ever reach this module.
 *
 * ⚠️ TEST MARKETPLACE ONLY (ndstealth1-test). Reads only.
 */

const crypto = require('crypto');
const {
  getReviewDecision,
  isReviewHeld,
  isReviewDeclineFinal,
  REVIEW_DECISION_EMAILED_METADATA_KEY,
} = require('./reviewDecision');
const { readCase } = require('./reviewCaseStore');
const { getVerifiedRejectionReason } = require('./reviewDeclineText');
const { listOpenTransactions } = require('./openTransactions');
const { isStaffUser } = require('./reviewerRoles');
const { isOverdue } = require('./workingDays');
const { getStripeAccountStatus } = require('./stripeConnectStatus');
const {
  MODEL_LISTING_TYPE,
  SUBMITTED_LISTING_STATES,
  isBlockedUser,
  isResubmission,
  getModelSubmittedAt,
  getClientSubmittedAt,
  hasSubmittedBusinessDetails,
  getClientIdentityStatus,
  getFullName,
  getInitials,
  indexIncluded,
  getStripeAccountIdFor,
  getMetadata,
  validDateIso,
  getLastLogEntry,
  resolveUserNames,
} = require('./reviewQueue');

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const IMAGE_VARIANTS = ['scaled-small', 'scaled-medium', 'scaled-large', 'scaled-xlarge'];

// PC-19: a client's profile photo is on the checklist, so the review page shows it. The page
// shows one of these two; a photo with neither cannot be approved (Fable 2).
const PROFILE_IMAGE_DISPLAY_VARIANTS = ['square-small2x', 'scaled-medium'];
// Fable 9: plus the full-size variant, which the photo links to (2400px on the long side).
const PROFILE_IMAGE_VARIANTS = [...PROFILE_IMAGE_DISPLAY_VARIANTS, 'scaled-xlarge'];

// What the review page and the approve re-read both include, so the fingerprint sees the same
// relationships (the profile photo id) on both reads.
const REVIEW_USER_INCLUDE = ['effectivePermissionSet', 'stripeAccount', 'profileImage'];

// Both reads also ask for the same photo variants, so the approve re-read can tell a photo the
// reviewer could see from one that could not be loaded (without it only `default` comes back).
const REVIEW_USER_IMAGE_FIELDS = PROFILE_IMAGE_VARIANTS.map(v => `variants.${v}`);

// Listing publicData keys that are internal stamps, not profile content.
const INTERNAL_LISTING_PUBLIC_DATA_KEYS = ['stripeAccountId'];

const NOT_WAITING = Object.freeze({ kind: 'not-waiting' });

const PERMISSION_ALLOW = 'permission/allow';
const PERMISSION_DENY = 'permission/deny';

/**
 * Is this a well-formed Sharetribe user id? Anything else is answered without an API call.
 * @param {string} userId
 * @returns {boolean}
 */
const isValidUserId = userId => typeof userId === 'string' && UUID_PATTERN.test(userId);

const stringOrNull = value => (typeof value === 'string' && value.trim() ? value.trim() : null);

/**
 * An image reduced to its id and variant URLs/sizes.
 * @param {Object} image - Integration API image resource
 * @returns {Object|null}
 */
const pickImage = image => {
  const id = image?.id?.uuid;
  const variants = image?.attributes?.variants || {};
  if (!id) {
    return null;
  }
  const picked = {};
  Object.keys(variants).forEach(name => {
    const v = variants[name];
    if (v && typeof v.url === 'string') {
      picked[name] = { name, url: v.url, width: v.width, height: v.height };
    }
  });
  return { id, variants: picked };
};

/**
 * The id of the user's profile photo, or null for none. Needs the user read with
 * REVIEW_USER_INCLUDE (relationships are only returned when included).
 * @param {Object} user - Integration API user
 * @returns {string|null}
 */
const getProfileImageId = user => user?.relationships?.profileImage?.data?.id?.uuid || null;

// PC-19 Fable 2: "no photo" and "photo could not be read" are different answers.
const PROFILE_PHOTO_NONE = 'none'; // the relationship came back empty: no photo uploaded
const PROFILE_PHOTO_SHOWN = 'shown'; // id, image and a viewable variant all came back
const PROFILE_PHOTO_UNREADABLE = 'unreadable'; // id came back, but not the image or its variants
const PROFILE_PHOTO_NOT_READ = 'not-read'; // the relationship itself is missing from the read

/**
 * Did the read return the profileImage relationship at all? With REVIEW_USER_INCLUDE the
 * Integration API returns `relationships.profileImage` as `{ data: null }` for someone with no
 * photo (checked on ndstealth1-test, 30/11/2026), so a missing key means the read did not
 * include it, not that there is no photo.
 * @param {Object} user - Integration API user
 * @returns {boolean}
 */
const hasProfileImageRelationship = user => {
  const rel = user?.relationships?.profileImage;
  return !!rel && typeof rel === 'object' && rel.data !== undefined;
};

/**
 * Is there a variant the review page can show? (The same two it looks for.)
 * @param {Object|null} picked - from pickImage
 * @returns {boolean}
 */
const isViewableProfileImage = picked =>
  !!picked && PROFILE_IMAGE_DISPLAY_VARIANTS.some(name => !!picked.variants?.[name]?.url);

/**
 * PC-19: the user's profile photo, and whether it could be read.
 * @param {Object} user - Integration API user, read with REVIEW_USER_INCLUDE
 * @param {Map} [included] - from indexIncluded
 * @returns {{state: string, id: string|null, image: Object|null}} state is one of
 *   PROFILE_PHOTO_NONE, PROFILE_PHOTO_SHOWN, PROFILE_PHOTO_UNREADABLE, PROFILE_PHOTO_NOT_READ
 */
const getProfilePhoto = (user, included) => {
  if (!hasProfileImageRelationship(user)) {
    return { state: PROFILE_PHOTO_NOT_READ, id: null, image: null };
  }
  const id = getProfileImageId(user);
  if (!id) {
    return { state: PROFILE_PHOTO_NONE, id: null, image: null };
  }
  const picked = included ? pickImage(included.get(`image/${id}`)) : null;
  return isViewableProfileImage(picked)
    ? { state: PROFILE_PHOTO_SHOWN, id, image: picked }
    : { state: PROFILE_PHOTO_UNREADABLE, id, image: null };
};

/**
 * PC-19: the user's profile photo as variant URLs, from the users.show `included`, or null.
 * @param {Object} user - Integration API user
 * @param {Map} included - from indexIncluded
 * @returns {Object|null}
 */
const pickProfileImage = (user, included) => getProfilePhoto(user, included).image;

/**
 * The error loadReviewProfile rejects with when the profile photo relationship was not read
 * (fail closed: the page would otherwise say "No photo uploaded" for a photo it never saw).
 * @returns {Error}
 */
const profilePhotoNotReadError = () => {
  const e = new Error('Review read is missing the profileImage relationship');
  e.code = 'profile-photo-not-read';
  return e;
};

/**
 * Listing publicData without internal stamps. The rest is public profile content by design.
 * @param {Object} publicData
 * @returns {Object}
 */
const pickListingPublicData = publicData => {
  const result = {};
  Object.keys(publicData || {}).forEach(key => {
    if (!INTERNAL_LISTING_PUBLIC_DATA_KEYS.includes(key)) {
      result[key] = publicData[key];
    }
  });
  return result;
};

const pickPrice = price =>
  price && typeof price.amount === 'number' && typeof price.currency === 'string'
    ? { amount: price.amount, currency: price.currency }
    : null;

// ================ "Approve what you saw" fingerprint (finding 6, spike 5.3 rule 2) ================ //

// v2 (PC-19): client content includes the profile photo id.
// v3 (PC-19 Fable 4 and 5): client content includes the bio; model content includes the profile
// photo (avatar) id. The version is part of the compared string, so a page loaded before a
// deploy that changes the content is refused (409 profile-changed) and just needs a reload.
const FINGERPRINT_VERSION = 'v3';

// JSON with object keys sorted at every level, so the same content always gives the same text.
const stableStringify = value => {
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(',')}]`;
  }
  if (value && typeof value === 'object') {
    return `{${Object.keys(value)
      .sort()
      .filter(key => value[key] !== undefined)
      .map(key => `${JSON.stringify(key)}:${stableStringify(value[key])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value === undefined ? null : value);
};

/**
 * A fingerprint of the content a reviewer judges: for a model the profile as clients see it
 * (title, description, price, public listing fields, the photos in order, display name, bio,
 * profile photo id);
 * for a client the person and business details, the bio and the profile photo (PC-19; the user
 * must be read with REVIEW_USER_INCLUDE so the relationship is there). Computed on the server when the
 * review page is loaded, and again immediately before an approve is written: if they differ, the
 * profile changed after the reviewer opened it and the approve is refused (409 profile-changed).
 * Status words (Stripe, identity, dates) are deliberately left out: they are not what the
 * checklist judges.
 * Not a secret; it only detects change.
 *
 * @param {Object} params
 * @param {'model'|'client'} params.kind
 * @param {Object} params.user - Integration API user
 * @param {Object} [params.listing] - models: the model-profile listing (images relationship
 *   needed, i.e. queried with include images)
 * @returns {string}
 */
const computeReviewFingerprint = ({ kind, user, listing }) => {
  const profile = user?.attributes?.profile || {};
  const person = {
    firstName: profile.firstName || null,
    lastName: profile.lastName || null,
    displayName: profile.displayName || null,
  };
  let content;
  if (kind === 'model') {
    const attrs = listing?.attributes || {};
    content = {
      ...person,
      bio: profile.bio || null,
      title: attrs.title || null,
      description: attrs.description || null,
      price: pickPrice(attrs.price),
      publicData: pickListingPublicData(attrs.publicData),
      images: (listing?.relationships?.images?.data || [])
        .map(ref => ref?.id?.uuid)
        .filter(Boolean),
      // PC-19 Fable 5: the avatar clients see beside messages and bookings. It is set in the
      // browser, so a model can set any image through the API; the reviewer checks it too.
      profileImageId: getProfileImageId(user),
    };
  } else {
    const publicData = profile.publicData || {};
    const protectedData = profile.protectedData || {};
    const privateData = profile.privateData || {};
    content = {
      ...person,
      businessType: protectedData.business_type || null,
      companyName: publicData.company_name || null,
      companyNumber: publicData.company_registration_number || null,
      industry: publicData.industry || null,
      website: publicData.client_website_url || null,
      address: privateData.business_address || null,
      declared18Plus: protectedData.ageConfirmed18Plus === true,
      profileImageId: getProfileImageId(user),
      // PC-19 Fable 4: clients can write a bio (Profile settings), and models can read it on the
      // client's profile page, so the reviewer sees it and the approve is tied to it.
      bio: profile.bio || null,
    };
  }
  const text = stableStringify({ kind, userId: user?.id?.uuid || null, content });
  const digest = crypto
    .createHash('sha256')
    .update(text, 'utf8')
    .digest('base64url');
  return `${FINGERPRINT_VERSION}.${digest}`;
};

const reviewStatus = user => {
  const decision = getReviewDecision(user);
  return { decision, waiting: decision === null };
};

const accountFacts = user => ({
  createdAt: user?.attributes?.createdAt ? new Date(user.attributes.createdAt).toISOString() : null,
  emailVerified: user?.attributes?.emailVerified === true,
});

/**
 * The model review payload (R02). Pure.
 *
 * @param {Object} params
 * @param {Object} params.user - Integration API user
 * @param {Object} params.listing - the model-profile listing
 * @param {Array<Object>} params.images - the listing's image resources, in listing order
 * @param {{identity: string, bank: string}} params.stripeStatus
 * @param {Map} [params.included] - the users.show included resources (for the profile photo)
 * @param {Date} params.now
 * @returns {Object}
 */
const buildModelReviewPayload = ({ user, listing, images, stripeStatus, included, now }) => {
  const attrs = listing?.attributes || {};
  const profile = user?.attributes?.profile || {};
  const photo = getProfilePhoto(user, included);
  const { submittedAt, submittedAtSource } = getModelSubmittedAt(listing, user);
  const title = stringOrNull(attrs.title) || getFullName(user);
  return {
    kind: 'model',
    userId: user?.id?.uuid,
    fingerprint: computeReviewFingerprint({ kind: 'model', user, listing }),
    status: reviewStatus(user),
    submittedAt,
    submittedAtSource,
    overdue: submittedAt ? isOverdue(submittedAt, now) : false,
    resubmission: isResubmission({ user, listing }),
    stripe: { identity: stripeStatus?.identity, bank: stripeStatus?.bank },
    listing: {
      id: listing?.id?.uuid,
      state: attrs.state,
      title,
      description: stringOrNull(attrs.description),
      price: pickPrice(attrs.price),
      publicData: pickListingPublicData(attrs.publicData),
      images: (images || []).map(pickImage).filter(Boolean),
    },
    author: {
      displayName: stringOrNull(profile.displayName),
      bio: stringOrNull(profile.bio),
      // PC-19 Fable 5: the avatar, sent like a client's photo (hasPhoto on its own).
      hasPhoto: photo.state !== PROFILE_PHOTO_NONE,
      photo: photo.image,
    },
    account: accountFacts(user),
  };
};

/**
 * Current transaction rights from the effectivePermissionSet relationship.
 * @param {Object} permissionSet
 * @returns {'allowed'|'denied'|'unknown'}
 */
const getTransactionRights = permissionSet => {
  const value = permissionSet?.attributes?.initiateTransactions;
  return value === PERMISSION_ALLOW ? 'allowed' : value === PERMISSION_DENY ? 'denied' : 'unknown';
};

/**
 * The client review payload (R04). Pure. No email, phone or date of birth.
 *
 * @param {Object} params
 * @param {Object} params.user - Integration API user
 * @param {Object} [params.permissionSet] - the included effectivePermissionSet
 * @param {Map} [params.included] - the users.show included resources (for the profile photo)
 * @param {Date} params.now
 * @returns {Object}
 */
const buildClientReviewPayload = ({ user, permissionSet, included, now }) => {
  const profile = user?.attributes?.profile || {};
  const publicData = profile.publicData || {};
  const protectedData = profile.protectedData || {};
  const privateData = profile.privateData || {};
  const metadata = profile.metadata || {};
  const { submittedAt, submittedAtSource } = getClientSubmittedAt(user);
  const name = getFullName(user);
  const photo = getProfilePhoto(user, included);
  return {
    kind: 'client',
    userId: user?.id?.uuid,
    fingerprint: computeReviewFingerprint({ kind: 'client', user }),
    status: reviewStatus(user),
    submittedAt,
    submittedAtSource,
    overdue: submittedAt ? isOverdue(submittedAt, now) : false,
    resubmission: isResubmission({ user }),
    // hasPhoto is sent on its own: true with photo null means the photo could not be loaded
    // (the page says "do not approve" and the server refuses the approve).
    person: {
      name,
      initials: getInitials(name),
      hasPhoto: photo.state !== PROFILE_PHOTO_NONE,
      photo: photo.image,
      // Fable 4: shown to models on the client's profile page (/u/:id), so it is reviewed.
      bio: stringOrNull(profile.bio),
    },
    business: {
      businessType: stringOrNull(protectedData.business_type),
      companyName: stringOrNull(publicData.company_name),
      companyNumber: stringOrNull(publicData.company_registration_number),
      industry: stringOrNull(publicData.industry),
      website: stringOrNull(publicData.client_website_url),
      address: stringOrNull(privateData.business_address),
    },
    identity: {
      status: getClientIdentityStatus(user),
      verified18Plus: metadata.age_verified_18plus === true,
      ageCheckFailed: metadata.age_check_failed === true,
      declared18Plus: protectedData.ageConfirmed18Plus === true,
    },
    transactionRights: getTransactionRights(permissionSet),
    account: accountFacts(user),
  };
};

const pickSubmittedModelListing = listings => {
  const candidates = (listings || []).filter(
    l =>
      l?.attributes?.publicData?.listingType === MODEL_LISTING_TYPE &&
      SUBMITTED_LISTING_STATES.includes(l?.attributes?.state)
  );
  // Prefer the one waiting for approval, then closed, then published (as the queue does).
  const order = state => SUBMITTED_LISTING_STATES.indexOf(state);
  return (
    candidates.sort((a, b) => order(a.attributes.state) - order(b.attributes.state))[0] || null
  );
};

const isNotFound = e => (e?.status || e?.statusCode) === 404;

/**
 * Stage 2 review facts for the panel (pure): the open safety case (opened from the sealed
 * record, server-side; reviewers and admins only ever reach this), who decided and when, what a
 * declined person was told, the previous decision for a resubmission, and whether an approved
 * client still lacks booking rights. Reviewer ids are returned for the caller to turn into names.
 *
 * @param {Object} user - Integration API user
 * @param {Object} [options]
 * @param {string} [options.transactionRights] - clients: 'allowed' | 'denied' | 'unknown'
 * @param {Object} [options.env]
 * @returns {Object}
 */
const buildReviewFacts = (user, { transactionRights, env = process.env } = {}) => {
  const metadata = getMetadata(user);
  const decision = getReviewDecision(user);
  const held = isReviewHeld(user);
  const facts = { held, hold: null, decided: null, lastDecision: null, rightsPending: false };
  if (held) {
    const { readable, record } = readCase(user, env);
    facts.hold =
      readable && record
        ? {
            readable: true,
            caseId: record.caseId || null,
            category: record.category || null,
            note: record.note || null,
            flaggedAt: validDateIso(record.flaggedAt),
            flaggedById: record.flaggedBy || null,
            // Finding 9: false = the safety@ alert has not gone yet (red banner; cron retries).
            alertSent: !!validDateIso(record.alertSentAt),
            // R08 stage 2b: whether clearing would restore an approval (the confirm step says
            // which). Only the exact value 'approved' counts, as in reviewCaseClose.
            decisionBefore: record.decisionBefore === 'approved' ? 'approved' : null,
          }
        : { readable: false };
    return facts;
  }
  if (decision) {
    const emailed = metadata[REVIEW_DECISION_EMAILED_METADATA_KEY] === decision;
    // R08 stage 2b: a safety lead's "Decline - no email" (never emailed, no resubmit).
    const final = decision === 'declined' && isReviewDeclineFinal(user);
    // Finding 10: only text provably written by the reviewer (the person can edit privateData).
    const rejection = decision === 'declined' ? getVerifiedRejectionReason(user, env) : null;
    facts.decided = {
      decision,
      at: validDateIso(metadata.reviewedAt),
      byId: typeof metadata.reviewedBy === 'string' ? metadata.reviewedBy : null,
      email: final ? 'none' : emailed ? 'sent' : 'due',
      final,
      // Only what the person was told for THIS decline (written by the reviewer).
      rejectionReason: rejection?.text || null,
      // True when the stored note was changed after the decline, so only the reason is shown
      // here and emailed.
      rejectionReasonAltered: rejection?.source === 'sentence-only',
    };
    facts.rightsPending =
      decision === 'approved' && transactionRights !== undefined && transactionRights !== 'allowed';
    return facts;
  }
  const last = getLastLogEntry(user);
  facts.lastDecision = last ? { action: last.action, at: last.at, byId: last.by } : null;
  return facts;
};

const withNames = (facts, names) => {
  const name = id => (id && names[id]) || null;
  const out = { ...facts };
  if (facts.hold?.readable) {
    const { flaggedById, ...hold } = facts.hold;
    out.hold = { ...hold, flaggedByName: name(flaggedById) };
  }
  if (facts.decided) {
    const { byId, ...decided } = facts.decided;
    out.decided = { ...decided, byName: name(byId) };
  }
  if (facts.lastDecision) {
    const { byId, ...last } = facts.lastDecision;
    out.lastDecision = { ...last, byName: name(byId) };
  }
  return out;
};

/**
 * Add the stage 2 review facts (with reviewer names) and the viewer's admin flag to a payload.
 * @param {Object} params - { integrationSdk, user, payload, viewer }
 * @returns {Promise<Object>}
 */
const enrichPayload = ({ integrationSdk, user, payload, viewer }) => {
  const facts = buildReviewFacts(user, { transactionRights: payload.transactionRights });
  const ids = [facts.hold?.flaggedById, facts.decided?.byId, facts.lastDecision?.byId];
  // Finding 3: for a held person, what is already under way (state and dates only), for the
  // reviewers and the safety lead. Only read while held; never fails the page.
  const openTx = facts.held
    ? listOpenTransactions({ integrationSdk, userId: user?.id?.uuid })
    : Promise.resolve(null);
  return openTx.then(openTransactions =>
    resolveUserNames({ integrationSdk, ids }).then(names => {
      const review = withNames(facts, names);
      return {
        ...payload,
        review: openTransactions ? { ...review, openTransactions } : review,
        // R08 stage 2b: safety leads see the "Decide this case" form. Display only; the
        // close endpoint checks the role again from the session.
        viewer: { isAdmin: viewer?.isAdmin === true, isSafetyLead: viewer?.isSafetyLead === true },
      };
    })
  );
};

/**
 * Load one person for the review page. Reads only, one call at a time. Resolves with a payload
 * ({ kind: 'model' | 'client' | 'not-waiting' }); rejects on other Integration API errors
 * (429 included) for the endpoint to report.
 *
 * @param {Object} params
 * @param {Object} params.integrationSdk
 * @param {string} params.userId
 * @param {Function} [params.getStripeStatus]
 * @param {Function} [params.now] - () => Date
 * @param {Object} [params.viewer] - the reviewer's access ({ isAdmin }), for the admin-only UI
 * @returns {Promise<Object>}
 */
const loadReviewProfile = ({
  integrationSdk,
  userId,
  getStripeStatus = getStripeAccountStatus,
  now = () => new Date(),
  viewer = null,
}) => {
  if (!isValidUserId(userId)) {
    return Promise.resolve(NOT_WAITING);
  }
  return integrationSdk.users
    .show({
      id: userId,
      include: REVIEW_USER_INCLUDE,
      'fields.image': REVIEW_USER_IMAGE_FIELDS,
    })
    .catch(e => {
      if (isNotFound(e)) {
        return null;
      }
      throw e;
    })
    .then(userRes => {
      const user = userRes?.data?.data;
      if (!user || isBlockedUser(user) || isStaffUser(user)) {
        return NOT_WAITING;
      }
      const userIncluded = indexIncluded(userRes?.data?.included);
      // PC-19 Fable 2 and 5: both fingerprints include the profile photo id, so without the
      // relationship the page cannot say whether there is a photo. Not shown at all (the
      // endpoint answers 500; the reviewer retries).
      if (!hasProfileImageRelationship(user)) {
        throw profilePhotoNotReadError();
      }
      return integrationSdk.listings
        .query({
          authorId: userId,
          include: ['images'],
          'fields.image': IMAGE_VARIANTS.map(v => `variants.${v}`),
        })
        .then(listingRes => {
          const listing = pickSubmittedModelListing(listingRes?.data?.data);
          if (listing) {
            const listingIncluded = indexIncluded(listingRes?.data?.included);
            const images = (listing.relationships?.images?.data || [])
              .map(ref => listingIncluded.get(`image/${ref?.id?.uuid}`))
              .filter(Boolean);
            const stripeAccountId = getStripeAccountIdFor(user, userIncluded, listing);
            return getStripeStatus(stripeAccountId).then(stripeStatus =>
              enrichPayload({
                integrationSdk,
                user,
                viewer,
                payload: buildModelReviewPayload({
                  user,
                  listing,
                  images,
                  stripeStatus,
                  included: userIncluded,
                  now: now(),
                }),
              })
            );
          }
          const isClient = user.attributes?.profile?.publicData?.userType === 'client';
          if (isClient && hasSubmittedBusinessDetails(user)) {
            const permissionSetId = user.relationships?.effectivePermissionSet?.data?.id?.uuid;
            const permissionSet = permissionSetId
              ? userIncluded.get(`permissionSet/${permissionSetId}`)
              : null;
            return enrichPayload({
              integrationSdk,
              user,
              viewer,
              payload: buildClientReviewPayload({
                user,
                permissionSet,
                included: userIncluded,
                now: now(),
              }),
            });
          }
          return NOT_WAITING;
        });
    });
};

module.exports = {
  IMAGE_VARIANTS,
  PROFILE_IMAGE_VARIANTS,
  REVIEW_USER_INCLUDE,
  REVIEW_USER_IMAGE_FIELDS,
  PROFILE_PHOTO_NONE,
  PROFILE_PHOTO_SHOWN,
  PROFILE_PHOTO_UNREADABLE,
  PROFILE_PHOTO_NOT_READ,
  computeReviewFingerprint,
  getProfileImageId,
  getProfilePhoto,
  hasProfileImageRelationship,
  pickProfileImage,
  NOT_WAITING,
  isValidUserId,
  pickImage,
  pickListingPublicData,
  getTransactionRights,
  pickSubmittedModelListing,
  buildReviewFacts,
  buildModelReviewPayload,
  buildClientReviewPayload,
  loadReviewProfile,
};
