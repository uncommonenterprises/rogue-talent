import React from 'react';
import '@testing-library/jest-dom';

import { createCurrentUser, createUser } from '../../../util/testData';
import { renderWithProviders as render, testingLibrary } from '../../../util/testHelpers';

import UserCard from './UserCard';

const { screen, userEvent } = testingLibrary;

const userWithBio = bio => {
  const user = createUser('author');
  return {
    ...user,
    attributes: { ...user.attributes, profile: { ...user.attributes.profile, bio } },
  };
};

describe('UserCard', () => {
  it('shows a short bio containing a URL as plain text, with no clickable link (PC-19)', () => {
    const bio = 'Find me at https://example.com for direct bookings';
    render(
      <UserCard
        user={userWithBio(bio)}
        currentUser={createCurrentUser('viewer')}
        onContactUser={() => {}}
      />
    );

    // UserCard renders the bio twice (desktop and mobile layouts); check every copy.
    const bioElements = screen.getAllByText(/Find me at/);
    expect(bioElements.length).toBeGreaterThan(0);
    bioElements.forEach(el => {
      expect(el).toHaveTextContent('https://example.com');
      expect(el.querySelector('a')).toBeNull();
    });
  });

  it('keeps a long bio free of clickable links after "show more" (PC-19)', async () => {
    const filler = 'I have worked on editorial and commercial shoots across the UK. '.repeat(3);
    const bio = `${filler}Book me directly at https://example.com instead.`;
    render(
      <UserCard
        user={userWithBio(bio)}
        currentUser={createCurrentUser('viewer')}
        onContactUser={() => {}}
      />
    );

    // Expand both the desktop and mobile copies of the bio.
    const showMoreButtons = screen.getAllByRole('button', { name: 'UserCard.showFullBioLink' });
    for (const button of showMoreButtons) {
      await userEvent.click(button);
    }

    const bioElements = screen.getAllByText(/Book me directly at/);
    expect(bioElements.length).toBeGreaterThan(0);
    bioElements.forEach(el => {
      expect(el).toHaveTextContent('https://example.com');
      expect(el.querySelector('a')).toBeNull();
    });
  });
});
