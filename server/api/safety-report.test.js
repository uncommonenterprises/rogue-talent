// PC-03 - safety report logging tests.
//
// The server log must carry only a non-identifying reference (report id, category,
// timestamp): never the description, the reporter's name or email, or who the report is
// about. The safety@ email alert must still carry the full report, and a report that
// was kept nowhere (no durable record, no email) must not be acknowledged as received.

jest.mock('../log', () => ({ error: jest.fn() }));
jest.mock('../api-util/mailer', () => ({ sendMail: jest.fn() }));
jest.mock('../api-util/sdk', () => ({ getSdk: jest.fn() }));

const log = require('../log');
const { sendMail } = require('../api-util/mailer');
const { getSdk } = require('../api-util/sdk');
const handler = require('./safety-report');

const { reportReference } = handler;

const DESCRIPTION = 'He followed me to my car after the shoot on Tuesday.';
const REPORTER_NAME = 'Jane Reporter';
const REPORTER_EMAIL = 'jane.reporter@example.com';
const RELATED_PARTY = 'Acme Studios, John Smith';

const makeRes = () => ({
  statusCode: null,
  body: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(payload) {
    this.body = payload;
    return this;
  },
});

const makeReq = body => ({ body });

// A signed-in reporter, as resolved by sdk.currentUser.show().
const signedInSdk = () => ({
  currentUser: {
    show: jest.fn().mockResolvedValue({
      data: {
        data: {
          id: { uuid: 'reporter-uuid' },
          attributes: { email: REPORTER_EMAIL, profile: { displayName: REPORTER_NAME } },
        },
      },
    }),
  },
});

// A logged-out general report (currentUser.show rejects).
const loggedOutSdk = () => ({
  currentUser: { show: jest.fn().mockRejectedValue(new Error('unauthorized')) },
});

const reportBody = {
  category: 'harassment',
  description: DESCRIPTION,
  relatedParty: RELATED_PARTY,
  relatedTransactionId: 'tx-123',
  contactName: REPORTER_NAME,
  contactEmail: REPORTER_EMAIL,
  source: 'transaction',
};

// Everything written to the console during a request, as one string.
let consoleSpies;
const allConsoleOutput = () =>
  consoleSpies
    .flatMap(spy => spy.mock.calls)
    .map(args => args.map(a => (typeof a === 'string' ? a : JSON.stringify(a))).join(' '))
    .join('\n');

const allLogErrorOutput = () => JSON.stringify(log.error.mock.calls);

beforeEach(() => {
  jest.clearAllMocks();
  consoleSpies = ['log', 'info', 'warn', 'error'].map(m =>
    jest.spyOn(console, m).mockImplementation(() => {})
  );
});

afterEach(() => {
  consoleSpies.forEach(spy => spy.mockRestore());
});

describe('reportReference', () => {
  it('keeps only the report id, category and timestamp', () => {
    const ref = reportReference({
      reportId: 'r-1',
      category: 'other',
      submittedAt: '2026-11-29T10:00:00.000Z',
      description: DESCRIPTION,
      relatedParty: RELATED_PARTY,
      reporter: { userId: 'u', name: REPORTER_NAME, email: REPORTER_EMAIL },
    });
    expect(ref).toEqual({
      reportId: 'r-1',
      category: 'other',
      submittedAt: '2026-11-29T10:00:00.000Z',
    });
  });
});

