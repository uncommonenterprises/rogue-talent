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
