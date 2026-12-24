import { expect, test } from '@playwright/test';

test('explore filters update results and stay in the URL', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Esplora' }).click();
  await expect(page).toHaveURL(/\/esplora$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Esplora' })).toBeVisible();

  const cards = page.locator('app-title-card');
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText('Fight Club');
  await expect(page.getByText('Pagina 1 di 2')).toBeVisible();

  // Type -> Serie TV
  await page.getByLabel('Tipo').selectOption('tv');
  await expect(page).toHaveURL(/type=tv/);
  await expect(cards.first()).toContainText('Breaking Bad');

  // Genre chip
  const dramma = page.getByRole('button', { name: 'Dramma' });
  await dramma.click();
  await expect(page).toHaveURL(/genres=18/);
  await expect(dramma).toHaveAttribute('aria-pressed', 'true');

  // Year from (change on blur)
  const yearFrom = page.getByLabel('Anno dal');
  await yearFrom.fill('2010');
  await yearFrom.press('Tab');
  await expect(page).toHaveURL(/yearFrom=2010/);

  // Reset
  await page.getByRole('button', { name: 'Azzera filtri' }).click();
  await expect(page).toHaveURL(/\/esplora$/);
  await expect(page.getByLabel('Tipo')).toHaveValue('movie');
  await expect(cards.first()).toContainText('Fight Club');

  // Pagination
  await page.getByRole('button', { name: 'Successiva' }).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.getByText('Pagina 2 di 2')).toBeVisible();
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText('Blade Runner 2049');
});

test('deep link restores filters from the URL', async ({ page }) => {
  await page.goto('/esplora?type=tv&genres=80');

  await expect(page.getByLabel('Tipo')).toHaveValue('tv');
  await expect(page.getByRole('button', { name: 'Crime' })).toHaveAttribute('aria-pressed', 'true');
  const cards = page.locator('app-title-card');
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText('Breaking Bad');
});
