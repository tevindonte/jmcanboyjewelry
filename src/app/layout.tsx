import type { Metadata } from 'next';
import { DM_Sans, Syne } from 'next/font/google';
import { JsonLd } from '@/components/JsonLd';
import { siteConfig } from '@/lib/site.config';
import { getSettings } from '@/lib/settings';
import {
  DEFAULT_DESCRIPTION,
  DEFAULT_TITLE,
  OG_IMAGE,
  getSiteUrl,
  organizationJsonLd,
  websiteJsonLd,
} from '@/lib/seo';
import './globals.css';

const syne = Syne({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  variable: '--font-body',
  display: 'swap',
});

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  return {
    title: {
      default: DEFAULT_TITLE,
      template: `%s · ${siteConfig.brandName}`,
    },
    description: DEFAULT_DESCRIPTION,
    applicationName: siteConfig.brandName,
    authors: [{ name: siteConfig.brandName, url: getSiteUrl() }],
    creator: siteConfig.brandName,
    publisher: siteConfig.brandName,
    category: 'jewelry',
    robots: settings.site_public
      ? { index: true, follow: true }
      : { index: false, follow: false },
    metadataBase: new URL(getSiteUrl()),
    alternates: { canonical: '/' },
    openGraph: {
      title: DEFAULT_TITLE,
      description: DEFAULT_DESCRIPTION,
      url: '/',
      siteName: siteConfig.brandName,
      type: 'website',
      locale: 'en_US',
      images: [OG_IMAGE],
    },
    twitter: {
      card: 'summary_large_image',
      title: DEFAULT_TITLE,
      description: DEFAULT_DESCRIPTION,
      images: [OG_IMAGE.url],
    },
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${syne.variable} ${dmSans.variable}`}>
      <body className="font-body text-text antialiased">
        <JsonLd data={organizationJsonLd()} />
        <JsonLd data={websiteJsonLd()} />
        {children}
      </body>
    </html>
  );
}
