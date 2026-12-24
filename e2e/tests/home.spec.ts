import { expect, test } from '@playwright/test';

test('home loads hero, all content rows and attribution without console errors', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  await page.goto('/');

  await expect(
    page.getByRole('heading', { level: 1, name: 'Scopri cosa guardare stasera.' }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Gira la roulette' })).toBeVisible();

  for (const title of [
    'Trending oggi',
    'Film popolari',
    'Serie popolari',
    'Top rated',
    'Su Netflix',
    'Su Prime Video',
    'Su Disney+',
    'Su Apple TV+',
  ]) {
    await expect(page.getByRole('heading', { level: 2, name: title, exact: true })).toBeVisible();
  }

  // First row content from the mock TMDB (Fight Club is the first trending item).
  await expect(page.getByRole('link', { name: /Fight Club/ }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: /Breaking Bad/ }).first()).toBeVisible();

  await expect(
    page.getByText('This product uses the TMDB API but is not endorsed or certified by TMDB.'),
  ).toBeVisible();
  await expect(page.getByText('Watch provider data powered by JustWatch.')).toBeVisible();

  expect(errors).toEqual([]);
});
