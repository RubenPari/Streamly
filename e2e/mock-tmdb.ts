/**
 * Deterministic fake of the TMDB API v3 for Playwright e2e tests.
 * The Elysia API points here via TMDB_BASE_URL=http://127.0.0.1:4011.
 * Routes mirror TMDB paths WITHOUT the /3 prefix (it is part of TMDB_BASE_URL).
 */

interface MovieItem {
  id: number;
  title: string;
  original_title: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date: string;
  genre_ids: number[];
  vote_average: number;
  vote_count: number;
  popularity: number;
}

interface TvItem {
  id: number;
  name: string;
  original_name: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  first_air_date: string;
  genre_ids: number[];
  vote_average: number;
  vote_count: number;
  popularity: number;
}

const MOVIES: MovieItem[] = [
  {
    id: 550,
    title: 'Fight Club',
    original_title: 'Fight Club',
    overview: 'Un impiegato insonne fonda un club di combattimento clandestino.',
    poster_path: null,
    backdrop_path: null,
    release_date: '1999-10-15',
    genre_ids: [18, 53],
    vote_average: 8.4,
    vote_count: 28000,
    popularity: 100,
  },
  {
    id: 438631,
    title: 'Dune',
    original_title: 'Dune',
    overview: 'Paul Atreides affronta il deserto di Arrakis.',
    poster_path: null,
    backdrop_path: null,
    release_date: '2021-09-15',
    genre_ids: [878],
    vote_average: 7.8,
    vote_count: 10000,
    popularity: 90,
  },
  {
    id: 335984,
    title: 'Blade Runner 2049',
    original_title: 'Blade Runner 2049',
    overview: 'Un nuovo blade runner scopre un segreto sepolto.',
    poster_path: null,
    backdrop_path: null,
    release_date: '2017-10-04',
    genre_ids: [878],
    vote_average: 7.6,
    vote_count: 9000,
    popularity: 80,
  },
];

const TV: TvItem[] = [
  {
    id: 1396,
    name: 'Breaking Bad',
    original_name: 'Breaking Bad',
    overview: 'Un professore di chimica diventa produttore di metanfetamine.',
    poster_path: null,
    backdrop_path: null,
    first_air_date: '2008-01-20',
    genre_ids: [18, 80],
    vote_average: 9.0,
    vote_count: 12000,
    popularity: 100,
  },
  {
    id: 13913,
    name: 'Dark',
    original_name: 'Dark',
    overview: 'La scomparsa di due bambini svela un mistero tra tre generazioni.',
    poster_path: null,
    backdrop_path: null,
    first_air_date: '2017-12-01',
    genre_ids: [18, 9648],
    vote_average: 8.4,
    vote_count: 5000,
    popularity: 90,
  },
  {
    id: 69158,
    name: 'The Good Fight',
    original_name: 'The Good Fight',
    overview: "Un'avvocatessa riparte da un nuovo studio legale.",
    poster_path: null,
    backdrop_path: null,
    first_air_date: '2017-02-19',
    genre_ids: [18],
    vote_average: 7.5,
    vote_count: 300,
    popularity: 50,
  },
];

// Extra search-only entries so the "breaking" query has two pages.
const SEARCH_MOVIE: MovieItem = {
  id: 9001,
  title: 'Breaking In',
  original_title: 'Breaking In',
  overview: 'Una madre difende la famiglia da una banda di rapinatori.',
  poster_path: null,
  backdrop_path: null,
  release_date: '2018-05-11',
  genre_ids: [53],
  vote_average: 5.9,
  vote_count: 400,
  popularity: 30,
};

const SEARCH_TV: TvItem = {
  id: 9002,
  name: 'Breaking News',
  original_name: 'Breaking News',
  overview: 'Una redazione televisiva insegue lo scoop della giornata.',
  poster_path: null,
  backdrop_path: null,
  first_air_date: '2019-03-01',
  genre_ids: [18],
  vote_average: 6.5,
  vote_count: 120,
  popularity: 20,
};

