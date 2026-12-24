import type { PagedResult, TitleCard } from '@streamly/api-types';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from './api';
import { DEFAULT_FILTERS } from './filters';
import {
  DEFAULT_ROULETTE_OPTIONS,
  MAX_DISCOVER_PAGE,
  QUALITY_MIN_VOTES,
  RouletteEmptyError,
  RouletteService,
  filterCandidates,
  pickCandidate,
  randomPage,
  rouletteDiscoverQuery,
  titleKey,
} from './roulette';

const card = (id: number, overrides: Partial<TitleCard> = {}): TitleCard => ({
  id,
  type: 'movie',
  title: `Titolo ${id}`,
  year: '2020',
  posterPath: `/p${id}.jpg`,
  backdropPath: null,
  voteAverage: 7.5,
  voteCount: 500,
  overview: 'Trama.',
  ...overrides,
});

const page = (results: TitleCard[], totalPages = 1, totalResults = results.length): PagedResult<TitleCard> => ({
  page: 1,
  totalPages,
  totalResults,
  results,
});

describe('rouletteDiscoverQuery', () => {
  it('applies the quality floor by default (vote_count >= 100) and keeps the IT market filters', () => {
    const q = rouletteDiscoverQuery(DEFAULT_ROULETTE_OPTIONS, 3);
    expect(q).toMatchObject({
      type: 'movie',
      sort: 'popularity',
      page: 3,
      minVotes: QUALITY_MIN_VOTES,
    });
  });

  it('drops the quality floor when toggled off', () => {
    const q = rouletteDiscoverQuery({ ...DEFAULT_ROULETTE_OPTIONS, qualityFloor: false }, 1);
    expect(q.minVotes).toBeUndefined();
  });

  it('forwards the shared filters', () => {
    const q = rouletteDiscoverQuery(
      {
        ...DEFAULT_ROULETTE_OPTIONS,
        filters: {
          ...DEFAULT_FILTERS,
          type: 'tv',
          genres: [18, 35],
          yearFrom: 2000,
          yearTo: 2010,
          provider: 8,
          minRating: 7,
        },
      },
      2,
    );
    expect(q).toMatchObject({
      type: 'tv',
      genres: '18,35',
      yearFrom: 2000,
      yearTo: 2010,
      provider: 8,
      minRating: 7,
      page: 2,
      minVotes: 100,
    });
  });
});

describe('filterCandidates', () => {
  const watched = new Set([titleKey({ id: 1, type: 'movie' as const }), titleKey({ id: 1396, type: 'tv' as const })]);

  it('excludes watched titles by default', () => {
    const cards = [card(1), card(1396, { type: 'tv' }), card(2)];
    expect(filterCandidates(cards, { qualityFloor: true, includeWatched: false, watched }).map((c) => c.id)).toEqual([2]);
  });

  it('includes watched titles when the toggle is on', () => {
    const cards = [card(1), card(2)];
    expect(
      filterCandidates(cards, { qualityFloor: true, includeWatched: true, watched }).map((c) => c.id),
    ).toEqual([1, 2]);
  });

  it('enforces the quality floor client-side when on', () => {
    const cards = [card(1, { voteCount: 99 }), card(2, { voteCount: 100 }), card(3, { voteCount: 5 })];
    expect(filterCandidates(cards, { qualityFloor: true, includeWatched: true, watched }).map((c) => c.id)).toEqual([2]);
  });

  it('keeps low-vote titles when the quality floor is off', () => {
    const cards = [card(1, { voteCount: 3 })];
    expect(filterCandidates(cards, { qualityFloor: false, includeWatched: true, watched }).length).toBe(1);
  });
});

describe('pickCandidate', () => {
  const pool = [card(1), card(2), card(3)];

  it('is uniform over the filtered set via the RNG', () => {
    expect(pickCandidate(pool, () => 0)?.id).toBe(1);
    expect(pickCandidate(pool, () => 0.4)?.id).toBe(2);
    expect(pickCandidate(pool, () => 0.99)?.id).toBe(3);
  });

  it('never returns out-of-bounds values or picks from an empty pool', () => {
    expect(pickCandidate(pool, () => 1)?.id).toBe(3);
    expect(pickCandidate(pool, () => -1)?.id).toBe(1);
    expect(pickCandidate([], () => 0.5)).toBeNull();
  });
});

describe('randomPage', () => {
  it('maps RNG to 1..totalPages', () => {
    expect(randomPage(10, () => 0)).toBe(1);
    expect(randomPage(10, () => 0.99)).toBe(10);
    expect(randomPage(10, () => 0.5)).toBe(6);
  });

  it('caps at the TMDB discover limit and handles degenerate totals', () => {
    expect(randomPage(10_000, () => 0.999999)).toBe(MAX_DISCOVER_PAGE);
    expect(randomPage(0, () => 0.5)).toBe(1);
    expect(randomPage(1, () => 0.5)).toBe(1);
  });
});

