/**
 * server/api/safety-report.js
 * ---------------------------------------------------------------------------
 * SAF-29 — Safety reporting flow (separate from the booking dispute flow).
 *
 * Receives a "Report a safety concern" submission from the app and captures it
 * reliably so the operator can triage it the same working day (SAF-30 SLA).
 *
 * Capture strategy (v1, launch volume — see docs/safety-framework-v1-scope.md):
 *   1. ALWAYS: a `[SAFETY_REPORT]` server log line carrying ONLY a non-identifying
 *      reference (report id, category, timestamp). PC-03 (29/11/2026): the server log
 *      must never hold the description, the reporter's name or email, or who the report
 *      is about. Platform logs are plain text and widely readable, so the content goes
 *      only to the two places below.
 *   2. BEST-EFFORT durable record: if the Sharetribe Integration API credentials
 *      are configured, append the report to the reporting user's privateData
 *      (`privateData.safetyReports`). This gives a persistent, per-user record the
 *      operator can pull via Console / the Integration API. It is stored on the
 *      REPORTER (who filed and consented), never written onto the reported party's
 *      profile. Degrades gracefully to logging-only when creds are absent or the
 *      reporter is not resolvable (e.g. a logged-out general report).
 *
 *   3. BEST-EFFORT email alert: if the Postmark transport is configured
 *      (POSTMARK_SERVER_TOKEN present), email an alert to the safety inbox so the
 *      operator is notified proactively rather than having to poll the logs. This
 *      is fail-safe - when mail is not configured, or a send fails, the durable
 *      capture above still stands and the request still succeeds.
 *
 *   If NEITHER the durable record NOR the email succeeded, the report content has not
 *   been kept anywhere (the log holds only the reference), so the request fails with
 *   503 and the form tells the reporter to email safety@roguetalent.co directly.
 *
 * ⚠️ TEST MARKETPLACE ONLY (`ndstealth1-test`). Never point at a live env.
 *
 * Env (all optional; from .env / Railway, gitignored):
 *   SHARETRIBE_INTEGRATION_CLIENT_ID / SHARETRIBE_INTEGRATION_CLIENT_SECRET
 *                          enable the durable per-reporter record.
 *   POSTMARK_SERVER_TOKEN  enables the email alert (see api-util/mailer.js).
 *   SAFETY_ALERT_EMAIL     alert recipient. Optional — defaults to safety@roguetalent.co.
 */

const crypto = require('crypto');
const { getSdk } = require('../api-util/sdk');
const { sendMail } = require('../api-util/mailer');
const log = require('../log');

const SAFETY_ALERT_EMAIL = process.env.SAFETY_ALERT_EMAIL || 'safety@roguetalent.co';

const VALID_CATEGORIES = [
  'safety-concern',
  'harassment',
  'identity-mismatch',
  'inappropriate-behaviour',
  'other',
];

const MAX_DESCRIPTION_LENGTH = 5000;

// Lazily create a single Integration SDK instance (only if creds are present).
let integrationSdkInstance = null;
let integrationSdkResolved = false;
const getIntegrationSdk = () => {
  if (integrationSdkResolved) {
    return integrationSdkInstance;
  }
  integrationSdkResolved = true;
  const clientId = process.env.SHARETRIBE_INTEGRATION_CLIENT_ID;
  const clientSecret = process.env.SHARETRIBE_INTEGRATION_CLIENT_SECRET;
  if (clientId && clientSecret) {
    // eslint-disable-next-line global-require
    const flexIntegrationSdk = require('sharetribe-flex-integration-sdk');
    integrationSdkInstance = flexIntegrationSdk.createInstance({ clientId, clientSecret });
  }
  return integrationSdkInstance;
};

const trimString = (value, maxLength) =>
  typeof value === 'string' ? value.trim().slice(0, maxLength) : '';

// Resolve the authenticated reporter server-side (never trust a client-claimed id).
// Returns null when the request is unauthenticated (e.g. a logged-out general report).
const resolveReporter = sdk =>
  sdk.currentUser
    .show()
    .then(res => {
      const user = res?.data?.data;
      if (!user) {
        return null;
      }
      const profile = user.attributes?.profile || {};
      return {
        id: user.id?.uuid,
        email: user.attributes?.email || null,
        displayName: profile.displayName || null,
      };
    })
    .catch(() => null);

// PC-03: the only server log line for a report. Non-identifying by design: the report
// id, category and timestamp. Exported for tests.
const reportReference = report => ({
  reportId: report.reportId,
  category: report.category,
  submittedAt: report.submittedAt,
});

const logReportReference = report => {
  // eslint-disable-next-line no-console
  console.log(`[SAFETY_REPORT] ${JSON.stringify(reportReference(report))}`);
};

