import { Elysia, t } from 'elysia';
import { TmdbClient } from './client';
import { discoverParams, groupProviders, pickTrailerKey, toPagedCards, toTitleCard } from './mapping';
import type {
  PagedResult,
  TmdbGenre,
  TmdbListItem,
  TmdbMovieDetails,
  TmdbPaged,
  TmdbProvider,
  TmdbTvDetails,
  TmdbWatchProviders,
  TitleCard,
  TitleDetail,
} from './types';

const DETAIL_APPEND = 'credits,videos,similar';
const CAST_LIMIT = 10;
const SIMILAR_LIMIT = 12;

const discoverQuerySchema = t.Object({
  type: t.Union([t.Literal('movie'), t.Literal('tv')]),
  genres: t.Optional(t.String()),
  yearFrom: t.Optional(t.Numeric({ minimum: 1800, maximum: 2100 })),
  yearTo: t.Optional(t.Numeric({ minimum: 1800, maximum: 2100 })),
  provider: t.Optional(t.Numeric({ minimum: 1 })),
  minRating: t.Optional(t.Numeric({ minimum: 0, maximum: 10 })),
  minVotes: t.Optional(t.Numeric({ minimum: 0 })),
  sort: t.Optional(t.Union([t.Literal('popularity'), t.Literal('rating'), t.Literal('release')])),
  page: t.Optional(t.Numeric({ minimum: 1, maximum: 500 })),
});

async function buildDetail(
  tmdb: TmdbClient,
  type: 'movie' | 'tv',
  id: number,
): Promise<TitleDetail> {
  const [detailsResult, watchResult] = await Promise.allSettled([
    tmdb.getWithOverviewFallback<TmdbMovieDetails | TmdbTvDetails>(`/${type}/${id}`, {
      append_to_response: DETAIL_APPEND,
    }),
    tmdb.get<TmdbWatchProviders>(`/${type}/${id}/watch/providers`),
  ]);

  // Details errors (e.g. 404) take precedence; a providers failure degrades
  // to empty availability instead of failing the whole page.
  if (detailsResult.status === 'rejected') throw detailsResult.reason;
  const details = detailsResult.value;
  const watch: TmdbWatchProviders =
    watchResult.status === 'fulfilled' ? watchResult.value : { id, results: {} };

  const movie = type === 'movie';
  const movieDetails = details as TmdbMovieDetails;
  const tvDetails = details as TmdbTvDetails;
  const similarType = type;

  return {
    id: details.id,
    type,
    title: movie ? movieDetails.title : tvDetails.name,
    originalTitle: movie ? movieDetails.original_title : tvDetails.original_name,
    overview: details.overview ?? '',
    tagline: details.tagline || null,
    year: movie
      ? (movieDetails.release_date?.slice(0, 4) ?? null)
      : (tvDetails.first_air_date?.slice(0, 4) ?? null),
    posterPath: details.poster_path,
    backdropPath: details.backdrop_path,
    voteAverage: details.vote_average,
    voteCount: details.vote_count,
    genres: details.genres ?? [],
    runtimeMinutes: movie ? (movieDetails.runtime ?? null) : null,
    seasons: movie ? null : tvDetails.number_of_seasons,
    episodes: movie ? null : tvDetails.number_of_episodes,
    cast: (details.credits?.cast ?? [])
      .slice(0, CAST_LIMIT)
      .map((c) => ({ id: c.id, name: c.name, character: c.character, profilePath: c.profile_path })),
    trailerKey: pickTrailerKey(details.videos?.results),
    providers: groupProviders(watch),
    similar: (details.similar?.results ?? [])
      .slice(0, SIMILAR_LIMIT)
      .map((item) => toTitleCard(item, similarType)),
  };
}

/** All TMDB-backed routes. The client is injected so tests can mock the network. */
export function tmdbRoutes(tmdb: TmdbClient) {
  const list = (path: string, type?: 'movie' | 'tv') => async (): Promise<PagedResult<TitleCard>> =>
    toPagedCards(await tmdb.get<TmdbPaged<TmdbListItem>>(path), type);

  return new Elysia({ prefix: '/api' })
    .get('/trending', list('/trending/all/day'))
    .get('/movies/popular', list('/movie/popular', 'movie'))
    .get('/tv/popular', list('/tv/popular', 'tv'))
    .get('/movies/top-rated', list('/movie/top_rated', 'movie'))
    .get('/tv/top-rated', list('/tv/top_rated', 'tv'))
    .get(
      '/discover',
      async ({ query }) => {
        const { path, params } = discoverParams(query);
        return toPagedCards(await tmdb.get<TmdbPaged<TmdbListItem>>(path, params), query.type);
      },
      { query: discoverQuerySchema },
    )
    .get(
      '/search',
      async ({ query }) => {
        const paged = await tmdb.get<TmdbPaged<TmdbListItem & { media_type?: string }>>('/search/multi', {
          query: query.q,
          page: query.page ?? 1,
          include_adult: 'false',
        });
        const titles = paged.results.filter(
          (item) => item.media_type === 'movie' || item.media_type === 'tv',
        );
        return {
          page: paged.page,
          totalPages: paged.total_pages,
          totalResults: paged.total_results,
          results: titles.map((item) => toTitleCard(item, item.media_type as 'movie' | 'tv')),
        };
      },
      {
        query: t.Object({
          q: t.String({ minLength: 1 }),
          page: t.Optional(t.Numeric({ minimum: 1, maximum: 500 })),
        }),
      },
    )
    .get('/movie/:id', ({ params }) => buildDetail(tmdb, 'movie', params.id), {
      params: t.Object({ id: t.Numeric() }),
    })
    .get('/tv/:id', ({ params }) => buildDetail(tmdb, 'tv', params.id), {
      params: t.Object({ id: t.Numeric() }),
    })
    .get(
      '/genres',
      async ({ query }) =>
        (await tmdb.get<{ genres: TmdbGenre[] }>(`/genre/${query.type}/list`)).genres,
      { query: t.Object({ type: t.Union([t.Literal('movie'), t.Literal('tv')]) }) },
    )
    .get(
      '/providers',
      async ({ query }) => {
        const res = await tmdb.get<{ results: TmdbProvider[] }>(`/watch/providers/${query.type}`, {
          watch_region: 'IT',
        });
        return res.results
          .sort((a, b) => a.display_priority - b.display_priority)
          .map((p) => ({ id: p.provider_id, name: p.provider_name, logoPath: p.logo_path }));
      },
      { query: t.Object({ type: t.Union([t.Literal('movie'), t.Literal('tv')]) }) },
    );
}