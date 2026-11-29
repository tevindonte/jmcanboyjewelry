import { notFound } from 'next/navigation';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { galleryByTag, galleryHasImages } from '@/lib/gallery.config';
import { siteConfig } from '@/lib/site.config';

export const metadata = { title: 'Gallery' };

export default function GalleryPage() {
  if (!galleryHasImages()) notFound();

  const groups = galleryByTag();

  return (
    <>
      <SiteHeader />
      <main id="main" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-16 outline-none">
        <p className="text-xs tracking-[0.2em] text-steel uppercase">{siteConfig.brandName}</p>
        <h1 className="mt-2 font-display text-3xl font-bold text-silver-bright">Gallery</h1>
        <p className="mt-3 max-w-xl text-text-muted">
          Finished sets and bench process from real work.
        </p>

        {groups.map((group) => (
          <section key={group.tag} className="mt-12" aria-labelledby={`gallery-${group.tag}`}>
            <h2
              id={`gallery-${group.tag}`}
              className="font-display text-xl text-silver-bright"
            >
              {group.label}
            </h2>
            <ul className="mt-6 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {group.images.map((img) => (
                <li key={img.src}>
                  <figure>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={img.src}
                      alt={img.alt}
                      loading="lazy"
                      decoding="async"
                      className="h-auto w-full rounded-lg border border-border object-cover"
                    />
                    <figcaption className="mt-2 text-sm text-text-muted">{img.caption}</figcaption>
                  </figure>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </main>
      <SiteFooter />
    </>
  );
}