// Compose the operator alert email body from a captured report (plain text).
const buildAlertEmail = report => {
  const reporter = report.reporter || {};
  const lines = [
    'A safety concern has been reported on Rogue Talent.',
    '',
    `Report ID:        ${report.reportId}`,
    `Submitted:        ${report.submittedAt}`,
    `Category:         ${report.category}`,
    `Source:           ${report.source}`,
    `Related booking:  ${report.relatedTransactionId || '—'}`,
    `Who it concerns:  ${report.relatedParty || '—'}`,
    '',
    'Reporter:',
    `  User ID:        ${reporter.userId || '(not signed in)'}`,
    `  Name:           ${reporter.name || '—'}`,
    `  Email:          ${reporter.email || '—'}`,
    '',
    'Description:',
    report.description,
    '',
    '—',
    'This is an automated alert. The reporter has been told this inbox is not a',
    'monitored emergency service. Triage same working day (SAF-30). The full record',
    'is this email and, for a signed-in reporter, their privateData. The server log',
    'holds only the report ID and category.',
  ];
  return lines.join('\n');
};

// Best-effort operator alert (never throws; resolves to a status flag).
const sendAlertEmail = report =>
  sendMail({
    to: SAFETY_ALERT_EMAIL,
    subject: `[Safety report] ${report.category} — ${report.reportId.slice(0, 8)}`,
    textBody: buildAlertEmail(report),
    // Let the operator reply straight to the reporter where we have an address.
    replyTo: report.reporter?.email || undefined,
    tag: 'safety-report',
  })
    .then(result => !!result?.sent)
    .catch(() => false);

// Append the report to the reporter's privateData.safetyReports (best-effort).
const persistToReporterProfile = (integrationSdk, reporterId, report) =>
  integrationSdk.users.show({ id: reporterId }).then(res => {
    const existing = res?.data?.data?.attributes?.profile?.privateData?.safetyReports;
    const safetyReports = Array.isArray(existing) ? existing : [];
    // Keep the stored record lean and free of duplicated contact PII beyond what
    // is already on the user profile.
    const storedRecord = {
      reportId: report.reportId,
      submittedAt: report.submittedAt,
      category: report.category,
      description: report.description,
      relatedTransactionId: report.relatedTransactionId,
      relatedParty: report.relatedParty,
      source: report.source,
    };
    return integrationSdk.users.updateProfile({
      id: reporterId,
      privateData: { safetyReports: [...safetyReports, storedRecord] },
    });
  });

const handler = (req, res) => {
  const body = req.body || {};

  const category = trimString(body.category, 100);
  const description = trimString(body.description, MAX_DESCRIPTION_LENGTH);
  const relatedTransactionId = trimString(body.relatedTransactionId, 100) || null;
  const relatedParty = trimString(body.relatedParty, 500) || null;
  const contactEmailInput = trimString(body.contactEmail, 320) || null;
  const contactNameInput = trimString(body.contactName, 200) || null;
  const source = trimString(body.source, 50) || 'general';

  // Minimal validation — description is the load-bearing field.
  if (!description) {
    return res.status(400).json({ error: 'A description of the concern is required.' });
  }
  const normalizedCategory = VALID_CATEGORIES.includes(category) ? category : 'other';

  const sdk = getSdk(req, res);

  return resolveReporter(sdk).then(reporter => {
    const reportId = crypto.randomUUID();
    const submittedAt = new Date().toISOString();

    const report = {
      reportId,
      submittedAt,
      category: normalizedCategory,
      description,
      relatedTransactionId,
      relatedParty,
      source,
      // Prefer the verified account email/name; fall back to what was typed
      // (supports logged-out general reports).
      reporter: {
        userId: reporter?.id || null,
        email: reporter?.email || contactEmailInput,
        name: reporter?.displayName || contactNameInput,
      },
    };

    // 1) Log a non-identifying reference only (PC-03). Never the description, the
    //    reporter's name or email, or who the report is about.
    logReportReference(report);

    // 2) Best-effort durable record on the reporter's profile (if Integration API is configured).
    const integrationSdk = getIntegrationSdk();
    const durablePersist =
      integrationSdk && reporter?.id
        ? persistToReporterProfile(integrationSdk, reporter.id, report).then(
            () => true,
            err => {
              // Do not fail the whole request if the durable write fails - the email may
              // still carry the report. Log a stripped error: the SDK error can echo the
              // request, which would put the report text into the log.
              log.error(
                new Error('Safety report durable write failed'),
                'safety-report-persist-failed',
                { reportId, status: err?.status || null }
              );
              return false;
            }
          )
        : Promise.resolve(false);

    // 3) Best-effort email alert to the safety inbox (fail-safe; no-op until Postmark
    //    is provisioned). Runs alongside the durable write; neither can fail the request.
    const alertEmail = sendAlertEmail(report);

    return Promise.all([durablePersist, alertEmail]).then(([persisted, emailed]) => {
      if (!persisted && !emailed) {
        // Nothing holds the report content, so do not tell the reporter it was received.
        log.error(new Error('Safety report not captured'), 'safety-report-not-captured', {
          reportId,
          category: normalizedCategory,
        });
        return res.status(503).json({ error: 'The report could not be recorded.', reportId });
      }
      return res.status(200).json({ reportId, persisted, emailed });
    });
  });
};

module.exports = handler;
module.exports.reportReference = reportReference;
