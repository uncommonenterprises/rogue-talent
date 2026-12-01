import React, { useState } from 'react';
import { Form as FinalForm } from 'react-final-form';

import { FormattedMessage, useIntl } from '../../util/reactIntl';
import {
  CLOSE_NOTE_MAX,
  CLOSE_OUTCOME_CLEAR,
  CLOSE_OUTCOME_DECLINE_EMAIL,
  CLOSE_OUTCOME_DECLINE_NO_EMAIL,
  DECLINE_NOTE_MAX,
  FLAG_CATEGORY_UNDER_18,
  REVIEW_ACTION_CLOSE_CASE,
  REVIEW_KIND_CLIENT,
  getCloseOutcomes,
  getDeclineReasons,
  isDeclineNoteRequired,
  isReviewIdentityVerified,
} from '../../util/reviewTool';

import {
  FieldRadioButton,
  FieldTextInput,
  Notice,
  PrimaryButton,
  SecondaryButton,
} from '../../components';

import css from './ReviewProfilePage.module.css';

// Stable initial values (a fresh object each render could reset the form).
const INITIAL_VALUES = { outcome: null, note: '', declineReason: null, declineNote: '' };

const trimmed = value => (typeof value === 'string' ? value.trim() : '');

/**
 * What the form needs before "Review and confirm" is enabled. Mirrors the server rules
 * (api-util/reviewCaseClose.js) so the lead is not sent to a refusal; the server decides.
 *
 * @param {Object} params
 * @returns {boolean}
 */
const isReady = ({ values, category, identityVerified }) => {
  const note = trimmed(values.note);
  const declineNote = trimmed(values.declineNote);
  if (note.length > CLOSE_NOTE_MAX) {
    return false;
  }
  switch (values.outcome) {
    case CLOSE_OUTCOME_CLEAR:
      // B13(5): a suspected under-18 needs Stripe identity Verified or a note of what was checked.
      return category !== FLAG_CATEGORY_UNDER_18 || identityVerified || !!note;
    case CLOSE_OUTCOME_DECLINE_NO_EMAIL:
      return !!note;
    case CLOSE_OUTCOME_DECLINE_EMAIL:
      return (
        !!values.declineReason &&
        declineNote.length <= DECLINE_NOTE_MAX &&
        (!isDeclineNoteRequired(values.declineReason) || !!declineNote)
      );
    default:
      return false;
  }
};

const noteLabelId = (outcome, needsUnder18Note) =>
  outcome === CLOSE_OUTCOME_DECLINE_NO_EMAIL
    ? 'ReviewCloseCase.noteLabelNoEmail'
    : outcome === CLOSE_OUTCOME_DECLINE_EMAIL
    ? 'ReviewCloseCase.noteLabelOptional'
    : needsUnder18Note
    ? 'ReviewCloseCase.noteLabelClearRequired'
    : 'ReviewCloseCase.noteLabelClear';

/**
 * "Decide this case" (R08, board policy B13), shown to safety leads on an open flagged case:
 * clear the flag, decline with no email, or (stolen photos only) decline with the standard
 * email. A two-step page section: pick and fill in, then "Review and confirm" restates what will
 * change before anything is sent. The server applies every rule again.
 *
 * @component
 * @param {Object} props
 * @param {Object} props.profile - review payload (held, with a readable case)
 * @param {string} props.firstName
 * @param {Function} props.onAction - ({ action, caseId, outcome, note?, ... }) => Promise
 * @param {boolean} [props.actionInProgress]
 * @param {JSX.Element} [props.errorNotice] - the shared action error notice
 * @returns {JSX.Element}
 */
