import { expect, test } from '@playwright/test';
import { book, createClient, createSlot, logIn, readMail, sql } from './support';

test('UC-04: confirm one booking and reject another', async ({ page, browser }) => {
  const person = await createClient(`E2E Robin ${Date.now()}`);
  await book(person.id, (await createSlot(1, '19:00')).id);
  await book(person.id, (await createSlot(1, '19:30')).id);
  await logIn(page, 'staff@example.com');
  await expect(page).toHaveURL(/\/admin$/);

  // From the first page after login, one click confirms.
  await page
    .getByRole('button', { name: new RegExp(`^Confirm: ${person.fullName}.*19:00`) })
    .click();
  await expect(page.getByText(/^Confirmed. The client gets an email/)).toBeVisible();

  await page.getByRole('link', { name: 'Appointments' }).click();
  await page.getByLabel('Client name or email').fill(person.fullName);
  await page.getByLabel('Status').selectOption('pending');
  await page.getByRole('button', { name: 'Show' }).click();
  await expect(page.getByText('1 appointment', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /^Reject/ }).click();
  await page.getByLabel('Reason').fill('The doctor is away');
  await page.getByRole('button', { name: 'Reject booking' }).click();
  await expect(page.getByText('No appointments match')).toBeVisible();

  expect(await readMail(person.email, /not accept|reject|could not/i)).toContain(
    'The doctor is away',
  );
  const clientPage = await (await browser.newContext()).newPage();
  await logIn(clientPage, person.email);
  await expect(clientPage.getByText('Confirmed', { exact: true })).toBeVisible();
  await expect(clientPage.getByText('Reason from the clinic: The doctor is away')).toBeVisible();
});

test('manage time slots', async ({ page }) => {
  await logIn(page, 'staff@example.com');
  await page.getByRole('link', { name: 'Time slots' }).click();
  await page.getByLabel('Start time').fill('20:00');
  const [{ day }] = (await sql<{ day: string }>(
    `select to_char((now() at time zone timezone)::date + 3, 'YYYY-MM-DD') as day from public.clinic_settings`,
  )) as [{ day: string }];
  await page.getByLabel('Day', { exact: true }).fill(day);
  await page.getByRole('button', { name: 'Add slot' }).click();
  await expect(page.getByText(/^Slot added/)).toBeVisible();

  await page.getByRole('button', { name: /^20:00\s*Free/ }).click();
  await page.getByRole('button', { name: 'Block slot' }).click();
  await page.getByRole('button', { name: /^20:00\s*Blocked/ }).click();
  await page.getByRole('button', { name: 'Delete slot' }).click();
  await expect(page.getByText('Slot deleted')).toBeVisible();
  await expect(page.getByRole('button', { name: /^20:00/ })).toHaveCount(0);

  await page.getByLabel('Last day').fill(day);
  await page.getByLabel('First day').fill(day);
  await page.getByRole('button', { name: 'Create slots' }).click();
  await expect(page.getByText(/slots created/)).toBeVisible();
});

test('UC-05: publish news and take it offline again', async ({ page, browser }) => {
  const title = `E2E holiday ${Date.now()}`;
  const visitor = await (await browser.newContext()).newPage();
  await logIn(page, 'staff@example.com');
  await page.getByRole('link', { name: 'News' }).click();
  await page.getByRole('button', { name: 'Write news' }).click();
  await page.getByLabel('Title').fill(title);
  await page.getByLabel('Text').fill('The clinic is closed on Monday.');
  await page.getByRole('button', { name: 'Save as draft' }).click();
  await expect(page.getByText('Saved as a draft')).toBeVisible();
  await visitor.goto('/announcements');
  await expect(visitor.getByRole('heading', { name: 'News from the clinic' })).toBeVisible();
  await expect(visitor.getByText(title)).toHaveCount(0);

  await page.getByRole('button', { name: `Publish: ${title}` }).click();
  await expect(page.getByRole('button', { name: `Archive: ${title}` })).toBeVisible();
  await visitor.reload();
  await visitor.getByRole('link', { name: title }).click();
  await expect(visitor.getByText('The clinic is closed on Monday.')).toBeVisible();

  await page.getByRole('button', { name: `Archive: ${title}` }).click();
  await expect(page.getByRole('button', { name: `Publish: ${title}` })).toBeVisible();
  await visitor.reload();
  await expect(visitor.getByText('This page does not exist')).toBeVisible();
});

test('UC-06: ask a question and get an answer', async ({ page, browser }) => {
  const person = await createClient();
  const name = `E2E Asker ${Date.now()}`;
  await logIn(page, person.email);
  await page.goto('/contact');
  await page.getByLabel('Your name').fill(name);
  await page.getByLabel('Email address').fill(person.email);
  await page.getByLabel('Your question').fill('Is there parking?');
  await page.getByRole('button', { name: 'Send question' }).click();
  await expect(page.getByText(/^INQ-/)).toBeVisible();

  const staff = await (await browser.newContext()).newPage();
  await logIn(staff, 'staff@example.com');
  await staff.getByRole('link', { name: 'Questions', exact: true }).click();
  await staff.getByRole('button', { name: `Answer the question from ${name}` }).click();
  await staff.getByLabel('Your answer').fill('Yes, behind the clinic.');
  await staff.getByRole('button', { name: 'Send answer' }).click();
  await expect(staff.getByText('Answer sent by email')).toBeVisible();

  expect(await readMail(person.email, /Reply to your question/)).toContain('behind the clinic');
  await page.reload();
  await expect(page.getByText('Yes, behind the clinic.')).toBeVisible();
});

test('admin: services, settings and roles; staff cannot open them', async ({ page, browser }) => {
  const person = await createClient(`E2E Colleague ${Date.now()}`);
  const service = `E2E service ${Date.now()}`;
  await logIn(page, 'admin@example.com');
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Add service' }).click();
  await page.getByRole('dialog').getByLabel('Name').fill(service);
  await page.getByRole('button', { name: 'Save service' }).click();
  await expect(page.getByText('Service saved')).toBeVisible();
  await page.getByRole('button', { name: `Hide ${service}` }).click();
  await expect(page.getByRole('button', { name: `Show ${service}` })).toBeVisible();
  await page.getByRole('button', { name: 'Save hours' }).click();
  await expect(page.getByText('Opening hours saved')).toBeVisible();

  await page.getByRole('link', { name: 'Users' }).click();
  await page.getByLabel('Name or email').fill(person.email);
  await page.getByRole('button', { name: 'Show' }).click();
  await page.getByLabel(`Role of ${person.fullName}`).selectOption('staff');
  await page.getByRole('button', { name: 'Change role' }).click();
  await expect(page.getByText('Role changed')).toBeVisible();

  const colleague = await (await browser.newContext()).newPage();
  await logIn(colleague, person.email);
  await expect(colleague).toHaveURL(/\/admin$/);
  await expect(colleague.getByRole('link', { name: 'Settings' })).toHaveCount(0);
  await colleague.goto('/admin/settings');
  await expect(colleague.getByText('This page is not part of your account')).toBeVisible();
});

test('clients cannot open the staff area', async ({ page }) => {
  const person = await createClient();
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/login\?next=%2Fadmin/);
  await logIn(page, person.email);
  await page.goto('/admin/users');
  await expect(page.getByText('This page is not part of your account')).toBeVisible();
});
