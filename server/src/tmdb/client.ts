export class TmdbError extends Error {
  constructor(
    public readonly upstreamStatus: number,
    message: string,
  ) {
    super(message);
    this.name = 'TmdbError';
  }
}

export type TmdbFetcher = (url: string, init?: RequestInit) => Promise<Response>;

interface CacheEntry {
  expires: number;
  data: unknown;
}

/**
 * Thin TMDB wrapper: Bearer auth, it-IT by default, in-memory TTL cache.
 * The fetcher is injectable so tests never hit the network.
 */
export class TmdbClient {
  private readonly cache = new Map<string, CacheEntry>();

  constructor(
    private readonly apiKey: string,
    private readonly fetcher: TmdbFetcher = (url, init) => fetch(url, init),
    private readonly ttlMs = 10 * 60_000,
    private readonly now: () => number = Date.now,
  ) {}

  async get<T>(
    path: string,
    params: Record<string, string | number | boolean | undefined> = {},
    language = 'it-IT',
  ): Promise<T> {
    if (!this.apiKey) {
      throw new TmdbError(500, 'TMDB_API_KEY is not configured on the server');
    }
    const url = new URL(`https://api.themoviedb.org/3${path}`);
    url.searchParams.set('language', language);
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
    const cacheKey = url.toString();
    const cached = this.cache.get(cacheKey);
    if (cached && cached.expires > this.now()) return cached.data as T;

    const res = await this.fetcher(cacheKey, {
      headers: { Authorization: `Bearer ${this.apiKey}`, accept: 'application/json' },
    });
    if (!res.ok) {
      throw new TmdbError(res.status, `TMDB request failed (${res.status}) for ${path}`);
    }
    const data = (await res.json()) as T;
    this.cache.set(cacheKey, { expires: this.now() + this.ttlMs, data });
    return data;
  }

  /**
   * Fetch details in it-IT; when the Italian overview is missing, fall back
   * to the en-US overview (common for less popular titles).
   */
  async getWithOverviewFallback<T extends { overview?: string }>(
    path: string,
    params: Record<string, string | number | boolean | undefined> = {},
  ): Promise<T> {
    const it = await this.get<T>(path, params, 'it-IT');
    if (it.overview && it.overview.trim().length > 0) return it;
    const en = await this.get<T>(path, params, 'en-US');
    return { ...it, overview: en.overview ?? '' };
  }
}