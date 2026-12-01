/**
 * Review tool helpers for the web app (stage 1 read-only views, stage 2 actions): the queue
 * (R01) and the review page (R02 model, R04 client). The data comes from the server's own review endpoints
 * (server/api/review-*.js), which check access and trim the payload; nothing here decides who
 * may see anything.
 */
import { types as sdkTypes } from './sdkLoader';
import reviewContract from './reviewTool.contract.json';

const { UUID, Money } = sdkTypes;

const UK_TIME_ZONE = 'Europe/London';
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

// The one error code every review endpoint sends to callers without access (R07 state 1).
export const REVIEW_NO_ACCESS_ERROR = 'not-found';
export const REVIEW_BUSY_ERROR = 'busy';

export const REVIEW_KIND_MODEL = 'model';
export const REVIEW_KIND_CLIENT = 'client';
export const REVIEW_KIND_NOT_WAITING = 'not-waiting';

export const QUEUE_TAB_ALL = 'all';
export const QUEUE_TAB_MODELS = 'models';
export const QUEUE_TAB_CLIENTS = 'clients';
export const QUEUE_TAB_DECIDED = 'decided';
export const QUEUE_TABS = [QUEUE_TAB_ALL, QUEUE_TAB_MODELS, QUEUE_TAB_CLIENTS, QUEUE_TAB_DECIDED];

// Checklists (R02 / R04, draft wording; Neil 07/11/2026: item 3 "No nudity in photos", all five
// required before Approve; the server refuses an approve without them). The ids are shared with
// the server through reviewTool.contract.json; the labels live in en.json under
// ReviewPanel.check.<id>.
export const MODEL_CHECKLIST = reviewContract.checklists.model;
export const COMPANY_CHECKLIST = reviewContract.checklists.company;
export const SOLE_TRADER_CHECKLIST = reviewContract.checklists.soleTrader;

// Stage 2 actions (server/api/review-action.js).
export const REVIEW_ACTION_APPROVE = 'approve';
export const REVIEW_ACTION_DECLINE = 'decline';
export const REVIEW_ACTION_FLAG = 'flag';
export const REVIEW_ACTION_REOPEN = 'reopen';
// Stage 2b (R08, board policy B13): a safety lead closes a flagged case.
export const REVIEW_ACTION_CLOSE_CASE = 'close-case';
export const CLOSE_OUTCOME_CLEAR = 'clear';
export const CLOSE_OUTCOME_DECLINE_NO_EMAIL = 'decline-no-email';
export const CLOSE_OUTCOME_DECLINE_EMAIL = 'decline-email';

// Decline reasons (decision 7, approved wording) and safety-concern categories (decision 1,
// draft list). Labels and sentences in en.json: ReviewDecline.reason.<kind>.<code>,
// ReviewDecline.sentence.<kind>.<code>, ReviewFlag.category.<code>.
export const DECLINE_REASONS = reviewContract.declineReasons;
export const DECLINE_REASONS_NEEDING_NOTE = reviewContract.declineReasonsNeedingNote;
export const FLAG_CATEGORIES = reviewContract.flagCategories;
export const DECLINE_NOTE_MAX = reviewContract.limits.declineNote;
export const FLAG_NOTE_MAX = reviewContract.limits.flagNote;
export const CLOSE_OUTCOMES = reviewContract.closeOutcomes;
// B13(1): the standard (emailed) decline is offered only for these flag categories.
export const EMAIL_DECLINE_CATEGORIES = reviewContract.emailDeclineCategories;
export const CLOSE_NOTE_MAX = reviewContract.limits.closeNote;
export const FLAG_CATEGORY_UNDER_18 = 'under-18';

// Follow-on steps the server can report as not finished (retry by sending the action again).
export const REVIEW_STEP_TRANSACTION_RIGHTS = 'transaction-rights';
export const REVIEW_STEP_PROFILE_VISIBILITY = 'profile-visibility';

const BUSINESS_TYPE_SOLE_TRADER = 'sole_trader';

