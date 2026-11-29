// Review tool stage 2: the sealed safety-case record. Nothing readable may reach public metadata.

jest.mock('../log', () => ({ error: jest.fn(), info: jest.fn(), warn: jest.fn() }));

const log = require('../log');
const {
  CASE_METADATA_KEY,
  MIN_KEY_LENGTH,
  getCaseKeyStatus,
  isCaseStoreConfigured,
  sealCase,
  openCase,
  buildOpenCaseRecord,
  readCase,
} = require('./reviewCaseStore');

const USER = '6ae757c1-0000-4000-8000-000000000001';
const OTHER = '6ae757c1-0000-4000-8000-000000000002';
const ENV = { SHARETRIBE_INTEGRATION_CLIENT_SECRET: 'integration-secret-for-tests' };
const DEDICATED = { ...ENV, REVIEW_CASE_KEY: 'a-long-random-dedicated-key-for-tests' };

const record = buildOpenCaseRecord({
  userId: USER,
  userType: 'model',
  category: 'under-18',
  note: 'Looks about 15 in photo 2.',
  flaggedBy: 'reviewer-1',
  flaggedAt: '2026-11-29T10:00:00.000Z',
  decisionBefore: null,
  newId: () => 'case-1',
});

describe('reviewCaseStore', () => {
  it('builds the R08 case fields with an open status', () => {
    expect(record).toEqual({
      caseId: 'case-1',
      userId: USER,
      userType: 'model',
      status: 'open',
      category: 'under-18',
      note: 'Looks about 15 in photo 2.',
      flaggedBy: 'reviewer-1',
      flaggedAt: '2026-11-29T10:00:00.000Z',
      decisionBefore: null,
      alertSentAt: null,
      entries: [],
      outcome: null,
      closedBy: null,
      closedAt: null,
    });
  });

  it('seals to an opaque string that reveals none of the details, and opens again', () => {
    const sealed = sealCase(record, USER, ENV);
    expect(typeof sealed).toBe('string');
    expect(sealed).not.toMatch(/under-18|Looks about|reviewer-1|case-1|2026-11-29|model/);
    expect(openCase(sealed, USER, ENV)).toEqual(record);
  });

  it('uses the dedicated key when set, and a record sealed with it needs that key', () => {
    const sealed = sealCase(record, USER, DEDICATED);
    expect(sealed.split('.')[1]).toBe('k');
    expect(openCase(sealed, USER, DEDICATED)).toEqual(record);
    expect(openCase(sealed, USER, ENV)).toBeNull();
    // Older records sealed with the derived key still open once the dedicated key is added.
    const derived = sealCase(record, USER, ENV);
    expect(derived.split('.')[1]).toBe('i');
    expect(openCase(derived, USER, DEDICATED)).toEqual(record);
  });

  it('will not open for another user (cannot be copied between accounts)', () => {
    expect(openCase(sealCase(record, USER, ENV), OTHER, ENV)).toBeNull();
  });

  it('will not open if altered, or if the key changed', () => {
    const sealed = sealCase(record, USER, ENV);
    const parts = sealed.split('.');
    const flipped = parts[4][0] === 'A' ? 'B' : 'A';
    parts[4] = flipped + parts[4].slice(1);
    expect(openCase(parts.join('.'), USER, ENV)).toBeNull();
    expect(
      openCase(sealed, USER, { SHARETRIBE_INTEGRATION_CLIENT_SECRET: 'rotated-secret' })
    ).toBeNull();
    expect(openCase('not-a-record', USER, ENV)).toBeNull();
    expect(openCase(null, USER, ENV)).toBeNull();
  });

  it('is not configured, and refuses to seal, without any secret', () => {
    expect(isCaseStoreConfigured({})).toBe(false);
    expect(isCaseStoreConfigured(ENV)).toBe(true);
    expect(() => sealCase(record, USER, {})).toThrow();
  });

  describe('key rules (finding 8)', () => {
    const KEY_A = 'A'.repeat(MIN_KEY_LENGTH);
    const KEY_B = 'B'.repeat(MIN_KEY_LENGTH + 10);

    it('refuses a dedicated key under 32 characters: nothing seals or opens with it', () => {
      expect(MIN_KEY_LENGTH).toBe(32);
      const short = { ...ENV, REVIEW_CASE_KEY: 'x'.repeat(31) };
      expect(getCaseKeyStatus(short)).toBe('too-short');
      // Fail closed: NOT silently falling back to the derived key either.
      expect(isCaseStoreConfigured(short)).toBe(false);
      expect(() => sealCase(record, USER, short)).toThrow();
      const sealedWithShort = sealCase(record, USER, { REVIEW_CASE_KEY: 'x'.repeat(32) });
      expect(openCase(sealedWithShort, USER, { REVIEW_CASE_KEY: 'x'.repeat(31) })).toBeNull();
      expect(log.warn).toHaveBeenCalledWith(expect.any(String), 'review-case-key-too-short');
    });

    it('accepts exactly 32 characters', () => {
      expect(getCaseKeyStatus({ REVIEW_CASE_KEY: KEY_A })).toBe('dedicated');
      expect(isCaseStoreConfigured({ REVIEW_CASE_KEY: KEY_A })).toBe(true);
    });

    it('REVIEW_CASE_KEY_PREVIOUS opens records sealed before a rotation; new ones use the new key', () => {
      const before = sealCase(record, USER, { REVIEW_CASE_KEY: KEY_A });
      const rotated = { REVIEW_CASE_KEY: KEY_B, REVIEW_CASE_KEY_PREVIOUS: KEY_A };
      expect(openCase(before, USER, rotated)).toEqual(record);
      const after = sealCase(record, USER, rotated);
      expect(openCase(after, USER, { REVIEW_CASE_KEY: KEY_B })).toEqual(record);
      expect(openCase(after, USER, { REVIEW_CASE_KEY: KEY_A })).toBeNull();
      // Without the previous key, the old record no longer opens.
      expect(openCase(before, USER, { REVIEW_CASE_KEY: KEY_B })).toBeNull();
      // A too-short previous key is ignored too.
      expect(
        openCase(before, USER, { REVIEW_CASE_KEY: KEY_B, REVIEW_CASE_KEY_PREVIOUS: 'short' })
      ).toBeNull();
    });

    it('keeps the derived fallback for test, with a warning (once)', () => {
      log.warn.mockClear();
      expect(getCaseKeyStatus(ENV)).toBe('derived');
      expect(isCaseStoreConfigured(ENV)).toBe(true);
      sealCase(record, USER, ENV);
      const fallbackWarnings = log.warn.mock.calls.filter(c => c[1] === 'review-case-key-fallback');
      expect(fallbackWarnings.length).toBeLessThanOrEqual(1);
      expect(getCaseKeyStatus({})).toBe('none');
    });
  });

  it('readCase reports no case, an open case, and an unreadable case', () => {
    const userWith = metadata => ({ id: { uuid: USER }, attributes: { profile: { metadata } } });
    expect(readCase(userWith({}), ENV)).toEqual({ readable: true, record: null });
    expect(readCase(userWith({ [CASE_METADATA_KEY]: sealCase(record, USER, ENV) }), ENV)).toEqual({
      readable: true,
      record,
    });
    expect(readCase(userWith({ [CASE_METADATA_KEY]: 'rtc1.i.x.y.z' }), ENV)).toEqual({
      readable: false,
      record: null,
    });
  });
});
