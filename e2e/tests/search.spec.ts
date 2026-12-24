import { expect, test } from '@playwright/test';

test('search dropdown supports keyboard navigation to a detail page', async ({ page }) => {
  await page.goto('/');
  const search = page.getByRole('combobox', { name: 'Cerca film o serie' });

  await search.fill('breaking');
  const listbox = page.getByRole('listbox', { name: 'Suggerimenti di ricerca' });
  await expect(listbox).toBeVisible();
  const options = listbox.getByRole('option');
  await expect(options).toHaveCount(2);
  await expect(options.nth(0)).toContainText('Breaking Bad');
  await expect(options.nth(1)).toContainText('Breaking In');
  await expect(
    listbox.getByRole('link', { name: 'Vedi tutti i risultati per «breaking»' }),
  ).toBeVisible();

  // ArrowDown + Enter opens the active option's detail page.
  await search.press('ArrowDown');
  await expect(options.nth(0)).toHaveAttribute('aria-selected', 'true');
  await search.press('Enter');

  await expect(page).toHaveURL(/\/tv\/1396$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Breaking Bad');
  await expect(page.getByText('5 stagioni · 62 episodi')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Dove si guarda' })).toBeVisible();
  const aside = page.locator('aside');
  await expect(aside).toContainText('Netflix');
  await expect(aside.getByRole('link', { name: /TMDB/ })).toHaveAttribute(
    'href',
    'https://www.themoviedb.org/tv/1396-breaking-bad/watch?locale=IT',
  );
  await expect(page.getByRole('heading', { name: 'Cast principale' })).toBeVisible();
  await expect(page.getByText('Bryan Cranston')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Titoli simili' })).toBeVisible();
  // No trailer for this fixture: the section must be omitted.
  await expect(page.locator('iframe')).toHaveCount(0);

  // Escape closes the dropdown.
  await page.goto('/');
  await search.fill('breaking');
  await expect(listbox).toBeVisible();
  await search.press('Escape');
  await expect(listbox).toBeHidden();
});

test('Enter opens the results page with tabs and pagination', async ({ page }) => {
  await page.goto('/');
  const search = page.getByRole('combobox', { name: 'Cerca film o serie' });

  await search.fill('breaking');
  const listbox = page.getByRole('listbox', { name: 'Suggerimenti di ricerca' });
  await expect(listbox).toBeVisible();
  await search.press('Enter');

  await expect(page).toHaveURL(/\/search\?q=breaking$/);
  await expect(page.getByRole('heading', { name: 'Risultati per «breaking»' })).toBeVisible();
  const cards = page.locator('app-title-card');
  await expect(cards).toHaveCount(2);

  await page.getByRole('tab', { name: 'Film' }).click();
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText('Breaking In');

  await page.getByRole('tab', { name: 'Tutti' }).click();
  await expect(cards).toHaveCount(2);

  await page.getByRole('button', { name: 'Successiva' }).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.getByText('Pagina 2 di 2')).toBeVisible();
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText('Breaking News');
});
