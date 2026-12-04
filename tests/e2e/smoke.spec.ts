import { expect, test } from '@playwright/test';

test('landing page offers username lookup and credits the creator', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByLabel('GitHub username')).toBeVisible();
  await expect(page.getByText('Created by')).toContainText('Joseph Muvevi');
});

test('username form rejects invalid input without navigating', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('GitHub username').fill('not a user');
  await page.getByRole('button', { name: 'Build my city' }).click();
  await expect(page.getByText('Enter a GitHub username')).toBeVisible();
  await expect(page).toHaveURL('/');
});

test('sample repository city renders a 3D canvas and labels sample data', async ({ page }) => {
  await page.goto('/city/developer');
  await expect(page.getByTestId('city-viewport').locator('canvas')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText('Sample', { exact: true })).toBeVisible();
  await expect(page.getByText('JavaScript & TypeScript')).toBeVisible();
  await expect(page.getByText('Created by')).toContainText('Joseph Muvevi');
});

test('sample daily city shows range statistics and switches modes', async ({ page }) => {
  await page.goto('/city/daily');
  await expect(page.getByTestId('city-viewport').locator('canvas')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText('Active days')).toBeVisible();
  await expect(page.getByLabel('Date range')).toHaveValue('recent');
  await page.getByRole('link', { name: 'Repositories', exact: true }).click();
  await expect(page).toHaveURL(/\/city\/developer$/);
});

test('an invalid username shows a helpful error page', async ({ page }) => {
  await page.goto('/u/bad--name');
  await expect(page.getByRole('heading', { name: 'No such GitHub user' })).toBeVisible();
  await expect(page.getByLabel('GitHub username')).toBeVisible();
});

test('the connect page explains permissions before any authorisation', async ({ page }) => {
  await page.goto('/connect');
  await expect(page.getByRole('heading', { name: 'Connect private repositories' })).toBeVisible();
  await expect(page.getByText('No write access of any kind')).toBeVisible();
  await expect(page.getByRole('link', { name: /Installed GitHub Apps/ })).toBeVisible();
});

test('signed-out visitors are sent from /me to the connect page', async ({ page }) => {
  await page.goto('/me');
  await expect(page).toHaveURL(/\/connect/, { timeout: 30_000 });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('the city fits the screen and options open in a sheet', async ({ page }) => {
    await page.goto('/city/daily');
    await expect(page.getByTestId('city-viewport').locator('canvas')).toBeVisible({ timeout: 60_000 });
    // Range controls live behind "Options" on small screens.
    await page.getByRole('button', { name: 'Options' }).click();
    await expect(page.getByLabel('Date range').last()).toBeVisible();
    // The camera bar stays inside the viewport.
    const bar = await page.getByRole('button', { name: 'Street' }).boundingBox();
    expect(bar).not.toBeNull();
    expect(bar!.x + bar!.width).toBeLessThanOrEqual(390);
  });
});
