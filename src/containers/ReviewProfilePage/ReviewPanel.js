import React, { useState } from 'react';
import { Form as FinalForm } from 'react-final-form';

import { FormattedMessage, useIntl } from '../../util/reactIntl';
import {
  REVIEW_ACTION_APPROVE,
  REVIEW_ACTION_REOPEN,
  REVIEW_KIND_MODEL,
  formatUkDate,
  formatUkDateTime,
  getChecklistIds,
  getReviewActionState,
  getReviewPhoto,
} from '../../util/reviewTool';

import {
  BookingStatusChip,
  FieldCheckbox,
  NamedLink,
  Notice,
  PrimaryButton,
  SecondaryButton,
} from '../../components';

import ReviewTimeAgo from '../ReviewQueuePage/ReviewTimeAgo';
import ReviewStatusChip from '../ReviewQueuePage/ReviewStatusChip';

import { ApproveModal, ReopenModal } from './ReviewActionModals';
import ReviewCloseCaseForm from './ReviewCloseCaseForm';
import css from './ReviewProfilePage.module.css';

export const REVIEW_PANEL_ID = 'review-panel';
export const REVIEW_CHECKLIST_ID = 'review-checklist';

// Stable object: a new one on every render would make Final Form reset the ticks whenever the
// panel re-renders (e.g. when the Approve dialog opens).
const CHECKLIST_INITIAL_VALUES = { checklist: [] };

const PROFILE_PHOTO_CHECK_ID = 'profilePhotoAppropriate';

const CHECKLIST_MODE_APPROVE = 'approve';
const CHECKLIST_MODE_RIGHTS = 'rights';

/**
 * The review status chip: amber while waiting (Pending approval / Resubmitted), green when
 * approved, grey when declined or flagged (neither is an error: R02 notes, R03 flagged state).
 */
export const ReviewDecisionChip = ({ profile }) => {
  const decision = profile?.status?.decision;
  const held = profile?.review?.held === true;
  const [style, labelId] = held
    ? ['declined', 'ReviewPanel.statusFlagged']
    : decision === 'approved'
    ? ['accepted', 'ReviewPanel.statusApproved']
    : decision === 'declined'
    ? ['declined', 'ReviewPanel.statusDeclined']
    : profile?.resubmission
    ? ['review', 'ReviewPanel.statusResubmitted']
    : ['review', 'ReviewPanel.statusPending'];
  return (
    <BookingStatusChip status={style}>
      <FormattedMessage id={labelId} />
    </BookingStatusChip>
  );
};

/**
 * "Submitted 02/11/2026 · 2 days ago" as a definition-list row.
 */
export const SubmittedRow = ({ profile }) => (
  <div>
    <dt>
      <FormattedMessage
        id={profile?.resubmission ? 'ReviewPanel.resubmitted' : 'ReviewPanel.submitted'}
      />
    </dt>
    <dd>
      {formatUkDate(profile?.submittedAt) || '-'}
      <small>
        <ReviewTimeAgo value={profile?.submittedAt} overdue={profile?.overdue} />
      </small>
    </dd>
  </div>
);

/**
 * Model Stripe rows (identity + bank) or the client identity rows (ID + 18+ flags).
 */
export const VerificationRows = ({ profile }) => {
  if (profile?.kind === REVIEW_KIND_MODEL) {
    return (
      <>
        <div>
          <dt>
            <FormattedMessage id="ReviewPanel.identity" />
          </dt>
          <dd>
            <ReviewStatusChip status={profile?.stripe?.identity} />
          </dd>
        </div>
        <div>
          <dt>
            <FormattedMessage id="ReviewPanel.bank" />
          </dt>
          <dd>
            <ReviewStatusChip status={profile?.stripe?.bank} />
          </dd>
        </div>
      </>
    );
  }
  const identity = profile?.identity || {};
  const ageId = identity.ageCheckFailed
    ? 'ReviewPanel.age18Failed'
    : identity.verified18Plus
    ? 'ReviewPanel.age18Yes'
    : 'ReviewPanel.age18No';
  return (
    <>
      <div>
        <dt>
          <FormattedMessage id="ReviewPanel.identity" />
        </dt>
        <dd>
          <ReviewStatusChip status={identity.status} />
        </dd>
      </div>
      <div>
        <dt>
          <FormattedMessage id="ReviewPanel.age18FromId" />
        </dt>
        <dd>
          <FormattedMessage id={ageId} />
        </dd>
      </div>
      <div>
        <dt>
          <FormattedMessage id="ReviewPanel.declared18" />
        </dt>
        <dd>
          <FormattedMessage id={identity.declared18Plus ? 'ReviewTool.yes' : 'ReviewTool.no'} />
        </dd>
      </div>
    </>
  );
};

