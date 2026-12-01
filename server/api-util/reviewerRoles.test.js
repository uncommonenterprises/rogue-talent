// Review tool access rules. The Marketplace SDK is mocked: nothing is read from or written to
// any marketplace.

const mockCurrentUserShow = jest.fn();
const mockAuthInfo = jest.fn();
jest.mock('./sdk', () => ({
  getSdk: () => ({ authInfo: mockAuthInfo, currentUser: { show: mockCurrentUserShow } }),
}));
jest.mock('../log', () => ({ error: jest.fn(), info: jest.fn(), warn: jest.fn() }));

const {
  parseAdminUserIds,
  isAdminUserId,
  getRoles,
  isReviewerUser,
  isStaffUser,
  isSafetyLeadUserId,
  getReviewAccess,
  resolveReviewer,
  isLoggedInAsSession,
  withReviewerAccess,
  NO_ACCESS_BODY,
} = require('./reviewerRoles');

const ADMIN_ID = 'aaaaaaaa-0000-4000-8000-000000000001';
const REVIEWER_ID = 'bbbbbbbb-0000-4000-8000-000000000002';

const user = (id, metadata = {}, attrs = {}) => ({
  id: { uuid: id },
  attributes: { state: 'active', banned: false, deleted: false, profile: { metadata }, ...attrs },
});

const ORIGINAL_ENV = { ...process.env };
beforeEach(() => {
  process.env.REACT_APP_ACCOUNT_STATUS_FLOW_ENABLED = 'true';
  process.env.REVIEW_ADMIN_USER_IDS = ` ${ADMIN_ID.toUpperCase()} , other-id`;
  mockCurrentUserShow.mockReset();
});
afterAll(() => {
  process.env = ORIGINAL_ENV;
});

describe('admin allow-list', () => {
  it('parses comma/space separated ids, case-insensitively, ignoring blanks', () => {
    expect([...parseAdminUserIds(' A, b ,,c d ')]).toEqual(['a', 'b', 'c', 'd']);
    expect(parseAdminUserIds('').size).toBe(0);
    expect(parseAdminUserIds(undefined).size).toBe(0);
  });

  it('reads REVIEW_ADMIN_USER_IDS on every call', () => {
    expect(isAdminUserId(ADMIN_ID)).toBe(true);
    process.env.REVIEW_ADMIN_USER_IDS = '';
    expect(isAdminUserId(ADMIN_ID)).toBe(false);
    expect(isAdminUserId('')).toBe(false);
    expect(isAdminUserId(undefined)).toBe(false);
  });
});

describe('reviewer role (metadata.roles)', () => {
  it('only counts the exact string "reviewer" in a roles array', () => {
    expect(isReviewerUser(user(REVIEWER_ID, { roles: ['reviewer'] }))).toBe(true);
    expect(isReviewerUser(user(REVIEWER_ID, { roles: ['Reviewer'] }))).toBe(false);
    expect(isReviewerUser(user(REVIEWER_ID, { roles: 'reviewer' }))).toBe(false);
    expect(isReviewerUser(user(REVIEWER_ID, {}))).toBe(false);
    expect(getRoles(user(REVIEWER_ID, { roles: ['reviewer', 3, null] }))).toEqual(['reviewer']);
  });

  it('ignores a role placed in user-writable data', () => {
    const selfGranted = {
      id: { uuid: REVIEWER_ID },
      attributes: {
        state: 'active',
        profile: {
          publicData: { roles: ['reviewer'] },
          protectedData: { roles: ['reviewer'] },
          privateData: { roles: ['reviewer'] },
          metadata: {},
        },
      },
    };
    expect(isReviewerUser(selfGranted)).toBe(false);
    expect(getReviewAccess(selfGranted).allowed).toBe(false);
  });

  it('treats reviewers and admins as staff', () => {
    expect(isStaffUser(user(REVIEWER_ID, { roles: ['reviewer'] }))).toBe(true);
    expect(isStaffUser(user(ADMIN_ID))).toBe(true);
    expect(isStaffUser(user('someone'))).toBe(false);
  });
});

describe('getReviewAccess', () => {
  it('allows reviewers and admins', () => {
    expect(getReviewAccess(user(REVIEWER_ID, { roles: ['reviewer'] }))).toEqual({
      allowed: true,
      userId: REVIEWER_ID,
      isAdmin: false,
      isReviewer: true,
      isSafetyLead: false,
    });
    expect(getReviewAccess(user(ADMIN_ID))).toEqual({
      allowed: true,
      userId: ADMIN_ID,
      isAdmin: true,
      isReviewer: false,
      // Admins are always safety leads (R08 stage 2b, B13(3)).
      isSafetyLead: true,
    });
  });

  it('refuses everyone else, banned or deleted staff, logged-out callers and a disabled tool', () => {
    expect(getReviewAccess(user('client-id', { reviewDecision: 'approved' })).allowed).toBe(false);
    expect(getReviewAccess(null).allowed).toBe(false);
    expect(
      getReviewAccess(user(REVIEWER_ID, { roles: ['reviewer'] }, { banned: true })).allowed
    ).toBe(false);
    expect(getReviewAccess(user(ADMIN_ID, {}, { deleted: true })).allowed).toBe(false);
    expect(getReviewAccess(user(ADMIN_ID, {}, { state: 'banned' })).allowed).toBe(false);
    expect(getReviewAccess(user(ADMIN_ID), { toolEnabled: false }).allowed).toBe(false);
  });
});

