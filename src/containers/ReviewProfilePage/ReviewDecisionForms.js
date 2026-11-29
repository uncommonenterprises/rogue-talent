import React, { useState } from 'react';
import { Form as FinalForm } from 'react-final-form';

import { FormattedMessage, useIntl } from '../../util/reactIntl';
import {
  DECLINE_NOTE_MAX,
  FLAG_CATEGORIES,
  FLAG_NOTE_MAX,
  REVIEW_ACTION_DECLINE,
  REVIEW_ACTION_FLAG,
  REVIEW_KIND_CLIENT,
  getDeclineReasons,
  isDeclineNoteRequired,
} from '../../util/reviewTool';

import {
  FieldRadioButton,
  FieldTextInput,
  NamedLink,
  PrimaryButton,
  RtIcon,
  SecondaryButton,
} from '../../components';

import { ReviewActionError } from './ReviewPanel';
import { FlagConfirmModal } from './ReviewActionModals';
import css from './ReviewProfilePage.module.css';

// Stable initial values (a fresh object each render could reset the form).
const STEP_INITIAL_VALUES = { reason: null, note: '' };

const trimmed = value => (typeof value === 'string' ? value.trim() : '');

const BackToProfile = ({ userId, name }) => (
  <NamedLink name="ReviewProfilePage" params={{ userId }} className={css.backLink}>
    <RtIcon name="arrowLeft" />
    <FormattedMessage id="ReviewDecline.back" values={{ name }} />
  </NamedLink>
);

const ReasonLabel = ({ titleId, hintId, hasHint }) => (
  <span className={css.reasonLabel}>
    <b>
      <FormattedMessage id={titleId} />
    </b>
    {hasHint ? (
      <small>
        <FormattedMessage id={hintId} />
      </small>
    ) : null}
  </span>
);

/**
 * The decline page (R03, decision 7): one reason from the approved list, an optional note
 * (required for "Not suitable"), and a live preview of exactly the words the person is told.
 * The server builds the stored text from the reason code itself; the preview uses the same
 * sentences (pinned by the server test against en.json).
 *
 * @component
 * @param {Object} props
 * @param {Object} props.profile - review payload
 * @param {string} props.firstName
 * @param {string} props.fullName
 * @param {Function} props.onAction - ({ action, reason, note }) => Promise
 * @param {Function} props.onDone - called after a successful decline
 * @param {boolean} [props.actionInProgress]
 * @param {Object} [props.actionError]
 * @returns {JSX.Element}
 */
