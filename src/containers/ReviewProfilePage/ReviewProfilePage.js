import React from 'react';
import { compose } from 'redux';
import { connect } from 'react-redux';
import { useHistory } from 'react-router-dom';

// Import contexts and util modules
import { useConfiguration } from '../../context/configurationContext';
import { useRouteConfiguration } from '../../context/routeConfigurationContext';
import { FormattedMessage, useIntl } from '../../util/reactIntl';
import { createResourceLocatorString } from '../../util/routes';
import { getModelFirstName } from '../../util/modelProfile';
import {
  REVIEW_KIND_CLIENT,
  REVIEW_KIND_MODEL,
  formatUkDate,
  getReviewActionState,
  getCompaniesHouseSearchUrl,
  getReviewPhoto,
  getUserFieldOptionLabel,
  isReviewBusyError,
  isReviewNoAccessError,
  toAuthorEntity,
  toImageEntities,
  toMoney,
} from '../../util/reviewTool';
import { isScrollingDisabled, manageDisableScrolling } from '../../ducks/ui.duck';

// Import shared components
import {
  ExternalLink,
  LayoutSingleColumn,
  NamedLink,
  Notice,
  Page,
  RtIcon,
  SecondaryButton,
} from '../../components';

// Import modules from parent directory
import TopbarContainer from '../TopbarContainer/TopbarContainer';
import FooterContainer from '../FooterContainer/FooterContainer';
import ProfileGallery from '../ListingPage/ModelProfile/ProfileGallery';
import ProfileDetails, { ProfileHead } from '../ListingPage/ModelProfile/ProfileDetails';
import { getWebsiteHref } from '../ListingPage/ModelProfile/profileData';
import profileCss from '../ListingPage/ModelProfile/ModelProfile.module.css';
import ReviewNoAccess from '../ReviewQueuePage/ReviewNoAccess';
import ReviewTimeAgo from '../ReviewQueuePage/ReviewTimeAgo';

// Import modules from this directory
import ReviewPanel, {
  REVIEW_CHECKLIST_ID,
  ReviewDecisionChip,
  SubmittedRow,
  VerificationRows,
} from './ReviewPanel';
import { ReviewDeclineForm, ReviewFlagForm } from './ReviewDecisionForms';
import { fetchProfile, submitReviewAction } from './ReviewProfilePage.duck';
import css from './ReviewProfilePage.module.css';

const BUSINESS_TYPE_SOLE_TRADER = 'sole_trader';

const BackToQueue = () => (
  <NamedLink name="ReviewQueuePage" className={profileCss.backLink}>
    <RtIcon name="arrowLeft" />
    <FormattedMessage id="ReviewTool.backToQueue" />
  </NamedLink>
);

const STEP_DECLINE = 'decline';
const STEP_FLAG = 'flag';

const DONE_MESSAGE_IDS = {
  approve: 'ReviewProfilePage.done.approved',
  decline: 'ReviewProfilePage.done.declined',
  flag: 'ReviewProfilePage.done.flagged',
  reopen: 'ReviewProfilePage.done.reopened',
};

// Stage 2b (R08): the notice after a safety lead closes a case, by outcome and where it left them.
const closeCaseMessageId = result =>
  result.outcome === 'clear'
    ? result.stateAfter === 'approved'
      ? 'ReviewProfilePage.done.caseClearedApproved'
      : 'ReviewProfilePage.done.caseCleared'
    : result.outcome === 'decline-email'
    ? 'ReviewProfilePage.done.caseDeclinedEmail'
    : 'ReviewProfilePage.done.caseDeclinedNoEmail';

/**
 * What just happened (R03 "decision confirmed" notices), or what is still to finish. A
 * follow-on step that failed after a decline, flag or reopen is retried by sending the same
 * action again, which the server treats as an idempotent retry. After an approve there is no
 * one-click retry (finding 14): booking rights are switched on again only with the whole
 * checklist ticked afresh (the panel shows it), and a model's visibility is retried
 * automatically the next time they open their account.
 */
