import type { MetadataRoute } from 'next';
import { getSettings } from '@/lib/settings';
import { absoluteUrl } from '@/lib/seo';

export default async function robots(): Promise<MetadataRoute.Robots> {
  const settings = await getSettings();

  if (!settings.site_public) {
    return {
      rules: { userAgent: '*', disallow: '/' },
    };
  }

  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/admin',
        '/api',
        '/checkout',
        '/order',
        '/d/',
        '/waitlist',
        '/coming-soon',
      ],
    },
    sitemap: absoluteUrl('/sitemap.xml'),
    host: absoluteUrl('/'),
  };
}
