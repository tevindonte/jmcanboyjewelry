import Link from 'next/link';
import { SiteLogo } from '@/components/SiteLogo';
import { galleryHasImages } from '@/lib/gallery.config';
import { siteConfig } from '@/lib/site.config';

export function SiteHeader() {
  const showGallery = galleryHasImages();

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-bg/80 backdrop-blur-md">
      <a href="#main" className="skip-link">
        Skip to main content
      </a>
      <p className="border-b border-border bg-bg-elevated/80 px-4 py-1.5 text-center text-xs text-silver">
        Free shipping on every order.
      </p>
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
        <Link href="/" className="inline-flex items-center" aria-label={siteConfig.brandName}>
          <SiteLogo className="h-10 w-auto" />
        </Link>
        <nav className="flex items-center gap-5 text-sm text-text-muted" aria-label="Main">
          <Link href="/build" className="hover:text-silver-bright transition-colors">
            Design Your Grillz
          </Link>
          <Link href="/kit" className="hover:text-silver-bright transition-colors">
            Kit
          </Link>
          {showGallery && (
            <Link href="/gallery" className="hover:text-silver-bright transition-colors">
              Gallery
            </Link>
          )}
          <Link href="/care" className="hover:text-silver-bright transition-colors">
            Care
          </Link>
          <Link href="/contact" className="hover:text-silver-bright transition-colors">
            Contact
          </Link>
        </nav>
      </div>
    </header>
  );
}