const ActionResultBanner = ({ result, name, onRetry, inProgress }) => {
  const intl = useIntl();
  if (!result?.action) {
    return null;
  }
  if (result.complete === false && Array.isArray(result.pending) && result.pending.length > 0) {
    const steps = result.pending
      .map(step => intl.formatMessage({ id: `ReviewProfilePage.step.${step}` }))
      .join(', ');
    if (result.action === 'approve') {
      const hintId = result.pending.includes('transaction-rights')
        ? 'ReviewProfilePage.retryApproveRights'
        : 'ReviewProfilePage.retryApproveVisibility';
      return (
        <Notice variant="warn" className={css.banner} role="status">
          <FormattedMessage id="ReviewProfilePage.done.incompleteApprove" values={{ steps }} />{' '}
          <FormattedMessage id={hintId} values={{ name }} />
        </Notice>
      );
    }
    return (
      <Notice variant="warn" className={css.banner} role="status">
        <FormattedMessage id="ReviewProfilePage.done.incomplete" values={{ steps }} />{' '}
        <SecondaryButton
          type="button"
          className={css.inlineButton}
          inProgress={inProgress}
          disabled={inProgress}
          onClick={() => onRetry(result)}
        >
          <FormattedMessage id="ReviewProfilePage.retryAction" />
        </SecondaryButton>
      </Notice>
    );
  }
  const id =
    result.action === 'flag' && result.alertSent === false
      ? 'ReviewProfilePage.done.flaggedNoAlert'
      : result.action === 'close-case'
      ? closeCaseMessageId(result)
      : DONE_MESSAGE_IDS[result.action];
  return (
    <Notice
      variant={id.endsWith('flaggedNoAlert') ? 'warn' : 'info'}
      className={css.banner}
      role="status"
    >
      <FormattedMessage id={id} values={{ name }} />{' '}
      <NamedLink name="ReviewQueuePage">
        <FormattedMessage id="ReviewTool.backToQueueLink" />
      </NamedLink>
    </Notice>
  );
};

const AlreadyDecided = ({ profile, actionResult }) => {
  if (actionResult?.action) {
    return null;
  }
  const { held, decision } = getReviewActionState(profile);
  if (!held && !decision) {
    return null;
  }
  return (
    <Notice className={css.banner}>
      <FormattedMessage
        id={
          held
            ? 'ReviewProfilePage.flaggedBanner'
            : decision === 'approved'
            ? 'ReviewProfilePage.alreadyDecidedApproved'
            : 'ReviewProfilePage.alreadyDecidedDeclined'
        }
      />{' '}
      <NamedLink name="ReviewQueuePage">
        <FormattedMessage id="ReviewTool.backToQueueLink" />
      </NamedLink>
    </Notice>
  );
};

/**
 * Phone only (R02): status, submitted date and both Stripe checks first, with a jump to the
 * checklist at the end of the page.
 */
const MiniSummary = ({ profile }) => (
  <div className={css.mini}>
    <div className={css.panelHead}>
      <span className={css.panelTitle}>
        <FormattedMessage id="ReviewPanel.heading" />
      </span>
      <ReviewDecisionChip profile={profile} />
    </div>
    <dl className={css.kv}>
      <SubmittedRow profile={profile} />
      <VerificationRows profile={profile} />
    </dl>
    {getReviewActionState(profile).waiting ? (
      <a href={`#${REVIEW_CHECKLIST_ID}`} className={css.jump}>
        <FormattedMessage id="ReviewProfilePage.jumpToPanel" />
      </a>
    ) : null}
  </div>
);

/**
 * The profile photo itself (uncropped, linked to the full-size image in a new tab), "could not
 * be loaded, do not approve", or "No photo uploaded". Shared by the client photo row and the
 * model avatar block.
 */
const ReviewPhoto = ({ photo, name }) => {
  const intl = useIntl();
  return photo.url ? (
    <ExternalLink href={photo.fullUrl} className={css.photoLink}>
      <img
        className={css.profilePhoto}
        src={photo.url}
        alt={intl.formatMessage({ id: 'ReviewProfilePage.profilePhotoAlt' }, { name: name || '' })}
      />
      <span className={css.photoLinkText}>
        <FormattedMessage id="ReviewProfilePage.profilePhotoFullSize" />
      </span>
    </ExternalLink>
  ) : photo.unreadable ? (
    <span className={css.photoError} role="alert">
      <FormattedMessage id="ReviewProfilePage.profilePhotoUnreadable" />
    </span>
  ) : (
    <span className={css.notGiven}>
      <FormattedMessage id="ReviewProfilePage.noProfilePhoto" />
    </span>
  );
};

