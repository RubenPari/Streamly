import { describe, expect, it } from 'bun:test';
import { createApp } from './app';
import { TmdbClient } from './tmdb/client';

const app = () => createApp(new TmdbClient(''));

describe('same-origin proxy spike', () => {
  it('sets a first-party session-style cookie and echoes the POST body', async () => {
    const res = await app().handle(
      new Request('http://localhost/api/_spike/cookie', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hello: 'mondo', n: 42 }),
      }),
    );

    expect(res.status).toBe(200);
    const cookie = res.headers.get('set-cookie') ?? '';
    expect(cookie).toStartWith('streamly_spike=');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('Secure');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toContain('Path=/');
    const json = (await res.json()) as { body: unknown };
    expect(json.body).toEqual({ hello: 'mondo', n: 42 });
  });

  it('reports the headers that may carry the real client IP', async () => {
    const res = await app().handle(
      new Request('http://localhost/api/_spike/cookie', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Forwarded-For': '203.0.113.7, 10.0.0.1',
          'True-Client-IP': '203.0.113.7',
        },
        body: '{}',
      }),
    );

    const json = (await res.json()) as { headers: Record<string, string | null> };
    expect(json.headers['x-forwarded-for']).toBe('203.0.113.7, 10.0.0.1');
    expect(json.headers['true-client-ip']).toBe('203.0.113.7');
    expect(json.headers['x-real-ip']).toBeNull();
  });

  it('tells whether the spike cookie came back', async () => {
    const withCookie = await app().handle(
      new Request('http://localhost/api/_spike/cookie', {
        headers: { Cookie: 'other=1; streamly_spike=abc' },
      }),
    );
    expect(await withCookie.json()).toEqual({ cookieReceived: true });

    const without = await app().handle(new Request('http://localhost/api/_spike/cookie'));
    expect(await without.json()).toEqual({ cookieReceived: false });
  });
});