const ReviewCloseCaseForm = props => {
  const { profile, firstName, onAction, actionInProgress, errorNotice } = props;
  const intl = useIntl();
  const [confirming, setConfirming] = useState(false);
  const hold = profile?.review?.hold || {};
  const category = hold.category || null;
  const kind = profile?.kind === REVIEW_KIND_CLIENT ? 'client' : 'model';
  const outcomes = getCloseOutcomes(category);
  const identityVerified = isReviewIdentityVerified(profile);
  const reasons = getDeclineReasons(profile);
  const openTx = profile?.review?.openTransactions;
  const hasOpenTx = openTx?.ok !== true || (openTx?.items || []).length > 0;

  const handleSubmit = values =>
    onAction({
      action: REVIEW_ACTION_CLOSE_CASE,
      caseId: hold.caseId,
      outcome: values.outcome,
      note: trimmed(values.note),
      ...(values.outcome === CLOSE_OUTCOME_DECLINE_EMAIL
        ? { declineReason: values.declineReason, declineNote: trimmed(values.declineNote) }
        : {}),
    }).finally(() => setConfirming(false));

  return (
    <div className={css.adminAction}>
      <h3 className={css.secTitle}>
        <FormattedMessage id="ReviewCloseCase.title" />
      </h3>
      <p className={css.hint}>
        <FormattedMessage id="ReviewCloseCase.intro" values={{ name: firstName }} />
      </p>
      <FinalForm
        onSubmit={handleSubmit}
        initialValues={INITIAL_VALUES}
        render={({ handleSubmit: submit, values }) => {
          const outcome = values.outcome;
          const needsUnder18Note =
            outcome === CLOSE_OUTCOME_CLEAR &&
            category === FLAG_CATEGORY_UNDER_18 &&
            !identityVerified;
          const ready = isReady({ values, category, identityVerified });
          const restoresApproval = outcome === CLOSE_OUTCOME_CLEAR && hold.decisionBefore;
          return (
            <form onSubmit={submit}>
              <fieldset className={css.reasonList} disabled={confirming}>
                <legend className={css.fieldLegend}>
                  <FormattedMessage id="ReviewCloseCase.outcomeLabel" />
                </legend>
                {outcomes.map(code => (
                  <FieldRadioButton
                    key={code}
                    id={`close-outcome-${code}`}
                    name="outcome"
                    value={code}
                    className={css.reasonCard}
                    label={
                      <span className={css.reasonLabel}>
                        <b>
                          <FormattedMessage id={`ReviewCloseCase.outcome.${code}`} />
                        </b>
                        <small>
                          <FormattedMessage id={`ReviewCloseCase.outcomeHint.${code}`} />
                        </small>
                      </span>
                    }
                  />
                ))}
              </fieldset>

              {outcome === CLOSE_OUTCOME_DECLINE_EMAIL ? (
                <fieldset className={css.reasonList} disabled={confirming}>
                  <legend className={css.fieldLegend}>
                    <FormattedMessage id="ReviewCloseCase.declineReasonLabel" />
                  </legend>
                  {reasons.map(code => (
                    <FieldRadioButton
                      key={code}
                      id={`close-decline-reason-${code}`}
                      name="declineReason"
                      value={code}
                      className={css.reasonCard}
                      label={intl.formatMessage({ id: `ReviewDecline.reason.${kind}.${code}` })}
                    />
                  ))}
                  <FieldTextInput
                    id="close-decline-note"
                    name="declineNote"
                    type="textarea"
                    maxLength={DECLINE_NOTE_MAX}
                    disabled={confirming}
                    label={intl.formatMessage({
                      id:
                        values.declineReason && isDeclineNoteRequired(values.declineReason)
                          ? 'ReviewDecline.noteLabelRequired'
                          : 'ReviewDecline.noteLabel',
                    })}
                    helpText={intl.formatMessage({ id: 'ReviewCloseCase.declineNoteHint' })}
                  />
                </fieldset>
              ) : null}

              {outcome ? (
                <>
                  <FieldTextInput
                    id="close-note"
                    name="note"
                    type="textarea"
                    maxLength={CLOSE_NOTE_MAX}
                    disabled={confirming}
                    label={intl.formatMessage({ id: noteLabelId(outcome, needsUnder18Note) })}
                    helpText={intl.formatMessage({ id: 'ReviewCloseCase.noteHint' })}
                  />
                  <p className={css.charCount} aria-live="polite">
                    <FormattedMessage
                      id="ReviewDecline.noteCount"
                      values={{ count: (values.note || '').length, max: CLOSE_NOTE_MAX }}
                    />
                  </p>
                  {outcome === CLOSE_OUTCOME_CLEAR && category === FLAG_CATEGORY_UNDER_18 ? (
                    <p className={css.hint}>
                      <FormattedMessage
                        id={
                          kind === 'model'
                            ? 'ReviewCloseCase.under18Model'
                            : identityVerified
                            ? 'ReviewCloseCase.under18Verified'
                            : 'ReviewCloseCase.under18NotVerified'
                        }
                        values={{ name: firstName }}
                      />
                    </p>
                  ) : null}
                </>
              ) : null}

              {/* B13(6): this tool never cancels bookings or refunds anyone. */}
              {hasOpenTx ? (
                <Notice variant="warn">
                  <FormattedMessage id="ReviewCloseCase.bookingsByHand" />
                </Notice>
              ) : null}

              {confirming ? (
                <div className={css.caseBox} role="group" aria-labelledby="close-confirm-title">
                  <span id="close-confirm-title" className={css.caseEyebrow}>
                    <FormattedMessage id="ReviewCloseCase.confirmTitle" />
                  </span>
                  <span>
                    <FormattedMessage
                      id={
                        outcome === CLOSE_OUTCOME_CLEAR
                          ? restoresApproval
                            ? 'ReviewCloseCase.confirm.clearApproved'
                            : 'ReviewCloseCase.confirm.clearPending'
                          : `ReviewCloseCase.confirm.${outcome}`
                      }
                      values={{ name: firstName }}
                    />
                  </span>
                  <span className={css.hint}>
                    <FormattedMessage id="ReviewCloseCase.confirmRecorded" />
                  </span>
                  {errorNotice}
                  <PrimaryButton
                    type="submit"
                    className={css.blockButton}
                    inProgress={actionInProgress}
                    disabled={actionInProgress}
                  >
                    <FormattedMessage id={`ReviewCloseCase.confirmButton.${outcome}`} />
                  </PrimaryButton>
                  <SecondaryButton
                    type="button"
                    className={css.blockButton}
                    disabled={actionInProgress}
                    onClick={() => setConfirming(false)}
                  >
                    <FormattedMessage id="ReviewCloseCase.goBack" />
                  </SecondaryButton>
                </div>
              ) : (
                <PrimaryButton
                  type="button"
                  className={css.blockButton}
                  disabled={!ready || actionInProgress}
                  onClick={() => setConfirming(true)}
                >
                  <FormattedMessage id="ReviewCloseCase.reviewAndConfirm" />
                </PrimaryButton>
              )}
            </form>
          );
        }}
      />
    </div>
  );
};

export default ReviewCloseCaseForm;
