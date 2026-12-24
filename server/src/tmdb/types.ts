/** Raw TMDB response shapes (only the fields we consume). */

export interface TmdbPaged<T> {
  page: number;
  results: T[];
  total_pages: number;
  total_results: number;
}

export interface TmdbMovieListItem {
  id: number;
  title: string;
  original_title: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date?: string;
  genre_ids: number[];
  vote_average: number;
  vote_count: number;
  popularity: number;
}

export interface TmdbTvListItem {
  id: number;
  name: string;
  original_name: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  first_air_date?: string;
  genre_ids: number[];
  vote_average: number;
  vote_count: number;
  popularity: number;
}

export type TmdbListItem = TmdbMovieListItem | TmdbTvListItem;

export interface TmdbGenre {
  id: number;
  name: string;
}

export interface TmdbCastMember {
  id: number;
  name: string;
  character: string;
  profile_path: string | null;
  order: number;
}

export interface TmdbVideo {
  id: string;
  key: string;
  site: string;
  type: string;
  official: boolean;
  name: string;
}

export interface TmdbProvider {
  provider_id: number;
  provider_name: string;
  logo_path: string | null;
  display_priority: number;
}

export interface TmdbWatchRegion {
  link: string;
  flatrate?: TmdbProvider[];
  rent?: TmdbProvider[];
  buy?: TmdbProvider[];
}

export interface TmdbWatchProviders {
  id: number;
  results: Record<string, TmdbWatchRegion>;
}

export interface TmdbMovieDetails extends TmdbMovieListItem {
  runtime: number | null;
  genres: TmdbGenre[];
  tagline?: string;
  credits?: { cast: TmdbCastMember[] };
  videos?: { results: TmdbVideo[] };
  similar?: TmdbPaged<TmdbMovieListItem>;
}

export interface TmdbTvDetails extends TmdbTvListItem {
  number_of_seasons: number;
  number_of_episodes: number;
  genres: TmdbGenre[];
  tagline?: string;
  credits?: { cast: TmdbCastMember[] };
  videos?: { results: TmdbVideo[] };
  similar?: TmdbPaged<TmdbTvListItem>;
}

/** Streamly DTOs returned to the client. */

export type MediaType = 'movie' | 'tv';

export interface TitleCard {
  id: number;
  type: MediaType;
  title: string;
  year: string | null;
  posterPath: string | null;
  backdropPath: string | null;
  voteAverage: number;
  voteCount: number;
  overview: string;
}

export interface Provider {
  id: number;
  name: string;
  logoPath: string | null;
}

export interface WatchAvailability {
  link: string | null;
  flatrate: Provider[];
  rent: Provider[];
  buy: Provider[];
}

export interface CastMember {
  id: number;
  name: string;
  character: string;
  profilePath: string | null;
}

export interface TitleDetail {
  id: number;
  type: MediaType;
  title: string;
  originalTitle: string;
  overview: string;
  tagline: string | null;
  year: string | null;
  posterPath: string | null;
  backdropPath: string | null;
  voteAverage: number;
  voteCount: number;
  genres: TmdbGenre[];
  runtimeMinutes: number | null;
  seasons: number | null;
  episodes: number | null;
  cast: CastMember[];
  trailerKey: string | null;
  providers: WatchAvailability;
  similar: TitleCard[];
}

export interface PagedResult<T> {
  page: number;
  totalPages: number;
  totalResults: number;
  results: T[];
}

export type DiscoverSort = 'popularity' | 'rating' | 'release';

export interface DiscoverQuery {
  type: MediaType;
  genres?: string;
  yearFrom?: number;
  yearTo?: number;
  provider?: number;
  minRating?: number;
  minVotes?: number;
  sort?: DiscoverSort;
  page?: number;
}