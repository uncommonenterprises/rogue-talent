// R08 stage 2b (board decision B13(1)-(2)): after a safety lead's "Decline - no email" the
// decline is final. Nothing here touches any marketplace; users are plain objects.

jest.mock('../log', () => ({ error: jest.fn(), info: jest.fn(), warn: jest.fn() }));

const { isReviewDeclineFinal, REVIEW_DECLINE_FINAL_METADATA_KEY } = require('./reviewDecision');
const { decideDecisionEmail } = require('./decisionEmails');
const { getEmailState } = require('./reviewQueue');
const { buildReopenUpdate } = require('./reviewActions');

const user = (metadata = {}) => ({
  id: { uuid: 'u-1' },
  type: 'user',
  attributes: {
    state: 'active',
    banned: false,
    deleted: false,
    email: 'person@example.com',
    profile: { publicData: { userType: 'model' }, privateData: {}, metadata },
  },
});

describe('isReviewDeclineFinal', () => {
  it('fails closed: any value except missing, null, false or "false" counts', () => {
    expect(REVIEW_DECLINE_FINAL_METADATA_KEY).toBe('reviewDeclineFinal');
    expect(isReviewDeclineFinal(user({}))).toBe(false);
    expect(isReviewDeclineFinal(user({ reviewDeclineFinal: null }))).toBe(false);
    expect(isReviewDeclineFinal(user({ reviewDeclineFinal: false }))).toBe(false);
    expect(isReviewDeclineFinal(user({ reviewDeclineFinal: 'false' }))).toBe(false);
    expect(isReviewDeclineFinal(user({ reviewDeclineFinal: true }))).toBe(true);
    expect(isReviewDeclineFinal(user({ reviewDeclineFinal: 'true' }))).toBe(true);
    expect(isReviewDeclineFinal(user({ reviewDeclineFinal: 1 }))).toBe(true);
  });
});

describe('no-email path: the decision-email job never emails a final decline', () => {
  it('even when the emailed stamp is missing (the close pre-stamps it; this is the second line)', () => {
    expect(
      decideDecisionEmail(user({ reviewDecision: 'declined', reviewDeclineFinal: true }))
    ).toEqual({ send: false, reason: 'no-email-by-design' });
  });

  it('an ordinary decline is still emailed', () => {
    expect(decideDecisionEmail(user({ reviewDecision: 'declined' }))).toEqual({
      send: true,
      decision: 'declined',
    });
  });
});

describe('"Recently decided" email column', () => {
  it('shows "none" for a final decline, even though the stamp says declined', () => {
    expect(
      getEmailState(
        user({
          reviewDecision: 'declined',
          reviewDecisionEmailed: 'declined',
          reviewDeclineFinal: true,
        }),
        'declined'
      )
    ).toBe('none');
    expect(
      getEmailState(
        user({ reviewDecision: 'declined', reviewDecisionEmailed: 'declined' }),
        'declined'
      )
    ).toBe('sent');
  });
});

describe('admin reopen', () => {
  it('clears the final marker (the admin is sending them back to the queue)', () => {
    const update = buildReopenUpdate({
      user: user({ reviewDecision: 'declined', reviewDeclineFinal: true }),
      reviewerId: 'admin-1',
      nowIso: '2026-12-01T10:00:00.000Z',
    });
    expect(update.metadata.reviewDeclineFinal).toBeNull();
    expect(update.metadata.reviewDecision).toBeNull();
  });
});