const verificationHintId = profile => {
  if (profile?.kind === REVIEW_KIND_MODEL) {
    const ready = profile?.stripe?.identity === 'verified' && profile?.stripe?.bank === 'verified';
    return ready ? 'ReviewPanel.modelStripeReady' : 'ReviewPanel.modelStripeHint';
  }
  return 'ReviewPanel.clientIdentityHint';
};

/**
 * The error from the last action, in plain words (server error code -> en.json).
 */
export const ReviewActionError = ({ error }) => {
  const intl = useIntl();
  if (!error) {
    return null;
  }
  const code = error.error || 'generic';
  const id = `ReviewAction.error.${code}`;
  const known = !!intl.messages?.[id];
  return (
    <Notice variant="error" role="alert">
      <FormattedMessage id={known ? id : 'ReviewAction.error.generic'} />
    </Notice>
  );
};

const Reviewer = ({ name }) =>
  name ? <>{name}</> : <FormattedMessage id="ReviewPanel.unknownReviewer" />;

// "Last time: Declined by Neil Dobbins on 29/10/2026" for a resubmission (R02).
const LastTime = ({ last }) => {
  if (!last) {
    return null;
  }
  const id =
    last.action === 'approved'
      ? 'ReviewPanel.lastTimeApproved'
      : last.action === 'declined'
      ? 'ReviewPanel.lastTimeDeclined'
      : 'ReviewPanel.lastTimeReopened';
  return (
    <div className={css.caseBox}>
      <span className={css.caseEyebrow}>
        <FormattedMessage id="ReviewPanel.lastTime" />
      </span>
      <span>
        <FormattedMessage
          id={id}
          values={{
            b: text => <b>{text}</b>,
            name: <Reviewer name={last.byName} />,
            date: formatUkDate(last.at) || '-',
          }}
        />
      </span>
    </div>
  );
};

// The quiet third action (R02): a link to the flag page, never cobalt or red.
const FlagLink = ({ profile, firstName, approved }) => (
  <div className={css.flagAction}>
    <NamedLink name="ReviewFlagPage" params={{ userId: profile.userId }} className={css.flagLink}>
      <FormattedMessage id="ReviewPanel.flagLink" />
    </NamedLink>
    <p className={css.hint}>
      <FormattedMessage
        id={approved ? 'ReviewPanel.flagHintApproved' : 'ReviewPanel.flagHint'}
        values={{ name: firstName }}
      />
    </p>
  </div>
);

