/**
 * PC-10 (OSA risk assessment, section 8) and Fable's legal answer L6, 29/11/2026.
 *
 * Ethnicity is special category data under UK GDPR. A model's ethnicity is:
 * - optional;
 * - saved only when she ticks its own explicit-consent box on "Your profile";
 * - shown on her profile only when that consent is recorded;
 * - not a search filter, and not in keyword search (multi-enum fields are never
 *   keyword-indexed by Sharetribe; only title, description and `text` fields are).
 *
 * The consent record lives on the listing's publicData next to the value, so every place
 * that shows the value can check it:
 *   publicData.ethnicityConsent = { version: 'ethnicity-display-v1', agreedAt: <ISO time> }
 *
 * Values saved before consent existed (test profiles) are left in place but are not shown
 * anywhere until the model ticks the box and saves again. If she saves without ticking,
 * the value is cleared.
 */

export const ETHNICITY_FIELD_KEY = 'ethnicity';
export const ETHNICITY_CONSENT_KEY = 'ethnicityConsent';
// Form-only field name for the tick (not a listing field, so not namespaced `pub_`).
export const ETHNICITY_CONSENT_FORM_FIELD = 'ethnicityConsent';
// FieldCheckbox stores an array of ticked values; this is the single value.
export const ETHNICITY_CONSENT_FORM_VALUE = 'agreed';
// Bump if the consent wording changes materially, so we know which wording each model saw.
export const ETHNICITY_CONSENT_VERSION = 'ethnicity-display-v1';

/**
 * Whether the listing records the model's consent to show her ethnicity.
 *
 * @param {Object} publicData listing public data
 * @returns {boolean}
 */
export const hasEthnicityConsent = publicData => {
  const consent = publicData?.[ETHNICITY_CONSENT_KEY];
  return !!consent && typeof consent === 'object' && typeof consent.agreedAt === 'string';
};

/**
 * Public data safe to display: the ethnicity value is removed unless consent is recorded.
 * Returns the same object when there is nothing to remove.
 *
 * @param {Object} publicData listing public data
 * @returns {Object}
 */
export const withConsentedEthnicityOnly = publicData => {
  if (!publicData || publicData[ETHNICITY_FIELD_KEY] == null || hasEthnicityConsent(publicData)) {
    return publicData;
  }
  const { [ETHNICITY_FIELD_KEY]: omitted, ...rest } = publicData;
  return rest;
};

/**
 * Whether the consent tick is ticked in the form values.
 *
 * @param {Array|boolean|undefined} formValue the form's ethnicityConsent value
 * @returns {boolean}
 */
export const isEthnicityConsentTicked = formValue =>
  Array.isArray(formValue) ? formValue.includes(ETHNICITY_CONSENT_FORM_VALUE) : formValue === true;

/**
 * Initial form value for the consent tick.
 *
 * @param {Object} publicData listing public data
 * @returns {Array<string>}
 */
export const initialEthnicityConsentFormValue = publicData =>
  hasEthnicityConsent(publicData) ? [ETHNICITY_CONSENT_FORM_VALUE] : [];

const hasValue = value => (Array.isArray(value) ? value.length > 0 : value != null);

/**
 * The publicData to save for ethnicity: the value and the consent record, both or neither.
 * The value is saved only if the tick is ticked. An existing consent timestamp is kept when
 * the model saves again with the same wording, so it records when she first agreed.
 *
 * @param {Object} params
 * @param {Array<string>|null} params.ethnicity the submitted ethnicity value
 * @param {Array|boolean} params.consentFormValue the submitted consent tick value
 * @param {Object} [params.existingPublicData] the listing's current public data
 * @param {Date} [params.now] for tests
 * @returns {{ ethnicity: Array<string>|null, ethnicityConsent: Object|null }}
 */
export const ethnicityPublicDataForSave = ({
  ethnicity,
  consentFormValue,
  existingPublicData,
  now = new Date(),
}) => {
  if (!isEthnicityConsentTicked(consentFormValue) || !hasValue(ethnicity)) {
    return { [ETHNICITY_FIELD_KEY]: null, [ETHNICITY_CONSENT_KEY]: null };
  }
  const existing = existingPublicData?.[ETHNICITY_CONSENT_KEY];
  const keepExisting =
    hasEthnicityConsent(existingPublicData) && existing.version === ETHNICITY_CONSENT_VERSION;
  return {
    [ETHNICITY_FIELD_KEY]: ethnicity,
    [ETHNICITY_CONSENT_KEY]: keepExisting
      ? existing
      : { version: ETHNICITY_CONSENT_VERSION, agreedAt: now.toISOString() },
  };
};
