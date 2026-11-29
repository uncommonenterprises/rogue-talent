import React, { useState, useEffect } from 'react';
import { Field, Form as FinalForm } from 'react-final-form';
import arrayMutators from 'final-form-arrays';
import classNames from 'classnames';

// Import util modules
import { FormattedMessage, useIntl } from '../../../../util/reactIntl';
import { displayDescription } from '../../../../util/configHelpers.js';
import { useConfiguration } from '../../../../context/configurationContext.js';
import { EXTENDED_DATA_SCHEMA_TYPES, SCHEMA_TYPE_LONG, propTypes } from '../../../../util/types';
import {
  isFieldForCategory,
  isFieldForListingType,
  isValidCurrencyForTransactionProcess,
} from '../../../../util/fieldHelpers';
import { maxLength, required, composeValidators } from '../../../../util/validators';
import { UNIT_IN, swapLabelUnit } from '../../../../util/lengthUnits';
import {
  ETHNICITY_CONSENT_FORM_FIELD,
  ETHNICITY_CONSENT_FORM_VALUE,
  ETHNICITY_FIELD_KEY,
  isEthnicityConsentTicked,
} from '../../../../util/ethnicityConsent';

// Import shared components
import {
  Form,
  Button,
  FieldCheckbox,
  FieldSelect,
  FieldTextInput,
  Heading,
  CustomExtendedDataField,
} from '../../../../components';

// Import modules from parent directory
import {
  INCHES_SWITCH_FIELD_KEYS,
  MEASUREMENTS_SECTION_ID,
  PROFILE_FIELD_DISPLAY,
  groupProfileFields,
  isFullWidthProfileField,
} from '../profileFieldSections';
import { WizardActions, wizardPrimaryButtonClassName } from '../WizardShell/WizardShell';

// Import modules from this directory
import { HowToMeasure, MeasurementUnitSwitch, useMeasurementUnit } from './MeasurementsHelp';
import css from './EditListingDetailsForm.module.css';

const TITLE_MAX_LENGTH = 60;

// Show various error messages
const ErrorMessage = props => {
  const { fetchErrors } = props;
  const { updateListingError, createListingDraftError, showListingsError } = fetchErrors || {};
  const errorMessage = updateListingError ? (
    <FormattedMessage id="EditListingDetailsForm.updateFailed" />
  ) : createListingDraftError ? (
    <FormattedMessage id="EditListingDetailsForm.createListingDraftError" />
  ) : showListingsError ? (
    <FormattedMessage id="EditListingDetailsForm.showListingFailed" />
  ) : null;

  if (errorMessage) {
    return <p className={css.error}>{errorMessage}</p>;
  }
  return null;
};

// Hidden input field
const FieldHidden = props => {
  const { name } = props;
  return (
    <Field id={name} name={name} type="hidden" className={css.unitTypeHidden}>
      {fieldRenderProps => <input {...fieldRenderProps?.input} />}
    </Field>
  );
};

