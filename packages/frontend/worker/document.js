/**
 * The HTML vibbr.co serves for a page. The export is one `index.html` (`web.output: "single"`),
 * so what differs per address (its head, whether it may be listed, and the words readable
 * without the app) is written into that shell here, per request.
 */
import { ECOSYSTEM_LINKS, HOME, HOME_URL, SITE, SITE_DESCRIPTION, SITE_TITLE } from './pages.js';

const SITE_IMAGE = `${SITE}/og-image.jpg?v=f0fc7092ea`;
const IMAGE_ALT =
  'People walk through a giant golden ticket with a star-shaped opening at a festival.';

const SITE_JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${HOME_URL}#organization`,
      name: 'Vibbr',
      url: HOME_URL,
      logo: `${SITE}/icon-512.png`,
    },
    {
      '@type': 'WebSite',
      '@id': `${HOME_URL}#website`,
      name: 'Vibbr',
      url: HOME_URL,
      description: SITE_DESCRIPTION,
      inLanguage: ['en', 'es'],
      publisher: { '@id': `${HOME_URL}#organization` },
    },
  ],
};

export const escapeXml = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
/** JSON for a <script>: `<` can never close the tag early. */
const jsonForScript = (value) => JSON.stringify(value).replace(/</g, '\\u003c');

function eventDescription(card) {
  const when = new Date(card.startsAt).toLocaleDateString('en', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: card.timeZone,
  });
  const where = [card.venueName, card.city].filter(Boolean).join(', ');
  const price = card.free ? 'Free' : card.soldOut ? 'Sold out' : 'Tickets available';
  return `${card.title} by ${card.organizerName}, ${when}${where ? ` at ${where}` : ''}. ${price} on Vibbr.`;
}

function eventJsonLd(card, description) {
  const url = `${SITE}/e/${card.id}`;
  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: card.title,
    description,
    startDate: card.startsAt,
    ...(card.endsAt ? { endDate: card.endsAt } : {}),
    eventStatus:
      card.status === 'cancelled'
        ? 'https://schema.org/EventCancelled'
        : 'https://schema.org/EventScheduled',
    ...(card.venueName
      ? { location: { '@type': 'Place', name: card.venueName, address: card.city ?? undefined } }
      : {}),
    ...(card.coverUrl ? { image: [card.coverUrl] } : {}),
    organizer: { '@type': 'Organization', name: card.organizerName },
    url,
    ...(card.priceFrom || card.free
      ? {
          offers: {
            '@type': 'Offer',
            url,
            price: card.free ? '0' : String(card.priceFrom.amount / 100),
            priceCurrency: card.free ? 'USD' : card.priceFrom.currency,
            availability: card.soldOut
              ? 'https://schema.org/SoldOut'
              : 'https://schema.org/InStock',
          },
        }
      : {}),
  };
}

/** What a crawler or a link preview reads from the head of a page that may be listed. */
function headTags({ title, description, url, image, type, jsonLd, sized }) {
  const t = escapeXml(title);
  const d = escapeXml(description);
  const i = escapeXml(image);
  return [
    `<meta name="description" content="${d}">`,
    `<link rel="canonical" href="${escapeXml(url)}">`,
    '<meta property="og:site_name" content="Vibbr">',
    `<meta property="og:type" content="${type}">`,
    `<meta property="og:url" content="${escapeXml(url)}">`,
    `<meta property="og:title" content="${t}">`,
    `<meta property="og:description" content="${d}">`,
    `<meta property="og:image" content="${i}">`,
    ...(sized
      ? [
          '<meta property="og:image:width" content="1200">',
          '<meta property="og:image:height" content="630">',
          `<meta property="og:image:alt" content="${escapeXml(IMAGE_ALT)}">`,
        ]
      : []),
    '<meta property="og:locale" content="en_US">',
    '<meta property="og:locale:alternate" content="es_ES">',
    '<meta name="twitter:card" content="summary_large_image">',
    `<meta name="twitter:title" content="${t}">`,
    `<meta name="twitter:description" content="${d}">`,
    `<meta name="twitter:image" content="${i}">`,
    `<script type="application/ld+json">${jsonForScript(jsonLd)}</script>`,
  ].join('');
}

/**
 * CSS injected into `<head>` so a JS-enabled browser never shows the prerendered SEO markup.
 * A `<noscript>` block keeps it visible for crawlers that don't run JS.
 * Same selector as the `#static-page` root used by `staticPage`.
 */