/**
 * PC-19 Fable 5: the model's profile picture (avatar). Clients see it beside messages and
 * bookings, not in the gallery, and the model can set it to any image, so it is shown here to be
 * checked with the photos.
 */
const ModelAvatar = ({ profile, name }) => (
  <section className={css.avatarCheck} aria-labelledby="review-avatar">
    <h2 id="review-avatar" className={css.avatarCheckTitle}>
      <FormattedMessage id="ReviewProfilePage.modelAvatar" />
    </h2>
    <ReviewPhoto photo={getReviewPhoto(profile)} name={name} />
    <p className={css.hint}>
      <FormattedMessage id="ReviewProfilePage.modelAvatarHint" />
    </p>
  </section>
);

/**
 * R02: the model's profile as clients will see it (the B03 profile sections, read-only, minus
 * reviews and "Checked before going live") with the review panel in the booking panel's place.
 */
const ModelReview = ({ profile, config, onManageDisableScrolling, panelProps }) => {
  const { listing = {}, author } = profile;
  const images = toImageEntities(listing.images);
  const price = toMoney(listing.price);
  const authorEntity = toAuthorEntity(author);
  const title = listing.title || '';
  const modelName = getModelFirstName(authorEntity, title);
  const isLive = listing.state === 'published';

  return (
    <div className={profileCss.page}>
      <BackToQueue />
      <ActionResultBanner {...panelProps.bannerProps} name={modelName} />
      <AlreadyDecided profile={profile} actionResult={panelProps.bannerProps.result} />
      {getReviewActionState(profile).waiting ? (
        <Notice className={css.banner}>
          <FormattedMessage
            id={
              isLive ? 'ReviewProfilePage.reviewerBannerLive' : 'ReviewProfilePage.reviewerBanner'
            }
            values={{ name: modelName }}
          />
        </Notice>
      ) : null}
      <MiniSummary profile={profile} />

      <ProfileGallery
        images={images}
        title={title}
        onManageDisableScrolling={onManageDisableScrolling}
      />

      <div className={profileCss.grid}>
        <article className={profileCss.main}>
          <ProfileHead title={title} publicData={listing.publicData} config={config} reviews={[]} />
          <ProfileDetails
            publicData={listing.publicData}
            price={price}
            config={config}
            modelName={modelName}
            author={authorEntity}
            reviewMode
          />
        </article>
        <aside className={`${profileCss.aside} ${css.panelAside}`}>
          <ModelAvatar profile={profile} name={modelName} />
          <ReviewPanel
            profile={profile}
            firstName={modelName}
            onManageDisableScrolling={onManageDisableScrolling}
            {...panelProps}
          />
        </aside>
      </div>
    </div>
  );
};

const Row = ({ labelId, children, hint }) => (
  <div>
    <dt>
      <FormattedMessage id={labelId} />
    </dt>
    <dd>
      {children}
      {hint ? <small>{hint}</small> : null}
    </dd>
  </div>
);

const NotGiven = () => (
  <span className={css.notGiven}>
    <FormattedMessage id="ReviewProfilePage.notGiven" />
  </span>
);

/**
 * R04: a client has no public profile, so the page is the facts a reviewer decides on. Email,
 * phone and date of birth are deliberately not shown (the server never sends them).
 */
