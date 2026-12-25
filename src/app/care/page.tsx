import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteLogo } from '@/components/SiteLogo';
import { JsonLd } from '@/components/JsonLd';
import { breadcrumbJsonLd, pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Grillz care',
  description:
    'How to care for custom grillz: take them out to eat and sleep, clean gently, and store dry. Notes for sterling silver, gold, and platinum.',
  path: '/care',
});

/**
 * DRAFT care card — review before launch.
 */
export default function CarePage() {
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Home', path: '/' },
          { name: 'Grillz care', path: '/care' },
        ])}
      />
      <SiteHeader />
      <main id="main" tabIndex={-1} className="mx-auto max-w-2xl px-4 py-16 outline-none">
        <SiteLogo className="h-10 w-auto" />
        <h1 className="mt-2 font-display text-3xl font-bold text-silver-bright">Grillz care</h1>
        <p className="mt-4 text-text-muted">
          Sterling silver, gold, and platinum grillz. Treat them like jewelry.
        </p>

        <ul className="mt-10 space-y-6 text-sm leading-relaxed text-text-muted">
          <li>
            <strong className="text-silver-bright">Tarnish is normal.</strong> Sterling reacts to
            air, sweat, and sulfur. A soft polishing cloth brings the shine back.
          </li>
          <li>
            <strong className="text-silver-bright">Not for eating.</strong> Take them out before
            meals. Food + metal is a bad combo for the piece and for you.
          </li>
          <li>
            <strong className="text-silver-bright">Not for sleeping.</strong> Remove them at night.
            Pressure and grinding will wreck the fit and the finish.
          </li>
          <li>
            <strong className="text-silver-bright">Clean gentle.</strong> Warm soapy water and a
            soft toothbrush, then shine with a silver polishing cloth. No bleach, no toothpaste
            grind, no ultrasonic unless we say otherwise.
          </li>
          <li>
            <strong className="text-silver-bright">Store dry.</strong> Soft pouch or cloth, away
            from humidity when you&apos;re not wearing them.
          </li>
          <li>
            <strong className="text-silver-bright">Gold and platinum.</strong> Gold and platinum
            pieces don&apos;t tarnish like sterling. Same gentle cleaning, same rule: out for meals
            and sleep.
          </li>
        </ul>
      </main>
      <SiteFooter />
    </>
  );
}
