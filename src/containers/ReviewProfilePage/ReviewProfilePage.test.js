import React from 'react';
import '@testing-library/jest-dom';

import { renderWithProviders as render, testingLibrary } from '../../util/testHelpers';
import enMessages from '../../translations/en.json';

import { ReviewProfilePageComponent } from './ReviewProfilePage';

const { screen, userEvent, within } = testingLibrary;

const resolvedAction = () =>
  jest.fn(() => Promise.resolve({ meta: { requestStatus: 'fulfilled' } }));

const clientProfile = (business = {}) => ({
  kind: 'client',
  userId: 'c1',
  status: { decision: null, waiting: true },
  submittedAt: '2026-11-01T17:42:00.000Z',
  overdue: true,
  resubmission: false,
  person: { name: 'Hannah Reeve', initials: 'HR', hasPhoto: false, photo: null },
  business: {
    businessType: 'limited_company',
    companyName: 'Northlight Studio Ltd',
    companyNumber: '01234567',
    industry: 'fashion-brand',
    website: 'northlight.example',
    address: 'Unit 4, Mill Lane, Leeds',
    ...business,
  },
  identity: {
    status: 'not-started',
    verified18Plus: false,
    ageCheckFailed: false,
    declared18Plus: true,
  },
  transactionRights: 'denied',
  account: { createdAt: '2026-11-01T09:00:00.000Z', emailVerified: true },
});

const modelProfile = {
  kind: 'model',
  userId: 'm1',
  fingerprint: 'v3.model-print',
  status: { decision: null, waiting: true },
  submittedAt: '2026-11-02T12:00:00.000Z',
  overdue: true,
  resubmission: false,
  stripe: { identity: 'verified', bank: 'in-progress' },
  listing: {
    id: 'l1',
    state: 'pendingApproval',
    title: 'Imogen Hart',
    price: { amount: 38000, currency: 'GBP' },
    publicData: {
      listingType: 'model-profile',
      height_cm: 175,
      location: { address: 'Manchester, UK' },
    },
    images: [],
  },
  author: { displayName: 'Imogen H', bio: null, hasPhoto: false, photo: null },
  account: { createdAt: '2026-11-01T09:00:00.000Z', emailVerified: true },
};

const renderPage = props =>
  render(
    <ReviewProfilePageComponent
      scrollingDisabled={false}
      fetchInProgress={false}
      params={{ userId: 'c1' }}
      onRetry={() => {}}
      onManageDisableScrolling={() => {}}
      onAction={resolvedAction()}
      {...props}
    />,
    { messages: enMessages, withPortals: true }
  );

