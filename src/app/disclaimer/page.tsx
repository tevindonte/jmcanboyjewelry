import Link from 'next/link';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { siteConfig } from '@/lib/site.config';
import { pricing } from '@/lib/pricing.config';
import { JsonLd } from '@/components/JsonLd';
import { breadcrumbJsonLd, pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Disclaimer',
  description:
    'JMCANBOY Jewelry makes custom removable cosmetic grillz. This is not dental work. Read impression, care, finish, and wear notes before you order.',
  path: '/disclaimer',
});

/** Set to null to remove the age line. */
const MIN_AGE_NOTICE: string | null = 'Customers must be 18 or older';

export default function DisclaimerPage() {
  // TODO attorney review before removing draft banner.
  const extraKit = pricing.kitFee ?? 35;

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Home', path: '/' },
          { name: 'Disclaimer', path: '/disclaimer' },
        ])}
      />
      <SiteHeader />
      <main id="main" tabIndex={-1} className="mx-auto max-w-2xl px-4 py-16 outline-none">
        <p className="text-xs text-steel-dim">Draft · needs qualified review before launch</p>
        <h1 className="mt-2 font-display text-3xl font-bold text-silver-bright">
          Disclaimer &amp; Care
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-text-muted">
          This page is part of ordering from {siteConfig.brandName}. Read it with our{' '}
          <Link href="/terms" className="text-silver underline">
            Terms
          </Link>
          .
        </p>

        <h2 className="mt-10 font-display text-xl text-silver-bright">What this is</h2>
        <p className="mt-2 text-sm leading-relaxed text-text-muted">
          We make custom removable cosmetic jewelry. This is not a dental product, not a medical
          device, and not made or supplied by dentists. It is not for treatment of any condition.
        </p>

        <h2 className="mt-10 font-display text-xl text-silver-bright">Before you order</h2>
        <p className="mt-2 text-sm leading-relaxed text-text-muted">
          Before you order, you confirm that you are in good general oral health, that you have no
          allergy to silver, gold, or plating metals, and that you will stop wearing a piece and
          see a dentist if you have pain, irritation, or a loose or damaged tooth.
        </p>

        <h2 className="mt-10 font-display text-xl text-silver-bright">Impressions</h2>
        <p className="mt-2 text-sm leading-relaxed text-text-muted">
          Every customer takes their own impression, including customers who meet us in person. We
          provide the materials, written instructions, a how-to video, and voice guidance. We do
          not place, hold, or position the tray in your mouth. You may also send a dentist scan
          (STL, OBJ, or PLY) instead.
        </p>

        <h2 className="mt-10 font-display text-xl text-silver-bright">Retakes</h2>
        <p className="mt-2 text-sm leading-relaxed text-text-muted">
          {`If the impression is unusable, one retake is free. Extra mailed kits are $${extraKit}. In-person retakes are free.`}
        </p>

        <h2 className="mt-10 font-display text-xl text-silver-bright">Care</h2>
        <p className="mt-2 text-sm leading-relaxed text-text-muted">
          Remove your piece before eating, sleeping, and contact sports. Clean it gently. Keep it
          away from chemicals and chlorine. Do not bite hard objects. Store it in the case. Day-to-day
          notes for sterling are on the{' '}
          <Link href="/care" className="text-silver underline">
            care card
          </Link>
          .
        </p>

        <h2 className="mt-10 font-display text-xl text-silver-bright">Finish</h2>
        <p className="mt-2 text-sm leading-relaxed text-text-muted">
          Plating and black finishes fade with wear. Touch-ups are about $20.
        </p>

        <h2 className="mt-10 font-display text-xl text-silver-bright">Stones</h2>
        <p className="mt-2 text-sm leading-relaxed text-text-muted">
          We describe stones exactly as sold (for example, &quot;lab-grown diamond&quot;). We never
          describe a lab-grown stone as natural.
        </p>

        <h2 className="mt-10 font-display text-xl text-silver-bright">Risk</h2>
        <p className="mt-2 text-sm leading-relaxed text-text-muted">
          To the extent allowed by law, you wear the piece at your own risk and release{' '}
          {siteConfig.brandName} from claims arising from use.
        </p>

        {MIN_AGE_NOTICE ? (
          <p className="mt-10 text-sm leading-relaxed text-text-muted">{MIN_AGE_NOTICE}</p>
        ) : null}
      </main>
      <SiteFooter />
    </>
  );
}
