import { cors } from '@elysiajs/cors';
import { Elysia } from 'elysia';
import { TmdbClient, TmdbError } from './tmdb/client';
import { tmdbRoutes } from './tmdb/routes';

export function createApp(tmdb = new TmdbClient(process.env['TMDB_API_KEY'] ?? '')) {
  const allowedOrigins = ['http://localhost:4200'];
  const corsOrigin = process.env['CORS_ORIGIN'];
  if (corsOrigin) allowedOrigins.push(corsOrigin);

  return new Elysia()
    // onError must be registered before routes/plugins to apply to them.
    .onError(({ error, status }) => {
      if (error instanceof TmdbError) {
        return status(error.upstreamStatus === 404 ? 404 : 502, { error: error.message });
      }
      return undefined;
    })
    .use(cors({ origin: allowedOrigins }))
    .get('/api/health', () => ({ status: 'ok' }))
    .use(tmdbRoutes(tmdb));
}

export type App = ReturnType<typeof createApp>;

// DTOs shared with the Angular client (type-only, via tsconfig path mapping).
export type * from './tmdb/types';