const ChecklistForm = props => {
  const {
    profile,
    firstName,
    onAction,
    actionInProgress,
    actionError,
    onManageDisableScrolling,
    canFlag,
    mode = CHECKLIST_MODE_APPROVE,
  } = props;
  const intl = useIntl();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const ids = getChecklistIds(profile);
  const total = ids.length;
  const isModel = profile?.kind === REVIEW_KIND_MODEL;
  // Finding 14: switching booking rights on again (a re-sent approve) needs the whole checklist
  // ticked afresh, so it is the same form with its own button and no Decline or confirm step.
  const isRightsRetry = mode === CHECKLIST_MODE_RIGHTS;
  // PC-19 Fable 2: a photo that could not be loaded cannot be judged, so it cannot be approved
  // (the server refuses it as well).
  const reviewPhoto = getReviewPhoto(profile);
  const photoUnreadable = reviewPhoto.unreadable;
  // PC-19 Fable 1(c): with no photo, the photo item says so honestly. It stays the same required
  // id (the contract and the server are unchanged); the fingerprint ties the tick to "no photo",
  // so a photo added before the approve lands is refused as a changed profile.
  const checkLabelId = checkId =>
    checkId === PROFILE_PHOTO_CHECK_ID && !reviewPhoto.hasPhoto
      ? 'ReviewPanel.check.profilePhotoNone'
      : `ReviewPanel.check.${checkId}`;
  return (
    <FinalForm
      onSubmit={() => {}}
      initialValues={CHECKLIST_INITIAL_VALUES}
      render={({ values }) => {
        const ticked = (values.checklist || []).filter(v => ids.includes(v));
        const ready = ticked.length === total && !photoUnreadable;
        return (
          <form className={css.checklistForm} onSubmit={e => e.preventDefault()}>
            <div className={css.sec}>
              <div className={css.secTitle} id={REVIEW_CHECKLIST_ID}>
                <span>
                  <FormattedMessage id="ReviewPanel.checklistTitle" />
                </span>
                <span className={css.draftFlag}>
                  <FormattedMessage id="ReviewPanel.draftFlag" />
                </span>
              </div>
              <fieldset className={css.checklist} aria-labelledby={REVIEW_CHECKLIST_ID}>
                {ids.map(checkId => (
                  <FieldCheckbox
                    key={checkId}
                    id={`review-check-${checkId}`}
                    className={css.checkRow}
                    name="checklist"
                    value={checkId}
                    label={intl.formatMessage({ id: checkLabelId(checkId) })}
                  />
                ))}
              </fieldset>
              <p className={css.progress} aria-live="polite">
                <FormattedMessage
                  id="ReviewPanel.progress"
                  values={{ count: ticked.length, total, b: text => <b>{text}</b> }}
                />
              </p>
            </div>
            <div className={css.actions}>
              {photoUnreadable ? (
                <Notice variant="error" role="alert">
                  <FormattedMessage id="ReviewPanel.photoUnreadable" />
                </Notice>
              ) : null}
              <ReviewActionError error={actionError} />
              {isRightsRetry ? (
                <SecondaryButton
                  type="button"
                  className={css.blockButton}
                  inProgress={actionInProgress}
                  disabled={!ready || actionInProgress}
                  onClick={() =>
                    onAction({
                      action: REVIEW_ACTION_APPROVE,
                      checklist: ticked,
                      fingerprint: profile?.fingerprint,
                    })
                  }
                >
                  <FormattedMessage id="ReviewPanel.rightsRetry" />
                </SecondaryButton>
              ) : (
                <>
                  <PrimaryButton
                    type="button"
                    disabled={!ready || actionInProgress}
                    onClick={() => setConfirmOpen(true)}
                  >
                    <FormattedMessage
                      id={isModel ? 'ReviewPanel.approveModel' : 'ReviewPanel.approveClient'}
                    />
                  </PrimaryButton>
                  <NamedLink
                    name="ReviewDeclinePage"
                    params={{ userId: profile.userId }}
                    className={css.secondaryLinkButton}
                  >
                    <FormattedMessage id="ReviewPanel.decline" />
                  </NamedLink>
                </>
              )}
              <p className={css.actionsHint} aria-live="polite">
                <FormattedMessage
                  id={
                    isRightsRetry
                      ? 'ReviewPanel.rightsRetryHint'
                      : ready
                      ? 'ReviewPanel.approveHintReady'
                      : 'ReviewPanel.approveHint'
                  }
                  values={{ total }}
                />
              </p>
            </div>

            {canFlag && !isRightsRetry ? (
              <FlagLink profile={profile} firstName={firstName} />
            ) : null}

            <ApproveModal
              isOpen={confirmOpen && !isRightsRetry}
              onClose={() => setConfirmOpen(false)}
              onManageDisableScrolling={onManageDisableScrolling}
              profile={profile}
              firstName={firstName}
              inProgress={actionInProgress}
              onConfirm={() =>
                onAction({
                  action: REVIEW_ACTION_APPROVE,
                  checklist: ticked,
                  fingerprint: profile?.fingerprint,
                }).finally(() => setConfirmOpen(false))
              }
            />

            {/* Phone only: how many are ticked, and a jump to the decision (R02 bottom bar). */}
            {isRightsRetry ? null : (
              <div className={css.mobileBar}>
                <span className={css.mobileBarCount}>
                  <FormattedMessage
                    id="ReviewPanel.mobileBarCount"
                    values={{ count: ticked.length, total }}
                  />
                </span>
                <a href={`#${REVIEW_CHECKLIST_ID}`} className={css.mobileBarLink}>
                  <FormattedMessage id="ReviewPanel.mobileBarLink" />
                </a>
              </div>
            )}
          </form>
        );
      }}
    />
  );
};

