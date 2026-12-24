import type {
  DiscoverQuery,
  MediaType,
  PagedResult,
  Provider,
  TmdbListItem,
  TmdbMovieListItem,
  TmdbPaged,
  TmdbProvider,
  TmdbTvListItem,
  TmdbVideo,
  TmdbWatchProviders,
  TitleCard,
  WatchAvailability,
} from './types';

/** Fixed market for the MVP; kept as a parameter so multi-country is a small change. */
export const WATCH_REGION = 'IT';

const SORT_BY: Record<MediaType, Record<string, string>> = {
  movie: {
    popularity: 'popularity.desc',
    rating: 'vote_average.desc',
    release: 'primary_release_date.desc',
  },
  tv: {
    popularity: 'popularity.desc',
    rating: 'vote_average.desc',
    release: 'first_air_date.desc',
  },
};

/** Map a Streamly discover query to TMDB discover params + path. */
export function discoverParams(query: DiscoverQuery): {
  path: string;
  params: Record<string, string | number>;
} {
  const params: Record<string, string | number> = {
    sort_by: SORT_BY[query.type][query.sort ?? 'popularity'],
    page: query.page ?? 1,
    include_adult: 'false',
    watch_region: WATCH_REGION,
  };
  if (query.genres) params['with_genres'] = query.genres;
  if (query.provider !== undefined) params['with_watch_providers'] = query.provider;
  if (query.minRating !== undefined) params['vote_average.gte'] = query.minRating;
  if (query.minVotes !== undefined) params['vote_count.gte'] = query.minVotes;
  const dateField = query.type === 'movie' ? 'primary_release_date' : 'first_air_date';
  if (query.yearFrom !== undefined) params[`${dateField}.gte`] = `${query.yearFrom}-01-01`;
  if (query.yearTo !== undefined) params[`${dateField}.lte`] = `${query.yearTo}-12-31`;
  return { path: `/discover/${query.type}`, params };
}

function isMovie(item: TmdbListItem): item is TmdbMovieListItem {
  return 'title' in item;
}

/** Normalize a movie/TV list item into a unified TitleCard. */
export function toTitleCard(item: TmdbListItem, type?: MediaType): TitleCard {
  const movie = type ? type === 'movie' : isMovie(item);
  const title = movie ? (item as TmdbMovieListItem).title : (item as TmdbTvListItem).name;
  const date = movie
    ? (item as TmdbMovieListItem).release_date
    : (item as TmdbTvListItem).first_air_date;
  return {
    id: item.id,
    type: movie ? 'movie' : 'tv',
    title,
    year: date ? date.slice(0, 4) : null,
    posterPath: item.poster_path,
    backdropPath: item.backdrop_path,
    voteAverage: item.vote_average,
    voteCount: item.vote_count,
    overview: item.overview ?? '',
  };
}

export function toPagedCards(
  paged: TmdbPaged<TmdbListItem>,
  type?: MediaType,
): PagedResult<TitleCard> {
  return {
    page: paged.page,
    totalPages: paged.total_pages,
    totalResults: paged.total_results,
    results: paged.results.map((item) => toTitleCard(item, type)),
  };
}

function toProvider(p: TmdbProvider): Provider {
  return { id: p.provider_id, name: p.provider_name, logoPath: p.logo_path };
}

function byPriority(a: TmdbProvider, b: TmdbProvider): number {
  return a.display_priority - b.display_priority;
}

/** Extract the IT availability, grouped streaming/rent/buy, sorted by display priority. */
export function groupProviders(
  watch: TmdbWatchProviders,
  region: string = WATCH_REGION,
): WatchAvailability {
  const entry = watch.results?.[region];
  if (!entry) return { link: null, flatrate: [], rent: [], buy: [] };
  return {
    link: entry.link ?? null,
    flatrate: [...(entry.flatrate ?? [])].sort(byPriority).map(toProvider),
    rent: [...(entry.rent ?? [])].sort(byPriority).map(toProvider),
    buy: [...(entry.buy ?? [])].sort(byPriority).map(toProvider),
  };
}

/** Prefer an official YouTube trailer, then any YouTube trailer, then any teaser. */
export function pickTrailerKey(videos: TmdbVideo[] | undefined): string | null {
  if (!videos?.length) return null;
  const youtube = videos.filter((v) => v.site === 'YouTube');
  const trailer =
    youtube.find((v) => v.type === 'Trailer' && v.official) ??
    youtube.find((v) => v.type === 'Trailer') ??
    youtube.find((v) => v.type === 'Teaser');
  return trailer?.key ?? null;
}