// Review tool stage 2: the neutral review hold everywhere it matters (gates, decision email),
// the queue's own "entered the queue" stamp, "Recently decided", the review page facts and the
// safety@ alert for a flag.

jest.mock('../log', () => ({ error: jest.fn(), info: jest.fn(), warn: jest.fn() }));
jest.mock('./mailer', () => ({ sendMail: jest.fn(), isConfigured: () => true }));

const { getReviewDecision, isReviewHeld, isUserGateAPassed } = require('./reviewDecision');
const { decideDecisionEmail } = require('./decisionEmails');
const {
  getValidQueuedAt,
  getModelSubmittedAt,
  buildRecentlyDecided,
  getEmailState,
  runQueueStampSweep,
  resolveUserNames,
  isResubmission,
  bestKnownQueuedAt,
} = require('./reviewQueue');
const { buildReviewFacts } = require('./reviewProfile');
const { buildDeclineSeal } = require('./reviewDeclineText');
const { sealCase, buildOpenCaseRecord } = require('./reviewCaseStore');
const { sendSafeguardingAlert } = require('./safeguardingAlert');
const { sendMail } = require('./mailer');

const ENV = { SHARETRIBE_INTEGRATION_CLIENT_SECRET: 'integration-secret-for-tests' };
const NOW = new Date('2026-11-29T12:00:00.000Z');

const user = (id, metadata = {}, extra = {}) => ({
  id: { uuid: id },
  type: 'user',
  attributes: {
    state: 'active',
    banned: false,
    deleted: false,
    email: `${id}@example.com`,
    createdAt: new Date('2026-11-01T09:00:00Z'),
    profile: {
      firstName: 'Sam',
      lastName: 'Okafor',
      publicData: { userType: 'client' },
      privateData: {},
      metadata,
      ...extra,
    },
  },
});

describe('the review hold (a flag) blocks everything that reads the decision', () => {
  const held = user('u1', { reviewHold: true, reviewDecision: 'approved' });

  it('counts as no decision, so Gate A fails even if Console says approved', () => {
    expect(isReviewHeld(held)).toBe(true);
    expect(getReviewDecision(held)).toBeNull();
    expect(isUserGateAPassed(held, { flowEnabled: true })).toBe(false);
    // Finding 15: a hand-typed "true" string now fails closed (held).
    expect(isReviewHeld(user('u2', { reviewHold: 'true' }))).toBe(true);
  });

  it('the decision-email job cannot email a flagged person', () => {
    expect(decideDecisionEmail(held)).toEqual({ send: false, reason: 'no-decision' });
    expect(decideDecisionEmail(user('u3', { reviewDecision: 'approved' }))).toEqual({
      send: true,
      decision: 'approved',
    });
  });
});