describe('resolveReviewer (from the caller’s own session)', () => {
  beforeEach(() => {
    mockAuthInfo.mockReset().mockResolvedValue({
      scopes: ['user'],
      isAnonymous: false,
      grantType: 'refresh_token',
      isLoggedInAs: false,
    });
  });

  it('refuses a Console "log in as" session, even of a reviewer or admin (finding 11)', async () => {
    mockCurrentUserShow.mockResolvedValue({
      data: { data: user(REVIEWER_ID, { roles: ['reviewer'] }) },
    });
    // The shape sharetribe-flex-sdk 1.24 gives for a loginAs token.
    mockAuthInfo.mockResolvedValue({
      scopes: ['user:limited'],
      isAnonymous: false,
      grantType: 'refresh_token',
      isLoggedInAs: true,
    });
    const access = await resolveReviewer({}, {});
    expect(access).toMatchObject({ allowed: false, loggedInAs: true });
    expect(mockCurrentUserShow).not.toHaveBeenCalled();

    // Through the wrapper: the same 404 as everyone else, and the handler never runs.
    const handler = jest.fn();
    const sent = {};
    const res = {
      headersSent: false,
      status(code) {
        sent.status = code;
        return this;
      },
      set() {
        return this;
      },
      send(body) {
        sent.body = JSON.parse(body);
        return this;
      },
      end() {
        return this;
      },
    };
    await withReviewerAccess(handler)({}, res);
    expect(handler).not.toHaveBeenCalled();
    expect(sent).toEqual({ status: 404, body: NO_ACCESS_BODY });
  });

  it('isLoggedInAsSession reads isLoggedInAs or the user:limited scope', () => {
    expect(isLoggedInAsSession({ isLoggedInAs: true, scopes: ['user'] })).toBe(true);
    expect(isLoggedInAsSession({ isLoggedInAs: false, scopes: ['user:limited'] })).toBe(true);
    expect(isLoggedInAsSession({ isLoggedInAs: false, scopes: ['user'] })).toBe(false);
    expect(isLoggedInAsSession({})).toBe(false);
  });

  it('fails closed (try again) when the session info cannot be read', async () => {
    mockAuthInfo.mockRejectedValue(new Error('token store broken'));
    const access = await resolveReviewer({}, {});
    expect(access).toMatchObject({ allowed: false, failed: true });
    expect(mockCurrentUserShow).not.toHaveBeenCalled();
  });

  it('resolves a reviewer from currentUser.show', async () => {
    mockCurrentUserShow.mockResolvedValue({
      data: { data: user(REVIEWER_ID, { roles: ['reviewer'] }) },
    });
    const access = await resolveReviewer({}, {});
    expect(access.allowed).toBe(true);
    expect(mockCurrentUserShow).toHaveBeenCalledTimes(1);
  });

  it('treats a missing or expired session (401/403) as no access, not an error', async () => {
    mockCurrentUserShow.mockRejectedValue({ status: 401 });
    expect(await resolveReviewer({}, {})).toEqual({
      allowed: false,
      userId: null,
      isAdmin: false,
      isReviewer: false,
      isSafetyLead: false,
    });
  });

  it('marks other failures so the endpoint can say "try again"', async () => {
    mockCurrentUserShow.mockRejectedValue({ status: 500 });
    const access = await resolveReviewer({}, {});
    expect(access.allowed).toBe(false);
    expect(access.failed).toBe(true);
  });

  it('does not call the Marketplace API at all when the tool is off', async () => {
    process.env.REACT_APP_ACCOUNT_STATUS_FLOW_ENABLED = 'false';
    const access = await resolveReviewer({}, {});
    expect(access.allowed).toBe(false);
    expect(mockCurrentUserShow).not.toHaveBeenCalled();
  });

  it('has one fixed no-access body', () => {
    expect(NO_ACCESS_BODY).toEqual({ error: 'not-found', status: 404 });
    expect(Object.isFrozen(NO_ACCESS_BODY)).toBe(true);
  });
});

describe('safety leads (R08 stage 2b, B13(3))', () => {
  const LEAD_ID = 'eeeeeeee-0000-4000-8000-000000000005';
  beforeEach(() => {
    process.env.REVIEW_SAFETY_LEAD_USER_IDS = ` ${LEAD_ID.toUpperCase()} `;
  });
  afterEach(() => {
    delete process.env.REVIEW_SAFETY_LEAD_USER_IDS;
  });

  it('are the env allow-list plus every admin, read on every call', () => {
    expect(isSafetyLeadUserId(LEAD_ID)).toBe(true);
    expect(isSafetyLeadUserId(ADMIN_ID)).toBe(true);
    expect(isSafetyLeadUserId(REVIEWER_ID)).toBe(false);
    expect(isSafetyLeadUserId('')).toBe(false);
    expect(isSafetyLeadUserId(undefined)).toBe(false);
    process.env.REVIEW_SAFETY_LEAD_USER_IDS = '';
    expect(isSafetyLeadUserId(LEAD_ID)).toBe(false);
  });

  it('cannot be granted through metadata (a "safety-lead" role does nothing)', () => {
    const selfGranted = user(REVIEWER_ID, { roles: ['reviewer', 'safety-lead', 'safetyLead'] });
    expect(getReviewAccess(selfGranted).isSafetyLead).toBe(false);
  });

  it('a safety lead who is not a reviewer or admin can use the tool, and is staff', () => {
    expect(getReviewAccess(user(LEAD_ID))).toEqual({
      allowed: true,
      userId: LEAD_ID,
      isAdmin: false,
      isReviewer: false,
      isSafetyLead: true,
    });
    expect(isStaffUser(user(LEAD_ID))).toBe(true);
  });

  it('a banned safety lead, or a disabled tool, has no access at all', () => {
    expect(getReviewAccess(user(LEAD_ID, {}, { banned: true }))).toEqual(
      expect.objectContaining({ allowed: false, isSafetyLead: false })
    );
    expect(getReviewAccess(user(LEAD_ID), { toolEnabled: false }).isSafetyLead).toBe(false);
  });
});
