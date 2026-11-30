// Stripe Connect webhook receiver. DPIA (RT-FB-03 Fable review 30/11/2026, finding 3): a
// processed event is logged with log.info (stdout only), never log.error, because log.error
// goes to Sentry and Sentry would attach the request body (the model's DOB, name, address).

const mockReconcile = jest.fn();
const mockConstruct = jest.fn();
const mockLog = { error: jest.fn(), info: jest.fn(), warn: jest.fn() };

jest.mock('../log', () => mockLog);
jest.mock('../api-util/modelVisibility', () => ({
  isConnectWebhookConfigured: () => true,
  constructConnectWebhookEvent: (...args) => mockConstruct(...args),
  reconcileFromConnectEvent: (...args) => mockReconcile(...args),
}));

const handler = require('./stripe-connect-webhook');

const DOB_BODY = Buffer.from(
  JSON.stringify({
    type: 'account.updated',
    account: 'acct_1',
    data: { object: { individual: { dob: { day: 3, month: 4, year: 2001 } } } },
  })
);

const run = () =>
  new Promise(resolve => {
    const res = {
      statusCode: null,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(body) {
        resolve({ status: this.statusCode, body });
        return this;
      },
    };
    handler({ headers: { 'stripe-signature': 'sig' }, body: DOB_BODY }, res);
  });

beforeEach(() => {
  jest.clearAllMocks();
  mockConstruct.mockReturnValue(JSON.parse(DOB_BODY.toString()));
});

describe('stripe-connect-webhook', () => {
  it('a processed event goes to log.info with ids and outcome only, never to Sentry', async () => {
    mockReconcile.mockResolvedValue({ reconciled: true, action: 'close', listingId: 'l1' });
    const res = await run();
    expect(res.status).toBe(200);
    expect(mockLog.error).not.toHaveBeenCalled();
    expect(mockLog.info).toHaveBeenCalledWith(
      'Account-status Connect webhook processed',
      'acct-status-connect-webhook-processed',
      { accountId: 'acct_1', reconciled: true, action: 'close', why: null }
    );
    expect(JSON.stringify(mockLog.info.mock.calls)).not.toMatch(/dob|2001/);
  });

  it('a failed reconcile is a 500 (Stripe retries) and logs no request data', async () => {
    mockReconcile.mockRejectedValue(new Error('boom'));
    const res = await run();
    expect(res.status).toBe(500);
    expect(JSON.stringify(mockLog.error.mock.calls)).not.toMatch(/dob|2001/);
  });
});