export const ReviewDeclineForm = props => {
  const { profile, firstName, fullName, onAction, onDone, actionInProgress, actionError } = props;
  const intl = useIntl();
  const kind = profile?.kind === REVIEW_KIND_CLIENT ? 'client' : 'model';
  const reasons = getDeclineReasons(profile);
  const messages = intl.messages || {};

  const handleSubmit = values =>
    onAction({
      action: REVIEW_ACTION_DECLINE,
      reason: values.reason,
      note: trimmed(values.note),
    }).then(res => {
      if (res?.meta?.requestStatus === 'fulfilled') {
        onDone();
      }
    });

  return (
    <div className={css.stepPage}>
      <BackToProfile userId={profile.userId} name={firstName} />
      <h1 className={css.plainTitle}>
        <FormattedMessage id="ReviewDecline.pageTitle" values={{ name: fullName }} />
      </h1>
      <p className={css.plainText}>
        <FormattedMessage id="ReviewDecline.intro" values={{ name: firstName }} />
      </p>
      <FinalForm
        onSubmit={handleSubmit}
        initialValues={STEP_INITIAL_VALUES}
        render={({ handleSubmit: submit, values }) => {
          const reason = values.reason;
          const note = trimmed(values.note);
          const needsNote = !!reason && isDeclineNoteRequired(reason);
          const ready = !!reason && (!needsNote || !!note) && note.length <= DECLINE_NOTE_MAX;
          const sentence = reason
            ? intl.formatMessage({ id: `ReviewDecline.sentence.${kind}.${reason}` })
            : null;
          const helpId = !reason
            ? 'ReviewDecline.helpPick'
            : ready
            ? 'ReviewDecline.helpReady'
            : 'ReviewDecline.helpNote';
          return (
            <form className={css.declineGrid} onSubmit={submit}>
              <div className={css.declineForm}>
                <fieldset className={css.reasonList}>
                  <legend className={css.fieldLegend}>
                    <FormattedMessage id="ReviewDecline.reasonLabel" />
                  </legend>
                  {reasons.map(code => {
                    const hintId = `ReviewDecline.reasonHint.${kind}.${code}`;
                    return (
                      <FieldRadioButton
                        key={code}
                        id={`decline-reason-${code}`}
                        name="reason"
                        value={code}
                        className={css.reasonCard}
                        label={
                          <ReasonLabel
                            titleId={`ReviewDecline.reason.${kind}.${code}`}
                            hintId={hintId}
                            hasHint={!!messages[hintId]}
                          />
                        }
                      />
                    );
                  })}
                </fieldset>
                <FieldTextInput
                  id="decline-note"
                  name="note"
                  type="textarea"
                  maxLength={DECLINE_NOTE_MAX}
                  label={intl.formatMessage({
                    id: needsNote ? 'ReviewDecline.noteLabelRequired' : 'ReviewDecline.noteLabel',
                  })}
                  helpText={intl.formatMessage({ id: 'ReviewDecline.noteHint' })}
                />
                <p className={css.charCount} aria-live="polite">
                  <FormattedMessage
                    id="ReviewDecline.noteCount"
                    values={{ count: (values.note || '').length, max: DECLINE_NOTE_MAX }}
                  />
                </p>
              </div>

              <section className={css.declinePreview} aria-labelledby="decline-preview-title">
                <h2 id="decline-preview-title" className={css.secTitle}>
                  <FormattedMessage id="ReviewDecline.previewTitle" values={{ name: firstName }} />
                </h2>
                <div className={css.caseBox}>
                  {sentence ? (
                    <q className={css.caseQuote} data-testid="decline-preview">
                      {note ? `${sentence} ${note}` : sentence}
                    </q>
                  ) : (
                    <span className={css.placeholderText}>
                      <FormattedMessage id="ReviewDecline.previewPlaceholder" />
                    </span>
                  )}
                </div>
                <p className={css.hint}>
                  <FormattedMessage id="ReviewDecline.previewHow" />
                </p>
              </section>

              <div className={css.declineActions}>
                <ReviewActionError error={actionError} />
                <PrimaryButton
                  type="submit"
                  disabled={!ready || actionInProgress}
                  inProgress={actionInProgress}
                >
                  <FormattedMessage
                    id={
                      kind === 'client' ? 'ReviewDecline.submitClient' : 'ReviewDecline.submitModel'
                    }
                  />
                </PrimaryButton>
                <NamedLink
                  name="ReviewProfilePage"
                  params={{ userId: profile.userId }}
                  className={css.secondaryLinkButton}
                >
                  <FormattedMessage id="ReviewDecline.cancel" />
                </NamedLink>
                <p className={css.actionsHint} aria-live="polite">
                  <FormattedMessage id={helpId} values={{ name: firstName }} />
                </p>
              </div>
            </form>
          );
        }}
      />
    </div>
  );
};

/**
 * Flag a safety concern, step 1 (R03, decision 1): a category and a required note for the
 * safety team, then a confirm dialog. Reason list and guidance are DRAFT (solicitor list).
 *
 * @component
 * @param {Object} props - as ReviewDeclineForm, plus onManageDisableScrolling
 * @returns {JSX.Element}
 */
