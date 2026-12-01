// Review tool stage 2: POST /api/review/action end to end through the access wrapper. Both SDKs
// are mocked. Covers: identical 404 for non-reviewers (nothing read or written), same-origin and
// content-type checks, the reviewer happy path, the self-decision block, admin-only reopen, and
// that the review page payload now carries the stage 2 facts without leaking the sealed record.

const mockCurrentUserShow = jest.fn();
const mockUsersShow = jest.fn();
const mockUsersQuery = jest.fn();
const mockListingsQuery = jest.fn();
const mockUpdateProfile = jest.fn();
const mockUpdatePermissions = jest.fn();
const mockTransactionsQuery = jest.fn();

jest.mock('../api-util/sdk', () => ({
  getSdk: () => ({
    authInfo: () => Promise.resolve({ isLoggedInAs: false, scopes: ['user'] }),
    currentUser: { show: mockCurrentUserShow },
  }),
}));
jest.mock('sharetribe-flex-integration-sdk', () => ({
  createInstance: () => ({
    users: {
      show: mockUsersShow,
      query: mockUsersQuery,
      updateProfile: mockUpdateProfile,
      updatePermissions: mockUpdatePermissions,
    },
    listings: { query: mockListingsQuery },
    transactions: { query: mockTransactionsQuery },
  }),
}));
jest.mock('../api-util/mailer', () => ({
  sendMail: jest.fn(() => Promise.resolve({ sent: true })),
  isConfigured: () => true,
}));
jest.mock('../log', () => ({ error: jest.fn(), info: jest.fn(), warn: jest.fn() }));

const reviewAction = require('./review-action');
const reviewProfile = require('./review-profile');
const { isSameOriginRequest } = require('./review-action');
const { sendMail } = require('../api-util/mailer');
const { sealCase, buildOpenCaseRecord } = require('../api-util/reviewCaseStore');

const ADMIN_ID = 'aaaaaaaa-0000-4000-8000-000000000001';
const REVIEWER_ID = 'bbbbbbbb-0000-4000-8000-000000000002';
const CLIENT_ID = 'dddddddd-0000-4000-8000-000000000004';
const ORIGIN = 'https://test.roguetalent.co';

const NO_ACCESS = { status: 404, body: { error: 'not-found', status: 404 } };

const sessionUser = (id, metadata = {}) => ({
  data: {
    data: {
      id: { uuid: id },
      attributes: { state: 'active', banned: false, deleted: false, profile: { metadata } },
    },
  },
});
const asReviewer = () =>
  mockCurrentUserShow.mockResolvedValue(sessionUser(REVIEWER_ID, { roles: ['reviewer'] }));
const asAdmin = () => mockCurrentUserShow.mockResolvedValue(sessionUser(ADMIN_ID));
const asClient = () =>
  mockCurrentUserShow.mockResolvedValue(sessionUser(CLIENT_ID, { reviewDecision: 'approved' }));
const asLoggedOut = () => mockCurrentUserShow.mockRejectedValue({ status: 401 });

const targetClient = (metadata = {}) => ({
  data: {
    data: {
      id: { uuid: CLIENT_ID },
      type: 'user',
      attributes: {
        state: 'active',
        banned: false,
        deleted: false,
        email: 'client@example.com',
        permissions: { initiateTransactions: 'permission/deny' },
        createdAt: new Date('2026-11-01T09:00:00Z'),
        profile: {
          firstName: 'Hannah',
          lastName: 'Reeve',
          publicData: { userType: 'client', company_name: 'Northlight Studio Ltd' },
          protectedData: { business_type: 'limited_company' },
          privateData: { businessDetailsSubmittedAt: '2026-11-03T10:00:00Z' },
          metadata,
        },
      },
      // As the Integration API returns it with include profileImage and no photo (checked on
      // ndstealth1-test, 30/11/2026).
      relationships: { profileImage: { data: null } },
    },
    included: [],
  },
});

const call = (handler, req = {}) =>
  new Promise(resolve => {
    let status = 200;
    const res = {
      headersSent: false,
      status(s) {
        status = s;
        return this;
      },
      set() {
        return this;
      },
      send(payload) {
        resolve({ status, body: JSON.parse(payload) });
        return this;
      },
      end() {
        return this;
      },
    };
    const headers = {
      origin: ORIGIN,
      host: 'test.roguetalent.co',
      'content-type': 'application/transit+json',
      ...(req.headers || {}),
    };
    handler(
      { params: {}, body: {}, ...req, get: name => headers[String(name).toLowerCase()] },
      res
    );
  });

const ORIGINAL_ENV = { ...process.env };
let target = targetClient();