// Field component that either allows selecting listing type (if multiple types are available)
// or just renders hidden fields:
// - listingType              Set of predefined configurations for each listing type
// - transactionProcessAlias  Initiate correct transaction against Marketplace API
// - unitType                 Main use case: pricing unit
const FieldSelectListingType = props => {
  const {
    name,
    listingTypes,
    hasPredefinedListingType,
    onListingTypeChange,
    formApi,
    formId,
    intl,
  } = props;
  const hasMultipleListingTypes = listingTypes?.length > 1;

  const handleOnChange = value => {
    const selectedListingType = listingTypes.find(config => config.listingType === value);
    formApi.change('transactionProcessAlias', selectedListingType.transactionProcessAlias);
    formApi.change('unitType', selectedListingType.unitType);

    if (onListingTypeChange) {
      onListingTypeChange(selectedListingType);
    }
  };
  const getListingTypeLabel = listingType => {
    const listingTypeConfig = listingTypes.find(config => config.listingType === listingType);
    return listingTypeConfig ? listingTypeConfig.label : listingType;
  };

  return hasMultipleListingTypes && !hasPredefinedListingType ? (
    <>
      <FieldSelect
        id={formId ? `${formId}.${name}` : name}
        name={name}
        className={css.listingTypeSelect}
        label={intl.formatMessage({ id: 'EditListingDetailsForm.listingTypeLabel' })}
        validate={required(
          intl.formatMessage({ id: 'EditListingDetailsForm.listingTypeRequired' })
        )}
        onChange={handleOnChange}
      >
        <option disabled value="">
          {intl.formatMessage({ id: 'EditListingDetailsForm.listingTypePlaceholder' })}
        </option>
        {listingTypes.map(config => {
          const type = config.listingType;
          return (
            <option key={type} value={type}>
              {config.label}
            </option>
          );
        })}
      </FieldSelect>
      <FieldHidden name="transactionProcessAlias" />
      <FieldHidden name="unitType" />
    </>
  ) : hasMultipleListingTypes && hasPredefinedListingType ? (
    <div className={css.listingTypeSelect}>
      <Heading as="h5" rootClassName={css.selectedLabel}>
        {intl.formatMessage({ id: 'EditListingDetailsForm.listingTypeLabel' })}
      </Heading>
      <p className={css.selectedValue}>{getListingTypeLabel(formApi.getFieldState(name)?.value)}</p>
      <FieldHidden name={name} />
      <FieldHidden name="transactionProcessAlias" />
      <FieldHidden name="unitType" />
    </div>
  ) : (
    <>
      <FieldHidden name={name} />
      <FieldHidden name="transactionProcessAlias" />
      <FieldHidden name="unitType" />
    </>
  );
};

// Finds the correct subcategory within the given categories array based on the provided categoryIdToFind.
const findCategoryConfig = (categories, categoryIdToFind) => {
  return categories?.find(category => category.id === categoryIdToFind);
};

/**
 * Recursively render subcategory field inputs if there are subcategories available.
 * This function calls itself with updated props to render nested category fields.
 * The select field is used for choosing a category or subcategory.
 */
const CategoryField = props => {
  const { currentCategoryOptions, level, values, prefix, handleCategoryChange, intl } = props;

  const currentCategoryKey = `${prefix}${level}`;

  const categoryConfig = findCategoryConfig(currentCategoryOptions, values[`${prefix}${level}`]);

  return (
    <>
      {currentCategoryOptions ? (
        <FieldSelect
          key={currentCategoryKey}
          id={currentCategoryKey}
          name={currentCategoryKey}
          className={css.listingTypeSelect}
          onChange={event => handleCategoryChange(event, level, currentCategoryOptions)}
          label={intl.formatMessage(
            { id: 'EditListingDetailsForm.categoryLabel' },
            { categoryLevel: currentCategoryKey }
          )}
          validate={required(
            intl.formatMessage(
              { id: 'EditListingDetailsForm.categoryRequired' },
              { categoryLevel: currentCategoryKey }
            )
          )}
        >
          <option disabled value="">
            {intl.formatMessage(
              { id: 'EditListingDetailsForm.categoryPlaceholder' },
              { categoryLevel: currentCategoryKey }
            )}
          </option>

          {currentCategoryOptions.map(option => (
            <option key={option.id} value={option.id}>
              {option.name}
            </option>
          ))}
        </FieldSelect>
      ) : null}

      {categoryConfig?.subcategories?.length > 0 ? (
        <CategoryField
          currentCategoryOptions={categoryConfig.subcategories}
          level={level + 1}
          values={values}
          prefix={prefix}
          handleCategoryChange={handleCategoryChange}
          intl={intl}
        />
      ) : null}
    </>
  );
};