describe('RouletteService.draw', () => {
  const probePage = page([card(10), card(11), card(12)], 3, 60);

  function setup() {
    const discover = vi.fn().mockResolvedValue(probePage);
    const api = { discover };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: ApiClient, useValue: api }] });
    const service = TestBed.inject(RouletteService);
    return { api, discover, service };
  }

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('probes page 1, jumps to a random page and picks within its filtered pool', async () => {
    const { api, service } = setup();
    const page2 = page([card(21), card(22, { type: 'tv' }), card(23)], 3, 60);
    api.discover.mockImplementation((q: { page?: number }) =>
      Promise.resolve(q.page === 2 ? page2 : probePage),
    );
    // random sequence: randomPage(3) -> 0.4 => page 2; pickCandidate(3) -> 0.7 => index 2
    const rng = vi.fn().mockReturnValueOnce(0.4).mockReturnValueOnce(0.7);

    const draw = await service.draw(DEFAULT_ROULETTE_OPTIONS, new Set(), rng);

    expect(api.discover).toHaveBeenNthCalledWith(1, expect.objectContaining({ page: 1, minVotes: 100 }));
    expect(api.discover).toHaveBeenNthCalledWith(2, expect.objectContaining({ page: 2, minVotes: 100 }));
    expect(draw.result.id).toBe(23);
    expect(draw.pool.map((c) => c.id)).toEqual([21, 22, 23]);
  });

  it('reuses the probe when the random page is 1 (no second request)', async () => {
    const { api, service } = setup();
    const rng = vi.fn().mockReturnValueOnce(0).mockReturnValueOnce(0.5);
    const draw = await service.draw(DEFAULT_ROULETTE_OPTIONS, new Set(), rng);
    expect(api.discover).toHaveBeenCalledTimes(1);
    expect(draw.result.id).toBe(11);
  });

  it('filters watched titles out of the drawn page before picking', async () => {
    const { service } = setup();
    const watched = new Set([titleKey(card(10)), titleKey(card(11))]);
    // randomPage(3) -> 0 => page 1 (probe); pick within remaining [12]
    const rng = vi.fn().mockReturnValueOnce(0).mockReturnValueOnce(0.5);
    const draw = await service.draw(DEFAULT_ROULETTE_OPTIONS, watched, rng);
    expect(draw.result.id).toBe(12);
    expect(draw.pool.map((c) => c.id)).toEqual([12]);
  });

  it('enforces the quality floor client-side on the drawn page', async () => {
    const { api, service } = setup();
    api.discover.mockResolvedValue(page([card(31, { voteCount: 5 }), card(32, { voteCount: 500 })], 1, 2));
    const rng = vi.fn().mockReturnValueOnce(0).mockReturnValueOnce(0);
    const draw = await service.draw({ ...DEFAULT_ROULETTE_OPTIONS }, new Set(), rng);
    expect(draw.result.id).toBe(32);
  });

  it('retries other random pages when the first page is all watched', async () => {
    const { api, service } = setup();
    const watched = new Set([titleKey(card(10)), titleKey(card(11)), titleKey(card(12))]);
    const other = page([card(41), card(42)], 2, 40);
    api.discover.mockImplementation((q: { page?: number }) => Promise.resolve(q.page === 2 ? other : probePage));
    // attempt 0: randomPage(3)=1 (page 1 probe, all watched); attempt 1: randomPage(3)-> 0.5 => page 2; pick 0.5 -> index 1
    const rng = vi
      .fn()
      .mockReturnValueOnce(0) // page 1
      .mockReturnValueOnce(0.5) // retry -> page 2
      .mockReturnValueOnce(0.5); // pick -> 42
    const draw = await service.draw(DEFAULT_ROULETTE_OPTIONS, watched, rng);
    expect(draw.result.id).toBe(42);
  });

  it('throws RouletteEmptyError when the discover result is empty', async () => {
    const { api, service } = setup();
    api.discover.mockResolvedValue(page([], 0, 0));
    await expect(service.draw(DEFAULT_ROULETTE_OPTIONS, new Set())).rejects.toBeInstanceOf(RouletteEmptyError);
  });

  it('throws RouletteEmptyError after the retry budget is exhausted', async () => {
    const { api, service } = setup();
    const allWatched = new Set([titleKey(card(10)), titleKey(card(11)), titleKey(card(12))]);
    api.discover.mockResolvedValue(page([card(10), card(11), card(12)], 1, 3));
    await expect(service.draw(DEFAULT_ROULETTE_OPTIONS, allWatched, () => 0)).rejects.toBeInstanceOf(
      RouletteEmptyError,
    );
  });
});