beforeEach(() => {
  process.env.REACT_APP_ACCOUNT_STATUS_FLOW_ENABLED = 'true';
  process.env.SHARETRIBE_INTEGRATION_CLIENT_ID = 'test-id';
  process.env.SHARETRIBE_INTEGRATION_CLIENT_SECRET = 'test-secret';
  process.env.REVIEW_ADMIN_USER_IDS = ADMIN_ID;
  process.env.REACT_APP_MARKETPLACE_ROOT_URL = ORIGIN;
  delete process.env.STRIPE_SECRET_KEY;
  target = targetClient();
  [
    mockCurrentUserShow,
    mockUsersShow,
    mockUsersQuery,
    mockListingsQuery,
    mockUpdateProfile,
    mockUpdatePermissions,
    sendMail,
  ].forEach(m => m.mockClear());
  mockCurrentUserShow.mockReset();
  mockUsersShow
    .mockReset()
    .mockImplementation(({ id }) =>
      id === CLIENT_ID ? Promise.resolve(target) : Promise.reject({ status: 404 })
    );
  mockListingsQuery.mockReset().mockResolvedValue({ data: { data: [], included: [], meta: {} } });
  // Writes land on the stored person, so the re-read after a write sees them (as in Sharetribe).
  const applyData = (into, patch) =>
    Object.keys(patch || {}).forEach(key => {
      if (patch[key] === null) {
        delete into[key];
      } else {
        into[key] = patch[key];
      }
    });
  mockUpdateProfile.mockReset().mockImplementation(params => {
    const profile = target.data.data.attributes.profile;
    profile.metadata = { ...(profile.metadata || {}) };
    profile.privateData = { ...(profile.privateData || {}) };
    applyData(profile.metadata, params.metadata);
    applyData(profile.privateData, params.privateData);
    return Promise.resolve({});
  });
  mockUpdatePermissions.mockReset().mockImplementation(params => {
    target.data.data.attributes.permissions = { initiateTransactions: params.initiateTransactions };
    return Promise.resolve({});
  });
  // jest resetMocks is on, so the mailer fake needs its behaviour back before each test.
  sendMail.mockImplementation(() => Promise.resolve({ sent: true }));
});

afterAll(() => {
  process.env = ORIGINAL_ENV;
});

const approveBody = {
  userId: CLIENT_ID,
  action: 'approve',
  checklist: [
    'companyFound',
    'companyNameMatches',
    'companyActive',
    'companyBooksModels',
    'contactRealPerson',
    'profilePhotoAppropriate',
  ],
};

const expectNothingTouched = () => {
  expect(mockUsersShow).not.toHaveBeenCalled();
  expect(mockListingsQuery).not.toHaveBeenCalled();
  expect(mockUpdateProfile).not.toHaveBeenCalled();
  expect(mockUpdatePermissions).not.toHaveBeenCalled();
};