const FieldSelectCategory = props => {
  useEffect(() => {
    checkIfInitialValuesExist();
  }, []);

  const { prefix, listingCategories, formApi, intl, setAllCategoriesChosen, values } = props;

  // Counts the number of selected categories in the form values based on the given prefix.
  const countSelectedCategories = () => {
    return Object.keys(values).filter(key => key.startsWith(prefix)).length;
  };

  // Checks if initial values exist for categories and sets the state accordingly.
  // If initial values exist, it sets `allCategoriesChosen` state to true; otherwise, it sets it to false
  const checkIfInitialValuesExist = () => {
    const count = countSelectedCategories(values, prefix);
    setAllCategoriesChosen(count > 0);
  };

  // If a parent category changes, clear all child category values
  const handleCategoryChange = (category, level, currentCategoryOptions) => {
    const selectedCatLenght = countSelectedCategories();
    if (level < selectedCatLenght) {
      for (let i = selectedCatLenght; i > level; i--) {
        formApi.change(`${prefix}${i}`, null);
      }
    }
    const categoryConfig = findCategoryConfig(currentCategoryOptions, category).subcategories;
    setAllCategoriesChosen(!categoryConfig || categoryConfig.length === 0);
  };

  return (
    <CategoryField
      currentCategoryOptions={listingCategories}
      level={1}
      values={values}
      prefix={prefix}
      handleCategoryChange={handleCategoryChange}
      intl={intl}
    />
  );
};

// Namespaced form-field key for a listing field (matches the CustomExtendedDataField names).
const namespacedFieldKey = fieldConfig => {
  const { key, scope } = fieldConfig;
  return scope === 'public' ? `pub_${key}` : `priv_${key}`;
};

// Whether a listing field should render on this step for the given listing type + categories.
// Extracted to module scope so the "Still needed" checklist and the rendered fields share the
// exact same eligibility rule (they can't drift apart).
const isEligibleListingField = (fieldConfig, listingType, targetCategoryIds) => {
  const { schemaType, scope } = fieldConfig || {};
  return (
    EXTENDED_DATA_SCHEMA_TYPES.includes(schemaType) &&
    ['public', 'private'].includes(scope) &&
    isFieldForListingType(listingType, fieldConfig) &&
    isFieldForCategory(targetCategoryIds, fieldConfig)
  );
};

// Scroll to (and focus) a field from the "Still needed" checklist. Each rendered field is
// wrapped in an anchor `<div id="field-<namespacedKey>">`, so this works uniformly for every
// schema type (text/select/checkbox group) without each Field component forwarding an id.
const scrollToField = namespacedKey => {
  if (typeof document === 'undefined') {
    return;
  }
  const anchor = document.getElementById(`field-${namespacedKey}`);
  if (!anchor) {
    return;
  }
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  anchor.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'center' });
  const focusable = anchor.querySelector('input, select, textarea');
  if (focusable) {
    focusable.focus({ preventScroll: true });
  }
};

// Whether the cm / inches switch applies to this field (a listed key with a number value).
const isInchesSwitchField = fieldConfig =>
  INCHES_SWITCH_FIELD_KEYS.includes(fieldConfig?.key) &&
  fieldConfig?.schemaType === SCHEMA_TYPE_LONG;

// PC-10: ethnicity's own explicit-consent tick, under the ethnicity field. The value is saved
// only if this is ticked (EditListingDetailsPanel), so say so when it's filled in but unticked.
const EthnicityConsent = props => {
  const { formId, values, namespacedKey } = props;
  const consentId = `${formId}.${ETHNICITY_CONSENT_FORM_FIELD}`;
  const selected = values[namespacedKey];
  const hasSelection = Array.isArray(selected) ? selected.length > 0 : selected != null;
  const isTicked = isEthnicityConsentTicked(values[ETHNICITY_CONSENT_FORM_FIELD]);
  return (
    <div className={css.ethnicityConsent}>
      <FieldCheckbox
        id={consentId}
        name={ETHNICITY_CONSENT_FORM_FIELD}
        value={ETHNICITY_CONSENT_FORM_VALUE}
        label={<FormattedMessage id="EditListingDetailsForm.ethnicityConsentLabel" />}
      />
      {hasSelection && !isTicked ? (
        <p className={css.ethnicityConsentNote} role="status">
          <FormattedMessage id="EditListingDetailsForm.ethnicityConsentNotTicked" />
        </p>
      ) : null}
    </div>
  );
};

