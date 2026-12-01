import {
  COMPANY_CHECKLIST,
  MODEL_CHECKLIST,
  SOLE_TRADER_CHECKLIST,
  QUEUE_TAB_ALL,
  QUEUE_TAB_CLIENTS,
  QUEUE_TAB_DECIDED,
  QUEUE_TAB_MODELS,
  filterQueueItems,
  formatUkDate,
  getChecklistIds,
  getCompaniesHouseSearchUrl,
  getLongestWaitDays,
  getStatusChipStyle,
  getTimeAgo,
  getUserFieldOptionLabel,
  hasReviewerRole,
  isReviewBusyError,
  isReviewNoAccessError,
  toReviewError,
  DECLINE_NOTE_MAX,
  DECLINE_REASONS,
  FLAG_CATEGORIES,
  FLAG_NOTE_MAX,
  formatUkDateTime,
  getDeclineReasons,
  getReviewActionState,
  getCloseOutcomes,
  isReviewIdentityVerified,
  isDeclineNoteRequired,
} from './reviewTool';
import reviewContract from './reviewTool.contract.json';
import enMessages from '../translations/en.json';

describe('reviewTool', () => {
  it('formats dates as DD/MM/YYYY in UK time', () => {
    expect(formatUkDate('2026-11-02T12:00:00Z')).toBe('02/11/2026');
    // 23:30 UTC on 30/06 is 00:30 on 01/07 in BST
    expect(formatUkDate('2026-06-30T23:30:00Z')).toBe('01/07/2026');
    expect(formatUkDate(null)).toBeNull();
    expect(formatUkDate('nonsense')).toBeNull();
  });

  it('describes how long ago', () => {
    const now = new Date('2026-11-04T15:00:00Z');
    expect(getTimeAgo('2026-11-04T14:30:00Z', now)).toEqual({ unit: 'justNow', count: 0 });
    expect(getTimeAgo('2026-11-04T12:00:00Z', now)).toEqual({ unit: 'hours', count: 3 });
    expect(getTimeAgo('2026-10-30T12:00:00Z', now)).toEqual({ unit: 'days', count: 5 });
    expect(getTimeAgo(undefined, now)).toBeNull();
  });

  it('gives the longest wait in days', () => {
    const now = new Date('2026-11-04T15:00:00Z');
    expect(
      getLongestWaitDays(
        [{ submittedAt: '2026-11-03T15:00:00Z' }, { submittedAt: '2026-10-30T15:00:00Z' }],
        now
      )
    ).toBe(5);
    expect(getLongestWaitDays([], now)).toBeNull();
  });

  it('picks the checklist for models, companies and sole traders', () => {
    expect(getChecklistIds({ kind: 'model' })).toBe(MODEL_CHECKLIST);
    expect(getChecklistIds({ kind: 'client', business: { businessType: 'limited_company' } })).toBe(
      COMPANY_CHECKLIST
    );
    expect(getChecklistIds({ kind: 'client', business: { businessType: 'sole_trader' } })).toBe(
      SOLE_TRADER_CHECKLIST
    );
    expect(MODEL_CHECKLIST).toHaveLength(5);
    // PC-19: both client lists end with the profile photo check.
    [COMPANY_CHECKLIST, SOLE_TRADER_CHECKLIST].forEach(list => {
      expect(list).toHaveLength(6);
      expect(list[5]).toBe('profilePhotoAppropriate');
    });
    expect(MODEL_CHECKLIST).toContain('noNudity');
  });

  it('filters queue rows by tab; Recently decided rows come separately', () => {
    const items = [{ type: 'model' }, { type: 'client' }, { type: 'model' }];
    expect(filterQueueItems(items, QUEUE_TAB_ALL)).toHaveLength(3);
    expect(filterQueueItems(items, QUEUE_TAB_MODELS)).toHaveLength(2);
    expect(filterQueueItems(items, QUEUE_TAB_CLIENTS)).toHaveLength(1);
    expect(filterQueueItems(items, QUEUE_TAB_DECIDED)).toEqual([]);
    expect(filterQueueItems(null, QUEUE_TAB_ALL)).toEqual([]);
  });

  it('builds the Companies House search link', () => {
    expect(getCompaniesHouseSearchUrl(' 01234567 ')).toBe(
      'https://find-and-update.company-information.service.gov.uk/search/companies?q=01234567'
    );
    expect(getCompaniesHouseSearchUrl('SC 12&3')).toBe(
      'https://find-and-update.company-information.service.gov.uk/search/companies?q=SC%2012%263'
    );
    expect(getCompaniesHouseSearchUrl('')).toBeNull();
  });

  it('maps status words to the rt-status chip styles (no new colours)', () => {
    expect(getStatusChipStyle('verified')).toBe('accepted');
    expect(getStatusChipStyle('in-progress')).toBe('requested');
    expect(getStatusChipStyle('not-started')).toBe('cancelled');
    expect(getStatusChipStyle('unknown')).toBe('cancelled');
  });

  it('recognises the no-access and busy responses', () => {
    const noAccess = toReviewError(Object.assign(new Error(), { error: 'not-found', status: 404 }));
    expect(noAccess).toEqual({ error: 'not-found', status: 404 });
    expect(isReviewNoAccessError(noAccess)).toBe(true);
    expect(isReviewBusyError(noAccess)).toBe(false);
    const busy = toReviewError({ error: 'busy', status: 503 });
    expect(isReviewBusyError(busy)).toBe(true);
    expect(isReviewNoAccessError(busy)).toBe(false);
    expect(toReviewError(new Error('network'))).toEqual({ error: null, status: null });
  });

  it('reads the reviewer role from metadata only', () => {
    const user = (profile = {}) => ({ attributes: { profile } });
    expect(hasReviewerRole(user({ metadata: { roles: ['reviewer'] } }))).toBe(true);
    expect(hasReviewerRole(user({ publicData: { roles: ['reviewer'] } }))).toBe(false);
    expect(hasReviewerRole(null)).toBe(false);
  });

  it('labels an enum user field option from config', () => {
    const config = {
      user: {
        userFields: [{ key: 'industry', enumOptions: [{ option: 'film-tv', label: 'Film/TV' }] }],
      },
    };
    expect(getUserFieldOptionLabel(config, 'industry', 'film-tv')).toBe('Film/TV');
    expect(getUserFieldOptionLabel(config, 'industry', 'unknown')).toBe('unknown');
    expect(getUserFieldOptionLabel(config, 'industry', null)).toBeNull();
  });
});

