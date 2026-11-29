/**
 * server/api-util/userLock.js
 * ---------------------------------------------------------------------------
 * A per-user, IN-PROCESS lock (Fable review 29/11/2026, finding 1: two reviewers acting on the
 * same person at the same moment could interleave, e.g. an approve granting booking rights after
 * a flag had revoked them).
 *
 * withUserLock(userId, fn) runs fn only after every earlier fn for the same user has settled, so
 * review actions (and the invariant sweep's fixes) on one person run one at a time, each starting
 * from a fresh read. Different people never wait for each other.
 *
 * SCOPE: this only serialises work inside ONE Node process. Rogue Talent runs a SINGLE Railway
 * instance, so today that is every review action. If we ever run more than one instance, this
 * lock no longer covers everything; the re-read after every write (reviewActions.js) and the
 * 10-minute invariant sweep (reviewInvariants.js) are the backstops that still hold, and a shared
 * lock (or a database row lock) should replace this.
 */

const locks = new Map(); // key -> the promise the next caller must wait for

/**
 * Run fn while holding the lock for this key. Resolves/rejects with fn's result. A rejection never
 * blocks the next caller.
 *
 * @param {string} key - the user id (compared lower-case)
 * @param {Function} fn - () => Promise|value
 * @returns {Promise<*>}
 */
const withUserLock = (key, fn) => {
  const k = String(key || '').toLowerCase();
  const previous = locks.get(k) || Promise.resolve();
  const run = previous.then(() => fn());
  const settled = run.then(() => undefined, () => undefined);
  locks.set(k, settled);
  settled.then(() => {
    if (locks.get(k) === settled) {
      locks.delete(k);
    }
  });
  return run;
};

/**
 * How many keys are currently locked (tests).
 * @returns {number}
 */
const lockedCount = () => locks.size;

module.exports = { withUserLock, lockedCount };
