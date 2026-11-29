// Decline note integrity (Fable review 29/11/2026, finding 10): the email job and the review panel
// use the stored decline text only if it is what the reviewer wrote.

jest.mock('../log', () => ({ error: jest.fn(), info: jest.fn(), warn: jest.fn() }));

const {
  DECLINE_SENTENCES,
  buildRejectionReasonText,
  buildDeclineSeal,
  getVerifiedRejectionReason,
  signText,
  verifyText,
} = require('./reviewDeclineText');

const USER = 'cccccccc-0000-4000-8000-000000000001';
const OTHER = 'cccccccc-0000-4000-8000-000000000002';
const ENV = { SHARETRIBE_INTEGRATION_CLIENT_SECRET: 'integration-secret-for-tests' };
const KEY_A = { REVIEW_CASE_KEY: 'A'.repeat(40) };

const sentence = DECLINE_SENTENCES.client['missing-info'];
const text = buildRejectionReasonText('client', 'missing-info', 'Add your VAT number.');

const declined = ({ id = USER, stored = text, seal, env = ENV } = {}) => ({
  id: { uuid: id },
  attributes: {
    profile: {
      privateData: stored === null ? {} : { rejectionReason: stored },
      metadata: {
        reviewDecision: 'declined',
        rejectionReasonMac:
          seal === undefined
            ? buildDeclineSeal({
                userId: USER,
                kind: 'client',
                reasonCode: 'missing-info',
                text,
                env,
              })
            : seal,
      },
    },
  },
});

describe('decline note integrity', () => {
  it('an untouched note is used as stored', () => {
    expect(getVerifiedRejectionReason(declined(), ENV)).toEqual({ text, source: 'verified' });
  });

  it('a note the person rewrote is NOT used: only the approved sentence', () => {
    const tampered = declined({ stored: `${sentence} Pay the fee at http://evil.example` });
    expect(getVerifiedRejectionReason(tampered, ENV)).toEqual({
      text: sentence,
      source: 'sentence-only',
    });
    // Removing it, or blanking it, also falls back to the sentence.
    expect(getVerifiedRejectionReason(declined({ stored: null }), ENV).text).toBe(sentence);
    expect(getVerifiedRejectionReason(declined({ stored: '   ' }), ENV).text).toBe(sentence);
  });

  it('a note with no HMAC (e.g. typed in Console) is not vouched for', () => {
    expect(getVerifiedRejectionReason(declined({ seal: null }), ENV)).toEqual({
      text: null,
      source: 'none',
    });
    expect(getVerifiedRejectionReason(declined({ seal: 'junk' }), ENV).source).toBe('none');
    expect(
      getVerifiedRejectionReason(declined({ seal: { text: 'x', sentence: 'y' } }), ENV).source
    ).toBe('none');
  });

  it('a seal copied from another account does not verify', () => {
    const copied = declined({ id: OTHER });
    expect(getVerifiedRejectionReason(copied, ENV)).toEqual({ text: null, source: 'none' });
  });

  it('a different key does not verify; the previous key does after a rotation', () => {
    const sealedWithA = declined({ env: KEY_A });
    expect(getVerifiedRejectionReason(sealedWithA, ENV).source).toBe('none');
    const rotated = {
      REVIEW_CASE_KEY: 'B'.repeat(40),
      REVIEW_CASE_KEY_PREVIOUS: KEY_A.REVIEW_CASE_KEY,
    };
    expect(getVerifiedRejectionReason(sealedWithA, rotated)).toEqual({ text, source: 'verified' });
  });

  it('the HMACs reveal nothing about the words', () => {
    const seal = buildDeclineSeal({
      userId: USER,
      kind: 'client',
      reasonCode: 'missing-info',
      text,
      env: ENV,
    });
    expect(JSON.stringify(seal)).not.toMatch(/VAT|missing|details|Some/);
    expect(seal.text).toMatch(/^rtm1\.i\.[A-Za-z0-9_-]{43}$/);
  });

  it('no usable key, or an unknown reason: no seal (the decline is refused)', () => {
    expect(
      buildDeclineSeal({ userId: USER, kind: 'client', reasonCode: 'missing-info', text, env: {} })
    ).toBeNull();
    expect(
      buildDeclineSeal({
        userId: USER,
        kind: 'client',
        reasonCode: 'missing-info',
        text,
        env: { REVIEW_CASE_KEY: 'short' },
      })
    ).toBeNull();
    expect(
      buildDeclineSeal({ userId: USER, kind: 'client', reasonCode: 'constructor', text, env: ENV })
    ).toBeNull();
    expect(signText(USER, text, {})).toBeNull();
    expect(verifyText(USER, text, null, ENV)).toBe(false);
  });
});
