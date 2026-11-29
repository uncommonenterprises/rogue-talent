import React from 'react';
import '@testing-library/jest-dom';

import { renderWithProviders as render, testingLibrary } from '../../util/testHelpers';
import enMessages from '../../translations/en.json';

import { ReviewQueuePageComponent } from './ReviewQueuePage';

const { screen, userEvent } = testingLibrary;

const queue = {
  items: [
    {
      userId: 'm1',
      type: 'model',
      name: 'Chloe Whitaker',
      initials: 'CW',
      place: 'Leeds',
      submittedAt: '2026-10-30T12:00:00.000Z',
      overdue: true,
      verification: 'verified',
      resubmission: false,
      anomaly: null,
    },
    {
      userId: 'c1',
      type: 'client',
      name: 'Hannah Reeve',
      initials: 'HR',
      place: 'Northlight Studio Ltd',
      submittedAt: '2026-11-01T12:00:00.000Z',
      overdue: false,
      verification: 'not-started',
      resubmission: true,
      anomaly: null,
    },
  ],
  counts: { all: 2, models: 1, clients: 1 },
  recentlyDecided: [],
  recentlyDecidedAvailable: false,
};

const renderPage = props =>
  render(
    <ReviewQueuePageComponent
      scrollingDisabled={false}
      fetchInProgress={false}
      onRetry={() => {}}
      {...props}
    />,
    { messages: enMessages }
  );

describe('ReviewQueuePage', () => {
  it('shows only "You don\'t have access to this page" for the no-access response', () => {
    renderPage({ queue: null, fetchError: { error: 'not-found', status: 404 } });
    expect(
      screen.getByRole('heading', { name: "You don't have access to this page" })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to the home page' })).toBeInTheDocument();
    expect(screen.queryByText('Review queue', { selector: 'h1' })).toBeNull();
    expect(screen.queryByRole('tab')).toBeNull();
  });

  it('lists people oldest first with type, verification and resubmission', () => {
    renderPage({ queue });
    expect(screen.getByRole('heading', { name: 'Review queue' })).toBeInTheDocument();
    const links = screen
      .getAllByRole('link')
      .filter(a => a.getAttribute('href')?.startsWith('/review/'));
    expect(links.map(a => a.getAttribute('href'))).toEqual(['/review/m1', '/review/c1']);
    expect(screen.getByText('Chloe Whitaker')).toBeInTheDocument();
    expect(screen.getByText('Northlight Studio Ltd')).toBeInTheDocument();
    expect(screen.getByText('Verified')).toBeInTheDocument();
    expect(screen.getByText('Not started')).toBeInTheDocument();
    expect(screen.getByText('Resubmission')).toBeInTheDocument();
    expect(screen.getByText('30/10/2026')).toBeInTheDocument();
    // Only the overdue row (Chloe) carries the amber marker's screen-reader text.
    expect(screen.getAllByText(/\(waiting more than 1 working day\)/)).toHaveLength(1);
  });

  it('filters by tab; Recently decided is empty with a note when nothing was decided', async () => {
    const user = userEvent.setup();
    renderPage({ queue });
    await user.click(screen.getByRole('tab', { name: /Clients/ }));
    expect(screen.queryByText('Chloe Whitaker')).toBeNull();
    expect(screen.getByText('Hannah Reeve')).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: /Recently decided/ }));
    expect(screen.getByText('Nothing decided in the last 7 days')).toBeInTheDocument();
  });

  it('stage 2: a flagged person shows "Flagged" and the summary says they cannot be decided here', () => {
    const flaggedQueue = {
      ...queue,
      items: [{ ...queue.items[0], flagged: true }, queue.items[1]],
      counts: { all: 2, models: 1, clients: 1, flagged: 1 },
    };
    renderPage({ queue: flaggedQueue });
    expect(screen.getByText('Flagged')).toBeInTheDocument();
    expect(screen.getByText(/1 flagged person is with the safety team/)).toBeInTheDocument();
  });

  it('stage 2: Recently decided lists decision, who decided, when, and the email state', async () => {
    const user = userEvent.setup();
    renderPage({
      queue: {
        ...queue,
        recentlyDecided: [
          {
            userId: 'z1',
            type: 'model',
            name: 'Zara Quinn',
            initials: 'ZQ',
            place: 'Liverpool',
            action: 'flagged',
            at: '2026-11-29T14:31:00.000Z',
            byName: 'Sam Okafor',
            email: 'none',
            nowWaiting: false,
          },
          {
            userId: 'j1',
            type: 'client',
            name: 'Joe Calloway',
            initials: 'JC',
            place: 'Calloway & Reed Ltd',
            action: 'declined',
            at: '2026-11-29T11:40:00.000Z',
            byName: null,
            email: 'sent',
            nowWaiting: false,
          },
        ],
        recentlyDecidedAvailable: true,
      },
    });
    await user.click(screen.getByRole('tab', { name: /Recently decided/ }));
    expect(screen.getByText('Zara Quinn')).toBeInTheDocument();
    expect(screen.getByText('No email, by design')).toBeInTheDocument();
    expect(screen.getByText('Sam Okafor')).toBeInTheDocument();
    expect(screen.getByText('29/11/2026, 14:31')).toBeInTheDocument();
    expect(screen.getByText('Declined')).toBeInTheDocument();
    expect(screen.getByText('Email sent')).toBeInTheDocument();
    expect(screen.getByText('A reviewer')).toBeInTheDocument();
    const hrefs = screen
      .getAllByRole('link')
      .map(a => a.getAttribute('href'))
      .filter(h => h?.startsWith('/review/'));
    expect(hrefs).toEqual(['/review/z1', '/review/j1']);
  });

  it('shows the empty state when nothing is waiting', () => {
    renderPage({ queue: { ...queue, items: [], counts: { all: 0, models: 0, clients: 0 } } });
    expect(screen.getByText('Nothing waiting')).toBeInTheDocument();
  });

  it('offers a retry when busy', () => {
    renderPage({ queue: null, fetchError: { error: 'busy', status: 503 } });
    expect(screen.getByRole('alert')).toHaveTextContent('busy or unavailable');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});
