import { Elysia, t } from 'elysia';

const COOKIE = 'streamly_spike';

// Proxy-relevant request headers, incl. those a CDN may use for the original client IP.
const ECHOED_HEADERS = [
  'x-forwarded-for',
  'x-real-ip',
  'true-client-ip',
  'cf-connecting-ip',
  'x-forwarded-proto',
  'x-forwarded-host',
  'host',
  'origin',
] as const;

/**
 * Temporary endpoints that verify the static site's `/api/*` rewrite on Render:
 * cookie round-trip, POST body forwarding and which header holds the client IP.
 * Remove together with `client/public/spike-auth.html` once the spike is closed.
 */
export const spikeRoutes = new Elysia({ prefix: '/api/_spike' })
  .post(
    '/cookie',
    ({ body, request, server, set }) => {
      set.headers['set-cookie'] =
        `${COOKIE}=${crypto.randomUUID()}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`;
      return {
        body,
        headers: Object.fromEntries(ECHOED_HEADERS.map((h) => [h, request.headers.get(h)])),
        socketIp: server?.requestIP(request)?.address ?? null,
        receivedAt: new Date().toISOString(),
      };
    },
    { body: t.Unknown() },
  )
  .get('/cookie', ({ request }) => {
    const cookies = (request.headers.get('cookie') ?? '').split(';').map((c) => c.trim());
    return { cookieReceived: cookies.some((c) => c.startsWith(`${COOKIE}=`)) };
  });