const ClientReview = ({ profile, config, onManageDisableScrolling, panelProps }) => {
  const { business = {}, person = {}, account = {} } = profile;
  const isSoleTrader = business.businessType === BUSINESS_TYPE_SOLE_TRADER;
  const companiesHouseUrl = getCompaniesHouseSearchUrl(business.companyNumber);
  const websiteHref = getWebsiteHref(business.website);
  const firstName = (person.name || '').split(/\s+/)[0] || '';
  // PC-19: shown uncropped, as "Profile photo is appropriate" is on the checklist.
  const photo = getReviewPhoto(profile);
  const businessTypeId = isSoleTrader
    ? 'ReviewProfilePage.businessTypeSoleTrader'
    : business.businessType
    ? 'ReviewProfilePage.businessTypeLimited'
    : null;
  const rightsId =
    profile.transactionRights === 'allowed'
      ? 'ReviewProfilePage.transactionRightsAllowed'
      : profile.transactionRights === 'denied'
      ? 'ReviewProfilePage.transactionRightsDenied'
      : 'ReviewProfilePage.transactionRightsUnknown';

  return (
    <div className={css.clientPage}>
      <BackToQueue />
      <ActionResultBanner {...panelProps.bannerProps} name={firstName} />
      <AlreadyDecided profile={profile} actionResult={panelProps.bannerProps.result} />
      <header className={css.whoHead}>
        <span className={css.monogramLarge} aria-hidden="true">
          {person.initials}
        </span>
        <div className={css.whoText}>
          <span className={css.eyebrow}>
            <FormattedMessage id="ReviewProfilePage.clientEyebrow" />
            {businessTypeId ? (
              <>
                {' · '}
                <FormattedMessage id={businessTypeId} />
              </>
            ) : null}
          </span>
          <h1 className={css.whoName}>{person.name}</h1>
          {business.companyName ? <span className={css.whoSub}>{business.companyName}</span> : null}
        </div>
      </header>

      <div className={css.cols}>
        <div className={css.facts}>
          <section className={css.factSection} aria-labelledby="review-business">
            <h2 id="review-business" className={css.factTitle}>
              <FormattedMessage id="ReviewProfilePage.sectionBusiness" />
            </h2>
            <dl className={css.factRows}>
              <Row
                labelId={
                  isSoleTrader ? 'ReviewProfilePage.tradingName' : 'ReviewProfilePage.companyName'
                }
              >
                {business.companyName || <NotGiven />}
              </Row>
              {isSoleTrader ? (
                <Row
                  labelId="ReviewProfilePage.companiesHouse"
                  hint={<FormattedMessage id="ReviewProfilePage.companiesHouseSoleTraderHint" />}
                >
                  <FormattedMessage id="ReviewProfilePage.companiesHouseNotApplicable" />
                </Row>
              ) : (
                <Row labelId="ReviewProfilePage.companyNumber">
                  {business.companyNumber ? (
                    <span className={css.companyNumber}>
                      <span className={css.mono}>{business.companyNumber}</span>
                      {companiesHouseUrl ? (
                        <ExternalLink href={companiesHouseUrl} className={css.extLink}>
                          <FormattedMessage id="ReviewProfilePage.companiesHouseLink" />
                        </ExternalLink>
                      ) : null}
                    </span>
                  ) : (
                    <NotGiven />
                  )}
                </Row>
              )}
              <Row
                labelId={
                  isSoleTrader
                    ? 'ReviewProfilePage.businessAddress'
                    : 'ReviewProfilePage.registeredOffice'
                }
              >
                {business.address || <NotGiven />}
              </Row>
              <Row labelId="ReviewProfilePage.industry">
                {getUserFieldOptionLabel(config, 'industry', business.industry) || <NotGiven />}
              </Row>
              <Row
                labelId={
                  isSoleTrader ? 'ReviewProfilePage.websiteOrSocial' : 'ReviewProfilePage.website'
                }
              >
                {websiteHref ? (
                  <ExternalLink href={websiteHref} className={css.extLink}>
                    {business.website}
                  </ExternalLink>
                ) : (
                  business.website || <NotGiven />
                )}
              </Row>
            </dl>
            {!isSoleTrader && companiesHouseUrl ? (
              <p className={css.hint}>
                <FormattedMessage id="ReviewProfilePage.companiesHouseHint" />
              </p>
            ) : null}
          </section>

          <section className={css.factSection} aria-labelledby="review-contact">
            <h2 id="review-contact" className={css.factTitle}>
              <FormattedMessage id="ReviewProfilePage.sectionContact" />
            </h2>
            <dl className={css.factRows}>
              <Row labelId="ReviewProfilePage.contactName">{person.name || <NotGiven />}</Row>
              <Row
                labelId="ReviewProfilePage.clientBio"
                hint={<FormattedMessage id="ReviewProfilePage.clientBioHint" />}
              >
                {/* PC-19 Fable 4: plain text, never links, exactly as typed. */}
                {person.bio ? <span className={css.bioText}>{person.bio}</span> : <NotGiven />}
              </Row>
              <Row labelId="ReviewProfilePage.profilePhoto">
                <ReviewPhoto photo={photo} name={person.name} />
              </Row>
            </dl>
          </section>

          <section className={css.factSection} aria-labelledby="review-account">
            <h2 id="review-account" className={css.factTitle}>
              <FormattedMessage id="ReviewProfilePage.sectionAccount" />
            </h2>
            <dl className={css.factRows}>
              <Row labelId="ReviewProfilePage.signedUp">
                {formatUkDate(account.createdAt) || '-'}
              </Row>
              <Row
                labelId="ReviewProfilePage.businessDetailsSubmitted"
                hint={<ReviewTimeAgo value={profile.submittedAt} overdue={profile.overdue} />}
              >
                {formatUkDate(profile.submittedAt) || '-'}
              </Row>
              <Row labelId="ReviewProfilePage.emailVerified">
                <FormattedMessage id={account.emailVerified ? 'ReviewTool.yes' : 'ReviewTool.no'} />
              </Row>
              <Row
                labelId="ReviewProfilePage.transactionRights"
                hint={<FormattedMessage id="ReviewProfilePage.transactionRightsHint" />}
              >
                <FormattedMessage id={rightsId} />
              </Row>
            </dl>
          </section>
        </div>

        <aside className={css.panelAside}>
          <ReviewPanel
            profile={profile}
            firstName={firstName}
            onManageDisableScrolling={onManageDisableScrolling}
            {...panelProps}
          />
        </aside>
      </div>
    </div>
  );
};

