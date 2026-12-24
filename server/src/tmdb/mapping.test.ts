import { describe, expect, it } from 'bun:test';
import { discoverParams, groupProviders, pickTrailerKey, toTitleCard } from './mapping';
import type { TmdbMovieListItem, TmdbTvListItem, TmdbWatchProviders } from './types';

const movie: TmdbMovieListItem = {
  id: 550,
  title: 'Fight Club',
  original_title: 'Fight Club',
  overview: 'Un impiegato insonne fonda un club di combattimento.',
  poster_path: '/p.jpg',
  backdrop_path: '/b.jpg',
  release_date: '1999-10-15',
  genre_ids: [18],
  vote_average: 8.4,
  vote_count: 28000,
  popularity: 60,
};

const tv: TmdbTvListItem = {
  id: 1396,
  name: 'Breaking Bad',
  original_name: 'Breaking Bad',
  overview: 'Un professore di chimica diventa produttore di metanfetamine.',
  poster_path: '/bb.jpg',
  backdrop_path: '/bb-b.jpg',
  first_air_date: '2008-01-20',
  genre_ids: [18, 80],
  vote_average: 8.9,
  vote_count: 12000,
  popularity: 100,
};

describe('discoverParams', () => {
  it('maps defaults for movies with the IT market', () => {
    const { path, params } = discoverParams({ type: 'movie' });
    expect(path).toBe('/discover/movie');
    expect(params['sort_by']).toBe('popularity.desc');
    expect(params['watch_region']).toBe('IT');
    expect(params['page']).toBe(1);
    expect(params['include_adult']).toBe('false');
  });

  it('maps every filter for TV', () => {
    const { path, params } = discoverParams({
      type: 'tv',
      genres: '18,35',
      yearFrom: 2000,
      yearTo: 2010,
      provider: 8,
      minRating: 7,
      minVotes: 100,
      sort: 'rating',
      page: 3,
    });
    expect(path).toBe('/discover/tv');
    expect(params['with_genres']).toBe('18,35');
    expect(params['first_air_date.gte']).toBe('2000-01-01');
    expect(params['first_air_date.lte']).toBe('2010-12-31');
    expect(params['with_watch_providers']).toBe(8);
    expect(params['vote_average.gte']).toBe(7);
    expect(params['vote_count.gte']).toBe(100);
    expect(params['sort_by']).toBe('vote_average.desc');
    expect(params['page']).toBe(3);
  });

  it('uses movie release dates and release sort for movies', () => {
    const { params } = discoverParams({ type: 'movie', yearFrom: 1990, sort: 'release' });
    expect(params['primary_release_date.gte']).toBe('1990-01-01');
    expect(params['sort_by']).toBe('primary_release_date.desc');
  });
});

describe('toTitleCard', () => {
  it('normalizes a movie', () => {
    const card = toTitleCard(movie);
    expect(card).toMatchObject({ id: 550, type: 'movie', title: 'Fight Club', year: '1999' });
  });

  it('normalizes a TV show', () => {
    const card = toTitleCard(tv);
    expect(card).toMatchObject({ id: 1396, type: 'tv', title: 'Breaking Bad', year: '2008' });
  });

  it('handles missing dates', () => {
    const card = toTitleCard({ ...movie, release_date: undefined });
    expect(card.year).toBeNull();
  });
});

describe('groupProviders', () => {
  const watch: TmdbWatchProviders = {
    id: 550,
    results: {
      IT: {
        link: 'https://www.themoviedb.org/movie/550/watch?locale=IT',
        flatrate: [
          { provider_id: 8, provider_name: 'Netflix', logo_path: '/n.jpg', display_priority: 2 },
          { provider_id: 337, provider_name: 'Disney+', logo_path: '/d.jpg', display_priority: 1 },
        ],
        rent: [{ provider_id: 2, provider_name: 'Apple TV', logo_path: '/a.jpg', display_priority: 1 }],
      },
      US: { link: 'us', flatrate: [{ provider_id: 8, provider_name: 'Netflix', logo_path: '/n.jpg', display_priority: 1 }] },
    },
  };

  it('extracts only the IT region, sorted by display priority', () => {
    const avail = groupProviders(watch);
    expect(avail.link).toContain('locale=IT');
    expect(avail.flatrate.map((p) => p.name)).toEqual(['Disney+', 'Netflix']);
    expect(avail.rent.map((p) => p.name)).toEqual(['Apple TV']);
    expect(avail.buy).toEqual([]);
  });

  it('returns empty availability when the region is missing', () => {
    const avail = groupProviders({ id: 1, results: { US: watch.results['US']! } });
    expect(avail).toEqual({ link: null, flatrate: [], rent: [], buy: [] });
  });
});

describe('pickTrailerKey', () => {
  const video = (key: string, site: string, type: string, official: boolean) => ({
    id: key,
    key,
    site,
    type,
    official,
    name: key,
  });

  it('prefers the official YouTube trailer', () => {
    expect(
      pickTrailerKey([video('a', 'YouTube', 'Trailer', false), video('b', 'YouTube', 'Trailer', true)]),
    ).toBe('b');
  });

  it('falls back to any trailer, then teaser', () => {
    expect(pickTrailerKey([video('a', 'YouTube', 'Trailer', false)])).toBe('a');
    expect(pickTrailerKey([video('t', 'YouTube', 'Teaser', false)])).toBe('t');
  });

  it('ignores non-YouTube videos and empty lists', () => {
    expect(pickTrailerKey([video('v', 'Vimeo', 'Trailer', true)])).toBeNull();
    expect(pickTrailerKey([])).toBeNull();
    expect(pickTrailerKey(undefined)).toBeNull();
  });
});