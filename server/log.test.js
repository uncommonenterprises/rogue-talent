// server/log.js: successes and warnings go to the console only, never to Sentry as errors
// (Fable review 29/11/2026, finding 16).

const log = require('./log');

describe('log.info and log.warn', () => {
  it('print one JSON line with the level, code, message and data', () => {
    const out = jest.spyOn(console, 'log').mockImplementation(() => {});
    const err = jest.spyOn(console, 'warn').mockImplementation(() => {});
    log.info('Review action applied', 'review-action-applied', { userId: 'u1' });
    log.warn('Fallback key in use', 'review-case-key-fallback');
    expect(JSON.parse(out.mock.calls[0][0])).toEqual({
      level: 'info',
      code: 'review-action-applied',
      message: 'Review action applied',
      userId: 'u1',
    });
    expect(JSON.parse(err.mock.calls[0][0])).toEqual({
      level: 'warn',
      code: 'review-case-key-fallback',
      message: 'Fallback key in use',
    });
    out.mockRestore();
    err.mockRestore();
  });
});

// DPIA (RT-FB-03 Fable review 30/11/2026, finding 3): webhook bodies carry a date of birth.
describe('Sentry never receives a request body', () => {
  const event = () => ({
    message: 'x',
    request: {
      url: 'https://test.example/api/stripe-connect-webhook',
      method: 'POST',
      data: '{"individual":{"dob":{"day":1,"month":2,"year":2003}}}',
      cookies: { session: 'secret' },
      query_string: 'email=a@b.c',
    },
  });

  it('scrubSentryEvent strips the body, cookies and query string, keeping the rest', () => {
    const scrubbed = log.scrubSentryEvent(event());
    expect(scrubbed.request).toEqual({
      url: 'https://test.example/api/stripe-connect-webhook',
      method: 'POST',
    });
    expect(JSON.stringify(scrubbed)).not.toMatch(/dob|2003|secret|email/);
    expect(log.scrubSentryEvent({ message: 'no request' })).toEqual({ message: 'no request' });
  });

  it('initialises Sentry with no request bodies and the scrubber on every event', () => {
    const original = process.env.REACT_APP_SENTRY_DSN;
    process.env.REACT_APP_SENTRY_DSN = 'https://key@example.ingest.sentry.io/1';
    const init = jest.fn();
    const httpIntegration = jest.fn(opts => ({ name: 'Http', opts }));
    try {
      jest.isolateModules(() => {
        jest.doMock('@sentry/node', () => ({ init, httpIntegration }));
        const isolatedLog = require('./log');
        const options = init.mock.calls[0][0];
        expect(httpIntegration).toHaveBeenCalledWith({ maxIncomingRequestBodySize: 'none' });
        expect(options.integrations).toEqual([
          { name: 'Http', opts: { maxIncomingRequestBodySize: 'none' } },
        ]);
        expect(options.beforeSend).toBe(isolatedLog.scrubSentryEvent);
        expect(options.beforeSendTransaction).toBe(isolatedLog.scrubSentryEvent);
        expect(options.beforeSend(event()).request.data).toBeUndefined();
      });
    } finally {
      jest.dontMock('@sentry/node');
      if (original === undefined) {
        delete process.env.REACT_APP_SENTRY_DSN;
      } else {
        process.env.REACT_APP_SENTRY_DSN = original;
      }
    }
  });
});
