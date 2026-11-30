/**
 * Error logging for the Sharetribe Web Template's server. Can be used to
 * strap on an external error logging service like Sentry
 * or just plain printing errors to the log.
 */

const Sentry = require('@sentry/node');

const ENV = process.env.REACT_APP_ENV;
const SENTRY_DSN = process.env.REACT_APP_SENTRY_DSN;
const VERBOSE = process.env.VERBOSE === 'true';
const DEV = process.env.REACT_APP_ENV === 'development';

const ingoreErrorsMap = {
  ['AxiosError: Network Error']: true,
};

const pickSelectedErrors = (ignored, entry) => {
  const [key, value] = entry;
  return value === true ? [...ignored, key] : ignored;
};

/**
 * DPIA (RT-FB-03 Fable review 30/11/2026, finding 3): never send a request body, cookies or
 * query string to Sentry. Webhook bodies (Stripe Connect `account.updated`, Stripe Identity)
 * carry a date of birth, name and address; form posts carry other personal data. Applied to
 * every event Sentry is about to send, as a second line behind `maxIncomingRequestBodySize`.
 * Pure: returns the same event with those fields removed.
 *
 * @param {Object} event - a Sentry event
 * @returns {Object} the event, scrubbed
 */
const scrubSentryEvent = event => {
  if (event && event.request && typeof event.request === 'object') {
    delete event.request.data;
    delete event.request.cookies;
    delete event.request.query_string;
  }
  return event;
};
exports.scrubSentryEvent = scrubSentryEvent;

// Initialize Sentry ~ the way their suggested approach using instrument.js would have done it.
if (SENTRY_DSN) {
  const ignoreErrors = Object.entries(ingoreErrorsMap).reduce(pickSelectedErrors, []);

  // Configure the Sentry client. As is, this catches unhandled
  // exceptions from starting the server etc. but does not catch the
  // ones thrown from Express.js middleware functions. For those
  // an error handler has to be added to the Express app.
  Sentry.init({
    dsn: SENTRY_DSN,
    environment: ENV,
    ignoreErrors,
    // No request bodies attached at source (overrides the default Http integration)...
    integrations: [Sentry.httpIntegration({ maxIncomingRequestBodySize: 'none' })],
    // ...and stripped again before anything is sent.
    beforeSend: scrubSentryEvent,
    beforeSendTransaction: scrubSentryEvent,
  });
}

/**
 * Returns a Sentry error handler in case
 * Sentry client is set up.
 */
exports.setupExpressErrorHandler = app => {
  if (SENTRY_DSN) {
    Sentry.setupExpressErrorHandler(app);
  }
};

const responseAPIErrors = error => {
  return error && error.data && error.data.errors ? error.data.errors : [];
};

const responseApiErrorInfo = err =>
  responseAPIErrors(err).map(e => ({
    status: e.status,
    code: e.code,
    meta: e.meta,
  }));

/**
 * Logs a error. If Sentry client is set up
 * passes the error to that. Otherwise prints
 * the error to `console.error`.
 *
 * @param {Error} e Error that occurred
 * @param {String} code Error code
 * @param {Object} data Additional data to be sent to Sentry
 */
exports.error = (e, code, data) => {
  if (SENTRY_DSN) {
    const extra = { ...data, apiErrorData: responseApiErrorInfo(e) };

    Sentry.withScope(scope => {
      scope.setTag('code', code);
      Object.keys(extra).forEach(key => {
        scope.setExtra(key, extra[key]);
      });
      Sentry.captureException(e);
    });
  }
  // Let's log always to stdout
  console.error(e);
  console.error(code);
  console.error(data);
};

// One JSON line per event, so Railway's log search can filter on `code`.
const logLine = (level, message, code, data) =>
  JSON.stringify({ level, code, message, ...(data && typeof data === 'object' ? data : {}) });

/**
 * Logs an expected event, e.g. a review action that succeeded (Fable review 29/11/2026,
 * finding 16: successes were being sent to Sentry as errors). Printed to stdout only; never sent
 * to Sentry. Never put personal data or secrets in `data`.
 *
 * @param {String} message Short human-readable description
 * @param {String} code Event code
 * @param {Object} [data] Ids and counts only
 */
exports.info = (message, code, data) => {
  console.log(logLine('info', message, code, data)); // eslint-disable-line no-console
};

/**
 * Logs something an operator should know about that is not an error in itself (e.g. a fallback
 * key in use). Printed to stderr only; never sent to Sentry.
 *
 * @param {String} message Short human-readable description
 * @param {String} code Event code
 * @param {Object} [data] Ids and counts only
 */
exports.warn = (message, code, data) => {
  console.warn(logLine('warn', message, code, data)); // eslint-disable-line no-console
};

exports.devLogger = (...args) => {
  if (DEV && VERBOSE) {
    console.log(...args); // eslint-disable-line no-console
  }
};
