/**
 * Vibbr web Worker -- serves the Expo web export: real pages, real files, real 404s.
 *
 * It is the Worker entrypoint (`main` in wrangler.toml), never `public/_worker.js`:
 * that is Pages Advanced Mode, which nothing but Pages loads, and under
 * `public/` it would also be uploaded as a public asset.
 *
 * The export is one `index.html`, and the asset server answers a miss with a 404
 * (`not_found_handling = "none"`). What a miss means is decided here: an address
 * the app has a screen for (`app-routes.generated.json`) is the shell with a 200,
 * anything else is a 404, and a missing file is never answered with HTML.
 *
 * Response headers of the asset files are owned by public/_headers.
 */

import patterns from './app-routes.generated.json';
import { escapeXml, renderDocument } from './document.js';
import { HOME_UPDATED, HOME_URL, SITE } from './pages.js';

const STATIC_EXTENSIONS = new Set([
  '.css',
  '.js',
  '.mjs',
  '.json',
  '.map',
  '.wasm',
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.svg',
  '.ico',
  '.webp',
  '.avif',
  '.woff',
  '.woff2',
  '.ttf',
  '.otf',
  '.eot',
  '.mp3',
  '.mp4',
  '.webm',
  '.ogg',
  '.wav',
  '.pdf',
  '.xml',
  '.txt',
]);

function getExtension(pathname) {
  const lastDot = pathname.lastIndexOf('.');
  return lastDot === -1 ? '' : pathname.slice(lastDot).toLowerCase();
}

const API_ORIGIN = 'https://api.vibbr.co';
/** What remote servers ask vibbr.co for: discovery, actors, the inbox and event objects (ADR 0002). */
const FEDERATION_PATH = /^\/(\.well-known\/(webfinger|host-meta(\.json)?)|ap\/)/;

/**
 * Hands a federation request to the API unchanged. The signature of an inbound activity covers the
 * `host` the sender used, `vibbr.co`, so it travels as X-Forwarded-Host (the engine rebuilds the
 * signed line from it). The API answers 404 until federation is switched on there.
 */
function proxyToApi(request, url) {
  const headers = new Headers(request.headers);
  headers.set('x-forwarded-host', url.hostname);
  return fetch(
    new Request(`${API_ORIGIN}${url.pathname}${url.search}`, {
      method: request.method,
      headers,
      body: request.body,
      redirect: 'manual',
    }),
  );
}

const API = `${API_ORIGIN}/v1`;
const EVENT_PATH = /^\/e\/([^/]+)\/?$/;
const EVENT_ID = /^evt_[0-9a-f]{24}$/;

/** Expo Router's own matchers for `app/` (`scripts/generate-app-routes.js`). */
const APP_ROUTES = patterns.map((pattern) => new RegExp(pattern));
const isAppRoute = (pathname) => APP_ROUTES.some((route) => route.test(pathname));

/**
 * A public read of the API. `status` is 0 when it did not answer, so SEO never takes the page
 * down with it.
 */
async function readApi(path) {
  try {
    const res = await fetch(`${API}${path}`, {
      cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 300, 404: 30, '500-599': 0 } },
    });
    return { status: res.status, body: res.ok ? await res.json() : null };
  } catch {
    return { status: 0, body: null };
  }
}

/** The home page and every listed event. `/search` has nothing to list without the app. */
async function sitemap() {
  const events = (await readApi('/events?limit=100')).body;
  const urls = [
    `<url><loc>${HOME_URL}</loc><lastmod>${HOME_UPDATED}</lastmod></url>`,
    ...(events?.items ?? []).map((e) => `<url><loc>${SITE}/e/${escapeXml(e.id)}</loc></url>`),
  ];
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>`;
  return new Response(body, {
    headers: {
      'content-type': 'application/xml; charset=utf-8',
      'cache-control': 'public, max-age=3600',
    },
  });
}

/** What the address is, for `renderDocument`. An event nobody can see is not a page. */
async function describe(pathname) {
  if (pathname === '/') return { kind: 'home' };
  if (!isAppRoute(pathname)) return { kind: 'missing' };
  const id = EVENT_PATH.exec(pathname)?.[1];
  if (id === undefined) return { kind: 'app' };
  if (!EVENT_ID.test(id)) return { kind: 'missing' };
  const { status, body } = await readApi(`/events/${id}/card`);
  if (status === 404) return { kind: 'missing' };
  return body ? { kind: 'event', card: body } : { kind: 'unknown-event', url: `${SITE}/e/${id}` };
}

/**
 * The app shell as the page at this address. The 404 is still the shell, so the app draws its
 * own not-found screen (and an organizer still sees their draft event).
 */
async function page(request, env) {
  const url = new URL(request.url);
  const shell = await env.ASSETS.fetch(new Request(new URL('/', url)));
  if (!shell.ok) return shell;
  const kind = await describe(url.pathname);
  const { html, indexable } = renderDocument(await shell.text(), kind);
  const found = kind.kind !== 'missing';
  const headers = new Headers(shell.headers);
  // The asset's validators describe the shell, not this page.
  headers.delete('content-encoding');
  headers.delete('content-length');
  headers.delete('etag');
  headers.set('content-type', 'text/html; charset=utf-8');
  if (!indexable) headers.set('x-robots-tag', 'noindex, nofollow');
  if (!found) headers.set('cache-control', 'no-store');
  return new Response(request.method === 'HEAD' ? null : html, {
    status: found ? 200 : 404,
    headers,
  });
}

function missingFile() {
  return new Response('Not Found', {
    status: 404,
    headers: { 'cache-control': 'no-store', 'content-type': 'text/plain; charset=utf-8' },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const pathname = url.pathname;

    if (pathname === '/sitemap.xml') return sitemap();
    if (FEDERATION_PATH.test(pathname)) return proxyToApi(request, url);

    const isRead = request.method === 'GET' || request.method === 'HEAD';
    if (isRead && pathname === '/') return page(request, env);

    const response = await env.ASSETS.fetch(request);
    if (isRead && response.status === 404) {
      // A file this deploy does not have (an old tab asking for last release's bundle) says so.
      const isFile =
        STATIC_EXTENSIONS.has(getExtension(pathname)) || pathname.startsWith('/.well-known/');
      return isFile ? missingFile() : page(request, env);
    }
    if (pathname === '/llms.txt' && response.ok) {
      const llms = new Response(response.body, response);
      llms.headers.set('content-type', 'text/plain; charset=utf-8');
      return llms;
    }
    return response;
  },
};