// Decided (R03 "decided panel"): who, when, the checklist, where the email is.
const DecidedSection = props => {
  const {
    profile,
    firstName,
    actionState,
    onAction,
    actionInProgress,
    actionError,
    onManageDisableScrolling,
  } = props;
  const [reopenOpen, setReopenOpen] = useState(false);
  const decided = profile?.review?.decided;
  const decision = profile?.status?.decision;
  const isApproved = decision === 'approved';
  const fromConsole = !decided?.at && !decided?.byName;
  const notLiveYet =
    isApproved && profile?.kind === REVIEW_KIND_MODEL && profile?.listing?.state !== 'published';
  return (
    <>
      <div className={css.sec}>
        {fromConsole ? (
          <p className={css.decisionLine}>
            <FormattedMessage
              id={isApproved ? 'ReviewPanel.decidedApproved' : 'ReviewPanel.decidedDeclined'}
            />
          </p>
        ) : (
          <dl className={css.kv}>
            <div>
              <dt>
                <FormattedMessage id="ReviewPanel.decidedBy" />
              </dt>
              <dd>
                <Reviewer name={decided?.byName} />
              </dd>
            </div>
            <div>
              <dt>
                <FormattedMessage id="ReviewPanel.when" />
              </dt>
              <dd>{formatUkDateTime(decided?.at) || '-'}</dd>
            </div>
            {isApproved ? (
              <div>
                <dt>
                  <FormattedMessage id="ReviewPanel.checklistLabel" />
                </dt>
                <dd>
                  <FormattedMessage id="ReviewPanel.checklistAllTicked" />
                </dd>
              </div>
            ) : null}
            <div>
              <dt>
                <FormattedMessage id="ReviewPanel.emailLabel" />
              </dt>
              <dd>
                <FormattedMessage
                  id={
                    decided?.email === 'none'
                      ? 'ReviewPanel.emailNone'
                      : decided?.email === 'sent'
                      ? 'ReviewPanel.emailSent'
                      : 'ReviewPanel.emailDue'
                  }
                />
              </dd>
            </div>
            {decided?.final ? (
              <div>
                <dt>
                  <FormattedMessage id="ReviewPanel.resubmissionLabel" />
                </dt>
                <dd>
                  <FormattedMessage id="ReviewPanel.resubmissionBlocked" />
                </dd>
              </div>
            ) : null}
          </dl>
        )}
        {decision === 'declined' && decided?.rejectionReason ? (
          <div className={css.caseBox}>
            <span className={css.caseEyebrow}>
              <FormattedMessage id="ReviewPanel.whatWasTold" values={{ name: firstName }} />
            </span>
            <q className={css.caseQuote}>{decided.rejectionReason}</q>
            {decided.rejectionReasonAltered ? (
              <span className={css.hint}>
                <FormattedMessage id="ReviewPanel.whatWasToldAltered" />
              </span>
            ) : null}
          </div>
        ) : null}
        {notLiveYet ? (
          <p className={css.hint}>
            <FormattedMessage id="ReviewPanel.goesLiveLater" values={{ name: firstName }} />
          </p>
        ) : null}
        {profile?.review?.rightsPending ? (
          <>
            <Notice variant="warn">
              <FormattedMessage id="ReviewPanel.rightsPending" values={{ name: firstName }} />
            </Notice>
            <ChecklistForm
              key={profile?.fingerprint || 'rights'}
              profile={profile}
              firstName={firstName}
              onAction={onAction}
              actionInProgress={actionInProgress}
              actionError={actionError}
              onManageDisableScrolling={onManageDisableScrolling}
              canFlag={false}
              mode={CHECKLIST_MODE_RIGHTS}
            />
          </>
        ) : null}
        <NamedLink name="ReviewQueuePage" className={css.secondaryLinkButton}>
          <FormattedMessage id="ReviewTool.backToQueueLink" />
        </NamedLink>
      </div>

      {actionState.canFlag ? <FlagLink profile={profile} firstName={firstName} approved /> : null}

      {actionState.canReopen ? (
        <div className={css.adminAction}>
          <span className={css.secTitle}>
            <FormattedMessage id="ReviewPanel.reopenTitle" />
          </span>
          {!profile?.review?.rightsPending ? <ReviewActionError error={actionError} /> : null}
          <SecondaryButton
            type="button"
            className={css.blockButton}
            disabled={actionInProgress}
            onClick={() => setReopenOpen(true)}
          >
            <FormattedMessage id="ReviewPanel.reopen" />
          </SecondaryButton>
          <p className={css.hint}>
            <FormattedMessage id="ReviewPanel.reopenHint" values={{ name: firstName }} />
          </p>
          <ReopenModal
            isOpen={reopenOpen}
            onClose={() => setReopenOpen(false)}
            onManageDisableScrolling={onManageDisableScrolling}
            name={firstName}
            inProgress={actionInProgress}
            onConfirm={() =>
              onAction({ action: REVIEW_ACTION_REOPEN }).finally(() => setReopenOpen(false))
            }
          />
        </div>
      ) : null}
    </>
  );
};

