import { Injectable, inject } from '@angular/core';
import type { DiscoverQuery, MediaType, PagedResult, TitleCard } from '@streamly/api-types';
import { ApiClient } from './api';
import { DEFAULT_FILTERS, filtersToDiscoverQuery, type TitleFilters } from './filters';

/** Quality floor: ignore titles with fewer than this many TMDB votes. */
export const QUALITY_MIN_VOTES = 100;
/** TMDB discover paginates up to 500 pages. */
export const MAX_DISCOVER_PAGE = 500;
/** How many random pages to try before giving up (e.g. all watched). */
export const ROULETTE_MAX_ATTEMPTS = 4;

export interface RouletteOptions {
  filters: TitleFilters;
  qualityFloor: boolean;
  includeWatched: boolean;
}

export const DEFAULT_ROULETTE_OPTIONS: RouletteOptions = {
  filters: DEFAULT_FILTERS,
  qualityFloor: true,
  includeWatched: false,
};

export interface RouletteDraw {
  result: TitleCard;
  /** Candidates from the drawn page, used for the slot-machine animation. */
  pool: TitleCard[];
}

export class RouletteEmptyError extends Error {
  constructor() {
    super('Nessun titolo trovato con questi filtri');
    this.name = 'RouletteEmptyError';
  }
}

export function titleKey(card: { id: number; type: MediaType }): string {
  return `${card.type}:${card.id}`;
}

/** Discover query for roulette pages: shared filters + optional quality floor. */
export function rouletteDiscoverQuery(options: RouletteOptions, page: number): DiscoverQuery {
  return {
    ...filtersToDiscoverQuery(options.filters, page),
    minVotes: options.qualityFloor ? QUALITY_MIN_VOTES : undefined,
  };
}

export function filterCandidates(
  cards: TitleCard[],
  options: { qualityFloor: boolean; includeWatched: boolean; watched: ReadonlySet<string> },
): TitleCard[] {
  return cards.filter((card) => {
    if (options.qualityFloor && card.voteCount < QUALITY_MIN_VOTES) return false;
    if (!options.includeWatched && options.watched.has(titleKey(card))) return false;
    return true;
  });
}

/** Uniform pick from the pool (random() clamped to [0, 1)). */
export function pickCandidate(
  pool: TitleCard[],
  random: () => number = Math.random,
): TitleCard | null {
  if (pool.length === 0) return null;
  const index = Math.min(pool.length - 1, Math.max(0, Math.floor(random() * pool.length)));
  return pool[index] ?? null;
}

export function randomPage(totalPages: number, random: () => number = Math.random): number {
  const cap = Math.max(1, Math.min(totalPages, MAX_DISCOVER_PAGE));
  return Math.min(cap, Math.max(1, Math.floor(random() * cap) + 1));
}

/**
 * Random draw over TMDB discover (TMDB has no random endpoint):
 * probe page 1 for total pages, jump to random pages, filter watched out
 * (and enforce the quality floor client-side too), pick uniformly.
 */
@Injectable({ providedIn: 'root' })
export class RouletteService {
  private readonly api = inject(ApiClient);

  async draw(
    options: RouletteOptions,
    watched: ReadonlySet<string>,
    random: () => number = Math.random,
  ): Promise<RouletteDraw> {
    const query = (page: number) => rouletteDiscoverQuery(options, page);
    const probe = await this.api.discover(query(1));
    if (probe.results.length === 0 || probe.totalResults === 0) {
      throw new RouletteEmptyError();
    }
    const totalPages = Math.max(1, Math.min(probe.totalPages, MAX_DISCOVER_PAGE));
    const attempts = Math.min(ROULETTE_MAX_ATTEMPTS, totalPages);

    for (let attempt = 0; attempt < attempts; attempt++) {
      const page = randomPage(totalPages, random);
      const res: PagedResult<TitleCard> = page === 1 ? probe : await this.api.discover(query(page));
      const pool = filterCandidates(res.results, {
        qualityFloor: options.qualityFloor,
        includeWatched: options.includeWatched,
        watched,
      });
      const result = pickCandidate(pool, random);
      if (result) return { result, pool };
    }
    throw new RouletteEmptyError();
  }
}