describe('POST /api/review/action: who gets in', () => {
  it('logged out, a client, or the tool switched off: the identical 404, nothing read or written', async () => {
    asLoggedOut();
    expect(await call(reviewAction, { body: approveBody })).toEqual(NO_ACCESS);
    asClient();
    expect(await call(reviewAction, { body: approveBody })).toEqual(NO_ACCESS);
    asReviewer();
    process.env.REACT_APP_ACCOUNT_STATUS_FLOW_ENABLED = 'false';
    expect(await call(reviewAction, { body: approveBody })).toEqual(NO_ACCESS);
    expectNothingTouched();
  });

  it('a cross-site or origin-less request is refused before anything is read', async () => {
    asReviewer();
    const cross = await call(reviewAction, {
      body: approveBody,
      headers: { origin: 'https://evil.example' },
    });
    expect(cross).toEqual({ status: 403, body: { error: 'bad-origin', status: 403 } });
    const none = await call(reviewAction, { body: approveBody, headers: { origin: undefined } });
    expect(none.status).toBe(403);
    expectNothingTouched();
  });

  it('a non-Transit body is refused', async () => {
    asReviewer();
    const res = await call(reviewAction, {
      body: approveBody,
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
    });
    expect(res.status).toBe(400);
    expectNothingTouched();
  });

  it('a reviewer approves a client: decision written, then booking rights granted', async () => {
    asReviewer();
    const page = await call(reviewProfile, { params: { userId: CLIENT_ID } });
    const res = await call(reviewAction, {
      body: { ...approveBody, fingerprint: page.body.fingerprint },
    });
    expect(res).toEqual({
      status: 200,
      body: { ok: true, action: 'approve', complete: true, pending: [], already: false },
    });
    expect(mockUpdateProfile).toHaveBeenCalledWith(
      expect.objectContaining({
        id: CLIENT_ID,
        metadata: expect.objectContaining({ reviewDecision: 'approved', reviewedBy: REVIEWER_ID }),
      })
    );
    expect(mockUpdatePermissions).toHaveBeenCalledWith({
      id: CLIENT_ID,
      initiateTransactions: 'permission/allow',
    });
    expect(mockUpdateProfile.mock.invocationCallOrder[0]).toBeLessThan(
      mockUpdatePermissions.mock.invocationCallOrder[0]
    );
  });

  it('approve what you saw (finding 6): a profile edited after the page loaded is refused, 409', async () => {
    asReviewer();
    const page = await call(reviewProfile, { params: { userId: CLIENT_ID } });
    expect(page.body.fingerprint).toMatch(/^v3\./);
    // The client edits their company name after the reviewer opened the page.
    target.data.data.attributes.profile.publicData.company_name = 'Different Ltd';
    const stale = await call(reviewAction, {
      body: { ...approveBody, fingerprint: page.body.fingerprint },
    });
    expect(stale).toEqual({ status: 409, body: { error: 'profile-changed', status: 409 } });
    const missing = await call(reviewAction, { body: approveBody });
    expect(missing.status).toBe(409);
    expect(mockUpdateProfile).not.toHaveBeenCalled();
    expect(mockUpdatePermissions).not.toHaveBeenCalled();
    // Reloading the page gives the new fingerprint, and then approve works.
    const reloaded = await call(reviewProfile, { params: { userId: CLIENT_ID } });
    expect(reloaded.body.fingerprint).not.toBe(page.body.fingerprint);
    const ok = await call(reviewAction, {
      body: { ...approveBody, fingerprint: reloaded.body.fingerprint },
    });
    expect(ok.status).toBe(200);
  });

  it('approve what you saw (PC-19): a profile photo swapped after the page loaded is refused, 409', async () => {
    asReviewer();
    const photo = uuid => ({ profileImage: { data: { id: { uuid }, type: 'image' } } });
    const image = uuid => ({
      id: { uuid },
      type: 'image',
      attributes: {
        variants: { 'scaled-medium': { name: 'scaled-medium', url: `https://img/${uuid}.jpg` } },
      },
    });
    target.data.included = [image('avatar-1'), image('avatar-2')];
    target.data.data.relationships = photo('avatar-1');
    const page = await call(reviewProfile, { params: { userId: CLIENT_ID } });
    // Both reads include the profile photo, so the same photo approves...
    expect(mockUsersShow).toHaveBeenLastCalledWith(
      expect.objectContaining({ include: expect.arrayContaining(['profileImage']) })
    );
    // ...but the client replaces it before the reviewer approves.
    target.data.data.relationships = photo('avatar-2');
    const stale = await call(reviewAction, {
      body: { ...approveBody, fingerprint: page.body.fingerprint },
    });
    expect(stale).toEqual({ status: 409, body: { error: 'profile-changed', status: 409 } });
    expect(mockUsersShow).toHaveBeenLastCalledWith(
      expect.objectContaining({ include: expect.arrayContaining(['profileImage']) })
    );
    expect(mockUpdateProfile).not.toHaveBeenCalled();
    expect(mockUpdatePermissions).not.toHaveBeenCalled();
    const reloaded = await call(reviewProfile, { params: { userId: CLIENT_ID } });
    const ok = await call(reviewAction, {
      body: { ...approveBody, fingerprint: reloaded.body.fingerprint },
    });
    expect(ok.status).toBe(200);
  });

  it('a reviewer can never decide on their own account', async () => {
    asReviewer();
    const res = await call(reviewAction, { body: { ...approveBody, userId: REVIEWER_ID } });
    expect(res).toEqual({ status: 403, body: { error: 'own-account', status: 403 } });
    expectNothingTouched();
  });

  it('reopen: refused for a reviewer, allowed for an admin', async () => {
    asReviewer();
    const refused = await call(reviewAction, { body: { userId: CLIENT_ID, action: 'reopen' } });
    expect(refused).toEqual({ status: 403, body: { error: 'admin-only', status: 403 } });
    expectNothingTouched();

    target = targetClient({ reviewDecision: 'approved' });
    asAdmin();
    const ok = await call(reviewAction, { body: { userId: CLIENT_ID, action: 'reopen' } });
    expect(ok.status).toBe(200);
    expect(mockUpdateProfile).toHaveBeenCalledWith(
      expect.objectContaining({
        metadata: expect.objectContaining({ reviewDecision: null, reviewedBy: ADMIN_ID }),
      })
    );
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('flag: alerts safety@ and writes no readable details', async () => {
    asReviewer();
    const res = await call(reviewAction, {
      body: {
        userId: CLIENT_ID,
        action: 'flag',
        reason: 'coercion',
        note: 'Someone else answers.',
      },
    });
    expect(res.body).toMatchObject({ ok: true, alertSent: true });
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({ to: expect.stringMatching(/safety@/) })
    );
    const written = mockUpdateProfile.mock.calls[0][0];
    expect(JSON.stringify(written)).not.toMatch(/coercion|Someone else|bbbbbbbb/);
  });
});

describe('review page payload (stage 2 facts)', () => {
  it('shows an open case to reviewers, never the sealed value itself, and says who is admin', async () => {
    const record = buildOpenCaseRecord({
      userId: CLIENT_ID,
      userType: 'client',
      category: 'other',
      note: 'Worrying messages.',
      flaggedBy: REVIEWER_ID,
      flaggedAt: '2026-11-29T10:00:00.000Z',
      decisionBefore: null,
      newId: () => 'case-9',
    });
    const sealed = sealCase(record, CLIENT_ID);
    target = targetClient({ reviewHold: true, reviewCase: sealed });
    asAdmin();
    const res = await call(reviewProfile, { params: { userId: CLIENT_ID } });
    expect(res.status).toBe(200);
    expect(res.body.status).toEqual({ decision: null, waiting: true });
    // Admins are safety leads (R08 stage 2b).
    expect(res.body.viewer).toEqual({ isAdmin: true, isSafetyLead: true });
    expect(res.body.review.held).toBe(true);
    expect(res.body.review.hold).toMatchObject({
      readable: true,
      caseId: 'case-9',
      category: 'other',
      note: 'Worrying messages.',
    });
    expect(JSON.stringify(res.body)).not.toContain(sealed);
  });

  it('a held person: lists bookings and enquiries in progress, state and dates only (finding 3)', async () => {
    const sealed = sealCase(
      buildOpenCaseRecord({
        userId: CLIENT_ID,
        userType: 'client',
        category: 'other',
        note: 'n',
        flaggedBy: REVIEWER_ID,
        flaggedAt: '2026-11-29T10:00:00.000Z',
        decisionBefore: null,
      }),
      CLIENT_ID
    );
    target = targetClient({ reviewHold: true, reviewCase: sealed });
    mockTransactionsQuery.mockReset().mockResolvedValue({
      data: {
        data: [
          {
            id: { uuid: 'tx-1' },
            type: 'transaction',
            attributes: { state: 'state/accepted', payinTotal: { amount: 1, currency: 'GBP' } },
            relationships: { booking: { data: { id: { uuid: 'bk-1' } } } },
          },
        ],
        included: [
          {
            id: { uuid: 'bk-1' },
            type: 'booking',
            attributes: {
              start: new Date('2026-12-03T00:00:00Z'),
              end: new Date('2026-12-05T00:00:00Z'),
            },
          },
        ],
        meta: { totalPages: 1 },
      },
    });
    asReviewer();
    const res = await call(reviewProfile, { params: { userId: CLIENT_ID } });
    expect(res.body.review.openTransactions).toEqual({
      ok: true,
      truncated: false,
      items: [{ state: 'accepted', firstDay: '03/12/2026', lastDay: '04/12/2026' }],
    });
    expect(JSON.stringify(res.body.review.openTransactions)).not.toMatch(/tx-1|bk-1|GBP/);
  });

  it('nobody held: transactions are not read at all', async () => {
    mockTransactionsQuery.mockReset();
    asReviewer();
    const res = await call(reviewProfile, { params: { userId: CLIENT_ID } });
    expect(res.status).toBe(200);
    expect(res.body.review.openTransactions).toBeUndefined();
    expect(mockTransactionsQuery).not.toHaveBeenCalled();
  });
});

describe('isSameOriginRequest', () => {
  const req = headers => ({ get: name => headers[String(name).toLowerCase()] });
  it('matches the site root or the request host, nothing else', () => {
    const env = { REACT_APP_MARKETPLACE_ROOT_URL: ORIGIN, NODE_ENV: 'production' };
    expect(isSameOriginRequest(req({ origin: ORIGIN }), env)).toBe(true);
    expect(
      isSameOriginRequest(
        req({ origin: 'https://other.up.railway.app', host: 'other.up.railway.app' }),
        env
      )
    ).toBe(true);
    expect(isSameOriginRequest(req({ origin: 'http://test.roguetalent.co' }), env)).toBe(false);
    expect(isSameOriginRequest(req({ origin: 'null' }), env)).toBe(false);
    expect(isSameOriginRequest(req({}), env)).toBe(false);
  });
});
