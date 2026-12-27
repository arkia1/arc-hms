import { screen, waitFor } from '@testing-library/react';
import {
  answer,
  apiError,
  auth,
  button,
  client,
  input,
  logInAs,
  navigation,
  resetHarness,
  sent,
  show,
} from '@/test/harness';
import { AccountForm } from './account-form';
import { ContactForm } from './contact-form';
import { LoginForm } from './login-form';
import { ForgotPasswordForm, ResetPasswordForm } from './password-forms';
import { RegisterForm } from './register-form';

jest.mock('next/navigation', () => jest.requireActual('@/test/mocks').navigationMock);
jest.mock('@/lib/auth-client', () => jest.requireActual('@/test/mocks').authClientMock);

beforeEach(resetHarness);

describe('login form', () => {
  it('shows errors next to the fields and moves the focus to the first one', async () => {
    const user = show(<LoginForm />);
    await user.type(input('Email address'), 'nope');
    await user.click(button('Log in'));
    expect(screen.getByText(/Enter an email address like/)).toBeInTheDocument();
    expect(screen.getByText('Enter your password.')).toBeInTheDocument();
    expect(input('Email address')).toHaveFocus();
    expect(input('Email address')).toBeInvalid();
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
  });

  it('explains a wrong password', async () => {
    auth.signInWithPassword.mockResolvedValue({
      error: { code: 'invalid_credentials', status: 400 },
    });
    const user = show(<LoginForm />);
    await user.type(input('Email address'), 'a@example.com');
    await user.type(input('Password'), 'wrong');
    await user.click(button('Log in'));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The email address or password is not right.',
    );
  });

  it('offers to send the confirmation link again', async () => {
    auth.signInWithPassword.mockResolvedValue({
      error: { code: 'email_not_confirmed', status: 400 },
    });
    auth.resend.mockResolvedValue({ error: null });
    const user = show(<LoginForm />);
    await user.type(input('Email address'), 'a@example.com');
    await user.type(input('Password'), 'secret-123');
    await user.click(button('Log in'));
    await user.click(await screen.findByRole('button', { name: 'Send the link again' }));
    expect(await screen.findByText(/We sent the link again/)).toBeInTheDocument();
  });

  it.each([
    ['/book?service=1', '/book?service=1'],
    ['//evil.example', '/appointments'],
    ['https://evil.example', '/appointments'],
  ])('after login, next=%s leads to %s', async (next, target) => {
    navigation.search = `next=${encodeURIComponent(next)}`;
    logInAs(client);
    show(<LoginForm />);
    await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith(target));
  });
});

describe('registration form', () => {
  it('checks the fields, then asks to confirm the email address', async () => {
    auth.signUp.mockResolvedValue({ data: { session: null }, error: null });
    const user = show(<RegisterForm />);
    await user.type(input('Password'), 'short');
    await user.click(button('Create account'));
    expect(screen.getByText('Enter your full name.')).toBeInTheDocument();
    expect(screen.getByText('Use at least 8 characters.')).toBeInTheDocument();

    await user.type(input('Full name'), 'New Person');
    await user.type(input('Email address'), 'new@example.com');
    await user.type(input('Password'), '-but-longer');
    await user.click(button('Create account'));
    expect(await screen.findByText('Confirm your email address')).toBeInTheDocument();
    expect(auth.signUp).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'new@example.com', password: 'short-but-longer' }),
    );
  });
});

describe('password forms', () => {
  it('gives the same answer for every address', async () => {
    auth.resetPasswordForEmail.mockResolvedValue({ error: null });
    const user = show(<ForgotPasswordForm />);
    await user.type(input('Email address'), 'a@example.com');
    await user.click(button('Send me a link'));
    expect(await screen.findByText(/If there is an account/)).toBeInTheDocument();
  });

  it('says so when the link does not work any more', async () => {
    show(<ResetPasswordForm />);
    expect(await screen.findByText('This link does not work any more')).toBeInTheDocument();
  });

  it('refuses two different passwords, then saves', async () => {
    logInAs(client);
    auth.updateUser.mockResolvedValue({ error: null });
    const user = show(<ResetPasswordForm />);
    await user.type(await screen.findByLabelText('New password'), 'new-password');
    await user.type(input('Repeat the new password'), 'other-password');
    await user.click(button('Save password'));
    expect(screen.getByText('The two passwords are different.')).toBeInTheDocument();
    await user.clear(input('Repeat the new password'));
    await user.type(input('Repeat the new password'), 'new-password');
    await user.click(button('Save password'));
    expect(await screen.findByText('Password changed')).toBeInTheDocument();
  });
});

describe('contact form', () => {
  async function fill(user: ReturnType<typeof show>) {
    await user.type(input('Your name'), 'Robin');
    await user.type(input('Email address'), 'robin@example.com');
    await user.type(input('Your question'), 'Is there parking?');
    await user.click(button('Send question'));
  }

  it('shows the reference number', async () => {
    answer({ 'POST /inquiries': { status: 201, body: { reference: 'INQ-ABC' } } });
    await fill(show(<ContactForm />));
    expect(await screen.findByText('INQ-ABC')).toBeInTheDocument();
    expect(sent('POST /inquiries')).toEqual([
      { name: 'Robin', email: 'robin@example.com', message: 'Is there parking?' },
    ]);
  });

  it('keeps the text when sending fails', async () => {
    answer({ 'POST /inquiries': apiError(429, 'RATE_LIMITED') });
    await fill(show(<ContactForm />));
    expect(await screen.findByRole('alert')).toHaveTextContent('Too many attempts');
    expect(input('Your question')).toHaveValue('Is there parking?');
  });

  it('shows field errors from the API next to the field', async () => {
    answer({
      'POST /inquiries': apiError(400, 'VALIDATION_FAILED', [
        { field: 'email', message: 'This address is not allowed.' },
      ]),
    });
    await fill(show(<ContactForm />));
    expect(await screen.findByText('This address is not allowed.')).toBeInTheDocument();
    expect(input('Email address')).toHaveFocus();
  });
});

describe('account form', () => {
  it('saves name and phone number', async () => {
    logInAs(client);
    answer({ 'PATCH /me': { body: client } });
    const user = show(<AccountForm profile={client} />);
    await user.type(input(/Phone number/), 'abc');
    await user.click(button('Save details'));
    expect(screen.getByText(/Use only digits/)).toBeInTheDocument();
    await user.clear(input(/Phone number/));
    await user.type(input(/Phone number/), '+90 533');
    await user.click(button('Save details'));
    expect(await screen.findByText('Details saved')).toBeInTheDocument();
    expect(sent('PATCH /me')).toEqual([{ fullName: 'Deniz Kaya', phone: '+90 533' }]);
  });
});
