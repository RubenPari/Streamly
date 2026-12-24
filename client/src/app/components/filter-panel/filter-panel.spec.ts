import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '../../core/api';
import { DEFAULT_FILTERS, type TitleFilters } from '../../core/filters';
import { FilterPanel } from './filter-panel';

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

function makeApi() {
  return {
    genres: vi.fn((type: string) =>
      Promise.resolve(type === 'tv' ? [{ id: 10765, name: 'Sci-Fi & Fantasy' }] : [{ id: 18, name: 'Dramma' }]),
    ),
    providers: vi.fn(() => Promise.resolve([{ id: 8, name: 'Netflix', logoPath: null }])),
  };
}

async function setup(initial: TitleFilters = DEFAULT_FILTERS) {
  const api = makeApi();
  await TestBed.configureTestingModule({
    imports: [FilterPanel],
    providers: [{ provide: ApiClient, useValue: api }],
  }).compileComponents();
  const fixture = TestBed.createComponent(FilterPanel);
  fixture.componentRef.setInput('filters', initial);
  fixture.detectChanges();
  await flush();
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const buttons = () => Array.from(el.querySelectorAll('button')) as HTMLButtonElement[];
  const selects = () => Array.from(el.querySelectorAll('select')) as HTMLSelectElement[];
  return { api, fixture, el, buttons, selects };
}

describe('FilterPanel', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
  });

  it('loads genres for the current type and providers on init', async () => {
    const { api, el } = await setup();
    expect(api.genres).toHaveBeenCalledWith('movie');
    expect(api.providers).toHaveBeenCalledWith('movie');
    expect(el.textContent).toContain('Dramma');
    expect(el.textContent).toContain('Netflix');
  });

  it('toggles a genre chip', async () => {
    const { fixture, buttons } = await setup();
    const chip = buttons().find((b) => b.textContent?.trim() === 'Dramma');
    expect(chip).toBeDefined();
    chip!.click();
    expect(fixture.componentInstance.filters().genres).toEqual([18]);
    fixture.detectChanges();
    expect(chip!.getAttribute('aria-pressed')).toBe('true');
    chip!.click();
    expect(fixture.componentInstance.filters().genres).toEqual([]);
  });

  it('switching type clears genres and reloads the genre list', async () => {
    const { fixture, api, selects, el } = await setup({ ...DEFAULT_FILTERS, genres: [18] });
    const typeSelect = selects()[0]!;
    typeSelect.value = 'tv';
    typeSelect.dispatchEvent(new Event('change'));
    await flush();
    fixture.detectChanges();
    expect(fixture.componentInstance.filters()).toMatchObject({ type: 'tv', genres: [] });
    expect(api.genres).toHaveBeenCalledWith('tv');
    expect(el.textContent).toContain('Sci-Fi & Fantasy');
  });

  it('maps provider, rating and sort selects to the filter model', async () => {
    const { fixture, selects } = await setup();
    // select order: type, provider, rating, sort
    const [, provider, rating, sort] = selects();
    provider!.value = '8';
    provider!.dispatchEvent(new Event('change'));
    rating!.value = '7';
    rating!.dispatchEvent(new Event('change'));
    sort!.value = 'rating';
    sort!.dispatchEvent(new Event('change'));
    expect(fixture.componentInstance.filters()).toMatchObject({
      provider: 8,
      minRating: 7,
      sort: 'rating',
    });
  });

  it('parses year inputs and ignores invalid values', async () => {
    const { fixture, el } = await setup();
    const [yearFrom, yearTo] = Array.from(el.querySelectorAll('input[type="number"]')) as HTMLInputElement[];
    yearFrom!.value = '1990';
    yearFrom!.dispatchEvent(new Event('change'));
    yearTo!.value = 'abc';
    yearTo!.dispatchEvent(new Event('change'));
    expect(fixture.componentInstance.filters()).toMatchObject({ yearFrom: 1990, yearTo: null });
  });

  it('reset restores defaults', async () => {
    const { fixture, buttons } = await setup({
      type: 'tv',
      genres: [18],
      yearFrom: 2000,
      yearTo: 2010,
      provider: 8,
      minRating: 7,
      sort: 'rating',
    });
    const resetButton = buttons().find((b) => b.textContent?.trim() === 'Azzera filtri');
    resetButton!.click();
    await flush();
    expect(fixture.componentInstance.filters()).toEqual(DEFAULT_FILTERS);
  });
});