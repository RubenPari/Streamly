import type { DiscoverQuery, DiscoverSort, MediaType } from '@streamly/api-types';

/** Shared filter model: Explore page and Roulette use the same shape. */
export interface TitleFilters {
  type: MediaType;
  genres: number[];
  yearFrom: number | null;
  yearTo: number | null;
  provider: number | null;
  minRating: number | null;
  sort: DiscoverSort;
}

export const DEFAULT_FILTERS: TitleFilters = {
  type: 'movie',
  genres: [],
  yearFrom: null,
  yearTo: null,
  provider: null,
  minRating: null,
  sort: 'popularity',
};

const SORTS: DiscoverSort[] = ['popularity', 'rating', 'release'];

export function filtersToDiscoverQuery(filters: TitleFilters, page = 1): DiscoverQuery {
  return {
    type: filters.type,
    genres: filters.genres.length > 0 ? filters.genres.join(',') : undefined,
    yearFrom: filters.yearFrom ?? undefined,
    yearTo: filters.yearTo ?? undefined,
    provider: filters.provider ?? undefined,
    minRating: filters.minRating ?? undefined,
    sort: filters.sort,
    page,
  };
}

/** Serialize to URL query params; defaults are omitted for clean URLs. */
export function filtersToParams(filters: TitleFilters, page = 1): Record<string, string | number | null> {
  return {
    type: filters.type === DEFAULT_FILTERS.type ? null : filters.type,
    genres: filters.genres.length > 0 ? filters.genres.join(',') : null,
    yearFrom: filters.yearFrom,
    yearTo: filters.yearTo,
    provider: filters.provider,
    minRating: filters.minRating,
    sort: filters.sort === DEFAULT_FILTERS.sort ? null : filters.sort,
    page: page <= 1 ? null : page,
  };
}

function num(value: string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/** Parse URL query params back into the filter model (tolerant of junk). */
export function filtersFromParams(params: Record<string, string | null | undefined>): TitleFilters {
  const type: MediaType = params['type'] === 'tv' ? 'tv' : 'movie';
  const sortParam = params['sort'];
  const sort = SORTS.includes(sortParam as DiscoverSort) ? (sortParam as DiscoverSort) : DEFAULT_FILTERS.sort;
  const genres = (params['genres'] ?? '')
    .split(',')
    .map((g) => num(g))
    .filter((g): g is number => g !== null);
  return {
    type,
    genres,
    yearFrom: num(params['yearFrom']),
    yearTo: num(params['yearTo']),
    provider: num(params['provider']),
    minRating: num(params['minRating']),
    sort,
  };
}

export function pageFromParams(params: Record<string, string | null | undefined>): number {
  const page = num(params['page']);
  return page !== null && page >= 1 ? Math.floor(page) : 1;
}