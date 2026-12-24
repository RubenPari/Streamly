import { describe, expect, it } from 'bun:test';
import { createApp } from '../app';
import { TmdbClient } from './client';
import type { TmdbMovieDetails, TmdbWatchProviders } from './types';

const movieItem = {
  id: 550,
  title: 'Fight Club',
  original_title: 'Fight Club',
  overview: 'Trama italiana.',
  poster_path: '/p.jpg',
  backdrop_path: '/b.jpg',
  release_date: '1999-10-15',
  genre_ids: [18],
  vote_average: 8.4,
  vote_count: 28000,
  popularity: 60,
};

const movieDetails: TmdbMovieDetails = {
  ...movieItem,
  runtime: 139,
  genres: [{ id: 18, name: 'Dramma' }],
  tagline: 'Prima regola: non parlarne.',
  credits: {
    cast: Array.from({ length: 12 }, (_, i) => ({
      id: i,
      name: `Actor ${i}`,
      character: `Role ${i}`,
      profile_path: null,
      order: i,
    })),
  },
  videos: {
    results: [
      { id: 'v1', key: 'vimeo', site: 'Vimeo', type: 'Trailer', official: true, name: 'v' },
      { id: 'v2', key: 'yt-official', site: 'YouTube', type: 'Trailer', official: true, name: 'o' },
    ],
  },
  similar: { page: 1, results: [movieItem], total_pages: 1, total_results: 1 },
};

const watch: TmdbWatchProviders = {
  id: 550,
  results: {
    IT: {
      link: 'https://www.themoviedb.org/movie/550/watch?locale=IT',
      flatrate: [{ provider_id: 8, provider_name: 'Netflix', logo_path: '/n.jpg', display_priority: 1 }],
    },
  },
};

function mockFetcher(calls: string[]) {
  return async (url: string) => {
    calls.push(url);
    const { pathname } = new URL(url);
    switch (pathname) {
      case '/3/movie/550':
        return Response.json(movieDetails);
      case '/3/movie/551':
        return Response.json({ ...movieDetails, id: 551 });
      case '/3/movie/550/watch/providers':
        return Response.json(watch);
      case '/3/movie/999999':
        return new Response('not found', { status: 404 });
      case '/3/discover/movie':
        return Response.json({ page: 1, results: [movieItem], total_pages: 1, total_results: 1 });
      case '/3/search/multi':
        return Response.json({
          page: 1,
          results: [
            { ...movieItem, media_type: 'movie' },
            { id: 287, media_type: 'person', name: 'Brad Pitt' },
          ],
          total_pages: 1,
          total_results: 2,
        });
      case '/3/watch/providers/movie':
        return Response.json({
          results: [
            { provider_id: 8, provider_name: 'Netflix', logo_path: '/n.jpg', display_priority: 2 },
            { provider_id: 337, provider_name: 'Disney+', logo_path: '/d.jpg', display_priority: 1 },
          ],
        });
      default:
        return new Response(`unexpected path ${pathname}`, { status: 500 });
    }
  };
}

function testApp() {
  const calls: string[] = [];
  const app = createApp(new TmdbClient('test-key', mockFetcher(calls)));
  return { app, calls };
}

describe('API routes', () => {
  it('GET /api/health works without a TMDB key', async () => {
    const app = createApp(new TmdbClient(''));
    const res = await app.handle(new Request('http://localhost/api/health'));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
  });

  it('GET /api/discover maps filters to TMDB params', async () => {
    const { app, calls } = testApp();
    const res = await app.handle(
      new Request('http://localhost/api/discover?type=movie&provider=8&minVotes=100&sort=rating'),
    );
    expect(res.status).toBe(200);
    const url = new URL(calls[0]!);
    expect(url.pathname).toBe('/3/discover/movie');
    expect(url.searchParams.get('with_watch_providers')).toBe('8');
    expect(url.searchParams.get('watch_region')).toBe('IT');
    expect(url.searchParams.get('vote_count.gte')).toBe('100');
    expect(url.searchParams.get('sort_by')).toBe('vote_average.desc');
    const body = await res.json();
    expect(body.results[0]).toMatchObject({ id: 550, type: 'movie', title: 'Fight Club' });
  });

  it('GET /api/discover rejects a missing type', async () => {
    const { app } = testApp();
    const res = await app.handle(new Request('http://localhost/api/discover'));
    expect(res.status).toBe(422);
  });

  it('GET /api/search keeps only movies and TV', async () => {
    const { app } = testApp();
    const res = await app.handle(new Request('http://localhost/api/search?q=fight'));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.results.length).toBe(1);
    expect(body.results[0].type).toBe('movie');
  });

  it('GET /api/movie/:id merges details, providers, cast and trailer', async () => {
    const { app, calls } = testApp();
    const res = await app.handle(new Request('http://localhost/api/movie/550'));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({
      id: 550,
      type: 'movie',
      title: 'Fight Club',
      runtimeMinutes: 139,
      seasons: null,
      trailerKey: 'yt-official',
    });
    expect(body.cast.length).toBe(10);
    expect(body.providers.flatrate[0].name).toBe('Netflix');
    expect(body.similar.length).toBe(1);
    expect(calls.some((u) => u.includes('append_to_response=credits%2Cvideos%2Csimilar'))).toBe(true);
    expect(calls.some((u) => u.includes('/watch/providers'))).toBe(true);
  });

  it('passes TMDB 404 through as 404', async () => {
    const { app } = testApp();
    const res = await app.handle(new Request('http://localhost/api/movie/999999'));
    expect(res.status).toBe(404);
  });

  it('degrades to empty providers when the providers call fails', async () => {
    const { app } = testApp();
    const res = await app.handle(new Request('http://localhost/api/movie/551'));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.providers).toEqual({ link: null, flatrate: [], rent: [], buy: [] });
  });

  it('GET /api/providers returns the IT list sorted by priority', async () => {
    const { app, calls } = testApp();
    const res = await app.handle(new Request('http://localhost/api/providers?type=movie'));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.map((p: { name: string }) => p.name)).toEqual(['Disney+', 'Netflix']);
    expect(new URL(calls[0]!).searchParams.get('watch_region')).toBe('IT');
  });
});