describe('safety-report endpoint logging (PC-03)', () => {
  it('logs a [SAFETY_REPORT] reference with no report content or personal data', async () => {
    getSdk.mockReturnValue(loggedOutSdk());
    sendMail.mockResolvedValue({ sent: true });

    const res = makeRes();
    await handler(makeReq(reportBody), res);

    expect(res.statusCode).toBe(200);
    const output = allConsoleOutput();
    expect(output).toContain('[SAFETY_REPORT]');
    expect(output).toContain(res.body.reportId);
    expect(output).toContain('harassment');
    [DESCRIPTION, REPORTER_NAME, REPORTER_EMAIL, RELATED_PARTY, 'tx-123'].forEach(secret => {
      expect(output).not.toContain(secret);
    });
  });

  it('logs no personal data for a signed-in reporter either', async () => {
    getSdk.mockReturnValue(signedInSdk());
    sendMail.mockResolvedValue({ sent: true });

    const res = makeRes();
    await handler(makeReq(reportBody), res);

    expect(res.statusCode).toBe(200);
    const output = allConsoleOutput() + allLogErrorOutput();
    [DESCRIPTION, REPORTER_NAME, REPORTER_EMAIL, RELATED_PARTY, 'reporter-uuid'].forEach(secret => {
      expect(output).not.toContain(secret);
    });
  });

  it('still emails the full report to the safety inbox', async () => {
    getSdk.mockReturnValue(signedInSdk());
    sendMail.mockResolvedValue({ sent: true });

    const res = makeRes();
    await handler(makeReq(reportBody), res);

    expect(sendMail).toHaveBeenCalledTimes(1);
    const mail = sendMail.mock.calls[0][0];
    expect(mail.to).toBe('safety@roguetalent.co');
    expect(mail.replyTo).toBe(REPORTER_EMAIL);
    expect(mail.textBody).toContain(DESCRIPTION);
    expect(mail.textBody).toContain(REPORTER_NAME);
    expect(mail.textBody).toContain(REPORTER_EMAIL);
    expect(mail.textBody).toContain(RELATED_PARTY);
    expect(res.body).toMatchObject({ emailed: true, persisted: false });
  });

  it('returns 503 (so the form says email safety@ directly) when nothing kept the report', async () => {
    getSdk.mockReturnValue(loggedOutSdk());
    sendMail.mockResolvedValue({ sent: false, skipped: false, reason: 'send-error' });

    const res = makeRes();
    await handler(makeReq(reportBody), res);

    expect(res.statusCode).toBe(503);
    expect(log.error).toHaveBeenCalledWith(
      expect.any(Error),
      'safety-report-not-captured',
      expect.objectContaining({ category: 'harassment' })
    );
    const output = allConsoleOutput() + allLogErrorOutput();
    [DESCRIPTION, REPORTER_NAME, REPORTER_EMAIL, RELATED_PARTY].forEach(secret => {
      expect(output).not.toContain(secret);
    });
  });

  it('still requires a description', async () => {
    getSdk.mockReturnValue(loggedOutSdk());
    const res = makeRes();
    await handler(makeReq({ category: 'other', description: '   ' }), res);
    expect(res.statusCode).toBe(400);
    expect(sendMail).not.toHaveBeenCalled();
  });
});

describe('safety-report durable record failure (PC-03)', () => {
  const ORIGINAL_ENV = { ...process.env };

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    jest.resetModules();
  });

  it('logs a stripped error, not the SDK error that may echo the report', async () => {
    jest.resetModules();
    process.env.SHARETRIBE_INTEGRATION_CLIENT_ID = 'test-id';
    process.env.SHARETRIBE_INTEGRATION_CLIENT_SECRET = 'test-secret';

    // The SDK error deliberately carries the request body, as an HTTP client error can.
    const sdkError = Object.assign(new Error('Bad request'), {
      status: 400,
      requestBody: { privateData: { safetyReports: [{ description: DESCRIPTION }] } },
    });
    jest.doMock('sharetribe-flex-integration-sdk', () => ({
      createInstance: () => ({
        users: {
          show: () => Promise.resolve({ data: { data: { attributes: { profile: {} } } } }),
          updateProfile: () => Promise.reject(sdkError),
        },
      }),
    }));
    jest.doMock('../log', () => ({ error: jest.fn() }));
    jest.doMock('../api-util/mailer', () => ({
      sendMail: jest.fn().mockResolvedValue({ sent: true }),
    }));
    jest.doMock('../api-util/sdk', () => ({ getSdk: () => signedInSdk() }));

    const freshLog = require('../log');
    const freshHandler = require('./safety-report');

    const res = makeRes();
    await freshHandler(makeReq(reportBody), res);

    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({ persisted: false, emailed: true });
    const persistCall = freshLog.error.mock.calls.find(
      c => c[1] === 'safety-report-persist-failed'
    );
    expect(persistCall).toBeTruthy();
    expect(persistCall[0]).not.toBe(sdkError);
    expect(persistCall[2]).toEqual({ reportId: res.body.reportId, status: 400 });
    expect(JSON.stringify(freshLog.error.mock.calls)).not.toContain(DESCRIPTION);
  });
});
