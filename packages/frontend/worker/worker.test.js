/**
 * @jest-environment node
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { appRoutePatterns } from '../scripts/generate-app-routes';
import patterns from './app-routes.generated.json';
import worker from './index';
import { ECOSYSTEM_LINKS as APP_LINKS } from '../lib/config';
import { ECOSYSTEM_LINKS, HOME, HOME_URL, SITE_DESCRIPTION } from './pages';

const SHELL =
  '<!doctype html><html lang="en"><head><title>Vibbr</title></head><body><div id="root"></div></body></html>';
const EVENT = 'evt_0123456789abcdef01234567';
const CARD = {
  id: EVENT,
  title: 'Night $& <Market>',
  startsAt: '2027-01-02T19:00:00.000Z',
  endsAt: null,
  timeZone: 'Europe/Madrid',
  status: 'published',
  coverUrl: null,
  venueName: 'Hall',
  city: 'Madrid',
  organizerName: 'Ana',
  priceFrom: null,
  free: true,
  soldOut: false,
};

const publicLocale = (name) =>
  readFileSync(path.join(__dirname, '../locales', `${name}.json`), 'utf8');
const publicFile = (name) => readFileSync(path.join(__dirname, '../public', name), 'utf8');

/** The asset server with `not_found_handling = "none"`: the files it has, else a 404. */
const FILES = {
  '/': [SHELL, 'text/html; charset=utf-8'],
  '/llms.txt': [publicFile('llms.txt'), 'text/plain'],
  '/robots.txt': [publicFile('robots.txt'), 'text/plain'],
};
const env = {
  ASSETS: {
    fetch: async (request) => {
      const file = FILES[new URL(request.url).pathname];
      return file
        ? new Response(file[0], { headers: { 'content-type': file[1], etag: '"shell"' } })
        : new Response('', { status: 404 });
    },
  },
};

const get = (pathname) => worker.fetch(new Request(`https://vibbr.co${pathname}`), env);

function api(answers) {
  global.fetch = jest.fn(async (url) => {
    const [status, body] = answers[new URL(url).pathname] ?? [404, {}];
    return new Response(JSON.stringify(body), { status });
  });
}

const jsonLd = (html) =>
  JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/s.exec(html)[1]);

const realFetch = global.fetch;
beforeEach(() => api({}));
afterAll(() => {
  global.fetch = realFetch;
});

it('has the committed route patterns in step with app/ (bun run generate:routes)', () => {
  expect(patterns).toEqual(appRoutePatterns());
});

it('answers screens of the app with a 200, listed only when there is something to read', async () => {
  for (const pathname of [
    '/search',
    '/tickets',
    '/tickets/tix_1',
    '/you',
    '/organize',
    '/manage/new',
    '/manage/scan',
    `/manage/${EVENT}`,
  ]) {
    const response = await get(pathname);
    expect([pathname, response.status]).toEqual([pathname, 200]);
    expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    expect(await response.text()).not.toContain('rel="canonical"');
  }
});

it('answers any other address with a 404, and never a missing file with HTML', async () => {
  for (const pathname of ['/nope', '/search/nope', '/e', '/e/not-an-id', `/e/${EVENT}`]) {
    const response = await get(pathname);
    expect([pathname, response.status]).toEqual([pathname, 404]);
    expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow');
  }
  for (const pathname of ['/llms-full.txt', '/_expo/static/js/web/old.js', '/.well-known/x']) {
    const response = await get(pathname);
    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).toMatch(/^text\/plain/);
  }
});