const StepUnavailable = ({ userId, messageId }) => (
  <div className={css.plainPage}>
    <p className={css.plainText}>
      <FormattedMessage id={messageId} />
    </p>
    <NamedLink name="ReviewProfilePage" params={{ userId }} className={css.primaryLink}>
      <FormattedMessage id="ReviewTool.backToQueueLink" />
    </NamedLink>
  </div>
);

const NotWaiting = () => (
  <div className={css.plainPage}>
    <h1 className={css.plainTitle}>
      <FormattedMessage id="ReviewProfilePage.notWaitingTitle" />
    </h1>
    <p className={css.plainText}>
      <FormattedMessage id="ReviewProfilePage.notWaitingText" />
    </p>
    <NamedLink name="ReviewQueuePage" className={css.primaryLink}>
      <FormattedMessage id="ReviewTool.backToQueueLink" />
    </NamedLink>
  </div>
);

/**
 * Review page (review tool stages 1 and 2): R02 for a model, R04 for a client, R07 states for no
 * access and "not waiting", and (stage 2) the decision actions: Approve, the decline page, the
 * "Flag a safety concern" page and the admin-only Reopen. Anyone without review access gets
 * "You don't have access to this page", the same for real and made-up links (the server decides
 * and sends nothing about the person). Every rule is applied again by the server.
 *
 * @component
 * @param {Object} props
 * @param {Object} [props.profile] - from GET /api/review/user/:userId
 * @param {boolean} props.fetchInProgress
 * @param {Object} [props.fetchError] - { error, status }
 * @param {Object} props.params - { userId }
 * @param {string} [props.step] - 'decline' | 'flag' (route extraProps); otherwise the review page
 * @param {boolean} props.scrollingDisabled
 * @param {Function} props.onRetry
 * @param {Function} props.onManageDisableScrolling
 * @param {Function} props.onAction - ({ userId, action, checklist?, reason?, note? }) => Promise
 * @param {boolean} [props.actionInProgress]
 * @param {Object} [props.actionError]
 * @param {Object} [props.actionResult]
 * @returns {JSX.Element}
 */
