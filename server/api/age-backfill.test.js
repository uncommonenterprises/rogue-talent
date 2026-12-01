// POST /api/cron/age-backfill (RT-FB-03 Fable finding 8): CRON_SECRET guard + dry-run pass-through.
// The backfill itself is mocked (it has its own tests in api-util/ageBackfill.test.js).

const mockBackfill = jest.fn();
jest.mock('../api-util/ageBackfill', () => ({
  runAgeBackfill: (...args) => mockBackfill(...args),
}));
jest.mock('../log', () => ({ error: jest.fn(), info: jest.fn(), warn: jest.fn() }));

const endpoint = require('./age-backfill');

const originalSecret = process.env.CRON_SECRET;
const SECRET = 'cron-secret-for-tests';

const call = ({ headers = {}, query = {} } = {}) =>
  new Promise(resolve => {
    let status = 200;
    const req = { query, get: name => headers[name.toLowerCase()] };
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
    endpoint(req, res);
  });

beforeEach(() => {
  mockBackfill.mockReset().mockResolvedValue({ configured: true, closed: 2 });
});
afterAll(() => {
  if (originalSecret === undefined) {
    delete process.env.CRON_SECRET;
  } else {
    process.env.CRON_SECRET = originalSecret;
  }
});

describe('POST /api/cron/age-backfill', () => {
  it('is dormant when CRON_SECRET is not set', async () => {
    delete process.env.CRON_SECRET;
    const res = await call();
    expect(res).toEqual({
      status: 200,
      body: { ok: true, configured: false, reason: 'cron-secret-not-set' },
    });
    expect(mockBackfill).not.toHaveBeenCalled();
  });

  it('refuses a missing or wrong secret', async () => {
    process.env.CRON_SECRET = SECRET;
    expect((await call()).status).toBe(401);
    expect((await call({ headers: { 'x-cron-secret': 'wrong' } })).status).toBe(401);
    expect(mockBackfill).not.toHaveBeenCalled();
  });

  it('runs with the right secret; a dry run unless ?confirm=true', async () => {
    process.env.CRON_SECRET = SECRET;
    const res = await call({ headers: { 'x-cron-secret': SECRET } });
    expect(res).toEqual({ status: 200, body: { ok: true, configured: true, closed: 2 } });
    expect(mockBackfill).toHaveBeenLastCalledWith({ dryRun: true });
    await call({ headers: { 'x-cron-secret': SECRET }, query: { confirm: 'true' } });
    expect(mockBackfill).toHaveBeenLastCalledWith({ dryRun: false });
  });

  it('RT-FB-03 recheck: anything but confirm=true is a dry run', async () => {
    process.env.CRON_SECRET = SECRET;
    const queries = [
      { dryRun: 'false' },
      { confirm: 'false' },
      { confirm: '1' },
      { confirm: 'yes' },
      { confirm: 'TRUE' },
      { confirm: ['true', 'true'] },
    ];
    for (const query of queries) {
      await call({ headers: { 'x-cron-secret': SECRET }, query });
      expect(mockBackfill).toHaveBeenLastCalledWith({ dryRun: true });
    }
  });

  it('RT-FB-03 recheck: refuses the secret in the query string (headers only)', async () => {
    process.env.CRON_SECRET = SECRET;
    const res = await call({ query: { secret: SECRET, confirm: 'true' } });
    expect(res.status).toBe(401);
    expect(mockBackfill).not.toHaveBeenCalled();
  });
});
