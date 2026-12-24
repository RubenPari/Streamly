import { expect, test } from '@playwright/test';

test('movie detail shows providers, trailer, cast and similar titles', async ({ page }) => {
  await page.goto('/movie/550');

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Fight Club');
  await expect(page.getByText('★ 8.4')).toBeVisible();
  await expect(page.getByText('1999', { exact: true })).toBeVisible();
  await expect(page.getByText('2h 19min')).toBeVisible();
  await expect(
    page.getByText('Un impiegato insonne fonda un club di combattimento clandestino.'),
  ).toBeVisible();
  await expect(page.getByText('Dramma', { exact: true })).toBeVisible();
  await expect(page.getByText('Thriller', { exact: true })).toBeVisible();

  const aside = page.locator('aside');
  await expect(aside.getByRole('heading', { name: 'Streaming' })).toBeVisible();
  await expect(aside).toContainText('Netflix');
  await expect(aside.getByRole('heading', { name: 'Noleggio' })).toBeVisible();
  await expect(aside).toContainText('Apple TV Store');
  await expect(aside.getByRole('link', { name: /TMDB/ })).toHaveAttribute(
    'href',
    'https://www.themoviedb.org/movie/550/watch?locale=IT',
  );

  const iframe = page.locator('iframe');
  await expect(iframe).toHaveAttribute('src', 'https://www.youtube-nocookie.com/embed/abc123XYZ');
  await expect(iframe).toHaveAttribute('title', 'Trailer di Fight Club');

  await expect(page.getByRole('heading', { name: 'Cast principale' })).toBeVisible();
  await expect(page.getByText('Brad Pitt')).toBeVisible();
  await expect(page.getByText('Tyler Durden')).toBeVisible();

  await expect(page.getByRole('heading', { name: 'Titoli simili' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Dune/ })).toBeVisible();
});

test('detail actions and watchlist page persist across reloads', async ({ page }) => {
  // 1) Detail: save + mark as watched.
  await page.goto('/movie/550');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Fight Club');
  await page.getByRole('button', { name: '＋ Aggiungi alla watchlist', exact: true }).click();
  await expect(page.getByRole('button', { name: /Nella watchlist/ })).toBeVisible();
  await page.getByRole('button', { name: 'Segna come già visto' }).click();
  await expect(page.getByRole('button', { name: /^✓ Già visto$/ })).toBeVisible();

  // 2) Home: quick-add Dune from its poster card.
  await page.goto('/');
  const duneCard = page.locator('app-title-card').filter({ hasText: 'Dune' }).first();
  await duneCard.getByRole('button', { name: 'Aggiungi alla watchlist' }).click();
  await expect(
    duneCard.getByRole('button', { name: 'Rimuovi dalla watchlist' }),
  ).toBeVisible();

  // 3) Watchlist: to-watch and watched tabs.
  await page.getByRole('link', { name: 'Watchlist' }).click();
  await expect(page).toHaveURL(/\/watchlist$/);
  const cards = page.locator('app-title-card');
  await expect(page.getByRole('tab', { name: 'Da vedere (1)' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Già visti (1)' })).toBeVisible();
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText('Dune');

  await page.getByRole('tab', { name: 'Già visti (1)' }).click();
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText('Fight Club');

  // 4) Reload: persisted in localStorage (the page resets to the "Da vedere" tab).
  await page.reload();
  await expect(page.getByRole('tab', { name: 'Da vedere (1)' })).toBeVisible();
  await expect(cards.first()).toContainText('Dune');

  // 5) Toggle watched off from the watched tab -> moves to "Da vedere".
  await page.getByRole('tab', { name: 'Già visti (1)' }).click();
  const fightCard = page.locator('app-title-card').first();
  await expect(fightCard).toContainText('Fight Club');
  await fightCard.getByRole('button', { name: 'Da vedere' }).click();
  await expect(page.getByRole('tab', { name: 'Da vedere (2)' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Già visti (0)' })).toBeVisible();

  // 6) Remove a title.
  await page.getByRole('tab', { name: 'Da vedere (2)' }).click();
  const duneInList = page.locator('app-title-card').filter({ hasText: 'Dune' }).first();
  await duneInList.getByRole('button', { name: 'Rimuovi', exact: true }).click();
  await expect(page.getByRole('tab', { name: 'Da vedere (1)' })).toBeVisible();
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText('Fight Club');
});
