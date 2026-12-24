import { expect, test } from '@playwright/test';

const POOL = /^(Fight Club|Dune|Blade Runner 2049)$/;

test('roulette draws a title, adds it to the watchlist, re-rolls and opens the detail', async ({
  page,
}) => {
  await page.goto('/');
  const article = page.locator('article');

  // Draw: searching -> spin -> result card with a title from the mocked pool.
  await page.getByRole('button', { name: 'Gira la roulette' }).click();
  await expect(article.getByText('La roulette ha scelto')).toBeVisible({ timeout: 20_000 });
  await expect(article.locator('h2')).toHaveText(POOL);
  const drawnTitle = (await article.locator('h2').innerText()).trim();
  await expect(article.getByRole('link', { name: 'Apri dettaglio' })).toHaveAttribute(
    'href',
    /^\/(movie|tv)\/\d+$/,
  );

  // Providers resolve (graceful message when unavailable).
  await expect(article.getByLabel('Disponibilità')).toContainText(
    /Netflix|Non risulta disponibile|noleggio/,
    { timeout: 10_000 },
  );

  // Add to watchlist from the result card.
  await article.getByRole('button', { name: /Aggiungi alla watchlist/ }).click();
  await expect(article.getByRole('button', { name: /Nella watchlist/ })).toBeVisible();
  const stored = await page.evaluate(
    () => JSON.parse(localStorage.getItem('streamly.library.v1') ?? '[]') as { title: string }[],
  );
  expect(stored).toHaveLength(1);
  expect(stored[0]?.title).toBe(drawnTitle);

  // Re-roll: a new draw is requested and the result card shows a title from the pool.
  // (Mock fixtures have no posters, so the slot animation is skipped and the card
  // can reappear almost instantly; the animation itself is covered by unit tests.)
  await Promise.all([
    page.waitForResponse(
      (response) => response.url().includes('/api/discover') && response.status() === 200,
    ),
    article.getByRole('button', { name: 'Rigira' }).click(),
  ]);
  await expect(article.getByText('La roulette ha scelto')).toBeVisible({ timeout: 20_000 });
  await expect(article.locator('h2')).toHaveText(POOL);

  // Filters disclosure: quality floor on by default, watched inclusion off.
  await page.getByRole('button', { name: /^Filtri/ }).click();
  await expect(page.getByLabel('Solo titoli con almeno 100 voti')).toBeChecked();
  await expect(page.getByLabel('Includi già visti')).not.toBeChecked();

  // Open the detail of the drawn title.
  await article.getByRole('link', { name: 'Apri dettaglio' }).click();
  await expect(page).toHaveURL(/\/(movie|tv)\/\d+$/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});
