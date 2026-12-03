import Link from 'next/link';
import { siteConfig } from '@/lib/site.config';
import { galleryHasImages } from '@/lib/gallery.config';

export function SiteFooter() {
  const showGallery = galleryHasImages();
  const socials = [
    { label: 'TikTok', href: siteConfig.socials.tiktok },
    { label: 'Instagram', href: siteConfig.socials.instagram },
    { label: 'X', href: siteConfig.socials.twitter },
  ].filter((s) => s.href);

  return (
    <footer className="mt-24 border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-12 sm:flex-row sm:justify-between">
        <div>
          <p className="font-display text-sm font-semibold tracking-[0.12em] text-silver-bright uppercase">
            {siteConfig.brandName}
          </p>
          <p className="mt-2 max-w-xs text-sm text-text-muted">
            {siteConfig.tagline} {siteConfig.location}.
          </p>
          <p className="mt-3 space-y-1 text-sm text-text-muted">
            <a
              href={`mailto:${siteConfig.contactEmail}`}
              className="block hover:text-silver"
            >
              {siteConfig.contactEmail}
            </a>
            <a
              href={`tel:+1${siteConfig.contactPhone}`}
              className="block hover:text-silver"
            >
              {siteConfig.contactPhoneDisplay}
            </a>
          </p>
          <p className="mt-1 text-xs text-steel-dim">{siteConfig.domain}</p>
        </div>
        <nav className="flex flex-wrap gap-x-6 gap-y-3 text-sm text-text-muted" aria-label="Footer">
          <Link href="/build" className="hover:text-silver">
            Design Your Grillz
          </Link>
          <Link href="/kit" className="hover:text-silver">
            Kit
          </Link>
          {showGallery && (
            <Link href="/gallery" className="hover:text-silver">
              Gallery
            </Link>
          )}
          <Link href="/care" className="hover:text-silver">
            Care
          </Link>
          <Link href="/disclaimer" className="hover:text-silver">
            Disclaimer &amp; Care
          </Link>
          <Link href="/contact" className="hover:text-silver">
            Contact
          </Link>
          <Link href="/terms" className="hover:text-silver">
            Terms
          </Link>
          <Link href="/terms#refunds" className="hover:text-silver">
            Refunds
          </Link>
          <Link href="/privacy" className="hover:text-silver">
            Privacy
          </Link>
          <Link href="/accessibility" className="hover:text-silver">
            Accessibility
          </Link>
          {socials.map((s) => (
            <a
              key={s.label}
              href={s.href!}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-silver"
            >
              {s.label}
              <span className="sr-only"> (opens in a new window)</span>
            </a>
          ))}
        </nav>
      </div>
      <p className="border-t border-border px-4 py-4 text-center text-xs text-steel-dim">
        Cosmetic jewelry, not a dental or medical product.
      </p>
    </footer>
  );
}