// ================ Stage 2 ================ //

describe('reviewTool stage 2', () => {
  it('checklists, reasons and limits are the ones in the shared contract (the server pins the same)', () => {
    expect(MODEL_CHECKLIST).toEqual(reviewContract.checklists.model);
    expect(COMPANY_CHECKLIST).toEqual(reviewContract.checklists.company);
    expect(SOLE_TRADER_CHECKLIST).toEqual(reviewContract.checklists.soleTrader);
    expect(DECLINE_REASONS).toEqual(reviewContract.declineReasons);
    expect(FLAG_CATEGORIES).toEqual(['under-18', 'stolen-photos', 'coercion', 'other']);
    expect(DECLINE_NOTE_MAX).toBe(300);
    expect(FLAG_NOTE_MAX).toBe(500);
  });

  it('every reason, category and checklist item has its words in en.json', () => {
    ['model', 'client'].forEach(kind =>
      DECLINE_REASONS[kind].forEach(code => {
        expect(typeof enMessages[`ReviewDecline.reason.${kind}.${code}`]).toBe('string');
        expect(typeof enMessages[`ReviewDecline.sentence.${kind}.${code}`]).toBe('string');
      })
    );
    FLAG_CATEGORIES.forEach(code =>
      expect(typeof enMessages[`ReviewFlag.category.${code}`]).toBe('string')
    );
    [...MODEL_CHECKLIST, ...COMPANY_CHECKLIST, ...SOLE_TRADER_CHECKLIST].forEach(id =>
      expect(typeof enMessages[`ReviewPanel.check.${id}`]).toBe('string')
    );
  });

  it('picks the decline reasons by kind; only "not suitable" needs a note', () => {
    expect(getDeclineReasons({ kind: 'model' })).toEqual(DECLINE_REASONS.model);
    expect(getDeclineReasons({ kind: 'client' })).toEqual(DECLINE_REASONS.client);
    expect(isDeclineNoteRequired('not-suitable')).toBe(true);
    expect(isDeclineNoteRequired('missing-info')).toBe(false);
  });

  it('decides which actions to show', () => {
    const waiting = { status: { decision: null, waiting: true }, review: { held: false } };
    expect(getReviewActionState(waiting)).toEqual({
      waiting: true,
      held: false,
      decision: null,
      canApproveOrDecline: true,
      canFlag: true,
      canReopen: false,
      canCloseCase: false,
    });
    const held = { status: { decision: null, waiting: true }, review: { held: true } };
    expect(getReviewActionState(held)).toMatchObject({
      waiting: false,
      canApproveOrDecline: false,
      canFlag: false,
      canReopen: false,
    });
    const approved = {
      status: { decision: 'approved', waiting: false },
      viewer: { isAdmin: false },
    };
    expect(getReviewActionState(approved)).toMatchObject({ canFlag: true, canReopen: false });
    expect(getReviewActionState({ ...approved, viewer: { isAdmin: true } }).canReopen).toBe(true);
    const declined = {
      status: { decision: 'declined', waiting: false },
      viewer: { isAdmin: true },
    };
    expect(getReviewActionState(declined)).toMatchObject({ canFlag: false, canReopen: true });
  });

  it('stage 2b: only safety leads may decide a case, and only one the server could read', () => {
    const held = (viewer, readable = true) => ({
      status: { decision: null, waiting: true },
      review: { held: true, hold: { readable } },
      viewer,
    });
    expect(getReviewActionState(held({ isSafetyLead: true })).canCloseCase).toBe(true);
    expect(getReviewActionState(held({ isSafetyLead: false })).canCloseCase).toBe(false);
    expect(getReviewActionState(held({ isAdmin: true })).canCloseCase).toBe(false);
    expect(getReviewActionState(held({ isSafetyLead: true }, false)).canCloseCase).toBe(false);
  });

  it('stage 2b (B13(1)): the emailed decline is offered only for stolen photos', () => {
    expect(getCloseOutcomes('stolen-photos')).toEqual([
      'clear',
      'decline-no-email',
      'decline-email',
    ]);
    ['under-18', 'coercion', 'other', null].forEach(category => {
      expect(getCloseOutcomes(category)).toEqual(['clear', 'decline-no-email']);
    });
    expect(reviewContract.emailDeclineCategories).toEqual(['stolen-photos']);
  });

  it('stage 2b (B13(5)): only a Verified client may be cleared without a note', () => {
    // Models never: Stripe Connect "verified" does not prove age (CEO 01/12/2026).
    expect(isReviewIdentityVerified({ kind: 'model', stripe: { identity: 'verified' } })).toBe(
      false
    );
    expect(isReviewIdentityVerified({ kind: 'model', stripe: { identity: 'unknown' } })).toBe(
      false
    );
    expect(isReviewIdentityVerified({ kind: 'client', identity: { status: 'verified' } })).toBe(
      true
    );
    expect(
      isReviewIdentityVerified({
        kind: 'client',
        identity: { status: 'verified', ageCheckFailed: true },
      })
    ).toBe(false);
  });

  it('formats a date and time in UK time', () => {
    expect(formatUkDateTime('2026-11-04T14:12:00.000Z')).toBe('04/11/2026, 14:12');
    expect(formatUkDateTime('2026-07-04T14:12:00.000Z')).toBe('04/07/2026, 15:12');
    expect(formatUkDateTime(null)).toBeNull();
  });
});
