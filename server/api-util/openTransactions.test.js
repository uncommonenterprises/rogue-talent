// Finding 3: the bookings and enquiries already in progress for a flagged person, state and dates
// only. The Integration SDK is a read-only fake.

jest.mock('../log', () => ({ error: jest.fn(), info: jest.fn(), warn: jest.fn() }));

const {
  OPEN_TRANSACTION_STATES,
  bookingDays,
  listOpenTransactions,
} = require('./openTransactions');

const USER = 'cccccccc-0000-4000-8000-000000000001';

const tx = (id, state, bookingId) => ({
  id: { uuid: id },
  type: 'transaction',
  attributes: {
    state,
    payinTotal: { amount: 34500, currency: 'GBP' },
    protectedData: { customer_address: '1 Secret Street' },
  },
  relationships: bookingId ? { booking: { data: { id: { uuid: bookingId } } } } : {},
});
const booking = (id, start, end) => ({
  id: { uuid: id },
  type: 'booking',
  attributes: { start: new Date(start), end: new Date(end), seats: 1 },
});

const makeSdk = pages => {
  const query = jest.fn(({ page }) => {
    const body = pages[page - 1];
    return body instanceof Error ? Promise.reject(body) : Promise.resolve({ data: body });
  });
  return { transactions: { query }, query };
};

describe('open transactions for the safety alert and panel', () => {
  it('asks only for the open states, as customer or provider, with the booking', async () => {
    const sdk = makeSdk([{ data: [], included: [], meta: { totalPages: 1 } }]);
    await listOpenTransactions({ integrationSdk: sdk, userId: USER });
    expect(sdk.query).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: USER,
        states: OPEN_TRANSACTION_STATES.join(','),
        include: ['booking'],
      })
    );
    expect(OPEN_TRANSACTION_STATES).toEqual(
      expect.arrayContaining(['state/preauthorized', 'state/accepted', 'state/inquiry'])
    );
    expect(OPEN_TRANSACTION_STATES).not.toContain('state/cancelled');
  });

  it('gives state and London booking days only (end is exclusive); nothing else', async () => {
    const sdk = makeSdk([
      {
        data: [
          tx('t1', 'state/preauthorized', 'b1'),
          tx('t2', 'state/inquiry'),
          tx('t3', 'state/cancelled', 'b3'), // ignored even if the filter were not applied
        ],
        included: [
          // 27 and 28 September (BST): stored as 23:00 UTC the evening before.
          booking('b1', '2026-09-26T23:00:00Z', '2026-09-28T23:00:00Z'),
          booking('b3', '2026-10-01T23:00:00Z', '2026-10-02T23:00:00Z'),
        ],
        meta: { totalPages: 1 },
      },
    ]);
    const result = await listOpenTransactions({ integrationSdk: sdk, userId: USER });
    expect(result).toEqual({
      ok: true,
      truncated: false,
      items: [
        { state: 'preauthorized', firstDay: '27/09/2026', lastDay: '28/09/2026' },
        { state: 'inquiry', firstDay: null, lastDay: null },
      ],
    });
    expect(JSON.stringify(result)).not.toMatch(/34500|Secret|t1|b1|GBP/);
  });

  it('a one-day booking in winter (GMT) is that single day', () => {
    expect(
      bookingDays({
        start: new Date('2026-12-03T00:00:00Z'),
        end: new Date('2026-12-04T00:00:00Z'),
      })
    ).toEqual({ firstDay: '03/12/2026', lastDay: '03/12/2026' });
  });

  it('pages, and says when there were more than it read', async () => {
    const page = { data: [tx('t', 'state/accepted')], included: [], meta: { totalPages: 9 } };
    const sdk = makeSdk([page, page, page, page, page]);
    const result = await listOpenTransactions({ integrationSdk: sdk, userId: USER });
    expect(sdk.query).toHaveBeenCalledTimes(4);
    expect(result).toMatchObject({ ok: true, truncated: true });
    expect(result.items).toHaveLength(4);
  });

  it('never rejects: a read failure is ok:false', async () => {
    const sdk = makeSdk([new Error('down')]);
    expect(await listOpenTransactions({ integrationSdk: sdk, userId: USER })).toEqual({
      ok: false,
      items: [],
      truncated: false,
    });
    expect(await listOpenTransactions({ integrationSdk: {}, userId: USER })).toMatchObject({
      ok: false,
    });
    const throwing = {
      transactions: {
        query: () => {
          throw new Error('sync');
        },
      },
    };
    expect(await listOpenTransactions({ integrationSdk: throwing, userId: USER })).toMatchObject({
      ok: false,
    });
  });
});