// Finding 3: what is already under way for a flagged person (state and dates only). A flag
// does not stop these, so the safety lead needs to see them.
const OpenTransactions = ({ openTransactions }) => {
  if (!openTransactions) {
    return null;
  }
  const items = openTransactions.items || [];
  return (
    <div className={css.caseBox}>
      <span className={css.caseEyebrow}>
        <FormattedMessage id="ReviewPanel.openTxTitle" />
      </span>
      {openTransactions.ok !== true ? (
        <span>
          <FormattedMessage id="ReviewPanel.openTxUnknown" />
        </span>
      ) : items.length === 0 ? (
        <span>
          <FormattedMessage id="ReviewPanel.openTxNone" />
        </span>
      ) : (
        <>
          <ul className={css.openTxList}>
            {items.map((t, i) => (
              <li key={`${t.state}-${t.firstDay}-${i}`}>
                <FormattedMessage id={`ReviewPanel.txState.${t.state}`} />
                {t.firstDay ? (
                  <>
                    {', '}
                    <FormattedMessage
                      id="ReviewPanel.openTxDates"
                      values={{ first: t.firstDay, last: t.lastDay || t.firstDay }}
                    />
                  </>
                ) : null}
              </li>
            ))}
          </ul>
          {openTransactions.truncated ? (
            <span className={css.hint}>
              <FormattedMessage id="ReviewPanel.openTxMore" />
            </span>
          ) : null}
          <span className={css.hint}>
            <FormattedMessage id="ReviewPanel.openTxNotStopped" />
          </span>
        </>
      )}
    </div>
  );
};

// Flagged (R03 "Flagged - with the safety team"): no Approve, Decline or Flag; nothing that
// implies a verdict. Safety leads also get "Decide this case" (stage 2b, R08, B13).
const FlaggedSection = props => {
  const { profile, firstName, actionState, onAction, actionInProgress, actionError } = props;
  const hold = profile?.review?.hold || {};
  return (
    <div className={css.sec}>
      {hold.readable && hold.alertSent === false ? (
        // Finding 9: the safety@ alert has not gone yet (the cron retries every 10 minutes).
        <Notice variant="error" role="alert">
          <FormattedMessage id="ReviewPanel.alertNotSent" />
        </Notice>
      ) : null}
      {hold.readable ? (
        <dl className={css.kv}>
          <div>
            <dt>
              <FormattedMessage id="ReviewPanel.flaggedBy" />
            </dt>
            <dd>
              <Reviewer name={hold.flaggedByName} />
            </dd>
          </div>
          <div>
            <dt>
              <FormattedMessage id="ReviewPanel.when" />
            </dt>
            <dd>{formatUkDateTime(hold.flaggedAt) || '-'}</dd>
          </div>
          <div>
            <dt>
              <FormattedMessage id="ReviewPanel.caseLabel" />
            </dt>
            <dd>
              <FormattedMessage id="ReviewPanel.caseOpen" />
            </dd>
          </div>
          <div>
            <dt>
              <FormattedMessage id="ReviewPanel.emailLabel" />
            </dt>
            <dd>
              <FormattedMessage id="ReviewPanel.emailNone" />
            </dd>
          </div>
        </dl>
      ) : null}
      {hold.readable ? (
        <div className={css.caseBox}>
          <span className={css.caseEyebrow}>
            <FormattedMessage id="ReviewPanel.whatWasFlagged" />
          </span>
          {hold.category ? (
            <span>
              <FormattedMessage
                id="ReviewPanel.reason"
                values={{
                  reason: <FormattedMessage id={`ReviewFlag.category.${hold.category}`} />,
                }}
              />
            </span>
          ) : null}
          {hold.note ? <q className={css.caseQuote}>{hold.note}</q> : null}
        </div>
      ) : (
        <p className={css.decisionLine}>
          <FormattedMessage id="ReviewPanel.flagUnreadable" />
        </p>
      )}
      <OpenTransactions openTransactions={profile?.review?.openTransactions} />
      <p className={css.hint}>
        <FormattedMessage id="ReviewPanel.flaggedText" values={{ name: firstName }} />
      </p>
      {actionState?.canCloseCase ? (
        <ReviewCloseCaseForm
          profile={profile}
          firstName={firstName}
          onAction={onAction}
          actionInProgress={actionInProgress}
          errorNotice={<ReviewActionError error={actionError} />}
        />
      ) : null}
      <NamedLink name="ReviewQueuePage" className={css.secondaryLinkButton}>
        <FormattedMessage id="ReviewTool.backToQueueLink" />
      </NamedLink>
    </div>
  );
};

