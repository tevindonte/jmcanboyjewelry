import type { Metadata } from 'next';
import { siteConfig } from '@/lib/site.config';
import { pricing } from '@/lib/pricing.config';

export const DEFAULT_TITLE = `Custom grillz in silver, gold, and platinum · ${siteConfig.brandName}`;

export const DEFAULT_DESCRIPTION =
  'Custom removable grillz in sterling silver, gold, or platinum. Design online, send your mold, and we cast the set. Westchester, NY. Free shipping.';

export const NOINDEX_ROBOTS: NonNullable<Metadata['robots']> = {
  index: false,
  follow: false,
};

export const OG_IMAGE = {
  url: '/opengraph-image',
  width: 1200,
  height: 630,
  alt: `${siteConfig.brandName} custom grillz`,
} as const;

export function getSiteUrl(): string {
  const fromEnv = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '');
  if (fromEnv) return fromEnv;
  if (process.env.NODE_ENV === 'production') {
    return `https://${siteConfig.domain}`;
  }
  return 'http://localhost:3000';
}

export function absoluteUrl(path = '/'): string {
  const base = getSiteUrl();
  if (!path || path === '/') return base;
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

type PageMetadataInput = {
  title: string;
  description: string;
  path: string;
  index?: boolean;
  absoluteTitle?: boolean;
};

export function pageMetadata({
  title,
  description,
  path,
  index = true,
  absoluteTitle = false,
}: PageMetadataInput): Metadata {
  const fullTitle = absoluteTitle ? title : `${title} · ${siteConfig.brandName}`;

  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    ...(index ? {} : { robots: NOINDEX_ROBOTS }),
    openGraph: {
      title: fullTitle,
      description,
      url: path,
      siteName: siteConfig.brandName,
      type: 'website',
      locale: 'en_US',
      images: [OG_IMAGE],
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description,
      images: [OG_IMAGE.url],
    },
  };
}

export function organizationJsonLd() {
  const sameAs = [siteConfig.socials.tiktok, siteConfig.socials.instagram, siteConfig.socials.twitter].filter(
    (href): href is string => Boolean(href),
  );

  return {
    '@context': 'https://schema.org',
    '@type': 'JewelryStore',
    '@id': `${getSiteUrl()}/#business`,
    name: siteConfig.brandName,
    url: absoluteUrl('/'),
    logo: absoluteUrl('/images/logo.png'),
    image: absoluteUrl('/images/logo-on-black.jpg'),
    email: siteConfig.contactEmail,
    telephone: `+1${siteConfig.contactPhone}`,
    description: DEFAULT_DESCRIPTION,
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Westchester',
      addressRegion: 'NY',
      addressCountry: 'US',
    },
    areaServed: [
      { '@type': 'AdministrativeArea', name: siteConfig.location },
      { '@type': 'Country', name: 'United States' },
    ],
    sameAs,
    priceRange: `$${pricing.minimumOrder ?? 150}+`,
  };
}

export function websiteJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${getSiteUrl()}/#website`,
    name: siteConfig.brandName,
    url: absoluteUrl('/'),
    description: DEFAULT_DESCRIPTION,
    inLanguage: 'en-US',
    publisher: { '@id': `${getSiteUrl()}/#business` },
  };
}

export function faqJsonLd(items: { q: string; a: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.a,
      },
    })),
  };
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function productJsonLd() {
  const lowPrice = pricing.minimumOrder ?? 150;
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: 'Custom grillz',
    description:
      'Custom removable grillz in sterling silver, gold, or platinum, made from your mold or dentist scan.',
    brand: { '@type': 'Brand', name: siteConfig.brandName },
    image: absoluteUrl('/images/logo-on-black.jpg'),
    category: 'Jewelry',
    offers: {
      '@type': 'AggregateOffer',
      priceCurrency: 'USD',
      lowPrice,
      availability: 'https://schema.org/InStock',
      url: absoluteUrl('/build'),
      seller: { '@id': `${getSiteUrl()}/#business` },
    },
  };
}

export function kitHowToJsonLd(steps: string[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: 'How to take a grillz impression',
    description:
      'Take your own dental impression with the JMCANBOY Jewelry kit, then mail it back with the prepaid label.',
    totalTime: 'PT20M',
    step: steps.map((text, index) => ({
      '@type': 'HowToStep',
      position: index + 1,
      name: `Step ${index + 1}`,
      text,
    })),
  };
}
