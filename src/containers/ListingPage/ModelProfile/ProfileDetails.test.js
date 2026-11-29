import React from 'react';
import '@testing-library/jest-dom';

import { getDefaultConfiguration, renderWithProviders as render } from '../../../util/testHelpers';

import ProfileDetails, { ProfileAbout } from './ProfileDetails';

describe('ProfileDetails ethnicity (PC-10)', () => {
  const config = getDefaultConfiguration();
  const renderDetails = publicData =>
    render(<ProfileDetails publicData={publicData} config={config} reviews={[]} />, { config });

  it('hides an ethnicity saved without consent', () => {
    const { queryByText } = renderDetails({ ethnicity: ['black'], gender: 'female' });
    expect(queryByText('ListingPage.factEthnicity')).not.toBeInTheDocument();
  });

  it('shows ethnicity when the model has consented', () => {
    const { getByText } = renderDetails({
      ethnicity: ['black'],
      ethnicityConsent: { version: 'ethnicity-display-v1', agreedAt: '2026-11-29T12:00:00Z' },
    });
    expect(getByText('ListingPage.factEthnicity')).toBeInTheDocument();
  });
});

describe('ProfileDetails "Checked before going live" (PC-18)', () => {
  it('lists only the team review, not an ID check that is not live', () => {
    const config = getDefaultConfiguration();
    const { getByText, queryByText } = render(
      <ProfileDetails publicData={{}} config={config} reviews={[]} />,
      { config }
    );
    expect(getByText('ListingPage.checkedProfile')).toBeInTheDocument();
    expect(queryByText('ListingPage.checkedId')).not.toBeInTheDocument();
  });
});

const authorWithBio = bio => ({ attributes: { profile: { bio } } });

describe('ProfileAbout (tester F, F4)', () => {
  it('shows the bio as an "About" section, as plain text with line breaks kept', () => {
    const bio = 'Editorial and commercial model.\nHappy to travel. www.example.com';
    const { getByRole, container } = render(<ProfileAbout author={authorWithBio(bio)} />);

    expect(getByRole('heading', { name: 'ListingPage.aboutTitle' })).toBeInTheDocument();
    const paragraph = container.querySelector('p');
    expect(paragraph.textContent).toEqual(bio);
    // Nothing in a bio is turned into a link.
    expect(container.querySelector('a')).toBeNull();
  });

  it('hides the section when there is no bio', () => {
    [undefined, null, '', '   \n  '].forEach(bio => {
      const { container, unmount } = render(<ProfileAbout author={authorWithBio(bio)} />);
      expect(container).toBeEmptyDOMElement();
      unmount();
    });

    const { container } = render(<ProfileAbout author={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});
