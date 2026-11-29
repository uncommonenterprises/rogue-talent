import React from 'react';

import { FormattedMessage } from '../../util/reactIntl';
import { REVIEW_KIND_MODEL } from '../../util/reviewTool';

import { Modal, PrimaryButton, SecondaryButton } from '../../components';

import css from './ReviewProfilePage.module.css';

const DialogShell = ({ id, isOpen, onClose, onManageDisableScrolling, title, children, foot }) => (
  <Modal
    id={id}
    isOpen={isOpen}
    onClose={onClose}
    onManageDisableScrolling={onManageDisableScrolling}
    usePortal
    contentClassName={css.dialogContent}
  >
    {/* A closed Modal stays in the page (hidden), so only render the dialog while it is open:
        its confirm button must never be reachable otherwise. */}
    {isOpen ? (
      <div className={css.dialog} role="dialog" aria-labelledby={`${id}-title`}>
        <h2 id={`${id}-title`} className={css.dialogTitle}>
          {title}
        </h2>
        <div className={css.dialogBody}>{children}</div>
        <div className={css.dialogFoot}>{foot}</div>
      </div>
    ) : null}
  </Modal>
);

// What approving will actually do, in one line (R03 "Approve, confirm" note).
const approveEffectId = profile => {
  if (profile?.kind === REVIEW_KIND_MODEL) {
    const { identity, bank } = profile?.stripe || {};
    if (identity === 'verified' && bank === 'verified') {
      return 'ReviewApproveModal.modelLive';
    }
    if (identity === 'not-started' && bank === 'not-started') {
      return 'ReviewApproveModal.modelNotStarted';
    }
    return 'ReviewApproveModal.modelPartial';
  }
  return profile?.identity?.status === 'verified'
    ? 'ReviewApproveModal.clientVerified'
    : 'ReviewApproveModal.clientNotVerified';
};

/**
 * Approve, confirm (R03): a short dialog that says what approving will do. Approve is the one
 * cobalt action.
 */
export const ApproveModal = props => {
  const {
    isOpen,
    onClose,
    onManageDisableScrolling,
    profile,
    firstName,
    inProgress,
    onConfirm,
  } = props;
  const isModel = profile?.kind === REVIEW_KIND_MODEL;
  return (
    <DialogShell
      id="ReviewApproveModal"
      isOpen={isOpen}
      onClose={onClose}
      onManageDisableScrolling={onManageDisableScrolling}
      title={<FormattedMessage id="ReviewApproveModal.title" values={{ name: firstName }} />}
      foot={
        <>
          <SecondaryButton type="button" className={css.dialogButton} onClick={onClose}>
            <FormattedMessage id="ReviewApproveModal.cancel" />
          </SecondaryButton>
          <PrimaryButton
            type="button"
            className={css.dialogButton}
            inProgress={inProgress}
            disabled={inProgress}
            onClick={onConfirm}
          >
            <FormattedMessage
              id={isModel ? 'ReviewPanel.approveModel' : 'ReviewPanel.approveClient'}
            />
          </PrimaryButton>
        </>
      }
    >
      <ul className={css.dialogList}>
        <li>
          <FormattedMessage id="ReviewApproveModal.email" values={{ name: firstName }} />
        </li>
        <li>
          <FormattedMessage id={approveEffectId(profile)} />
        </li>
        <li>
          <FormattedMessage id="ReviewApproveModal.recorded" />
        </li>
      </ul>
    </DialogShell>
  );
};

/**
 * Reopen review, confirm (R03, admin only). Its button takes the one cobalt slot in the dialog.
 */
export const ReopenModal = props => {
  const { isOpen, onClose, onManageDisableScrolling, name, inProgress, onConfirm } = props;
  return (
    <DialogShell
      id="ReviewReopenModal"
      isOpen={isOpen}
      onClose={onClose}
      onManageDisableScrolling={onManageDisableScrolling}
      title={<FormattedMessage id="ReviewReopenModal.title" values={{ name }} />}
      foot={
        <>
          <SecondaryButton type="button" className={css.dialogButton} onClick={onClose}>
            <FormattedMessage id="ReviewApproveModal.cancel" />
          </SecondaryButton>
          <PrimaryButton
            type="button"
            className={css.dialogButton}
            inProgress={inProgress}
            disabled={inProgress}
            onClick={onConfirm}
          >
            <FormattedMessage id="ReviewReopenModal.confirm" />
          </PrimaryButton>
        </>
      }
    >
      <ul className={css.dialogList}>
        <li>
          <FormattedMessage id="ReviewReopenModal.hidden" />
        </li>
        <li>
          <FormattedMessage id="ReviewReopenModal.queue" />
        </li>
        <li>
          <FormattedMessage id="ReviewReopenModal.noEmail" />
        </li>
      </ul>
    </DialogShell>
  );
};

/**
 * Flag a safety concern, step 2: confirm (R03). Restates the four effects because flagging acts
 * at once and sends an alert. Neither cobalt nor red: both buttons are ink-keyline secondary.
 */
export const FlagConfirmModal = props => {
  const {
    isOpen,
    onClose,
    onManageDisableScrolling,
    name,
    category,
    note,
    inProgress,
    onConfirm,
  } = props;
  return (
    <DialogShell
      id="ReviewFlagModal"
      isOpen={isOpen}
      onClose={onClose}
      onManageDisableScrolling={onManageDisableScrolling}
      title={<FormattedMessage id="ReviewFlag.confirmTitle" values={{ name }} />}
      foot={
        <>
          <SecondaryButton type="button" className={css.dialogButton} onClick={onClose}>
            <FormattedMessage id="ReviewFlag.goBack" />
          </SecondaryButton>
          <SecondaryButton
            type="button"
            className={css.dialogButton}
            inProgress={inProgress}
            disabled={inProgress}
            onClick={onConfirm}
          >
            <FormattedMessage id="ReviewFlag.confirm" />
          </SecondaryButton>
        </>
      }
    >
      <div className={css.caseBox}>
        {category ? (
          <span>
            <FormattedMessage
              id="ReviewFlag.confirmReason"
              values={{ reason: <FormattedMessage id={`ReviewFlag.category.${category}`} /> }}
            />
          </span>
        ) : null}
        {note ? <q className={css.caseQuote}>{note}</q> : null}
      </div>
      <ul className={css.dialogList}>
        <li>
          <FormattedMessage id="ReviewFlag.confirmHidden" />
        </li>
        <li>
          <FormattedMessage id="ReviewFlag.confirmNoEmail" />
        </li>
        <li>
          <FormattedMessage id="ReviewFlag.confirmAlert" />
        </li>
        <li>
          <FormattedMessage id="ReviewFlag.confirmOpen" />
        </li>
      </ul>
    </DialogShell>
  );
};