export const ReviewProfilePageComponent = props => {
  const intl = useIntl();
  const config = useConfiguration();
  const history = useHistory();
  const routeConfiguration = useRouteConfiguration();
  const {
    profile,
    fetchInProgress,
    fetchError,
    params,
    step,
    scrollingDisabled,
    onRetry,
    onManageDisableScrolling,
    onAction,
    actionInProgress = false,
    actionError = null,
    actionResult = null,
  } = props;

  const noAccess = isReviewNoAccessError(fetchError);
  const name =
    profile?.kind === REVIEW_KIND_MODEL
      ? profile?.listing?.title
      : profile?.kind === REVIEW_KIND_CLIENT
      ? profile?.person?.name
      : null;
  const title = noAccess
    ? intl.formatMessage({ id: 'ReviewNoAccess.title' })
    : name
    ? intl.formatMessage({ id: 'ReviewProfilePage.titleWithName' }, { name })
    : intl.formatMessage({ id: 'ReviewProfilePage.title' });

  const userId = params?.userId;
  const runAction = actionParams => onAction({ userId, ...actionParams });
  const panelProps = {
    onAction: runAction,
    actionInProgress,
    actionError,
    bannerProps: {
      result: actionResult,
      inProgress: actionInProgress,
      // Re-sending the same action is the idempotent retry. A case close needs the case id and
      // outcome it was sent with (the server skips the write and re-runs the follow-on steps).
      onRetry: result =>
        runAction(
          result.action === 'close-case'
            ? { action: result.action, caseId: result.caseId, outcome: result.outcome }
            : { action: result.action }
        ),
    },
  };
  const backToProfile = () =>
    history.push(
      createResourceLocatorString('ReviewProfilePage', routeConfiguration, { userId }, {})
    );
  const actionState = getReviewActionState(profile);
  const isPerson = profile?.kind === REVIEW_KIND_MODEL || profile?.kind === REVIEW_KIND_CLIENT;
  const firstName =
    profile?.kind === REVIEW_KIND_MODEL
      ? getModelFirstName(toAuthorEntity(profile.author), profile?.listing?.title || '')
      : (profile?.person?.name || '').split(/\s+/)[0] || '';
  const stepProps = {
    profile,
    firstName,
    fullName: name,
    onAction: runAction,
    onDone: backToProfile,
    actionInProgress,
    actionError,
    onManageDisableScrolling,
  };
  const stepContent =
    !isPerson || !step ? null : step === STEP_DECLINE ? (
      actionState.canApproveOrDecline ? (
        <ReviewDeclineForm {...stepProps} />
      ) : (
        <StepUnavailable userId={userId} messageId="ReviewDecline.notWaiting" />
      )
    ) : step === STEP_FLAG ? (
      actionState.canFlag ? (
        <ReviewFlagForm {...stepProps} />
      ) : (
        <StepUnavailable
          userId={userId}
          messageId={
            actionState.held ? 'ReviewFlag.alreadyFlagged' : 'ReviewFlag.notAvailableDeclined'
          }
        />
      )
    ) : null;

  const content = noAccess ? (
    <ReviewNoAccess />
  ) : fetchError ? (
    <div className={css.plainPage}>
      <Notice variant="error" role="alert">
        <FormattedMessage
          id={isReviewBusyError(fetchError) ? 'ReviewTool.busy' : 'ReviewTool.error'}
        />
      </Notice>
      <button
        type="button"
        className={css.secondaryButton}
        onClick={() => onRetry(params?.userId)}
        disabled={fetchInProgress}
      >
        <FormattedMessage id="ReviewTool.retry" />
      </button>
    </div>
  ) : !profile ? (
    <div className={css.plainPage}>
      <p className={css.plainText}>
        <FormattedMessage id="ReviewTool.loading" />
      </p>
    </div>
  ) : stepContent ? (
    stepContent
  ) : profile.kind === REVIEW_KIND_MODEL ? (
    <ModelReview
      profile={profile}
      config={config}
      onManageDisableScrolling={onManageDisableScrolling}
      panelProps={panelProps}
    />
  ) : profile.kind === REVIEW_KIND_CLIENT ? (
    <ClientReview
      profile={profile}
      config={config}
      onManageDisableScrolling={onManageDisableScrolling}
      panelProps={panelProps}
    />
  ) : (
    <NotWaiting />
  );

  return (
    <Page title={title} scrollingDisabled={scrollingDisabled} noIndex>
      <LayoutSingleColumn
        className={profileCss.pageRoot}
        topbar={<TopbarContainer />}
        footer={<FooterContainer />}
      >
        {content}
      </LayoutSingleColumn>
    </Page>
  );
};

const mapStateToProps = state => {
  const {
    profile,
    fetchInProgress,
    fetchError,
    actionInProgress,
    actionError,
    actionResult,
  } = state.ReviewProfilePage;
  return {
    profile,
    fetchInProgress,
    fetchError,
    actionInProgress,
    actionError,
    actionResult,
    scrollingDisabled: isScrollingDisabled(state),
  };
};

const mapDispatchToProps = dispatch => ({
  onRetry: userId => dispatch(fetchProfile(userId)),
  onAction: params => dispatch(submitReviewAction(params)),
  onManageDisableScrolling: (componentId, disableScrolling) =>
    dispatch(manageDisableScrolling(componentId, disableScrolling)),
});

const ReviewProfilePage = compose(
  connect(
    mapStateToProps,
    mapDispatchToProps
  )
)(ReviewProfilePageComponent);

export default ReviewProfilePage;