describe('reviewQueuedAt', () => {
  it('is used only when it belongs to the current wait', () => {
    expect(getValidQueuedAt(user('a', { reviewQueuedAt: '2026-11-20T10:00:00Z' }))).toBe(
      '2026-11-20T10:00:00.000Z'
    );
    expect(
      getValidQueuedAt(
        user('a', { reviewQueuedAt: '2026-11-01T10:00:00Z', reviewedAt: '2026-11-10T10:00:00Z' })
      )
    ).toBeNull();
    expect(getValidQueuedAt(user('a', {}))).toBeNull();
  });

  it('a stale stamp falls back to the listing dates', () => {
    const listing = {
      attributes: { createdAt: new Date('2026-11-05T09:00:00Z'), privateData: {} },
    };
    const stale = user('a', {
      reviewQueuedAt: '2026-11-01T10:00:00Z',
      reviewedAt: '2026-11-10T10:00:00Z',
    });
    expect(getModelSubmittedAt(listing, stale)).toEqual({
      submittedAt: '2026-11-05T09:00:00.000Z',
      submittedAtSource: 'listingCreatedAt',
    });
  });

  it('the cron sweep stamps only waiting people without a current stamp, one key only', async () => {
    const waitingNoStamp = user(
      'c1',
      {},
      {
        privateData: { businessDetailsSubmittedAt: '2026-11-28T10:00:00Z' },
      }
    );
    const waitingStamped = user(
      'c2',
      { reviewQueuedAt: '2026-11-28T11:00:00Z' },
      {
        privateData: { businessDetailsSubmittedAt: '2026-11-28T10:00:00Z' },
      }
    );
    const decided = user(
      'c3',
      { reviewDecision: 'approved' },
      {
        privateData: { businessDetailsSubmittedAt: '2026-11-28T10:00:00Z' },
      }
    );
    const updateProfile = jest.fn(() => Promise.resolve({}));
    const sdk = {
      listings: {
        query: jest.fn(() => Promise.resolve({ data: { data: [], included: [], meta: {} } })),
      },
      users: {
        query: jest.fn(() =>
          Promise.resolve({ data: { data: [waitingNoStamp, waitingStamped, decided], meta: {} } })
        ),
        updateProfile,
      },
    };
    const summary = await runQueueStampSweep({
      integrationSdk: sdk,
      now: () => NOW,
      flowEnabled: true,
    });
    expect(summary).toEqual({ configured: true, waiting: 2, stamped: 1, failed: 0 });
    expect(updateProfile).toHaveBeenCalledTimes(1);
    // Finding 5: the best-known submitted date, not the time of the sweep.
    expect(updateProfile).toHaveBeenCalledWith({
      id: 'c1',
      metadata: { reviewQueuedAt: '2026-11-28T10:00:00.000Z' },
    });
  });

  describe('bestKnownQueuedAt (finding 5)', () => {
    const nowMs = NOW.getTime();
    const client = (privateData = {}, metadata = {}) =>
      user('c9', metadata, { privateData: { ...privateData } });

    it('someone waiting 24 days keeps their submitted date (the Felix case), not "now"', () => {
      expect(
        bestKnownQueuedAt({
          user: client({ businessDetailsSubmittedAt: '2026-11-05T18:18:09Z' }),
          nowMs,
        })
      ).toBe('2026-11-05T18:18:09.000Z');
    });

    it('models use accuracyConfirmedAt, then the listing createdAt', () => {
      const model = user('m9', {}, { publicData: { userType: 'model' } });
      const listing = (privateData = {}) => ({
        attributes: { createdAt: new Date('2026-11-02T08:00:00Z'), privateData },
      });
      expect(
        bestKnownQueuedAt({
          user: model,
          listing: listing({ accuracyConfirmedAt: '2026-11-03T10:00:00Z' }),
          nowMs,
        })
      ).toBe('2026-11-03T10:00:00.000Z');
      expect(bestKnownQueuedAt({ user: model, listing: listing(), nowMs })).toBe(
        '2026-11-02T08:00:00.000Z'
      );
    });

    it('is clamped between the account createdAt and now', () => {
      // user() accounts are created 2026-11-01T09:00Z.
      expect(
        bestKnownQueuedAt({
          user: client({ businessDetailsSubmittedAt: '2020-01-01T00:00:00Z' }),
          nowMs,
        })
      ).toBe('2026-11-01T09:00:00.000Z');
      expect(
        bestKnownQueuedAt({
          user: client({ businessDetailsSubmittedAt: '2030-01-01T00:00:00Z' }),
          nowMs,
        })
      ).toBe(NOW.toISOString());
      // No usable date at all: the account createdAt.
      expect(bestKnownQueuedAt({ user: client({}), nowMs })).toBe('2026-11-01T09:00:00.000Z');
    });

    it('uses now only when the best-known date is older than their last review action', () => {
      expect(
        bestKnownQueuedAt({
          user: client(
            { businessDetailsSubmittedAt: '2026-11-05T10:00:00Z' },
            { reviewedAt: '2026-11-20T10:00:00Z' }
          ),
          nowMs,
        })
      ).toBe(NOW.toISOString());
      expect(
        bestKnownQueuedAt({
          user: client(
            { businessDetailsSubmittedAt: '2026-11-25T10:00:00Z' },
            { reviewedAt: '2026-11-20T10:00:00Z' }
          ),
          nowMs,
        })
      ).toBe('2026-11-25T10:00:00.000Z');
    });
  });

  it('the sweep is dormant with the flag off', async () => {
    const sdk = { users: { query: jest.fn() }, listings: { query: jest.fn() } };
    const summary = await runQueueStampSweep({ integrationSdk: sdk, flowEnabled: false });
    expect(summary.configured).toBe(false);
    expect(sdk.users.query).not.toHaveBeenCalled();
  });
});