const AddListingFields = props => {
  const {
    listingType,
    listingFieldsConfig,
    selectedCategories,
    formId,
    intl,
    measurementUnit,
    onMeasurementUnitChange,
    values = {},
  } = props;
  const targetCategoryIds = Object.values(selectedCategories);

  const isEligible = fieldConfig =>
    isEligibleListingField(fieldConfig, listingType, targetCategoryIds);

  const renderField = fieldConfig => {
    const namespacedKey = namespacedFieldKey(fieldConfig);
    const cellClasses = classNames(css.fieldAnchor, css.fieldCell, {
      [css.fieldCellFullWidth]: isFullWidthProfileField(fieldConfig),
    });
    // Switching units remounts the field so its validation messages switch units too. The
    // value itself is kept: the form always holds whole centimetres.
    const isLengthField = isInchesSwitchField(fieldConfig);
    return (
      <div key={namespacedKey} id={`field-${namespacedKey}`} className={cellClasses}>
        <CustomExtendedDataField
          key={isLengthField ? measurementUnit : namespacedKey}
          displayInInches={isLengthField && measurementUnit === UNIT_IN}
          className={css.field}
          name={namespacedKey}
          fieldConfig={fieldConfig}
          defaultRequiredMessage={intl.formatMessage({
            id: 'EditListingDetailsForm.defaultRequiredMessage',
          })}
          formId={formId}
          displayAs={PROFILE_FIELD_DISPLAY[fieldConfig.key]}
          hintBelowInput
        />
        {fieldConfig.key === ETHNICITY_FIELD_KEY ? (
          <EthnicityConsent formId={formId} values={values} namespacedKey={namespacedKey} />
        ) : null}
      </div>
    );
  };

  // Sections: Basics, Measurements, Style & experience, Your links (profileFieldSections.js).
  // Any eligible field not listed there is added to the default section, never dropped.
  const sections = groupProfileFields(listingFieldsConfig.filter(isEligible));

  return (
    <>
      {sections.map(section => {
        // Measurements gets a "How to measure" guide and a cm / in switch, but only when it
        // holds at least one of the length fields they're about.
        const hasLengthFields =
          section.id === MEASUREMENTS_SECTION_ID && section.fields.some(isInchesSwitchField);
        const heading = (
          <h2 className={css.sectionHeading}>{intl.formatMessage({ id: section.labelId })}</h2>
        );
        return (
          <section key={section.id} className={css.fieldSection}>
            {hasLengthFields ? (
              <>
                <div className={css.sectionHeader}>
                  {heading}
                  <MeasurementUnitSwitch
                    formId={formId}
                    unit={measurementUnit}
                    onChange={onMeasurementUnitChange}
                  />
                </div>
                <HowToMeasure fieldKeys={section.fields.map(f => f.key)} />
              </>
            ) : (
              heading
            )}
            <div className={css.fieldGrid}>{section.fields.map(renderField)}</div>
          </section>
        );
      })}
    </>
  );
};

// Return configuration for given listingType
const getListingTypeConfig = (config, listingType) => {
  return config.listing.listingTypes?.find(config => config.listingType === listingType);
};

/**
 * Form that asks title, description, transaction process and unit type for pricing
 * In addition, it asks about custom fields according to marketplace-custom-config.js
 *
 * @component
 * @param {Object} props
 * @param {string} [props.className] - Custom class that extends the default class for the root element
 * @param {string} [props.formId] - The form id
 * @param {boolean} props.disabled - Whether the form is disabled
 * @param {boolean} props.ready - Whether the form is ready
 * @param {boolean} props.updated - Whether the form is updated
 * @param {boolean} props.updateInProgress - Whether the update is in progress
 * @param {Object} props.fetchErrors - The fetch errors object
 * @param {propTypes.error} [props.fetchErrors.createListingDraftError] - The create listing draft error
 * @param {propTypes.error} [props.fetchErrors.showListingsError] - The show listings error
 * @param {propTypes.error} [props.fetchErrors.updateListingError] - The update listing error
 * @param {Function} props.pickSelectedCategories - The pick selected categories function
 * @param {Array<Object>} props.selectableListingTypes - The selectable listing types
 * @param {boolean} props.hasPredefinedListingType - Whether the listing type is already saved or predefined through URL
 * @param {propTypes.listingFields} props.listingFieldsConfig - The listing fields config
 * @param {string} props.listingCurrency - The listing currency
 * @param {string} props.saveActionMsg - The save action message
 * @param {boolean} [props.autoFocus] - Whether the form should autofocus
 * @param {Function} props.onListingTypeChange - The listing type change function
 * @param {Function} props.onSubmit - The submit function
 * @param {Object} [props.backLinkProps] - NamedLink props for the wizard's "Back" link
 * @returns {JSX.Element}
 */