// Nav link only: cache the server's "can review" answer per browser tab for 15 minutes so it is
// asked once a session, not on every page load. The server re-checks on every review request.
const REVIEW_ACCESS_STORAGE_KEY = 'rtReviewAccess';
export const REVIEW_ACCESS_CACHE_MS = 15 * 60 * 1000;

/**
 * Does this user carry the reviewer role in their (operator-only) metadata? Display only.
 * @param {Object} currentUser
 * @returns {boolean}
 */
export const hasReviewerRole = currentUser => {
  const roles = currentUser?.attributes?.profile?.metadata?.roles;
  return Array.isArray(roles) && roles.includes('reviewer');
};

/**
 * The cached "can review" answer for this user, or null when missing, stale or for someone else.
 * @param {string} userId
 * @param {number} [nowMs]
 * @returns {boolean|null}
 */
export const readCachedReviewAccess = (userId, nowMs = Date.now()) => {
  try {
    const raw = window.sessionStorage.getItem(REVIEW_ACCESS_STORAGE_KEY);
    const cached = raw ? JSON.parse(raw) : null;
    if (
      cached &&
      cached.userId === userId &&
      typeof cached.canReview === 'boolean' &&
      nowMs - cached.at < REVIEW_ACCESS_CACHE_MS
    ) {
      return cached.canReview;
    }
  } catch (e) {
    // Storage unavailable (private mode etc.): ask the server.
  }
  return null;
};

/**
 * Remember the "can review" answer for this user.
 * @param {string} userId
 * @param {boolean} canReview
 * @param {number} [nowMs]
 */
export const writeCachedReviewAccess = (userId, canReview, nowMs = Date.now()) => {
  try {
    window.sessionStorage.setItem(
      REVIEW_ACCESS_STORAGE_KEY,
      JSON.stringify({ userId, canReview, at: nowMs })
    );
  } catch (e) {
    // Ignore: the link is cosmetic.
  }
};

/**
 * Reduce an error thrown by the review API calls to { error, status } for the store.
 * @param {Object} e - the error from util/api.js (carries the JSON body's fields)
 * @returns {{error: (string|null), status: (number|null)}}
 */
export const toReviewError = e => ({
  error: typeof e?.error === 'string' ? e.error : null,
  status: typeof e?.status === 'number' ? e.status : null,
});

/**
 * Was this error the review tool's "no access" response?
 * @param {Object} error - from toReviewError
 * @returns {boolean}
 */
export const isReviewNoAccessError = error =>
  error?.error === REVIEW_NO_ACCESS_ERROR || error?.status === 404;

/**
 * Was this error "busy, try again" (rate limit, or the server could not tell who you are)?
 * @param {Object} error - from toReviewError
 * @returns {boolean}
 */
export const isReviewBusyError = error =>
  error?.error === REVIEW_BUSY_ERROR || error?.status === 503;

/**
 * The checklist ids for a review payload.
 * @param {Object} profile - review payload
 * @returns {Array<string>}
 */
export const getChecklistIds = profile => {
  if (profile?.kind === REVIEW_KIND_CLIENT) {
    return profile?.business?.businessType === BUSINESS_TYPE_SOLE_TRADER
      ? SOLE_TRADER_CHECKLIST
      : COMPANY_CHECKLIST;
  }
  return MODEL_CHECKLIST;
};

/**
 * The decline reasons for a review payload (model or client list).
 * @param {Object} profile - review payload
 * @returns {Array<string>}
 */
export const getDeclineReasons = profile =>
  profile?.kind === REVIEW_KIND_CLIENT ? DECLINE_REASONS.client : DECLINE_REASONS.model;

/**
 * Does this decline reason need a note?
 * @param {string} reason
 * @returns {boolean}
 */
export const isDeclineNoteRequired = reason => DECLINE_REASONS_NEEDING_NOTE.includes(reason);

/**
 * Where a person stands for the stage 2 actions, from the review payload. Display only: the
 * server applies the same rules itself.
 *
 * @param {Object} profile - review payload
 * @returns {{waiting: boolean, held: boolean, decision: (string|null), canApproveOrDecline: boolean,
 *   canFlag: boolean, canReopen: boolean, canCloseCase: boolean}}
 */