describe('Recently decided', () => {
  const person = (u, type = 'client') => ({
    user: u,
    type,
    name: 'Hannah Reeve',
    place: 'Northlight',
  });

  it('lists decisions and reopens from the last 7 days, newest first, with the email state', () => {
    const approved = user('a1', {
      reviewDecision: 'approved',
      reviewDecisionEmailed: 'approved',
      reviewLog: [{ action: 'approved', at: '2026-11-28T10:00:00Z', by: 'r1' }],
    });
    const declinedDue = user('a2', {
      reviewDecision: 'declined',
      reviewLog: [{ action: 'declined', at: '2026-11-29T09:00:00Z', by: 'r2' }],
    });
    const old = user('a3', {
      reviewDecision: 'approved',
      reviewLog: [{ action: 'approved', at: '2026-11-01T10:00:00Z', by: 'r1' }],
    });
    const resubmitted = user('a4', {
      reviewLog: [{ decision: 'declined', at: '2026-11-27T10:00:00Z', by: 'r1' }],
    });
    const rows = buildRecentlyDecided({
      people: [approved, declinedDue, old, resubmitted].map(u => person(u)),
      now: NOW,
      env: ENV,
    });
    expect(rows.map(r => [r.userId, r.action, r.email, r.nowWaiting, r.byId])).toEqual([
      ['a2', 'declined', 'due', false, 'r2'],
      ['a1', 'approved', 'sent', false, 'r1'],
      ['a4', 'declined', 'unknown', true, 'r1'],
    ]);
    expect(isResubmission({ user: resubmitted })).toBe(true);
  });

  it('shows a flag from the sealed record (who and when only, never the category or note)', () => {
    const record = buildOpenCaseRecord({
      userId: 'f1',
      userType: 'model',
      category: 'under-18',
      note: 'Looks young.',
      flaggedBy: 'r9',
      flaggedAt: '2026-11-29T11:00:00.000Z',
      decisionBefore: null,
    });
    const flagged = user('f1', { reviewHold: true, reviewCase: sealCase(record, 'f1', ENV) });
    const rows = buildRecentlyDecided({ people: [person(flagged, 'model')], now: NOW, env: ENV });
    expect(rows).toEqual([
      expect.objectContaining({ userId: 'f1', action: 'flagged', byId: 'r9', email: 'none' }),
    ]);
    expect(JSON.stringify(rows)).not.toMatch(/under-18|Looks young/);
  });

  it('email state words', () => {
    expect(getEmailState(user('x', { reviewDecision: 'approved' }), 'reopened')).toBe('none');
  });

  it('resolves reviewer names from users in hand, then one lookup at a time; failures are null', async () => {
    const show = jest.fn(({ id }) =>
      id === 'r2'
        ? Promise.resolve({ data: { data: user('r2') } })
        : Promise.reject({ status: 404 })
    );
    const names = await resolveUserNames({
      integrationSdk: { users: { show } },
      ids: ['r1', 'r2', 'r3', 'r2', null],
      known: new Map([['r1', user('r1')]]),
    });
    expect(names).toEqual({ r1: 'Sam Okafor', r2: 'Sam Okafor', r3: null });
    expect(show).toHaveBeenCalledTimes(2);
  });
});

describe('review page facts', () => {
  it('a decided person: who and when, email state; the note only for a decline', () => {
    const seal = buildDeclineSeal({
      userId: 'd1',
      kind: 'client',
      reasonCode: 'missing-info',
      text: 'Fix photo 2.',
      env: ENV,
    });
    const declined = user(
      'd1',
      {
        reviewDecision: 'declined',
        reviewedAt: '2026-11-29T10:00:00Z',
        reviewedBy: 'r1',
        reviewDecisionEmailed: 'declined',
        rejectionReasonMac: seal,
      },
      { privateData: { rejectionReason: 'Fix photo 2.' } }
    );
    expect(buildReviewFacts(declined, { env: ENV }).decided).toEqual({
      decision: 'declined',
      at: '2026-11-29T10:00:00.000Z',
      byId: 'r1',
      email: 'sent',
      final: false,
      rejectionReason: 'Fix photo 2.',
      rejectionReasonAltered: false,
    });
    // R08 stage 2b: a safety lead's no-email decline shows no email and is final.
    const finalDecline = user('d2', {
      reviewDecision: 'declined',
      reviewDecisionEmailed: 'declined',
      reviewDeclineFinal: true,
    });
    expect(buildReviewFacts(finalDecline, { env: ENV }).decided).toMatchObject({
      decision: 'declined',
      email: 'none',
      final: true,
      rejectionReason: null,
    });
    // Finding 10: a note the person rewrote is not shown as "what they were told".
    const tampered = user(
      'd1',
      { reviewDecision: 'declined', rejectionReasonMac: seal },
      { privateData: { rejectionReason: 'Something else entirely.' } }
    );
    expect(buildReviewFacts(tampered, { env: ENV }).decided).toMatchObject({
      rejectionReason:
        'Some of your business details are missing or incomplete. Please fill in the gaps and resubmit.',
      rejectionReasonAltered: true,
    });
    const approved = user(
      'd2',
      { reviewDecision: 'approved' },
      { privateData: { rejectionReason: 'old' } }
    );
    expect(buildReviewFacts(approved, { transactionRights: 'denied', env: ENV })).toMatchObject({
      decided: { decision: 'approved', rejectionReason: null, email: 'due' },
      rightsPending: true,
    });
  });

  it('a waiting resubmission shows the previous decision', () => {
    const waiting = user('w1', {
      reviewLog: [{ action: 'declined', at: '2026-11-20T10:00:00Z', by: 'r1' }],
    });
    expect(buildReviewFacts(waiting, { env: ENV }).lastDecision).toEqual({
      action: 'declined',
      at: '2026-11-20T10:00:00.000Z',
      byId: 'r1',
    });
  });

  it('a held person: whether the safety alert has gone yet (finding 9)', () => {
    const record = buildOpenCaseRecord({
      userId: 'h2',
      userType: 'client',
      category: 'other',
      note: 'n',
      flaggedBy: 'r1',
      flaggedAt: '2026-11-29T11:00:00.000Z',
      decisionBefore: null,
    });
    const notSent = user('h2', { reviewHold: true, reviewCase: sealCase(record, 'h2', ENV) });
    expect(buildReviewFacts(notSent, { env: ENV }).hold).toMatchObject({ alertSent: false });
    const sent = user('h2', {
      reviewHold: true,
      reviewCase: sealCase({ ...record, alertSentAt: '2026-11-29T11:00:02.000Z' }, 'h2', ENV),
    });
    expect(buildReviewFacts(sent, { env: ENV }).hold).toMatchObject({ alertSent: true });
  });

  it('a held person whose record cannot be opened is shown as unreadable, still held', () => {
    const facts = buildReviewFacts(user('h1', { reviewHold: true, reviewCase: 'rtc1.i.a.b.c' }), {
      env: ENV,
    });
    expect(facts).toMatchObject({ held: true, hold: { readable: false }, decided: null });
  });
});

