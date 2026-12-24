import { createApp } from './app';
import { TmdbClient } from './tmdb/client';

const app = createApp(
  new TmdbClient(
    process.env['TMDB_API_KEY'] ?? '',
    (url, init) => fetch(url, init),
    10 * 60_000,
    Date.now,
    process.env['TMDB_BASE_URL'] || 'https://api.themoviedb.org/3',
  ),
  process.env['CORS_ORIGIN'],
);

app.listen(process.env['PORT'] ?? 3000, ({ hostname, port }) => {
  console.log(`Streamly API running at ${hostname}:${port}`);
});