/**
 * What vibbr.co says about itself without JavaScript: the site's metadata and the home page's
 * words. Every claim here is one the app or the API does today (README, ADR 0001, the app's
 * strings); change this with the product, and move `HOME_UPDATED` when the words change.
 */
export const SITE = 'https://vibbr.co';
export const HOME_URL = `${SITE}/`;
/** The sitemap's <lastmod> for the home page. */
export const HOME_UPDATED = '2026-12-04';

/** Followable links to the Oxy ecosystem, in the served HTML's footer and the app's (lib/config.ts). */
export const ECOSYSTEM_LINKS = [
  { href: 'https://mention.org/', label: 'Mention' },
  { href: 'https://oxy.so/', label: 'Built by Oxy' },
];

export const SITE_TITLE = 'Vibbr: events and tickets near you';
export const SITE_DESCRIPTION =
  'Discover concerts, nights out, talks and community events, get your tickets in a couple of taps and organize your own. Free and paid events, resale and door scanning, all in one app.';

export const HOME = {
  heading: "Find what's on. Go together.",
  intro:
    'Vibbr is an events and tickets app on Oxy. Discover concerts, nights out, talks and community events, get your tickets in a couple of taps and organize your own.',
  sections: [
    {
      title: 'Discover events',
      text: "Browse what's on by category: music, nightlife, arts, theatre, comedy, sports, food and drink, community, business, education, family, festivals and more. Show only free events, search by name or tag, or narrow by city. An event page shows when and where it happens, its line-up and its tickets. Say you're going or interested, and share it.",
    },
    {
      title: 'Get tickets',
      text: 'Tickets are free or paid at the door; online payment is coming soon. Your tickets are kept in the app, ready to show at the door, with a code that refreshes every few seconds. When a ticket type is sold out, you can join the waitlist.',
    },
    {
      title: 'Pass it on or resell it',
      text: 'When a ticket allows it, send it to someone else or put it up for resale, at a price no higher than its resale limit. Vibbr does not move the money for a resale. After a transfer or resale, the old code stops working.',
    },
    {
      title: 'Organize your own',
      text: 'A person, an artist, a company, a venue or a community can publish events, in person, online or both, and set up ticket types with a price and a number available. At the door, scan tickets with the camera. Scans made without a connection are saved and checked when it returns.',
    },
    {
      title: 'Sign in with Oxy',
      text: 'Public events can be browsed without an account. To get tickets or organize, continue with your Oxy account. Vibbr is available in English and Spanish.',
    },
  ],
};
