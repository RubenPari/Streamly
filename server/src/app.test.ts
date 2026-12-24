import { describe, expect, it } from 'bun:test';
import { allowedOriginsFrom, createApp } from './app';
import { TmdbClient } from './tmdb/client';

async function corsHeader(corsOrigin: string | undefined, origin: string) {
  const app = createApp(new TmdbClient(''), corsOrigin);
  const res = await app.handle(
    new Request('http://localhost/api/health', { headers: { Origin: origin } }),
  );
  return { status: res.status, allowOrigin: res.headers.get('access-control-allow-origin') };
}

describe('CORS configuration', () => {
  const site = 'https://streamly-uval.onrender.com';

  it('allows the configured site origin', async () => {
    const res = await corsHeader(site, site);
    expect(res.status).toBe(200);
    expect(res.allowOrigin).toBe(site);
  });

  it('tolerates trailing slash, quotes, whitespace and a missing scheme', async () => {
    for (const raw of [`${site}/`, ` "${site}" `, ` ${site} `]) {
      expect((await corsHeader(raw, site)).allowOrigin).toBe(site);
    }
    expect((await corsHeader('streamly-uval.onrender.com', site)).allowOrigin).toBe(site);
  });

  it('accepts a comma-separated list', async () => {
    const list = `${site}, https://preview.example.com`;
    expect((await corsHeader(list, 'https://preview.example.com')).allowOrigin).toBe(
      'https://preview.example.com',
    );
    expect((await corsHeader(list, site)).allowOrigin).toBe(site);
  });

  it('never allows unlisted origins (no wildcard)', async () => {
    expect((await corsHeader(site, 'https://evil.example')).allowOrigin).toBeNull();
    expect((await corsHeader(undefined, site)).allowOrigin).toBeNull();
    expect((await corsHeader('*', 'https://evil.example')).allowOrigin).toBeNull();
  });

  it('always allows the local Angular dev origin', async () => {
    expect((await corsHeader(undefined, 'http://localhost:4200')).allowOrigin).toBe(
      'http://localhost:4200',
    );
  });

  it('ignores malformed entries instead of crashing', () => {
    const origins = allowedOriginsFrom(' , "https://ok.example/", not a url');
    expect(origins).toContain('http://localhost:4200');
    expect(origins).toContain('https://ok.example');
  });
});