const SEO_PRERENDER_HIDE =
  '<style id="seo-prerender-hide">#static-page{display:none!important}' +
  '@media(prefers-color-scheme:dark){#static-page{display:none!important}}</style>' +
  '<noscript><style>#static-page{display:flex!important}</style></noscript>';

/**
 * Words readable before (and without) the app. It sits inside `#root`, so React replaces it
 * when it mounts. The export's reset stops the body scrolling, so this scrolls itself.
 */
function staticPage(content) {
  return `<main id="static-page"><style>
#static-page{flex:1;overflow-y:auto;padding:40px 24px;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;line-height:1.6;background:#fff3d6;color:#4a3c00}
#static-page>*{max-width:640px;margin-left:auto;margin-right:auto}
#static-page h1{font-size:36px;line-height:1.15}
#static-page h2{font-size:20px;margin-top:28px;margin-bottom:4px}
#static-page a{color:inherit}
@media (prefers-color-scheme:dark){#static-page{background:#1c1700;color:#fff3d6}}
</style>${content}</main>`;
}

/** A footer of plain anchors: no rel, so search engines follow them. */
const ecosystemFooter = () =>
  `<footer>${ECOSYSTEM_LINKS.map(
    ({ href, label }) => `<a href="${escapeXml(href)}">${escapeXml(label)}</a>`,
  ).join(' ')}</footer>`;

const homeBody = () =>
  staticPage(
    [
      `<h1>${escapeXml(HOME.heading)}</h1>`,
      `<p>${escapeXml(HOME.intro)}</p>`,
      ...HOME.sections.map(
        ({ title, text }) => `<h2>${escapeXml(title)}</h2><p>${escapeXml(text)}</p>`,
      ),
      '<p><a href="/search">Search events</a></p>',
      ecosystemFooter(),
    ].join(''),
  );

/**
 * The head and static body of one address. `page` is one of:
 *   { kind: 'home' }
 *   { kind: 'event', card }   a public event
 *   { kind: 'unknown-event', url }  the API did not answer, so nothing is claimed either way
 *   { kind: 'app' }           a screen of the app that has nothing to list
 *   { kind: 'missing' }       no screen at this address
 */
function pageParts(page) {
  if (page.kind === 'home') {
    return {
      title: SITE_TITLE,
      head: `${headTags({
        title: SITE_TITLE,
        description: SITE_DESCRIPTION,
        url: HOME_URL,
        image: SITE_IMAGE,
        type: 'website',
        jsonLd: SITE_JSON_LD,
        sized: true,
      })}${SEO_PRERENDER_HIDE}`,
      body: homeBody(),
      indexable: true,
    };
  }
  if (page.kind === 'event') {
    const { card } = page;
    const title = `${card.title} · Vibbr`;
    const description = eventDescription(card);
    return {
      title,
      head: `${headTags({
        title,
        description,
        url: `${SITE}/e/${card.id}`,
        image: card.coverUrl ?? SITE_IMAGE,
        type: 'event',
        jsonLd: eventJsonLd(card, description),
        sized: !card.coverUrl,
      })}${SEO_PRERENDER_HIDE}`,
      body: staticPage(
        `<h1>${escapeXml(card.title)}</h1><p>${escapeXml(description)}</p>${ecosystemFooter()}`,
      ),
      indexable: true,
    };
  }
  if (page.kind === 'unknown-event') {
    return {
      title: SITE_TITLE,
      head: `<link rel="canonical" href="${escapeXml(page.url)}">`,
      indexable: true,
    };
  }
  return {
    title: page.kind === 'missing' ? 'Not found · Vibbr' : SITE_TITLE,
    head: '',
    indexable: false,
  };
}

/** The shell as that page. `indexable` says whether a search engine may list it. */
export function renderDocument(shell, page) {
  const { title, head, body, indexable } = pageParts(page);
  const tags = [
    `<title>${escapeXml(title)}</title>`,
    `<meta name="robots" content="${indexable ? 'index, follow, max-image-preview:large' : 'noindex, nofollow'}">`,
    '<meta name="theme-color" content="#fff3d6">',
    '<link rel="manifest" href="/manifest.json">',
    '<link rel="apple-touch-icon" href="/apple-touch-icon.png">',
    head,
  ].join('');
  // Replacer functions: an event title may contain `$&`.
  let html = shell
    .replace(/<title[^>]*>[\s\S]*?<\/title>/i, '')
    .replace(/<\/head>/i, () => `${tags}</head>`);
  if (body) html = html.replace('<div id="root"></div>', () => `<div id="root">${body}</div>`);
  return { html, indexable };
}