const GENRE_NAMES: Record<number, string> = {
  18: 'Dramma',
  53: 'Thriller',
  80: 'Crime',
  878: 'Fantascienza',
  9648: 'Mistero',
  35: 'Commedia',
};

const genresOf = (ids: number[]) => ids.map((id) => ({ id, name: GENRE_NAMES[id] ?? 'Altro' }));

const PROVIDERS = [
  { provider_id: 8, provider_name: 'Netflix', logo_path: null, display_priority: 1 },
  { provider_id: 119, provider_name: 'Amazon Prime Video', logo_path: null, display_priority: 2 },
  { provider_id: 337, provider_name: 'Disney Plus', logo_path: null, display_priority: 3 },
  { provider_id: 350, provider_name: 'Apple TV Plus', logo_path: null, display_priority: 4 },
];

const json = (data: unknown, status = 200) => Response.json(data, { status });

const paged = <T>(results: T[], page = 1, totalPages = 1, totalResults = results.length) => ({
  page,
  results,
  total_pages: totalPages,
  total_results: totalResults,
});

const PER_PAGE = 2;

function pageParam(params: URLSearchParams): number {
  return Math.max(1, Number(params.get('page') ?? '1') || 1);
}

function discover(type: 'movie' | 'tv', params: URLSearchParams) {
  const genres = (params.get('with_genres') ?? '')
    .split(',')
    .filter(Boolean)
    .map(Number);
  const all: (MovieItem | TvItem)[] = type === 'movie' ? MOVIES : TV;
  const items = genres.length
    ? all.filter((item) => genres.every((genre) => item.genre_ids.includes(genre)))
    : all;
  const page = pageParam(params);
  const totalPages = Math.max(1, Math.ceil(items.length / PER_PAGE));
  return paged(items.slice((page - 1) * PER_PAGE, page * PER_PAGE), page, totalPages, items.length);
}

function search(query: string, params: URLSearchParams) {
  const q = query.trim().toLowerCase();
  if (!q) return paged([], 1, 0, 0);
  const pool = [
    ...MOVIES.map((m) => ({ ...m, media_type: 'movie' })),
    ...TV.map((t) => ({ ...t, media_type: 'tv' })),
    { ...SEARCH_MOVIE, media_type: 'movie' },
    { ...SEARCH_TV, media_type: 'tv' },
  ];
  const matches = pool.filter((item) => {
    const name = 'title' in item ? item.title : item.name;
    return name.toLowerCase().includes(q);
  });
  const page = pageParam(params);
  const totalPages = Math.max(1, Math.ceil(matches.length / PER_PAGE));
  return paged(
    matches.slice((page - 1) * PER_PAGE, page * PER_PAGE),
    page,
    totalPages,
    matches.length,
  );
}

const CAST = [
  { id: 287, name: 'Brad Pitt', character: 'Tyler Durden', profile_path: null, order: 0 },
  { id: 819, name: 'Edward Norton', character: 'Il narratore', profile_path: null, order: 1 },
];

const TV_CAST = [
  { id: 17419, name: 'Bryan Cranston', character: 'Walter White', profile_path: null, order: 0 },
  { id: 84497, name: 'Aaron Paul', character: 'Jesse Pinkman', profile_path: null, order: 1 },
];

function movieDetail(id: number) {
  const movie = [...MOVIES, SEARCH_MOVIE].find((m) => m.id === id);
  if (!movie) return null;
  return {
    ...movie,
    runtime: 139,
    tagline: 'Prima regola: non parlarne.',
    genres: genresOf(movie.genre_ids),
    credits: { cast: CAST },
    videos: {
      results:
        movie.id === 550
          ? [
              {
                id: 'v1',
                key: 'abc123XYZ',
                site: 'YouTube',
                type: 'Trailer',
                official: true,
                name: 'Trailer ufficiale',
              },
            ]
          : [],
    },
    similar: paged(
      MOVIES.filter((m) => m.id !== movie.id).slice(0, 2),
      1,
      1,
      2,
    ),
  };
}

