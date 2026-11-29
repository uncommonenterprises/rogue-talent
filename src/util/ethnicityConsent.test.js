import { listingFields } from '../config/configListing';
import { validFilterParams } from '../containers/SearchPage/SearchPage.shared';

import {
  ETHNICITY_CONSENT_FORM_VALUE,
  ETHNICITY_CONSENT_VERSION,
  ethnicityPublicDataForSave,
  hasEthnicityConsent,
  initialEthnicityConsentFormValue,
  isEthnicityConsentTicked,
  withConsentedEthnicityOnly,
} from './ethnicityConsent';

const NOW = new Date('2026-11-29T12:00:00.000Z');
const CONSENT = { version: ETHNICITY_CONSENT_VERSION, agreedAt: '2026-11-01T09:00:00.000Z' };

describe('PC-10 ethnicity listing field config', () => {
  const ethnicity = listingFields.find(f => f.key === 'ethnicity');

  it('is optional', () => {
    expect(ethnicity.saveConfig.isRequired).toBe(false);
  });

  it('is not a search filter and is not indexed for search by the app', () => {
    expect(ethnicity.filterConfig.showFilter).toBe(false);
    expect(ethnicity.filterConfig.indexForSearch).toBe(false);
  });

  it('is a multi-enum field, which Sharetribe keyword search never indexes', () => {
    // Keyword search covers title, description and `text` extended data only.
    expect(ethnicity.schemaType).toBe('multi-enum');
  });

  it('drops a hand-typed ethnicity filter from the search query', () => {
    const params = { pub_ethnicity: 'has_any:black', pub_hair_colour: 'black' };
    const filtered = validFilterParams(params, {
      listingFieldsConfig: listingFields,
      defaultFiltersConfig: [],
      listingCategories: [],
      currentPathParams: { listingType: 'model-profile' },
    });
    expect(filtered).not.toHaveProperty('pub_ethnicity');
    expect(filtered).toHaveProperty('pub_hair_colour', 'black');
  });
});

describe('hasEthnicityConsent', () => {
  it('is true only when a consent record with a timestamp is saved', () => {
    expect(hasEthnicityConsent({ ethnicityConsent: CONSENT })).toBe(true);
    expect(hasEthnicityConsent({ ethnicityConsent: null })).toBe(false);
    expect(hasEthnicityConsent({ ethnicityConsent: true })).toBe(false);
    expect(hasEthnicityConsent({ ethnicityConsent: { version: 'x' } })).toBe(false);
    expect(hasEthnicityConsent({})).toBe(false);
    expect(hasEthnicityConsent(undefined)).toBe(false);
  });
});

describe('withConsentedEthnicityOnly', () => {
  it('hides an ethnicity value saved without consent (existing test profiles)', () => {
    const publicData = { ethnicity: ['black'], gender: 'female' };
    expect(withConsentedEthnicityOnly(publicData)).toEqual({ gender: 'female' });
    // The stored data itself is left alone.
    expect(publicData.ethnicity).toEqual(['black']);
  });

  it('keeps the value when consent is recorded', () => {
    const publicData = { ethnicity: ['black'], ethnicityConsent: CONSENT };
    expect(withConsentedEthnicityOnly(publicData)).toBe(publicData);
  });

  it('returns the input untouched when there is no ethnicity', () => {
    const publicData = { gender: 'female' };
    expect(withConsentedEthnicityOnly(publicData)).toBe(publicData);
    expect(withConsentedEthnicityOnly(undefined)).toBeUndefined();
  });
});

describe('consent form value', () => {
  it('reads the tick from the FieldCheckbox array value', () => {
    expect(isEthnicityConsentTicked([ETHNICITY_CONSENT_FORM_VALUE])).toBe(true);
    expect(isEthnicityConsentTicked([])).toBe(false);
    expect(isEthnicityConsentTicked(undefined)).toBe(false);
  });

  it('starts ticked only when consent is recorded', () => {
    expect(initialEthnicityConsentFormValue({ ethnicityConsent: CONSENT })).toEqual([
      ETHNICITY_CONSENT_FORM_VALUE,
    ]);
    expect(initialEthnicityConsentFormValue({ ethnicity: ['white'] })).toEqual([]);
  });
});

describe('ethnicityPublicDataForSave', () => {
  const ticked = [ETHNICITY_CONSENT_FORM_VALUE];

  it('saves the value and a new consent record when ticked', () => {
    expect(
      ethnicityPublicDataForSave({ ethnicity: ['mixed'], consentFormValue: ticked, now: NOW })
    ).toEqual({
      ethnicity: ['mixed'],
      ethnicityConsent: { version: ETHNICITY_CONSENT_VERSION, agreedAt: NOW.toISOString() },
    });
  });

  it('does not save the value when the box is not ticked', () => {
    expect(
      ethnicityPublicDataForSave({ ethnicity: ['mixed'], consentFormValue: [], now: NOW })
    ).toEqual({ ethnicity: null, ethnicityConsent: null });
  });

  it('clears an existing value and consent when the tick is removed', () => {
    expect(
      ethnicityPublicDataForSave({
        ethnicity: ['mixed'],
        consentFormValue: [],
        existingPublicData: { ethnicity: ['mixed'], ethnicityConsent: CONSENT },
        now: NOW,
      })
    ).toEqual({ ethnicity: null, ethnicityConsent: null });
  });

  it('records no consent when ticked with nothing selected', () => {
    expect(
      ethnicityPublicDataForSave({ ethnicity: [], consentFormValue: ticked, now: NOW })
    ).toEqual({ ethnicity: null, ethnicityConsent: null });
    expect(
      ethnicityPublicDataForSave({ ethnicity: null, consentFormValue: ticked, now: NOW })
    ).toEqual({ ethnicity: null, ethnicityConsent: null });
  });

  it('keeps the original consent time when saving again with the same wording', () => {
    expect(
      ethnicityPublicDataForSave({
        ethnicity: ['mixed', 'white'],
        consentFormValue: ticked,
        existingPublicData: { ethnicity: ['mixed'], ethnicityConsent: CONSENT },
        now: NOW,
      })
    ).toEqual({ ethnicity: ['mixed', 'white'], ethnicityConsent: CONSENT });
  });

  it('records a fresh consent when the earlier one was for different wording', () => {
    const old = { version: 'older-wording', agreedAt: '2026-01-01T00:00:00.000Z' };
    expect(
      ethnicityPublicDataForSave({
        ethnicity: ['mixed'],
        consentFormValue: ticked,
        existingPublicData: { ethnicity: ['mixed'], ethnicityConsent: old },
        now: NOW,
      }).ethnicityConsent
    ).toEqual({ version: ETHNICITY_CONSENT_VERSION, agreedAt: NOW.toISOString() });
  });
});
