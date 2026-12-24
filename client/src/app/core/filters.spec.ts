import type { DiscoverSort } from '@streamly/api-types';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_FILTERS,
  filtersFromParams,
  filtersToDiscoverQuery,
  filtersToParams,
  pageFromParams,
  type TitleFilters,
} from './filters';

const full: TitleFilters = {
  type: 'tv',
  genres: [18, 35],
  yearFrom: 2000,
  yearTo: 2010,
  provider: 8,
  minRating: 7,
  sort: 'rating',
};

describe('filtersToDiscoverQuery', () => {
  it('maps defaults to a minimal query', () => {
    expect(filtersToDiscoverQuery(DEFAULT_FILTERS)).toEqual({
      type: 'movie',
      genres: undefined,
      yearFrom: undefined,
      yearTo: undefined,
      provider: undefined,
      minRating: undefined,
      sort: 'popularity',
      page: 1,
    });
  });

  it('maps every filter', () => {
    expect(filtersToDiscoverQuery(full, 3)).toEqual({
      type: 'tv',
      genres: '18,35',
      yearFrom: 2000,
      yearTo: 2010,
      provider: 8,
      minRating: 7,
      sort: 'rating',
      page: 3,
    });
  });
});

describe('URL round-trip', () => {
  it('restores the same filters and page', () => {
    const params = filtersToParams(full, 4);
    const restored = filtersFromParams(params as Record<string, string>);
    expect(restored).toEqual(full);
    expect(pageFromParams(params as Record<string, string>)).toBe(4);
  });

  it('omits defaults for clean URLs', () => {
    const params = filtersToParams(DEFAULT_FILTERS);
    expect(Object.values(params).every((v) => v === null)).toBe(true);
  });

  it('tolerates junk params', () => {
    const restored = filtersFromParams({
      type: 'person',
      genres: '18,abc,',
      yearFrom: 'nope',
      sort: 'bogus' as DiscoverSort,
      page: '-2',
    });
    expect(restored.type).toBe('movie');
    expect(restored.genres).toEqual([18]);
    expect(restored.yearFrom).toBeNull();
    expect(restored.sort).toBe('popularity');
    expect(pageFromParams({ page: '-2' })).toBe(1);
  });
});