const EditListingDetailsForm = props => (
  <FinalForm
    {...props}
    mutators={{ ...arrayMutators }}
    render={formRenderProps => {
      const {
        autoFocus,
        className,
        disabled,
        ready,
        formId = 'EditListingDetailsForm',
        form: formApi,
        handleSubmit,
        onListingTypeChange,
        invalid,
        errors,
        pristine,
        marketplaceCurrency,
        marketplaceName,
        selectableListingTypes,
        selectableCategories,
        hasPredefinedListingType = false,
        hasExistingTitle = false,
        pickSelectedCategories,
        categoryPrefix,
        saveActionMsg,
        backLinkProps,
        updated,
        updateInProgress,
        fetchErrors,
        listingFieldsConfig = [],
        listingCurrency,
        values,
      } = formRenderProps;

      const intl = useIntl();
      const { listingType, transactionProcessAlias, unitType } = values;
      const [allCategoriesChosen, setAllCategoriesChosen] = useState(false);
      // cm / inches for the length measurements: display only, never saved to the listing.
      const [measurementUnit, setMeasurementUnit] = useMeasurementUnit();

      const titleRequiredMessage = intl.formatMessage({
        id: 'EditListingDetailsForm.titleRequired',
      });
      const maxLengthMessage = intl.formatMessage(
        { id: 'EditListingDetailsForm.maxLength' },
        {
          maxLength: TITLE_MAX_LENGTH,
        }
      );

      // Determine the currency to validate:
      // - If editing an existing listing, use the listing's currency.
      // - If creating a new listing, fall back to the default marketplace currency.
      const currencyToCheck = listingCurrency || marketplaceCurrency;

      // Verify if the selected listing type's transaction process supports the chosen currency.
      // This checks compatibility between the transaction process
      // and the marketplace or listing currency.
      const isCompatibleCurrency = isValidCurrencyForTransactionProcess(
        transactionProcessAlias,
        currencyToCheck
      );

      const maxLength60Message = maxLength(maxLengthMessage, TITLE_MAX_LENGTH);

      const hasCategories = selectableCategories && selectableCategories.length > 0;
      const showCategories = listingType && hasCategories;

      const showTitle = hasCategories ? allCategoriesChosen : listingType;

      const config = useConfiguration();
      const listingTypeConfig = getListingTypeConfig(config, listingType);
      const showDescriptionMaybe = displayDescription(listingTypeConfig);
      const showDescription = hasCategories
        ? allCategoriesChosen && showDescriptionMaybe
        : showDescriptionMaybe;

      const showListingFields = hasCategories ? allCategoriesChosen : listingType;

      const classes = classNames(css.root, className);
      const submitReady = (updated && pristine) || ready;
      const submitInProgress = updateInProgress;
      const hasMandatoryListingTypeData = listingType && transactionProcessAlias && unitType;
      const submitDisabled =
        invalid ||
        disabled ||
        submitInProgress ||
        !hasMandatoryListingTypeData ||
        !isCompatibleCurrency;

      // Surface *why* the disabled "Next" button is stuck: a live list of the required
      // listing fields that are still incomplete. Read off the same field validators the
      // fields themselves use (Final Form `errors`), filtered to the required, on-this-step
      // eligible fields — so this list and the wizard's tab-completion gate can't diverge.
      const targetCategoryIds = Object.values(pickSelectedCategories(values));
      const incompleteRequiredFields = showListingFields
        ? listingFieldsConfig
            .filter(f => isEligibleListingField(f, listingType, targetCategoryIds))
            .filter(f => !!f?.saveConfig?.isRequired)
            .map(f => {
              const label = f?.saveConfig?.label || f?.label;
              return {
                key: namespacedFieldKey(f),
                // Match the field's own label, e.g. "Waist (in)" while inches are shown.
                label:
                  measurementUnit === UNIT_IN && isInchesSwitchField(f)
                    ? swapLabelUnit(label, UNIT_IN)
                    : label,
              };
            })
            .filter(f => !!errors?.[f.key])
        : [];

      return (
        <Form className={classes} onSubmit={handleSubmit}>
          <ErrorMessage fetchErrors={fetchErrors} />

          <FieldSelectListingType
            name="listingType"
            listingTypes={selectableListingTypes}
            hasPredefinedListingType={hasPredefinedListingType}
            onListingTypeChange={onListingTypeChange}
            formApi={formApi}
            formId={formId}
            intl={intl}
          />

          {showCategories && isCompatibleCurrency && (
            <FieldSelectCategory
              values={values}
              prefix={categoryPrefix}
              listingCategories={selectableCategories}
              formApi={formApi}
              intl={intl}
              allCategoriesChosen={allCategoriesChosen}
              setAllCategoriesChosen={setAllCategoriesChosen}
            />
          )}

          {/* The display name (title) is collected in the "About you" step, which runs
              first and creates the draft — so it's hidden here once already set. */}
          {showTitle && !hasExistingTitle && isCompatibleCurrency && (
            <FieldTextInput
              id={`${formId}title`}
              name="title"
              className={css.title}
              type="text"
              label={intl.formatMessage({ id: 'EditListingDetailsForm.title' })}
              placeholder={intl.formatMessage({
                id: 'EditListingDetailsForm.titlePlaceholder',
              })}
              maxLength={TITLE_MAX_LENGTH}
              validate={composeValidators(required(titleRequiredMessage), maxLength60Message)}
              autoFocus={autoFocus}
            />
          )}

          {showDescription && isCompatibleCurrency && (
            <FieldTextInput
              id={`${formId}description`}
              name="description"
              className={css.description}
              type="textarea"
              label={intl.formatMessage({ id: 'EditListingDetailsForm.description' })}
              placeholder={intl.formatMessage({
                id: 'EditListingDetailsForm.descriptionPlaceholder',
              })}
              validate={required(
                intl.formatMessage({
                  id: 'EditListingDetailsForm.descriptionRequired',
                })
              )}
            />
          )}

          {showListingFields && isCompatibleCurrency && (
            <AddListingFields
              listingType={listingType}
              listingFieldsConfig={listingFieldsConfig}
              selectedCategories={pickSelectedCategories(values)}
              formId={formId}
              intl={intl}
              measurementUnit={measurementUnit}
              onMeasurementUnitChange={setMeasurementUnit}
              values={values}
            />
          )}

          {!isCompatibleCurrency && listingType && (
            <p className={css.error}>
              <FormattedMessage
                id="EditListingDetailsForm.incompatibleCurrency"
                values={{ marketplaceName, marketplaceCurrency }}
              />
            </p>
          )}

          {incompleteRequiredFields.length > 0 ? (
            pristine ? (
              <p className={css.stillNeededHelp}>
                <FormattedMessage id="EditListingDetailsForm.stillNeededHelp" />
              </p>
            ) : (
              <div className={css.stillNeeded}>
                <p className={css.stillNeededEyebrow}>
                  <FormattedMessage id="EditListingDetailsForm.stillNeededEyebrow" />
                </p>
                <ul className={css.stillNeededList}>
                  {incompleteRequiredFields.map(field => (
                    <li key={field.key} className={css.stillNeededListItem}>
                      <button
                        type="button"
                        className={css.stillNeededItem}
                        onClick={() => scrollToField(field.key)}
                      >
                        {field.label}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )
          ) : null}

          <WizardActions backLinkProps={backLinkProps}>
            <Button
              className={wizardPrimaryButtonClassName}
              type="submit"
              inProgress={submitInProgress}
              disabled={submitDisabled}
              ready={submitReady}
            >
              {saveActionMsg}
            </Button>
          </WizardActions>
        </Form>
      );
    }}
  />
);

export default EditListingDetailsForm;