export const getReviewActionState = profile => {
  const held = profile?.review?.held === true;
  const decision = profile?.status?.decision || null;
  const waiting = profile?.status?.waiting === true && !held;
  const isAdmin = profile?.viewer?.isAdmin === true;
  return {
    waiting,
    held,
    decision,
    canApproveOrDecline: waiting,
    // Not offered on declined people (PM call 07/11/2026), nor once a concern is open.
    canFlag: !held && decision !== 'declined',
    canReopen: isAdmin && !held && (decision === 'approved' || decision === 'declined'),
    // Stage 2b: only safety leads, only on a case whose record the server could open.
    canCloseCase:
      held && profile?.viewer?.isSafetyLead === true && profile?.review?.hold?.readable === true,
  };
};

/**
 * The close outcomes to offer for a flagged case (B13(1)): the standard emailed decline only
 * where the concern is one of EMAIL_DECLINE_CATEGORIES (stolen photos). Display only.
 *
 * @param {string|null} category - the flag category
 * @returns {Array<string>}
 */
export const getCloseOutcomes = category =>
  CLOSE_OUTCOMES.filter(
    outcome =>
      outcome !== CLOSE_OUTCOME_DECLINE_EMAIL || EMAIL_DECLINE_CATEGORIES.includes(category)
  );

/**
 * May a suspected under-18 be cleared without the lead's note (B13(5) display)? Clients only,
 * when Stripe Identity is Verified. Models never (CEO decision 01/12/2026: Stripe Connect
 * "verified" does not prove age; until B16 a model always needs the note). The server applies
 * the same rule; this only decides whether the note is asked for.
 *
 * @param {Object} profile - review payload
 * @returns {boolean}
 */
export const isReviewIdentityVerified = profile =>
  profile?.kind === REVIEW_KIND_CLIENT &&
  !profile?.identity?.ageCheckFailed &&
  profile?.identity?.status === 'verified';

/**
 * DD/MM/YYYY, HH:mm in UK time (decided-by panels and Recently decided).
 * @param {string|Date} value
 * @returns {string|null}
 */
export const formatUkDateTime = value => {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) {
    return null;
  }
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: UK_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date);
  return `${formatUkDate(date)}, ${time}`;
};

/**
 * Filter queue rows for a tab.
 * @param {Array<Object>} items
 * @param {string} tab
 * @returns {Array<Object>}
 */
export const filterQueueItems = (items, tab) => {
  const rows = Array.isArray(items) ? items : [];
  if (tab === QUEUE_TAB_MODELS) {
    return rows.filter(r => r.type === REVIEW_KIND_MODEL);
  }
  if (tab === QUEUE_TAB_CLIENTS) {
    return rows.filter(r => r.type === REVIEW_KIND_CLIENT);
  }
  if (tab === QUEUE_TAB_DECIDED) {
    return [];
  }
  return rows;
};

/**
 * DD/MM/YYYY in UK time (standing rule for dates).
 * @param {string|Date} value
 * @returns {string|null}
 */
export const formatUkDate = value => {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) {
    return null;
  }
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: UK_TIME_ZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
};

/**
 * How long ago, as a unit and a count for the "x days ago" message.
 * Under an hour = 'justNow'; under a day = hours; otherwise whole calendar days (24h periods).
 *
 * @param {string|Date} value
 * @param {Date} [now]
 * @returns {{unit: ('justNow'|'hours'|'days'), count: number}|null}
 */
export const getTimeAgo = (value, now = new Date()) => {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) {
    return null;
  }
  const diff = Math.max(0, now.getTime() - date.getTime());
  if (diff < HOUR_MS) {
    return { unit: 'justNow', count: 0 };
  }
  if (diff < DAY_MS) {
    return { unit: 'hours', count: Math.floor(diff / HOUR_MS) };
  }
  return { unit: 'days', count: Math.floor(diff / DAY_MS) };
};