it('serves the home page with its words, one h1 and its head', async () => {
  const response = await get('/');
  const html = await response.text();
  expect(response.status).toBe(200);
  expect(response.headers.get('x-robots-tag')).toBeNull();
  expect(response.headers.get('etag')).toBeNull();
  expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
  expect(html.match(/<title>/g)).toHaveLength(1);
  expect(html).toContain(`<meta name="description" content="${SITE_DESCRIPTION}">`);
  expect(html).toContain(`<link rel="canonical" href="${HOME_URL}">`);
  expect(html).toContain(`<meta property="og:url" content="${HOME_URL}">`);
  for (const tag of [
    'og:title',
    'og:description',
    'og:type',
    'og:image',
    'twitter:card',
    'twitter:title',
    'twitter:description',
    'twitter:image',
  ]) {
    expect(html).toContain(`="${tag}"`);
  }
  const words = /<div id="root">.*<\/div>/s
    .exec(html)[0]
    .replace(/<style>.*<\/style>/s, '')
    .replace(/<[^>]+>/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  expect(words.length).toBeGreaterThanOrEqual(150);
  expect(html).toContain(HOME.sections[0].title);
  expect(jsonLd(html)['@graph'].map((node) => [node['@type'], node.url])).toEqual([
    ['Organization', HOME_URL],
    ['WebSite', HOME_URL],
  ]);
  // Prerender hide: style must be in <head>, before <body>, JS-enabled browsers never see it.
  const headIdx = html.indexOf('</head>');
  const bodyIdx = html.indexOf('<body');
  const styleIdx = html.indexOf('id="seo-prerender-hide"');
  expect(styleIdx).toBeGreaterThan(-1);
  expect(styleIdx).toBeLessThan(headIdx);
  expect(headIdx).toBeLessThan(bodyIdx);
  // noscript fallback present
  expect(html).toContain('<noscript>');
  expect(html).toContain('#static-page{display:flex!important}');
});

const anchors = (html) => [...html.matchAll(/<a\b[^>]*>.*?<\/a>/g)].map((match) => match[0]);

it('links Mention and Oxy from the served home page with plain, followable anchors', async () => {
  const html = await (await get('/')).text();
  const found = anchors(html);
  expect(found).toContain('<a href="https://mention.org/">Mention</a>');
  expect(found).toContain('<a href="https://oxy.so/">Built by Oxy</a>');
  // One link to Oxy, not two; and nothing in the anchors asks crawlers not to follow.
  expect(found.filter((a) => a.includes('href="https://oxy.so/'))).toHaveLength(1);
  expect(found.join('')).not.toMatch(/nofollow|rel=/);
  expect(html).not.toMatch(/<a\b[^>]*rel="[^"]*nofollow/);
});

it('keeps the served footer and the app footer pointing at the same two addresses', () => {
  expect(ECOSYSTEM_LINKS.map((link) => link.href)).toEqual([APP_LINKS.mention, APP_LINKS.oxy]);
});

it('gives Built by Oxy a label in every language the app supports', () => {
  for (const locale of ['en', 'es']) {
    const { footer } = JSON.parse(publicLocale(locale));
    for (const key of ['ecosystem', 'mention', 'builtByOxy']) expect(footer[key]).toBeTruthy();
  }
  expect(JSON.parse(publicLocale('es')).footer.builtByOxy).not.toBe(
    JSON.parse(publicLocale('en')).footer.builtByOxy,
  );
});

it('serves a public event as its own page', async () => {
  api({ [`/v1/events/${EVENT}/card`]: [200, CARD] });
  const response = await get(`/e/${EVENT}`);
  const html = await response.text();
  expect(response.status).toBe(200);
  expect(response.headers.get('x-robots-tag')).toBeNull();
  expect(html).toContain('<h1>Night $&amp; &lt;Market&gt;</h1>');
  expect(html).toContain(`<link rel="canonical" href="https://vibbr.co/e/${EVENT}">`);
  expect(jsonLd(html)['@type']).toBe('Event');
  // Same prerender-hide style for event pages
  expect(html).toContain('id="seo-prerender-hide"');
  expect(html.indexOf('id="seo-prerender-hide"')).toBeLessThan(html.indexOf('</head>'));
});

it('keeps an event address up when the API does not answer', async () => {
  api({ [`/v1/events/${EVENT}/card`]: [503, {}] });
  const response = await get(`/e/${EVENT}`);
  expect(response.status).toBe(200);
  expect(response.headers.get('x-robots-tag')).toBeNull();
});

it('lists the home page, by its canonical address, and the events in the sitemap', async () => {
  api({ '/v1/events': [200, { items: [{ id: EVENT }] }] });
  const response = await get('/sitemap.xml');
  const xml = await response.text();
  expect(response.headers.get('content-type')).toBe('application/xml; charset=utf-8');
  expect([...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1])).toEqual([
    HOME_URL,
    `https://vibbr.co/e/${EVENT}`,
  ]);
  expect(xml).toMatch(/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
});

it('serves the crawler files as text', async () => {
  const llms = await get('/llms.txt');
  expect(llms.headers.get('content-type')).toBe('text/plain; charset=utf-8');
  expect(await llms.text()).toMatch(/^# Vibbr/);
  const robots = await (await get('/robots.txt')).text();
  expect(robots).toContain('Sitemap: https://vibbr.co/sitemap.xml');
  expect(robots).toContain('User-agent: GPTBot\nDisallow: /\n');
  expect(robots).toContain('User-agent: Google-Extended\nAllow: /\n');
});
