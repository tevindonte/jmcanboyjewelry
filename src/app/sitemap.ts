import type { MetadataRoute } from 'next';
import { getSettings } from '@/lib/settings';
import { galleryHasImages } from '@/lib/gallery.config';
import { absoluteUrl, getSiteUrl } from '@/lib/seo';

const CONTENT_UPDATED = '2026-12-24';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const settings = await getSettings();
  if (!settings.site_public) return [];

  const pages: {
    path: string;
    changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'];
    priority: number;
    images?: string[];
  }[] = [
    {
      path: '/',
      changeFrequency: 'weekly',
      priority: 1,
      images: [absoluteUrl('/images/logo.png'), absoluteUrl('/opengraph-image')],
    },
    { path: '/build', changeFrequency: 'weekly', priority: 0.9 },
    {
      path: '/kit',
      changeFrequency: 'monthly',
      priority: 0.8,
      images: [absoluteUrl('/images/impression-process.jpg')],
    },
    { path: '/care', changeFrequency: 'monthly', priority: 0.7 },
    { path: '/contact', changeFrequency: 'monthly', priority: 0.7 },
    { path: '/disclaimer', changeFrequency: 'yearly', priority: 0.4 },
    { path: '/terms', changeFrequency: 'yearly', priority: 0.3 },
    { path: '/privacy', changeFrequency: 'yearly', priority: 0.3 },
    { path: '/accessibility', changeFrequency: 'yearly', priority: 0.3 },
    ...(galleryHasImages()
      ? [{ path: '/gallery', changeFrequency: 'weekly' as const, priority: 0.6 }]
      : []),
  ];

  return pages.map((page) => ({
    url: page.path === '/' ? getSiteUrl() : absoluteUrl(page.path),
    lastModified: CONTENT_UPDATED,
    changeFrequency: page.changeFrequency,
    priority: page.priority,
    ...(page.images ? { images: page.images } : {}),
  }));
}