/**
 * The longest wait in the queue, in whole days (for the summary line).
 * @param {Array<Object>} items
 * @param {Date} [now]
 * @returns {number|null}
 */
export const getLongestWaitDays = (items, now = new Date()) => {
  const times = (items || [])
    .map(r => (r.submittedAt ? Date.parse(r.submittedAt) : NaN))
    .filter(t => !Number.isNaN(t));
  if (times.length === 0) {
    return null;
  }
  return Math.floor(Math.max(0, now.getTime() - Math.min(...times)) / DAY_MS);
};

/**
 * Companies House search link for a company number (R04). Confirmed working 07/11/2026:
 * https://find-and-update.company-information.service.gov.uk/search/companies?q=00445790
 * returns the company as the first result.
 *
 * @param {string} companyNumber
 * @returns {string|null}
 */
export const getCompaniesHouseSearchUrl = companyNumber => {
  const number = typeof companyNumber === 'string' ? companyNumber.trim() : '';
  if (!number) {
    return null;
  }
  return `https://find-and-update.company-information.service.gov.uk/search/companies?q=${encodeURIComponent(
    number
  )}`;
};

/**
 * Status word -> chip style (the rt-status colours: green done, amber in progress, grey not
 * started / unknown). Uses the BookingStatusChip styles.
 * @param {string} status
 * @returns {string}
 */
export const getStatusChipStyle = status =>
  status === 'verified' ? 'accepted' : status === 'in-progress' ? 'requested' : 'cancelled';

/**
 * Rebuild image entities (what ResponsiveImage and the profile gallery expect) from the
 * server's trimmed images.
 * @param {Array<Object>} images - [{ id, variants }]
 * @returns {Array<Object>}
 */
export const toImageEntities = images =>
  (images || []).map(img => ({
    id: new UUID(img.id),
    type: 'image',
    attributes: { variants: img.variants || {} },
  }));

/**
 * The listing price as a Money object, or null.
 * @param {{amount: number, currency: string}} price
 * @returns {Money|null}
 */
export const toMoney = price =>
  price && typeof price.amount === 'number' && price.currency
    ? new Money(price.amount, price.currency)
    : null;

/**
 * PC-19: the profile photo on a review payload (the client's, or the model author's), as the
 * page should show it. `unreadable` = the server says there is a photo but sent no viewable
 * variant: the page says "do not approve" and Approve is disabled (the server refuses it too).
 * `fullUrl` is the full-size image the photo links to (Fable 9), or the shown one.
 * @param {Object} profile - review payload
 * @returns {{hasPhoto: boolean, url: string|null, fullUrl: string|null, unreadable: boolean}}
 */
export const getReviewPhoto = profile => {
  const who = profile?.kind === REVIEW_KIND_CLIENT ? profile?.person : profile?.author;
  const variants = who?.photo?.variants || {};
  const url = (variants['scaled-medium'] || variants['square-small2x'])?.url || null;
  const fullUrl = url ? variants['scaled-xlarge']?.url || url : null;
  const hasPhoto = who?.hasPhoto === true;
  return { hasPhoto, url, fullUrl, unreadable: hasPhoto && !url };
};

/**
 * A minimal author entity for the profile sections (display name + bio only).
 * @param {Object} author - { displayName, bio }
 * @returns {Object}
 */
export const toAuthorEntity = author => ({
  type: 'user',
  attributes: {
    profile: { displayName: author?.displayName || '', bio: author?.bio || null },
  },
});

/**
 * Label for an enum user field option from the app config (e.g. industry), else the raw value.
 * @param {Object} config - app config
 * @param {string} key - user field key
 * @param {string} value - option
 * @returns {string|null}
 */
export const getUserFieldOptionLabel = (config, key, value) => {
  if (!value) {
    return null;
  }
  const field = (config?.user?.userFields || []).find(f => f.key === key);
  const option = (field?.enumOptions || []).find(o => `${o.option}` === `${value}`);
  return option?.label || value;
};
