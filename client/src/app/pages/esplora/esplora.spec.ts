import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import type { PagedResult, TitleCard } from '@streamly/api-types';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '../../core/api';
import { DEFAULT_FILTERS } from '../../core/filters';
import { Esplora } from './esplora';

const card: TitleCard = {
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

const page2: PagedResult<TitleCard> = { page: 2, totalPages: 5, totalResults: 50, results: [card] };

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

interface EsploraInternals {
  applyFilters(next: typeof DEFAULT_FILTERS): void;
  goToPage(page: number): void;
}

async function setup(query: Record<string, string> = {}) {
  const api = {
    discover: vi.fn().mockResolvedValue(page2),
    genres: vi.fn().mockResolvedValue([{ id: 18, name: 'Dramma' }]),
    providers: vi.fn().mockResolvedValue([{ id: 8, name: 'Netflix', logoPath: null }]),
  };
  await TestBed.configureTestingModule({
    imports: [Esplora],
    providers: [
      provideRouter([]),
      { provide: ApiClient, useValue: api },
      {
        provide: ActivatedRoute,
        useValue: { snapshot: { queryParamMap: convertToParamMap(query) } },
      },
    ],
  }).compileComponents();
  const router = TestBed.inject(Router);
  const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
  const fixture = TestBed.createComponent(Esplora);
  fixture.detectChanges();
  await flush();
  fixture.detectChanges();
  const internals = fixture.componentInstance as unknown as EsploraInternals;
  return { api, fixture, navigate, internals };
}

describe('Esplora', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
  });

  it('restores filters and page from the URL and loads results', async () => {
    const { api, fixture } = await setup({ type: 'tv', genres: '18,35', page: '2' });
    expect(api.discover).toHaveBeenCalledWith({
      type: 'tv',
      genres: '18,35',
      yearFrom: undefined,
      yearTo: undefined,
      provider: undefined,
      minRating: undefined,
      sort: 'popularity',
      page: 2,
    });
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('app-title-card').length).toBe(1);
    expect(el.textContent).toContain('Pagina 2 di 5');
  });

  it('resets to page 1, syncs the URL and reloads when filters change', async () => {
    const { api, navigate, internals } = await setup({ type: 'tv', page: '3' });
    const next = { ...DEFAULT_FILTERS, type: 'movie' as const, genres: [18], provider: 8 };
    internals.applyFilters(next);
    await flush();
    expect(api.discover).toHaveBeenLastCalledWith(
      expect.objectContaining({ type: 'movie', genres: '18', provider: 8, page: 1 }),
    );
    expect(navigate).toHaveBeenCalledWith(
      [],
      expect.objectContaining({
        queryParams: expect.objectContaining({ genres: '18', provider: 8 }),
        replaceUrl: true,
      }),
    );
  });

  it('clamps pagination to the available range', async () => {
    const { api, internals } = await setup({ page: '5' });
    internals.goToPage(6);
    expect(api.discover).toHaveBeenCalledTimes(1);
    internals.goToPage(4);
    await flush();
    expect(api.discover).toHaveBeenLastCalledWith(expect.objectContaining({ page: 4 }));
  });

  it('shows an error state with retry', async () => {
    const api = {
      discover: vi.fn().mockRejectedValueOnce(new Error('down')).mockResolvedValue(page2),
      genres: vi.fn().mockResolvedValue([]),
      providers: vi.fn().mockResolvedValue([]),
    };
    await TestBed.configureTestingModule({
      imports: [Esplora],
      providers: [
        provideRouter([]),
        { provide: ApiClient, useValue: api },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({}) } } },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(Esplora);
    fixture.detectChanges();
    await flush();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Impossibile caricare i risultati');
    const retry = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Riprova'),
    ) as HTMLButtonElement;
    retry.click();
    await flush();
    fixture.detectChanges();
    expect(el.querySelectorAll('app-title-card').length).toBe(1);
  });
});