jest.mock('./mailer', () => ({ sendMail: jest.fn() }));
jest.mock('../log', () => ({ error: jest.fn(), info: jest.fn(), warn: jest.fn() }));

const { sendMail } = require('./mailer');
const {
  sendSafeguardingAlert,
  ALERT_UNDER_18,
  ALERT_HELD,
  ALERT_UNDER_18_UNVERIFIED,
} = require('./safeguardingAlert');

describe('sendSafeguardingAlert', () => {
  beforeEach(() => sendMail.mockReset());

  it('emails the safety inbox with the user id and no date of birth', async () => {
    sendMail.mockResolvedValue({ sent: true });
    const ok = await sendSafeguardingAlert({
      kind: ALERT_UNDER_18,
      userId: 'user-123',
      userType: 'client',
      source: 'Stripe Identity (client ID check)',
    });
    expect(ok).toBe(true);
    const mail = sendMail.mock.calls[0][0];
    expect(mail.to).toBe('safety@roguetalent.co');
    expect(mail.subject).toMatch(/Under-18 client blocked/);
    expect(mail.textBody).toMatch(/user-123/);
    expect(mail.textBody).not.toMatch(/dob|date of birth:|\d{2}\/\d{2}\/\d{4}/i);
    expect(mail.textBody).not.toMatch(/—/);
  });

  // RT-FB-03 Fable finding 2.
  it('the verified alert says "review", never "delete"', async () => {
    sendMail.mockResolvedValue({ sent: true });
    await sendSafeguardingAlert({
      kind: ALERT_UNDER_18,
      userId: 'u',
      userType: 'model',
      source: 's',
    });
    const { textBody } = sendMail.mock.calls[0][0];
    expect(textBody).toMatch(/Review the account/);
    expect(textBody).not.toMatch(/delete/i);
  });

  it('a self-declared, unverified under-18 DOB gets its own wording, never "Stripe-verified"', async () => {
    sendMail.mockResolvedValue({ sent: true });
    await sendSafeguardingAlert({
      kind: ALERT_UNDER_18_UNVERIFIED,
      userId: 'u',
      userType: 'model',
      source: 'Stripe Connect (model KYC)',
    });
    const mail = sendMail.mock.calls[0][0];
    expect(mail.subject).toMatch(/self-declared, unverified/);
    expect(mail.textBody).toMatch(/self-declared, NOT yet verified/);
    expect(mail.textBody).not.toMatch(/Stripe-verified ID shows/);
    expect(mail.textBody).not.toMatch(/delete/i);
  });

  it('uses the held wording for a previously flagged account', async () => {
    sendMail.mockResolvedValue({ sent: true });
    await sendSafeguardingAlert({ kind: ALERT_HELD, userId: 'u', userType: 'client', source: 's' });
    expect(sendMail.mock.calls[0][0].subject).toMatch(/held for review/);
  });

  it('never throws when mail fails', async () => {
    sendMail.mockRejectedValue(new Error('boom'));
    await expect(
      sendSafeguardingAlert({ userId: 'u', userType: 'model', source: 's' })
    ).resolves.toBe(false);
  });

  it('returns false when mail is not configured', async () => {
    sendMail.mockResolvedValue({ sent: false, skipped: true });
    await expect(sendSafeguardingAlert({ userId: 'u' })).resolves.toBe(false);
  });
});
