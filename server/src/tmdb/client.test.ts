import { describe, expect, it } from 'bun:test';
import { TmdbClient, TmdbError } from './client';

function recordingFetcher(handler: (url: URL) => Response) {
  const calls: string[] = [];
  const fetcher = async (url: string) => {
    calls.push(url);
    return handler(new URL(url));
  };
  return { calls, fetcher };
}

describe('TmdbClient', () => {
  it('sends a v3 API key as the api_key query parameter (no Authorization header)', async () => {
    let seenInit: RequestInit | undefined;
    const client = new TmdbClient('v3key123', async (_url, init) => {
      seenInit = init;
      return Response.json({ ok: true });
    });
    await client.get('/movie/popular');
    expect((seenInit?.headers as Record<string, string>)['Authorization']).toBeUndefined();
  });

  it('uses the v3 key as api_key in the request URL', async () => {
    const { calls, fetcher } = recordingFetcher(() => Response.json({ results: [] }));
    const client = new TmdbClient('v3key123', fetcher);
    await client.get('/movie/popular', { page: 2 });
    const url = new URL(calls[0]!);
    expect(url.searchParams.get('api_key')).toBe('v3key123');
    expect(url.searchParams.get('language')).toBe('it-IT');
    expect(url.searchParams.get('page')).toBe('2');
  });

  it('uses a custom base URL when provided (e2e mock)', async () => {
    const { calls, fetcher } = recordingFetcher(() => Response.json({ results: [] }));
    const client = new TmdbClient('k', fetcher, 10 * 60_000, Date.now, 'http://127.0.0.1:4011');
    await client.get('/movie/550', { language: 'it-IT' });
    expect(calls[0]?.startsWith('http://127.0.0.1:4011/movie/550?')).toBe(true);
  });

  it('sends a v4 Read Access Token (JWT) as a Bearer header, never in the URL', async () => {
    const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig';
    let seenInit: RequestInit | undefined;
    let seenUrl = '';
    const client = new TmdbClient(jwt, async (url, init) => {
      seenUrl = url;
      seenInit = init;
      return Response.json({ ok: true });
    });
    await client.get('/movie/popular');
    expect((seenInit?.headers as Record<string, string>)['Authorization']).toBe(`Bearer ${jwt}`);
    expect(new URL(seenUrl).searchParams.get('api_key')).toBeNull();
  });

  it('caches identical requests within the TTL', async () => {
    const { calls, fetcher } = recordingFetcher(() => Response.json({ results: [] }));
    let clock = 1000;
    const client = new TmdbClient('k', fetcher, 60_000, () => clock);
    await client.get('/movie/popular');
    await client.get('/movie/popular');
    expect(calls.length).toBe(1);
    clock += 61_000;
    await client.get('/movie/popular');
    expect(calls.length).toBe(2);
  });

  it('treats languages as distinct cache entries', async () => {
    const { calls, fetcher } = recordingFetcher((url) =>
      Response.json({ lang: url.searchParams.get('language') }),
    );
    const client = new TmdbClient('k', fetcher);
    await client.get('/movie/550');
    await client.get('/movie/550', {}, 'en-US');
    expect(calls.length).toBe(2);
  });

  it('throws TmdbError on upstream failures', async () => {
    const client = new TmdbClient('k', async () => new Response('nope', { status: 404 }));
    expect(client.get('/movie/0')).rejects.toBeInstanceOf(TmdbError);
  });

  it('fails fast when the API key is missing', async () => {
    const client = new TmdbClient('');
    expect(client.get('/movie/popular')).rejects.toThrow('TMDB_API_KEY');
  });

  describe('overview fallback', () => {
    it('falls back to en-US when the Italian overview is empty', async () => {
      const { calls, fetcher } = recordingFetcher((url) =>
        Response.json({
          id: 1,
          overview: url.searchParams.get('language') === 'it-IT' ? '' : 'English plot.',
        }),
      );
      const client = new TmdbClient('k', fetcher);
      const result = await client.getWithOverviewFallback<{ id: number; overview: string }>('/movie/1');
      expect(result.overview).toBe('English plot.');
      expect(calls.length).toBe(2);
      expect(calls[1]).toContain('language=en-US');
    });

    it('keeps the Italian overview when present (single call)', async () => {
      const { calls, fetcher } = recordingFetcher(() => Response.json({ id: 1, overview: 'Trama italiana.' }));
      const client = new TmdbClient('k', fetcher);
      const result = await client.getWithOverviewFallback<{ id: number; overview: string }>('/movie/1');
      expect(result.overview).toBe('Trama italiana.');
      expect(calls.length).toBe(1);
    });
  });
});