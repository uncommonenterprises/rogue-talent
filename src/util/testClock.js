/**
 * TEST-ONLY. Pins "now" for the test file that imports it, so date-based tests give the same
 * result on any day they run (a picker test once failed on 29/11/2026 because a date showed in
 * two overlapping months).
 *
 * Import it FIRST in the test file, before the code under test: some modules read today's date
 * once, when they load (e.g. BookingDatesForm's TODAY), so the clock must be pinned before then.
 *
 * Only Date is faked. setTimeout and the other timer APIs stay real, so testing-library's waitFor
 * and promise flushing work as normal. The pinned time does not move during the file's tests.
 *
 * Never import this from app code.
 */

// Tue 10 Nov 2026, 10:00 UK time (GMT, so = UTC). Mid-month and mid-week on purpose: the days
// around it never fall in another month's grid, and the 48-hour and 1-week notice windows stay
// inside November.
export const TEST_NOW = new Date('2026-11-10T10:00:00.000Z');

const REAL_APIS = [
  'hrtime',
  'nextTick',
  'performance',
  'queueMicrotask',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'requestIdleCallback',
  'cancelIdleCallback',
  'setImmediate',
  'clearImmediate',
  'setInterval',
  'clearInterval',
  'setTimeout',
  'clearTimeout',
];

jest.useFakeTimers({ now: TEST_NOW.getTime(), doNotFake: REAL_APIS });
