import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteLogo } from '@/components/SiteLogo';
import { siteConfig } from '@/lib/site.config';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'About',
  description: 'About JMCANBOY Jewelry, a custom grillz maker based in Westchester, NY.',
  path: '/about',
  index: false,
});

/**
 * About scaffold — not linked from nav/footer until TODO copy is replaced.
 */
export default function AboutPage() {
  return (
    <>
      <SiteHeader />
      <main id="main" tabIndex={-1} className="mx-auto max-w-2xl px-4 py-16 outline-none">
        <SiteLogo className="h-10 w-auto" />
        <h1 className="mt-2 font-display text-3xl font-bold text-silver-bright">About</h1>

        <section className="mt-10" aria-labelledby="about-who">
          <h2 id="about-who" className="font-display text-xl text-silver-bright">
            Who makes this
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-text-muted">
            TODO: Replace with maker intro. Background, why you started, what customers should
            know about working with you.
          </p>
        </section>

        <section className="mt-10" aria-labelledby="about-how">
          <h2 id="about-how" className="font-display text-xl text-silver-bright">
            How it&apos;s made
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-text-muted">
            TODO: Replace with a short process overview (impression/scan, design, cast, finish)
            in your own words (not a duplicate of the homepage steps list).
          </p>
        </section>

        <section className="mt-10" aria-labelledby="about-where">
          <h2 id="about-where" className="font-display text-xl text-silver-bright">
            Where we are
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-text-muted">
            Based in {siteConfig.location}.
          </p>
          <p className="mt-2 text-sm leading-relaxed text-text-muted">
            TODO: Replace with local details: meeting customers in person (they still take their
            own impression), shipping from here, anything else customers should know about
            location.
          </p>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