describe('safety@ alert for a review flag', () => {
  it('carries the concern, ids, the note and a link; nothing about the person beyond that', async () => {
    sendMail.mockImplementation(() => Promise.resolve({ sent: true }));
    const sent = await sendSafeguardingAlert({
      kind: 'review-flag',
      userId: 'u-1',
      userType: 'model',
      category: 'stolen-photos',
      note: 'Reverse image search matches.',
      flaggedBy: 'r-1',
      caseId: 'case-1',
    });
    expect(sent).toBe(true);
    const mail = sendMail.mock.calls[0][0];
    expect(mail.to).toMatch(/safety@/);
    expect(mail.tag).toBe('safeguarding-review-flag');
    expect(mail.textBody).toMatch(/Photos may not be theirs/);
    expect(mail.textBody).toMatch(/Reverse image search matches/);
    expect(mail.textBody).toMatch(/\/review\/u-1/);
    expect(mail.textBody).toMatch(/case-1/);
    expect(mail.textBody).not.toContain(String.fromCharCode(0x2014)); // no em dashes
  });

  it('never throws: a failed send resolves false', async () => {
    sendMail.mockImplementation(() => Promise.reject(new Error('down')));
    expect(await sendSafeguardingAlert({ kind: 'review-flag', userId: 'u-1' })).toBe(false);
  });

  it('says what the flag does NOT stop, and lists work in progress with state and dates (finding 3)', async () => {
    sendMail.mockImplementation(() => Promise.resolve({ sent: true }));
    await sendSafeguardingAlert({
      kind: 'review-flag',
      userId: 'u-1',
      userType: 'model',
      category: 'coercion',
      note: 'n',
      openTransactions: {
        ok: true,
        truncated: false,
        items: [
          { state: 'preauthorized', firstDay: '03/12/2026', lastDay: '04/12/2026' },
          { state: 'accepted', firstDay: '10/12/2026', lastDay: '10/12/2026' },
          { state: 'inquiry', firstDay: null, lastDay: null },
        ],
      },
    });
    const body = sendMail.mock.calls[0][0].textBody;
    // The old, wrong claim is gone.
    expect(body).not.toMatch(/cannot be approved or booked/);
    expect(body).toMatch(/no NEW booking requests or enquiries/);
    expect(body).toMatch(/already in progress carry on/);
    expect(body).toMatch(/already in progress \(3\)/);
    expect(body).toMatch(
      /waiting for the model's reply \(card on hold\), 03\/12\/2026 to 04\/12\/2026/
    );
    expect(body).toMatch(/Accepted booking, 10\/12\/2026 to 10\/12\/2026/);
    expect(body).toMatch(/Enquiry \(messages only\)\n/);
    expect(body).not.toContain(String.fromCharCode(0x2014));
  });

  it('says plainly when work in progress could not be checked, or there is none', async () => {
    sendMail.mockImplementation(() => Promise.resolve({ sent: true }));
    await sendSafeguardingAlert({
      kind: 'review-flag',
      userId: 'u-1',
      openTransactions: { ok: false },
    });
    expect(sendMail.mock.calls[0][0].textBody).toMatch(/COULD NOT BE CHECKED/);
    await sendSafeguardingAlert({
      kind: 'review-flag',
      userId: 'u-1',
      openTransactions: { ok: true, items: [], truncated: false },
    });
    expect(sendMail.mock.calls[1][0].textBody).toMatch(/already in progress: none\./);
  });
});
