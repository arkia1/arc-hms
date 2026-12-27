import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { createClient, createSlot, logIn } from './support';

/** TC-15: automatic accessibility checks and three screen widths for every page. */
const WIDTHS = [360, 768, 1280];
const PUBLIC = [
  '/',
  '/services',
  '/announcements',
  '/contact',
  '/login',
  '/register',
  '/forgot-password',
];
const CLIENT = ['/book', '/appointments', '/account'];
const STAFF = [
  '/admin',
  '/admin/appointments',
  '/admin/slots',
  '/admin/inquiries',
  '/admin/announcements',
  '/admin/settings',
  '/admin/users',
];

async function check(page: Page, paths: string[]) {
  for (const path of paths) {
    await page.goto(path);
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page.getByText(/Loading/)).toHaveCount(0);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      const wide = await page.evaluate(() => {
        const limit = document.documentElement.clientWidth;
        return document.documentElement.scrollWidth > limit
          ? [...document.querySelectorAll('main *, header *')]
              .filter((e) => e.getBoundingClientRect().right > limit + 1)
              .map((e) => e.outerHTML.slice(0, 120))
          : [];
      });
      expect.soft(wide, `${path} is too wide at ${width}px`).toEqual([]);
    }
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    const found = violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`);
    expect.soft(found, `accessibility of ${path}`).toEqual([]);
  }
}

test('public pages', async ({ page }) => check(page, PUBLIC));

test('client pages', async ({ page }) => {
  await logIn(page, 'client@example.com');
  await check(page, CLIENT);
});

test('staff pages', async ({ page }) => {
  test.slow();
  await logIn(page, 'admin@example.com');
  await check(page, STAFF);
});

test('the menu works on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Menu' }).click();
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'Contact' })
    .click();
  await expect(page.getByRole('heading', { name: 'Ask us a question' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Menu' })).toHaveAttribute(
    'aria-expanded',
    'false',
  );
});

test('book a visit with the keyboard only', async ({ page }) => {
  const { email } = await createClient();
  const slot = await createSlot(4, '21:00');
  await logIn(page, email);
  await page.goto(`/book?day=${slot.day}`);
  await expect(page.getByRole('button', { name: /^21:00/ })).toBeVisible();

  const tabTo = async (match: () => Promise<boolean>) => {
    for (let i = 0; i < 80; i += 1) {
      await page.keyboard.press('Tab');
      if (await match()) return;
    }
    throw new Error('Not reachable with the Tab key');
  };
  const focused = (name: string) => () =>
    page.evaluate(
      (text) =>
        (
          document.activeElement?.getAttribute('aria-label') ??
          document.activeElement?.textContent ??
          ''
        ).startsWith(text),
      name,
    );
  await tabTo(() =>
    page.evaluate(() => (document.activeElement as HTMLInputElement).type === 'radio'),
  );
  await page.keyboard.press('Space');
  await tabTo(focused('21:00'));
  await page.keyboard.press('Enter');
  await tabTo(focused('Book this visit'));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'We received your booking' })).toBeFocused();
});
