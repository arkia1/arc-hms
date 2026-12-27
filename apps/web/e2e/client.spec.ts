import { expect, test } from '@playwright/test';
import { book, createClient, createSlot, linkIn, logIn, newEmail, readMail, sql } from './support';

test('UC-01: register, confirm the email address and log in', async ({ page }) => {
  const email = newEmail();
  const password = `pw-${crypto.randomUUID()}`;
  await page.goto('/');
  await page.getByRole('link', { name: 'Log in' }).first().click();
  await page.getByRole('link', { name: 'Create an account' }).click();
  await page.getByLabel('Full name').fill('New Person');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Confirm your email address')).toBeVisible();

  await page.goto(linkIn(await readMail(email, /confirm/i)));
  await expect(page.getByRole('heading', { name: 'My appointments' })).toBeVisible();
  await expect(page.getByText('You have no appointments yet')).toBeVisible();

  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page.getByRole('link', { name: 'Log in' }).first()).toBeVisible();
  await logIn(page, email, password);
  await expect(page).toHaveURL(/\/appointments$/);
});

test('reset a forgotten password', async ({ page }) => {
  const { email } = await createClient();
  const password = `pw-${crypto.randomUUID()}`;
  await page.goto('/forgot-password');
  await page.getByLabel('Email address').fill(email);
  await page.getByRole('button', { name: 'Send me a link' }).click();
  await expect(page.getByText('Check your inbox')).toBeVisible();

  await page.goto(linkIn(await readMail(email, /reset|password/i)));
  await page.getByLabel('New password', { exact: true }).fill(password);
  await page.getByLabel('Repeat the new password').fill(password);
  await page.getByRole('button', { name: 'Save password' }).click();
  await expect(page.getByText('Password changed')).toBeVisible();
  await page.getByRole('button', { name: 'Log out' }).click();
  await logIn(page, email, password);
});

test('UC-02 and UC-03: book from the home page, then cancel', async ({ page }) => {
  const { email } = await createClient();
  const slot = await createSlot(5, '18:00');
  await page.goto('/');
  await page.locator(`button[aria-label*=", "][aria-pressed]`).nth(5).click();
  await page.getByRole('button', { name: /^18:00/ }).click();

  // Booking needs an account; the chosen time survives the login.
  await expect(page).toHaveURL(/\/login\?next=/);
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password').fill('clinic-local-123');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(new RegExp(`/book\\?day=${slot.day}`));
  await expect(page.getByRole('button', { name: /^18:00/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await page.getByRole('radio', { name: /Vaccination/ }).check();
  await page.getByRole('button', { name: 'Book this visit' }).click();
  await expect(page.getByRole('heading', { name: 'We received your booking' })).toBeVisible();
  await readMail(email, /We received your booking/);

  await page.getByRole('link', { name: 'See my appointments' }).click();
  await expect(page.getByText('Waiting for confirmation')).toBeVisible();
  await page.getByRole('button', { name: /^Cancel the visit/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel visit' }).click();
  await expect(page.getByText('Appointment cancelled')).toBeVisible();
  await expect(page.getByText('Cancelled', { exact: true })).toBeVisible();
});

test('TC-04: somebody else takes the time first', async ({ page }) => {
  const [me, other] = [await createClient(), await createClient()];
  const slot = await createSlot(6, '18:30');
  await logIn(page, me.email);
  await page.goto(`/book?day=${slot.day}&slot=${slot.id}`);
  await page.getByRole('radio', { name: /Vaccination/ }).check();
  await expect(page.getByRole('button', { name: /^18:30/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await book(other.id, slot.id);
  await page.getByRole('button', { name: 'Book this visit' }).click();
  await expect(page.getByRole('alert').first()).toContainText('was just booked');
  await expect(page.getByRole('button', { name: /^18:30/ })).toHaveCount(0);
});

test('TC-06: a visit in 12 hours cannot be cancelled online', async ({ page }) => {
  const { id, email } = await createClient();
  // Uses the slot of the demo diary at that time, or makes one when the clinic is closed.
  const [existing] = await sql<{ id: string }>(
    `select id from public.availability_slots
      where starts_at between now() + interval '11 hours' and now() + interval '13 hours' limit 1`,
  );
  const [slot] = existing
    ? [existing]
    : await sql<{ id: string }>(
        `insert into public.availability_slots (starts_at, ends_at)
         select t, t + interval '30 minutes' from (select now() + interval '12 hours' as t) x
         returning id`,
      );
  try {
    await book(id, slot!.id, 'confirmed');
    await logIn(page, email);
    await expect(page.getByText(/Too late to cancel online/)).toBeVisible();
    await expect(page.getByRole('button', { name: /^Cancel/ })).toHaveCount(0);
  } finally {
    await sql('delete from public.appointments where client_id = $1', [id]);
    if (!existing) await sql('delete from public.availability_slots where id = $1', [slot!.id]);
  }
});

test('TC-14: the API cannot be reached', async ({ page }) => {
  await page.goto('/contact');
  await page.route('**/api/v1/inquiries', (route) => route.abort());
  await page.getByLabel('Your name').fill('Robin');
  await page.getByLabel('Email address').fill(newEmail());
  await page.getByLabel('Your question').fill('Is there parking?');
  await page.getByRole('button', { name: 'Send question' }).click();
  await expect(page.locator('main').getByRole('alert')).toContainText('Check your connection');
  await expect(page.getByLabel('Your question')).toHaveValue('Is there parking?');
});
