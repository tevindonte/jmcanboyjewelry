import { afterEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_DESCRIPTION,
  DEFAULT_TITLE,
  absoluteUrl,
  getSiteUrl,
  pageMetadata,
  serializeJsonLd,
} from './seo';

const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;

afterEach(() => {
  if (originalSiteUrl === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
  else process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;
});

describe('seo helpers', () => {
  it('prefers NEXT_PUBLIC_SITE_URL and strips a trailing slash', () => {
    process.env.NEXT_PUBLIC_SITE_URL = 'https://jmcanboyjewelry.com/';
    expect(getSiteUrl()).toBe('https://jmcanboyjewelry.com');
    expect(absoluteUrl('/kit')).toBe('https://jmcanboyjewelry.com/kit');
    expect(absoluteUrl('/')).toBe('https://jmcanboyjewelry.com');
  });

  it('builds unique page metadata with canonical and social tags', () => {
    const meta = pageMetadata({
      title: 'Impression kit',
      description: 'How the mail-in impression kit works.',
      path: '/kit',
    });

    expect(meta.title).toBe('Impression kit');
    expect(meta.description).toBe('How the mail-in impression kit works.');
    expect(meta.alternates).toEqual({ canonical: '/kit' });
    expect(meta.openGraph).toMatchObject({
      title: 'Impression kit · JMCANBOY Jewelry',
      url: '/kit',
      locale: 'en_US',
    });
    expect(meta.twitter).toMatchObject({ card: 'summary_large_image' });
  });

  it('keeps the homepage title absolute and can noindex private pages', () => {
    const home = pageMetadata({
      title: DEFAULT_TITLE,
      description: DEFAULT_DESCRIPTION,
      path: '/',
      absoluteTitle: true,
    });
    const checkout = pageMetadata({
      title: 'Checkout',
      description: 'Pay your grillz deposit.',
      path: '/checkout',
      index: false,
    });

    expect(home.title).toEqual({ absolute: DEFAULT_TITLE });
    expect(checkout.robots).toEqual({ index: false, follow: false });
  });

  it('escapes < in JSON-LD so script tags cannot break out', () => {
    expect(serializeJsonLd({ name: 'A <script>' })).toContain('\\u003cscript>');
  });
});