describe('ReviewProfilePage', () => {
  it('no access: the same plain page, nothing about the person', () => {
    renderPage({ profile: null, fetchError: { error: 'not-found', status: 404 } });
    expect(
      screen.getByRole('heading', { name: "You don't have access to this page" })
    ).toBeInTheDocument();
    expect(screen.queryByText(/Review/, { selector: 'h1,h2' })).toBeNull();
  });

  it('not waiting (unknown id, deleted, not submitted): R07 state 4', () => {
    renderPage({ profile: { kind: 'not-waiting' } });
    expect(
      screen.getByRole('heading', { name: "This isn't waiting for review" })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to the queue' })).toHaveAttribute(
      'href',
      '/review'
    );
  });

  it('client: company facts, Companies House link, flags and booking rights', () => {
    renderPage({ profile: clientProfile() });
    expect(screen.getByRole('heading', { name: 'Hannah Reeve' })).toBeInTheDocument();
    expect(screen.getByText('01234567')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Search Companies House' })).toHaveAttribute(
      'href',
      'https://find-and-update.company-information.service.gov.uk/search/companies?q=01234567'
    );
    expect(screen.getByText('Registered office')).toBeInTheDocument();
    expect(screen.getByText('Cannot book yet')).toBeInTheDocument();
    expect(screen.getByText('18+ from ID check')).toBeInTheDocument();
    expect(screen.getByText('Company number found on Companies House')).toBeInTheDocument();
  });

  it('sole trader: no Companies House check, sole-trader checklist', () => {
    renderPage({ profile: clientProfile({ businessType: 'sole_trader', companyNumber: null }) });
    expect(screen.getByText('Not applicable')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Search Companies House' })).toBeNull();
    expect(screen.getByText('Website or social link shows a real business')).toBeInTheDocument();
    // PC-19 Fable 1(c): no photo, so the photo item says so; it is still one of the 6.
    expect(screen.getByLabelText('No profile photo (nothing to check yet)')).toBeInTheDocument();
    expect(screen.queryByLabelText('Profile photo is appropriate')).toBeNull();
    expect(screen.getByText('Tick all 6 to approve.')).toBeInTheDocument();
  });

  it('client profile photo (PC-19): shown when there is one, otherwise says none', () => {
    const profile = clientProfile();
    profile.person = {
      ...profile.person,
      hasPhoto: true,
      photo: {
        id: 'avatar-1',
        variants: {
          'scaled-medium': { name: 'scaled-medium', url: 'https://img/avatar-m.jpg' },
          'scaled-xlarge': { name: 'scaled-xlarge', url: 'https://img/avatar-xl.jpg' },
        },
      },
    };
    const { unmount } = renderPage({ profile });
    expect(screen.getByRole('img', { name: "Hannah Reeve's profile photo" })).toHaveAttribute(
      'src',
      'https://img/avatar-m.jpg'
    );
    // Fable 9: links to the full-size image in a new tab.
    const fullSize = screen.getByRole('link', { name: /Open full size/ });
    expect(fullSize).toHaveAttribute('href', 'https://img/avatar-xl.jpg');
    expect(fullSize).toHaveAttribute('target', '_blank');
    expect(fullSize).toHaveAttribute('rel', expect.stringContaining('noopener'));
    expect(screen.getByLabelText('Profile photo is appropriate')).toBeInTheDocument();
    unmount();
    renderPage({ profile: clientProfile() });
    expect(screen.getByText('No photo uploaded')).toBeInTheDocument();
    expect(screen.getByLabelText('No profile photo (nothing to check yet)')).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: "Hannah Reeve's profile photo" })).toBeNull();
  });

  it('PC-19 Fable 2: a photo that could not be loaded says do not approve, and Approve stays off', async () => {
    const user = userEvent.setup();
    const profile = clientProfile();
    profile.person = { ...profile.person, hasPhoto: true, photo: null };
    renderPage({ profile });
    expect(screen.getByText(/Photo could not be loaded, do not approve/)).toBeInTheDocument();
    expect(screen.queryByText('No photo uploaded')).toBeNull();
    expect(screen.getByText(/The profile photo could not be loaded/)).toBeInTheDocument();
    for (const label of [
      'Company number found on Companies House',
      'Company name matches what they entered',
      'Company is active, not dissolved',
      'Industry and website look like a business that would book models',
      'Contact name looks like a real person, not a placeholder',
      'Profile photo is appropriate',
    ]) {
      // eslint-disable-next-line no-await-in-loop
      await user.click(screen.getByLabelText(label));
    }
    expect(screen.getByRole('button', { name: 'Approve client' })).toBeDisabled();
  });

  it('PC-19 Fable 4: the client bio is shown as plain text, or "Not given"', () => {
    const profile = clientProfile();
    profile.person = { ...profile.person, bio: 'We shoot lookbooks.\nSee www.example.com' };
    const { unmount } = renderPage({ profile });
    expect(screen.getByText(/We shoot lookbooks\./)).toBeInTheDocument();
    expect(
      screen.getByText("Models can see this on the client's profile page.")
    ).toBeInTheDocument();
    // Never turned into a link.
    expect(screen.queryByRole('link', { name: /example\.com/ })).toBeNull();
    unmount();
    renderPage({ profile: clientProfile() });
    expect(screen.getByText('Bio')).toBeInTheDocument();
  });

  it('under-18 ID result is shown as a warning', () => {
    const profile = clientProfile();
    profile.identity.ageCheckFailed = true;
    renderPage({ profile });
    expect(screen.getByRole('alert')).toHaveTextContent('under 18');
  });

  it('Approve stays disabled until every checklist item is ticked; Decline and Flag are pages', async () => {
    const user = userEvent.setup();
    renderPage({ profile: clientProfile() });
    const approve = screen.getByRole('button', { name: 'Approve client' });
    expect(approve).toBeDisabled();
    expect(screen.getByText('Tick all 6 to approve.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Decline' })).toHaveAttribute(
      'href',
      '/review/c1/decline'
    );
    expect(screen.getByRole('link', { name: 'Flag a safety concern' })).toHaveAttribute(
      'href',
      '/review/c1/flag'
    );
    await user.click(screen.getByLabelText('Company name matches what they entered'));
    expect(screen.getByText('1 of 6 checked')).toBeInTheDocument();
    expect(approve).toBeDisabled();
    for (const label of [
      'Company number found on Companies House',
      'Company is active, not dissolved',
      'Industry and website look like a business that would book models',
      'Contact name looks like a real person, not a placeholder',
    ]) {
      // eslint-disable-next-line no-await-in-loop
      await user.click(screen.getByLabelText(label));
    }
    // PC-19: five of six is not enough; the profile photo item is required too, even with no
    // photo (Fable 1(c): it then reads honestly).
    expect(screen.getByText('5 of 6 checked')).toBeInTheDocument();
    expect(approve).toBeDisabled();
    await user.click(screen.getByLabelText('No profile photo (nothing to check yet)'));
    expect(approve).toBeEnabled();
    expect(screen.getByText('All 6 ticked. You can approve.')).toBeInTheDocument();
  });

  it('Approve opens a confirm dialog and sends the ticked checklist', async () => {
    const user = userEvent.setup();
    const onAction = resolvedAction();
    renderPage({ profile: modelProfile, params: { userId: 'm1' }, onAction });
    for (const label of [
      'Photos clearly show the same person',
      'Appears to be over 18',
      'No nudity in photos',
      'Display name looks like a real name, not a business or contact detail',
      'Rates look plausible',
    ]) {
      // eslint-disable-next-line no-await-in-loop
      await user.click(screen.getByLabelText(label));
    }
    await user.click(screen.getByRole('button', { name: 'Approve profile' }));
    const dialog = screen.getByRole('dialog', { name: /Approve Imogen\?/ });
    expect(within(dialog).getByText(/One Stripe check is still in progress/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Approve profile' }));
    expect(onAction).toHaveBeenCalledWith({
      userId: 'm1',
      action: 'approve',
      checklist: ['samePerson', 'over18', 'noNudity', 'realName', 'ratesPlausible'],
      fingerprint: 'v3.model-print',
    });
  });

  it('approve what you saw (finding 6): a changed profile clears the ticks and says why', async () => {
    const user = userEvent.setup();
    const { rerender } = renderPage({ profile: modelProfile, params: { userId: 'm1' } });
    await user.click(screen.getByLabelText('Rates look plausible'));
    expect(screen.getByLabelText('Rates look plausible')).toBeChecked();
    rerender(
      <ReviewProfilePageComponent
        scrollingDisabled={false}
        fetchInProgress={false}
        params={{ userId: 'm1' }}
        onRetry={() => {}}
        onManageDisableScrolling={() => {}}
        onAction={resolvedAction()}
        profile={{ ...modelProfile, fingerprint: 'v3.changed' }}
        actionError={{ error: 'profile-changed', status: 409 }}
      />
    );
    expect(screen.getByLabelText('Rates look plausible')).not.toBeChecked();
    expect(screen.getByRole('alert')).toHaveTextContent('This profile changed since you opened it');
  });

  it('shows the server error in plain words', () => {
    renderPage({
      profile: clientProfile(),
      actionError: { error: 'already-decided', status: 409 },
    });
    expect(screen.getByRole('alert')).toHaveTextContent('Someone else has already decided');
  });

  it('PC-19 Fable 7: "tick every item" also says to reload (a tab open across a deploy)', () => {
    renderPage({
      profile: clientProfile(),
      actionError: { error: 'checklist-incomplete', status: 400 },
    });
    expect(screen.getByRole('alert')).toHaveTextContent('Tick every item on the checklist');
    expect(screen.getByRole('alert')).toHaveTextContent('reload the page');
  });

  it('flagged: no Approve, Decline or Flag; shows the open case', () => {
    renderPage({
      profile: {
        ...clientProfile(),
        review: {
          held: true,
          hold: {
            readable: true,
            caseId: 'case-1',
            category: 'coercion',
            note: 'Someone else answers every message.',
            flaggedAt: '2026-11-29T14:31:00.000Z',
            flaggedByName: 'Sam Okafor',
          },
        },
      },
    });
    expect(screen.getAllByText('Flagged - with the safety team').length).toBeGreaterThan(0);
    expect(screen.getByText('Sam Okafor')).toBeInTheDocument();
    expect(screen.getByText(/Signs of coercion or pressure/)).toBeInTheDocument();
    expect(screen.getByText('Someone else answers every message.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Approve client' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Decline' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Flag a safety concern' })).toBeNull();
  });

  describe('stage 2b: deciding a flagged case (R08, B13)', () => {
    const flagged = (category, viewer, extra = {}) => ({
      ...clientProfile(),
      review: {
        held: true,
        hold: {
          readable: true,
          caseId: 'case-7',
          category,
          note: 'n',
          flaggedAt: '2026-11-29T14:31:00.000Z',
          flaggedByName: 'Sam Okafor',
          decisionBefore: null,
        },
        openTransactions: { ok: true, items: [], truncated: false },
        ...extra,
      },
      viewer,
    });

    it('reviewers who are not safety leads cannot decide it', () => {
      renderPage({ profile: flagged('under-18', { isAdmin: false, isSafetyLead: false }) });
      expect(screen.queryByText('Decide this case')).toBeNull();
      expect(screen.queryByRole('radio', { name: /Clear - no concern/ })).toBeNull();
    });

    it('suspected under 18: no emailed decline, and clearing needs a note when not Verified', async () => {
      const user = userEvent.setup();
      const onAction = resolvedAction();
      renderPage({ onAction, profile: flagged('under-18', { isSafetyLead: true }) });
      expect(screen.getByText('Decide this case')).toBeInTheDocument();
      expect(screen.queryByRole('radio', { name: /Decline - standard email/ })).toBeNull();
      await user.click(screen.getByRole('radio', { name: /Clear - no concern/ }));
      const review = screen.getByRole('button', { name: 'Review and confirm' });
      expect(review).toBeDisabled();
      await user.type(screen.getByLabelText('What did you check? (required)'), 'Saw her passport.');
      expect(review).toBeEnabled();
      await user.click(review);
      expect(screen.getByText(/goes back to the waiting queue/)).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Clear the flag' }));
      expect(onAction).toHaveBeenCalledWith({
        userId: 'c1',
        action: 'close-case',
        caseId: 'case-7',
        outcome: 'clear',
        note: 'Saw her passport.',
      });
    });

    it('decline with no email needs the internal reason and is confirmed first', async () => {
      const user = userEvent.setup();
      const onAction = resolvedAction();
      renderPage({ onAction, profile: flagged('coercion', { isSafetyLead: true }) });
      await user.click(screen.getByRole('radio', { name: /Decline - no email/ }));
      const review = screen.getByRole('button', { name: 'Review and confirm' });
      expect(review).toBeDisabled();
      await user.type(
        screen.getByLabelText('Why decline, without an email? (required, never sent to them)'),
        'Someone else controls the account.'
      );
      await user.click(review);
      expect(onAction).not.toHaveBeenCalled();
      expect(screen.getByText(/no way to resubmit/)).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Decline, no email' }));
      expect(onAction).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'close-case', outcome: 'decline-no-email' })
      );
    });

    it('a model with Stripe verified still needs the note to clear a suspected under 18', async () => {
      const user = userEvent.setup();
      renderPage({
        params: { userId: 'm1' },
        profile: {
          ...modelProfile,
          review: {
            held: true,
            hold: { readable: true, caseId: 'case-8', category: 'under-18', note: 'n' },
            openTransactions: { ok: true, items: [], truncated: false },
          },
          viewer: { isSafetyLead: true },
        },
      });
      await user.click(screen.getByRole('radio', { name: /Clear - no concern/ }));
      expect(screen.getByRole('button', { name: 'Review and confirm' })).toBeDisabled();
      expect(screen.getByText(/must always record exactly what you checked/)).toBeInTheDocument();
    });

    it('stolen photos: the standard emailed decline is offered', () => {
      renderPage({ profile: flagged('stolen-photos', { isSafetyLead: true }) });
      expect(screen.getByRole('radio', { name: /Decline - standard email/ })).toBeInTheDocument();
    });

    it('B13(6): with bookings in progress, says they are handled by hand', () => {
      renderPage({
        profile: flagged(
          'coercion',
          { isSafetyLead: true },
          {
            openTransactions: {
              ok: true,
              truncated: false,
              items: [{ state: 'accepted', firstDay: '10/12/2026', lastDay: '10/12/2026' }],
            },
          }
        ),
      });
      expect(screen.getByText(/does not cancel bookings or refund anyone/)).toBeInTheDocument();
    });
  });

  it('flagged: lists bookings and enquiries in progress, and says the flag does not stop them (finding 3)', () => {
    renderPage({
      profile: {
        ...clientProfile(),
        review: {
          held: true,
          hold: { readable: true, category: 'coercion', note: 'n', flaggedByName: 'Sam Okafor' },
          openTransactions: {
            ok: true,
            truncated: false,
            items: [
              { state: 'preauthorized', firstDay: '03/12/2026', lastDay: '04/12/2026' },
              { state: 'inquiry', firstDay: null, lastDay: null },
            ],
          },
        },
      },
    });
    expect(screen.getByText('Bookings and enquiries in progress')).toBeInTheDocument();
    expect(
      screen.getByText(/Booking request waiting for the model's reply/).closest('li')
    ).toHaveTextContent("Booking request waiting for the model's reply, 03/12/2026 to 04/12/2026");
    expect(screen.getByText('Enquiry (messages only)')).toBeInTheDocument();
    expect(screen.getByText(/A flag doesn't stop these/)).toBeInTheDocument();
    expect(screen.queryByText(/cannot be approved or booked/)).toBeNull();
  });

  it('flagged: a red banner while the safety alert has not been sent (finding 9)', () => {
    const hold = { readable: true, category: 'other', note: 'n', flaggedByName: 'Sam Okafor' };
    const { unmount } = renderPage({
      profile: { ...clientProfile(), review: { held: true, hold: { ...hold, alertSent: false } } },
    });
    expect(screen.getByRole('alert')).toHaveTextContent('has NOT been sent yet');
    unmount();
    renderPage({
      profile: { ...clientProfile(), review: { held: true, hold: { ...hold, alertSent: true } } },
    });
    expect(screen.queryByText(/has NOT been sent yet/)).toBeNull();
  });

  it('flagged: says when bookings in progress could not be checked', () => {
    renderPage({
      profile: {
        ...clientProfile(),
        review: { held: true, hold: { readable: false }, openTransactions: { ok: false } },
      },
    });
    expect(screen.getByText(/Couldn't be checked/)).toBeInTheDocument();
  });

  it('approved (reviewer): who and when, flag still offered, no Reopen', () => {
    renderPage({
      profile: {
        ...clientProfile(),
        status: { decision: 'approved', waiting: false },
        transactionRights: 'allowed',
        review: {
          held: false,
          decided: {
            decision: 'approved',
            at: '2026-11-04T14:12:00.000Z',
            byName: 'Sam Okafor',
            email: 'sent',
            rejectionReason: null,
          },
          rightsPending: false,
        },
        viewer: { isAdmin: false },
      },
    });
    expect(screen.getByText('Sam Okafor')).toBeInTheDocument();
    expect(screen.getByText('04/11/2026, 14:12')).toBeInTheDocument();
    expect(screen.getByText('Sent')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Flag a safety concern' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reopen review' })).toBeNull();
  });

  it('approved (admin): Reopen review asks to confirm, then sends reopen', async () => {
    const user = userEvent.setup();
    const onAction = resolvedAction();
    renderPage({
      onAction,
      profile: {
        ...clientProfile(),
        status: { decision: 'approved', waiting: false },
        review: {
          held: false,
          decided: { decision: 'approved', at: null, byName: null, email: 'due' },
          rightsPending: false,
        },
        viewer: { isAdmin: true },
      },
    });
    await user.click(screen.getByRole('button', { name: 'Reopen review' }));
    const dialog = screen.getByRole('dialog', { name: /Reopen the review of Hannah\?/ });
    expect(within(dialog).getByText('No email is sent to them.')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Reopen review' }));
    expect(onAction).toHaveBeenCalledWith({ userId: 'c1', action: 'reopen' });
  });

  it('declined: says what the person was told; no flag (not offered on declines)', () => {
    renderPage({
      profile: {
        ...clientProfile(),
        status: { decision: 'declined', waiting: false },
        review: {
          held: false,
          decided: {
            decision: 'declined',
            at: '2026-11-04T14:12:00.000Z',
            byName: 'Neil Dobbins',
            email: 'due',
            rejectionReason: 'Some of your business details are missing.',
          },
        },
        viewer: { isAdmin: false },
      },
    });
    expect(screen.getByText('What Hannah was told')).toBeInTheDocument();
    expect(screen.getByText('Some of your business details are missing.')).toBeInTheDocument();
    expect(screen.getByText('Will be sent shortly')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Flag a safety concern' })).toBeNull();
  });

  it('declined, note changed by the person afterwards: says only the reason is shown (finding 10)', () => {
    renderPage({
      profile: {
        ...clientProfile(),
        status: { decision: 'declined', waiting: false },
        review: {
          held: false,
          decided: {
            decision: 'declined',
            at: '2026-11-04T14:12:00.000Z',
            byName: 'Neil Dobbins',
            email: 'due',
            rejectionReason: 'Some of your business details are missing.',
            rejectionReasonAltered: true,
          },
        },
        viewer: { isAdmin: false },
      },
    });
    expect(screen.getByText(/Their note was changed after the decision/)).toBeInTheDocument();
  });

  it('approved client without booking rights: switching them on needs the whole checklist again', async () => {
    const user = userEvent.setup();
    const onAction = resolvedAction();
    renderPage({
      onAction,
      profile: {
        ...clientProfile(),
        status: { decision: 'approved', waiting: false },
        review: {
          held: false,
          decided: { decision: 'approved', at: null, byName: null, email: 'due' },
          rightsPending: true,
        },
      },
    });
    const button = screen.getByRole('button', { name: 'Switch on booking rights' });
    expect(button).toBeDisabled();
    expect(screen.getByText('Tick all 6 again to switch booking rights on.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Decline' })).toBeNull();
    for (const label of [
      'Company number found on Companies House',
      'Company name matches what they entered',
      'Company is active, not dissolved',
      'Industry and website look like a business that would book models',
      'Contact name looks like a real person, not a placeholder',
      'No profile photo (nothing to check yet)',
    ]) {
      // eslint-disable-next-line no-await-in-loop
      await user.click(screen.getByLabelText(label));
    }
    expect(button).toBeEnabled();
    await user.click(button);
    expect(onAction).toHaveBeenCalledWith({
      userId: 'c1',
      action: 'approve',
      checklist: [
        'companyFound',
        'companyNameMatches',
        'companyActive',
        'companyBooksModels',
        'contactRealPerson',
        'profilePhotoAppropriate',
      ],
    });
  });

  it('after an action: a confirmation, or what is left to finish with a retry', async () => {
    const user = userEvent.setup();
    const onAction = resolvedAction();
    const { unmount } = renderPage({
      profile: { ...clientProfile(), status: { decision: 'approved', waiting: false } },
      actionResult: { ok: true, action: 'approve', complete: true, pending: [] },
    });
    expect(screen.getByText('Approved. Hannah will be emailed shortly.')).toBeInTheDocument();
    unmount();
    const approved = renderPage({
      onAction,
      profile: { ...clientProfile(), status: { decision: 'approved', waiting: false } },
      actionResult: {
        ok: true,
        action: 'approve',
        complete: false,
        pending: ['transaction-rights'],
      },
    });
    // Finding 14: no one-click retry after an approve; the checklist must be ticked again.
    expect(
      screen.getByText(/one step didn't finish: switching booking rights/)
    ).toBeInTheDocument();
    expect(screen.getByText(/tick the checklist again in the review panel/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
    approved.unmount();
    renderPage({
      onAction,
      profile: { ...clientProfile(), status: { decision: 'declined', waiting: false } },
      actionResult: {
        ok: true,
        action: 'decline',
        complete: false,
        pending: ['profile-visibility'],
      },
    });
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onAction).toHaveBeenCalledWith({ userId: 'c1', action: 'decline' });
  });

  it('a resubmission shows the previous decision', () => {
    renderPage({
      profile: {
        ...clientProfile(),
        resubmission: true,
        review: {
          held: false,
          lastDecision: {
            action: 'declined',
            at: '2026-10-29T12:58:00.000Z',
            byName: 'Neil Dobbins',
          },
        },
      },
    });
    expect(screen.getByText('Last time')).toBeInTheDocument();
    expect(screen.getByText(/by Neil Dobbins on 29\/10\/2026/)).toBeInTheDocument();
  });

  it('decline page: needs a reason (and a note for "not suitable"); previews the exact words', async () => {
    const user = userEvent.setup();
    const onAction = resolvedAction();
    renderPage({ profile: modelProfile, params: { userId: 'm1' }, step: 'decline', onAction });
    expect(screen.getByRole('heading', { name: 'Decline Imogen Hart' })).toBeInTheDocument();
    const submit = screen.getByRole('button', { name: 'Decline profile' });
    expect(submit).toBeDisabled();
    await user.click(screen.getByLabelText(/Not suitable for the platform/));
    expect(submit).toBeDisabled();
    expect(screen.getByText('Add a short note for this reason.')).toBeInTheDocument();
    await user.click(screen.getByLabelText(/Photos do not match/));
    expect(submit).toBeEnabled();
    await user.type(screen.getByLabelText('Add a note (optional)'), 'Photo 2 is someone else.');
    expect(screen.getByTestId('decline-preview')).toHaveTextContent(
      `${enMessages['ReviewDecline.sentence.model.photos-mismatch']} Photo 2 is someone else.`
    );
    expect(screen.queryByText(/social handles/i)).toBeNull();
    await user.click(submit);
    expect(onAction).toHaveBeenCalledWith({
      userId: 'm1',
      action: 'decline',
      reason: 'photos-mismatch',
      note: 'Photo 2 is someone else.',
    });
  });

  it('decline page for someone already decided says so instead', () => {
    renderPage({
      profile: { ...clientProfile(), status: { decision: 'approved', waiting: false } },
      step: 'decline',
    });
    expect(
      screen.getByText('Only someone waiting for review can be declined.')
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Decline client' })).toBeNull();
  });

  it('flag page: category + note, then a confirm dialog restating the effects', async () => {
    const user = userEvent.setup();
    const onAction = resolvedAction();
    renderPage({ profile: clientProfile(), step: 'flag', onAction });
    const next = screen.getByRole('button', { name: 'Continue' });
    expect(next).toBeDisabled();
    await user.click(screen.getByLabelText(/Suspected under 18/));
    expect(next).toBeDisabled();
    await user.type(screen.getByLabelText('Note for the safety team'), 'Looks about 15.');
    expect(next).toBeEnabled();
    await user.click(next);
    const dialog = screen.getByRole('dialog', { name: /Flag Hannah as a safety concern\?/ });
    expect(within(dialog).getByText('Looks about 15.')).toBeInTheDocument();
    expect(within(dialog).getByText(/alerted straight away at safety@/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Flag concern' }));
    expect(onAction).toHaveBeenCalledWith({
      userId: 'c1',
      action: 'flag',
      reason: 'under-18',
      note: 'Looks about 15.',
    });
  });

  it('flag page is not offered for a declined person', () => {
    renderPage({
      profile: { ...clientProfile(), status: { decision: 'declined', waiting: false } },
      step: 'flag',
    });
    expect(screen.getByText(/has been declined, so there is nothing to flag/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull();
  });

  it('model: profile as clients see it, with the review panel and Stripe checks', () => {
    renderPage({ profile: modelProfile, params: { userId: 'm1' } });
    expect(screen.getByRole('heading', { name: 'Imogen Hart', level: 1 })).toBeInTheDocument();
    expect(screen.getByText(/as clients will see it/)).toBeInTheDocument();
    expect(screen.getAllByText('Pending approval').length).toBeGreaterThan(0);
    expect(screen.getAllByText('In progress').length).toBeGreaterThan(0);
    expect(screen.getByText('No nudity in photos')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Approve profile' })).toBeDisabled();
    expect(screen.getByText('Tick all 5 to approve.')).toBeInTheDocument();
    // Reviews and "Checked before going live" are left out of the reviewer view.
    expect(screen.queryByText(enMessages['ListingPage.checkedTitle'])).toBeNull();
  });

  it('PC-19 Fable 5: the model avatar is shown to check; one that will not load blocks Approve', async () => {
    const user = userEvent.setup();
    const withAvatar = {
      ...modelProfile,
      author: {
        ...modelProfile.author,
        hasPhoto: true,
        photo: {
          id: 'avatar-m',
          variants: { 'scaled-medium': { name: 'scaled-medium', url: 'https://img/m.jpg' } },
        },
      },
    };
    const { unmount } = renderPage({ profile: withAvatar, params: { userId: 'm1' } });
    expect(screen.getByRole('heading', { name: 'Profile picture' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: "Imogen's profile photo" })).toHaveAttribute(
      'src',
      'https://img/m.jpg'
    );
    unmount();
    const broken = { ...withAvatar, author: { ...withAvatar.author, photo: null } };
    renderPage({ profile: broken, params: { userId: 'm1' } });
    expect(screen.getByText(/Photo could not be loaded, do not approve/)).toBeInTheDocument();
    for (const label of [
      'Photos clearly show the same person',
      'Appears to be over 18',
      'No nudity in photos',
      'Display name looks like a real name, not a business or contact detail',
      'Rates look plausible',
    ]) {
      // eslint-disable-next-line no-await-in-loop
      await user.click(screen.getByLabelText(label));
    }
    expect(screen.getByRole('button', { name: 'Approve profile' })).toBeDisabled();
  });

  it('already decided: says so and hides the checklist', () => {
    renderPage({
      profile: { ...clientProfile(), status: { decision: 'approved', waiting: false } },
    });
    expect(screen.getByText(/Already decided: approved/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Approve client' })).toBeNull();
  });
});