function tvDetail(id: number) {
  const show = [...TV, SEARCH_TV].find((t) => t.id === id);
  if (!show) return null;
  return {
    ...show,
    number_of_seasons: show.id === 1396 ? 5 : 1,
    number_of_episodes: show.id === 1396 ? 62 : 10,
    genres: genresOf(show.genre_ids),
    credits: { cast: TV_CAST },
    videos: { results: [] },
    similar: paged(
      TV.filter((t) => t.id !== show.id).slice(0, 2),
      1,
      1,
      2,
    ),
  };
}

function watchProviders(type: 'movie' | 'tv', id: number) {
  if (type === 'movie' && id === 550) {
    return {
      id,
      results: {
        IT: {
          link: 'https://www.themoviedb.org/movie/550/watch?locale=IT',
          flatrate: [
            { provider_id: 8, provider_name: 'Netflix', logo_path: null, display_priority: 1 },
          ],
          rent: [
            {
              provider_id: 2,
              provider_name: 'Apple TV Store',
              logo_path: null,
              display_priority: 1,
            },
          ],
        },
      },
    };
  }
  if (type === 'tv' && id === 1396) {
    return {
      id,
      results: {
        IT: {
          link: 'https://www.themoviedb.org/tv/1396-breaking-bad/watch?locale=IT',
          flatrate: [
            { provider_id: 8, provider_name: 'Netflix', logo_path: null, display_priority: 1 },
          ],
        },
      },
    };
  }
  return { id, results: {} };
}

const server = Bun.serve({
  port: Number(process.env['MOCK_TMDB_PORT'] ?? 4011),
  hostname: '127.0.0.1',
  fetch(request) {
    const url = new URL(request.url);
    const segments = url.pathname.split('/').filter(Boolean);
    const params = url.searchParams;

    if (url.pathname === '/health') return json({ ok: true });
    if (url.pathname === '/trending/all/day') {
      return json(paged([MOVIES[0], TV[0], MOVIES[1]], 1, 1, 3));
    }
    if (url.pathname === '/movie/popular' || url.pathname === '/movie/top_rated') {
      return json(paged(MOVIES, 1, 1, MOVIES.length));
    }
    if (url.pathname === '/tv/popular' || url.pathname === '/tv/top_rated') {
      return json(paged(TV, 1, 1, TV.length));
    }
    if (url.pathname === '/discover/movie') return json(discover('movie', params));
    if (url.pathname === '/discover/tv') return json(discover('tv', params));
    if (url.pathname === '/search/multi') return json(search(params.get('query') ?? '', params));

    if (url.pathname === '/genre/movie/list') {
      return json({ genres: genresOf([18, 53, 878, 35]) });
    }
    if (url.pathname === '/genre/tv/list') {
      return json({ genres: genresOf([18, 80, 9648, 35]) });
    }
    if (url.pathname === '/watch/providers/movie' || url.pathname === '/watch/providers/tv') {
      return json({ results: PROVIDERS });
    }

    // /movie/:id/watch/providers | /tv/:id/watch/providers
    if (segments.length === 4 && segments[2] === 'watch' && segments[3] === 'providers') {
      const type = segments[0] === 'tv' ? 'tv' : 'movie';
      return json(watchProviders(type, Number(segments[1])));
    }

    // /movie/:id | /tv/:id
    if (segments.length === 2 && (segments[0] === 'movie' || segments[0] === 'tv')) {
      const id = Number(segments[1]);
      const detail = segments[0] === 'movie' ? movieDetail(id) : tvDetail(id);
      if (!detail) return json({ status_code: 34, status_message: 'The resource you requested could not be found.' }, 404);
      return json(detail);
    }

    return json({ status_code: 404, status_message: 'Not found' }, 404);
  },
});

console.log(`Mock TMDB listening on http://127.0.0.1:${server.port}`);