export const ReviewFlagForm = props => {
  const {
    profile,
    firstName,
    fullName,
    onAction,
    onDone,
    actionInProgress,
    actionError,
    onManageDisableScrolling,
  } = props;
  const intl = useIntl();
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <div className={css.stepPage}>
      <BackToProfile userId={profile.userId} name={firstName} />
      <h1 className={css.plainTitle}>
        <FormattedMessage id="ReviewFlag.pageTitle" values={{ name: fullName }} />
      </h1>
      <p className={css.plainText}>
        <FormattedMessage id="ReviewFlag.intro" />{' '}
        <span className={css.draftFlag}>
          <FormattedMessage id="ReviewFlag.draftGuidance" />
        </span>
      </p>
      <div className={css.caseBox}>
        <b>
          <FormattedMessage id="ReviewFlag.whatHappens" />
        </b>
        <ul className={css.dialogList}>
          <li>
            <FormattedMessage id="ReviewFlag.effectHidden" />
          </li>
          <li>
            <FormattedMessage id="ReviewFlag.effectNoEmail" values={{ name: firstName }} />
          </li>
          <li>
            <FormattedMessage id="ReviewFlag.effectAlert" />
          </li>
          <li>
            <FormattedMessage id="ReviewFlag.effectOpen" />
          </li>
        </ul>
        <span>
          <FormattedMessage id="ReviewFlag.dontContact" values={{ name: firstName }} />
        </span>
      </div>
      <FinalForm
        onSubmit={() => setConfirmOpen(true)}
        initialValues={STEP_INITIAL_VALUES}
        render={({ handleSubmit, values }) => {
          const note = trimmed(values.note);
          const ready = !!values.reason && !!note && note.length <= FLAG_NOTE_MAX;
          const helpId = !values.reason
            ? 'ReviewFlag.helpPick'
            : !note
            ? 'ReviewFlag.helpNote'
            : 'ReviewFlag.helpReady';
          const confirm = () =>
            onAction({ action: REVIEW_ACTION_FLAG, reason: values.reason, note }).then(res => {
              setConfirmOpen(false);
              if (res?.meta?.requestStatus === 'fulfilled') {
                onDone();
              }
            });
          return (
            <form className={css.flagForm} onSubmit={handleSubmit}>
              <fieldset className={css.reasonList}>
                <legend className={css.fieldLegend}>
                  <FormattedMessage id="ReviewFlag.categoryLabel" />{' '}
                  <span className={css.draftFlag}>
                    <FormattedMessage id="ReviewFlag.draftList" />
                  </span>
                </legend>
                {FLAG_CATEGORIES.map(code => (
                  <FieldRadioButton
                    key={code}
                    id={`flag-category-${code}`}
                    name="reason"
                    value={code}
                    className={css.reasonCard}
                    label={
                      <ReasonLabel
                        titleId={`ReviewFlag.category.${code}`}
                        hintId={`ReviewFlag.categoryHint.${code}`}
                        hasHint
                      />
                    }
                  />
                ))}
              </fieldset>
              <FieldTextInput
                id="flag-note"
                name="note"
                type="textarea"
                maxLength={FLAG_NOTE_MAX}
                label={intl.formatMessage({ id: 'ReviewFlag.noteLabel' })}
                helpText={intl.formatMessage({ id: 'ReviewFlag.noteHint' }, { name: firstName })}
              />
              <p className={css.charCount} aria-live="polite">
                <FormattedMessage
                  id="ReviewFlag.noteCount"
                  values={{ count: (values.note || '').length, max: FLAG_NOTE_MAX }}
                />
              </p>
              <div className={css.declineActions}>
                <ReviewActionError error={actionError} />
                <SecondaryButton type="submit" disabled={!ready || actionInProgress}>
                  <FormattedMessage id="ReviewFlag.continue" />
                </SecondaryButton>
                <NamedLink
                  name="ReviewProfilePage"
                  params={{ userId: profile.userId }}
                  className={css.secondaryLinkButton}
                >
                  <FormattedMessage id="ReviewFlag.cancel" />
                </NamedLink>
                <p className={css.actionsHint} aria-live="polite">
                  <FormattedMessage id={helpId} />
                </p>
              </div>
              <FlagConfirmModal
                isOpen={confirmOpen}
                onClose={() => setConfirmOpen(false)}
                onManageDisableScrolling={onManageDisableScrolling}
                name={firstName}
                category={values.reason}
                note={note}
                inProgress={actionInProgress}
                onConfirm={confirm}
              />
            </form>
          );
        }}
      />
    </div>
  );
};
