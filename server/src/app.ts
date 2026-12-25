import { cors } from '@elysiajs/cors';
import { Elysia } from 'elysia';
import { spikeRoutes } from './spike';
import { TmdbClient, TmdbError } from './tmdb/client';
import { tmdbRoutes } from './tmdb/routes';

/**
 * Normalize the CORS_ORIGIN env value (single origin or comma-separated list;
 * tolerates quotes, whitespace, trailing slashes and a missing scheme).
 */
export function allowedOriginsFrom(corsOrigin?: string): string[] {
  const origins = new Set<string>(['http://localhost:4200']);
  for (const raw of (corsOrigin ?? '').split(',')) {
    const cleaned = raw.trim().replace(/^["']|["']$/g, '').replace(/\/+$/, '');
    if (!cleaned) continue;
    const hasScheme = /^https?:\/\//i.test(cleaned);
    try {
      const url = new URL(hasScheme ? cleaned : `https://${cleaned}`);
      origins.add(`${url.protocol}//${url.host}`);
      if (!hasScheme) origins.add(`http://${url.host}`);
    } catch {
      // Ignore malformed entries instead of crashing at boot.
    }
  }
  return [...origins];
}

export function createApp(tmdb = new TmdbClient(''), corsOrigin?: string) {
  const allowedOrigins = allowedOriginsFrom(corsOrigin);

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
    .use(spikeRoutes)
    .use(tmdbRoutes(tmdb));
}

export type App = ReturnType<typeof createApp>;

// DTOs shared with the Angular client (type-only, via tsconfig path mapping).
export type * from './tmdb/types';