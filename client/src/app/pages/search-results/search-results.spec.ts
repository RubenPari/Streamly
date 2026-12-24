import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import type { PagedResult, TitleCard } from '@streamly/api-types';
import { BehaviorSubject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '../../core/api';
import { SearchResults } from './search-results';

const movie: TitleCard = {
  id: 550,
  type: 'movie',
  title: 'Fight Club',
  year: '1999',
  posterPath: '/p.jpg',
  backdropPath: '/b.jpg',
  voteAverage: 8.4,
  voteCount: 28000,
  overview: 'Trama.',
};

const tv: TitleCard = {
  id: 1396,
  type: 'tv',
  title: 'Breaking Bad',
  year: '2008',
  posterPath: '/bb.jpg',
  backdropPath: '/bbb.jpg',
  voteAverage: 8.9,
  voteCount: 12000,
  overview: 'Trama.',
};

const paged: PagedResult<TitleCard> = { page: 1, totalPages: 3, totalResults: 30, results: [movie, tv] };

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

async function setup(initial: Record<string, string> = { q: 'fight' }) {
  const api = { search: vi.fn().mockResolvedValue(paged) };
  const params$ = new BehaviorSubject(convertToParamMap(initial));
  await TestBed.configureTestingModule({
    imports: [SearchResults],
    providers: [
      provideRouter([]),
      { provide: ApiClient, useValue: api },
      {
        provide: ActivatedRoute,
        useValue: { queryParamMap: params$, snapshot: { queryParamMap: params$.value } },
      },
    ],
  }).compileComponents();
  const router = TestBed.inject(Router);
  const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
  const fixture = TestBed.createComponent(SearchResults);
  fixture.detectChanges();
  await flush();
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  return { api, params$, fixture, el, navigate };
}

describe('SearchResults', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
  });

  it('loads results for the q param and renders them', async () => {
    const { api, el } = await setup({ q: 'fight' });
    expect(api.search).toHaveBeenCalledWith('fight', 1);
    expect(el.textContent).toContain('Risultati per «fight»');
    expect(el.querySelectorAll('app-title-card').length).toBe(2);
  });

  it('filters by tab (Tutti / Film / Serie TV)', async () => {
    const { fixture, el } = await setup({ q: 'fight' });
    const tabs = Array.from(el.querySelectorAll('[role="tab"]')) as HTMLButtonElement[];
    const byLabel = (label: string) => tabs.find((t) => t.textContent?.trim() === label)!;

    byLabel('Film').click();
    fixture.detectChanges();
    expect(el.querySelectorAll('app-title-card').length).toBe(1);
    expect(el.textContent).toContain('Fight Club');

    byLabel('Serie TV').click();
    fixture.detectChanges();
    expect(el.querySelectorAll('app-title-card').length).toBe(1);
    expect(el.textContent).toContain('Breaking Bad');

    byLabel('Tutti').click();
    fixture.detectChanges();
    expect(el.querySelectorAll('app-title-card').length).toBe(2);
  });

  it('reloads when URL params change (new query or page)', async () => {
    const { api, params$, fixture } = await setup({ q: 'fight' });
    params$.next(convertToParamMap({ q: 'breaking', page: '2' }));
    await flush();
    fixture.detectChanges();
    expect(api.search).toHaveBeenLastCalledWith('breaking', 2);
    expect(fixture.nativeElement.textContent).toContain('Pagina 2 di 3');
  });

  it('shows a prompt and does not call the API when q is missing', async () => {
    const { api, el } = await setup({});
    expect(api.search).not.toHaveBeenCalled();
    expect(el.textContent).toContain('Scrivi il titolo di un film');
  });

  it('paginates through the URL and clamps to the last page', async () => {
    const { navigate, fixture, el } = await setup({ q: 'fight' });
    const next = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Successiva'),
    ) as HTMLButtonElement;
    expect(next.disabled).toBe(false);
    next.click();
    expect(navigate).toHaveBeenCalledWith(
      [],
      expect.objectContaining({
        queryParams: { q: 'fight', page: 2 },
        replaceUrl: true,
      }),
    );

    navigate.mockClear();
    fixture.componentInstance['goToPage'](99);
    expect(navigate).toHaveBeenCalledWith(
      [],
      expect.objectContaining({ queryParams: { q: 'fight', page: 3 } }),
    );
  });

  it('shows the empty state', async () => {
    const { api, fixture } = await setup({ q: 'zzzz' });
    api.search.mockResolvedValue({ page: 1, totalPages: 0, totalResults: 0, results: [] });
    const params$ = TestBed.inject(ActivatedRoute).queryParamMap as BehaviorSubject<ReturnType<typeof convertToParamMap>>;
    params$.next(convertToParamMap({ q: 'zzzz2' }));
    await flush();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Nessun risultato per «zzzz2»');
  });
});