/**
 * Review panel (R02 / R04, stage 2): status, submitted date, verification, then by state:
 * waiting = the checklist, Approve (enabled only when every item is ticked, decision 4), Decline
 * and "Flag a safety concern"; decided = who decided and when, "Flag a safety concern" after an
 * approval, and the admin-only "Reopen review"; flagged = the open case, no actions.
 * The server applies every rule again; this only decides what to show.
 *
 * @component
 * @param {Object} props
 * @param {Object} props.profile review payload ({ kind: 'model' | 'client', ... })
 * @param {string} props.firstName for the hints ("Imogen goes live once...")
 * @param {Function} props.onAction ({ action, checklist?, reason?, note? }) => Promise
 * @param {boolean} [props.actionInProgress]
 * @param {Object} [props.actionError] - { error, status }
 * @param {Function} props.onManageDisableScrolling
 * @returns {JSX.Element}
 */
const ReviewPanel = props => {
  const { profile, firstName } = props;
  const actionState = getReviewActionState(profile);
  return (
    <section id={REVIEW_PANEL_ID} className={css.panel} aria-labelledby="review-panel-title">
      <div className={css.panelHead}>
        <h2 id="review-panel-title" className={css.panelTitle}>
          <FormattedMessage id="ReviewPanel.heading" />
        </h2>
        <ReviewDecisionChip profile={profile} />
      </div>

      <dl className={css.kv}>
        <SubmittedRow profile={profile} />
      </dl>

      {actionState.waiting ? <LastTime last={profile?.review?.lastDecision} /> : null}

      <div className={css.sec}>
        <h3 className={css.secTitle}>
          <FormattedMessage
            id={
              profile?.kind === REVIEW_KIND_MODEL
                ? 'ReviewPanel.stripeTitle'
                : 'ReviewPanel.identityTitle'
            }
          />
        </h3>
        <dl className={css.kv}>
          <VerificationRows profile={profile} />
        </dl>
        {profile?.identity?.ageCheckFailed ? (
          <Notice variant="error" role="alert">
            <FormattedMessage id="ReviewPanel.underAgeWarning" />
          </Notice>
        ) : null}
        <p className={css.hint}>
          <FormattedMessage id={verificationHintId(profile)} values={{ name: firstName }} />
        </p>
      </div>

      {actionState.held ? (
        <FlaggedSection {...props} actionState={actionState} />
      ) : actionState.waiting ? (
        // Keyed by the content fingerprint: if the profile changed (and was re-read after a
        // 409 profile-changed), the ticks start again, so nobody approves what they didn't see.
        <ChecklistForm
          key={profile?.fingerprint || 'checklist'}
          {...props}
          canFlag={actionState.canFlag}
        />
      ) : (
        <DecidedSection {...props} actionState={actionState} />
      )}
    </section>
  );
};

export default ReviewPanel;
