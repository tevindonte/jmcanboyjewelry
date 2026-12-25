import Link from 'next/link';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { CheckoutForm } from '@/components/CheckoutForm';
import { getFoundingSlotsRemaining, getSettings, resolvePublicTier } from '@/lib/settings';
import { getDoc, col } from '@/lib/db';
import {
  formatCents,
  teethToPassMinimum,
  type TeethMap,
} from '@/lib/pricing';
import {
  normalizeMetalId,
  isQuoteOnlyMetal,
  isFoundingDiscountActive,
  pricing,
  type ArchChoice,
} from '@/lib/pricing.config';
import { parseCustomJson } from '@/lib/custom-request';
import { calculateServerEstimate } from '@/lib/foundry-rates';
import { redirect } from 'next/navigation';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Checkout',
  description: 'Pay the deposit for your custom grillz order.',
  path: '/checkout',
  index: false,
});

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ design?: string; email?: string }>;
}) {
  const sp = await searchParams;
  const settings = await getSettings();
  const founding = await getFoundingSlotsRemaining();

  if (settings.site_mode === 'closed') {
    redirect(
      sp.design
        ? `/build?notice=waitlist&design=${encodeURIComponent(sp.design)}`
        : '/build?notice=waitlist',
    );
  }

  if (!sp.design) {
    redirect('/build?notice=pick-design');
  }

  const design = await getDoc(col.designs, sp.design);
  if (!design) {
    redirect('/build?notice=missing-design');
  }

  const tier = await resolvePublicTier();
  const teeth = JSON.parse(String(design.teeth_json ?? '{}')) as TeethMap;
  const metal = normalizeMetalId(design.metal);
  const custom = parseCustomJson(design.custom_json);
  const estimate = await calculateServerEstimate({
    arch: design.arch as ArchChoice,
    teeth,
    fulfillment: 'dentist_scan',
    tier,
    appliedSpot: settings.applied_spot,
    metal,
    karat: custom?.goldKarat ?? 10,
    finish: custom?.finish,
    hasCuts: Boolean(custom?.cuts?.length),
    stones: Boolean(custom?.stones),
  });

  if (estimate.selectedToothCount === 0) {
    redirect('/build?notice=pick-teeth');
  }

  if (
    custom?.enabled ||
    custom?.somethingElse ||
    custom?.stones ||
    isQuoteOnlyMetal(metal) ||
    estimate.quoteOnly
  ) {
    redirect('/build?notice=pick-design');
  }

  const moreTeeth = teethToPassMinimum(estimate);
  const minimumHint =
    estimate.minimumApplied && moreTeeth > 0
      ? `Minimum order is ${formatCents((pricing.minimumOrder ?? 0) * 100)}. Add about ${moreTeeth} more plain tooth${moreTeeth === 1 ? '' : ' teeth'} (or go back to the builder) to clear the minimum.`
      : null;

  const depositWithoutKitCents = estimate.depositCents;
  const prefillEmail =
    typeof sp.email === 'string' && sp.email.includes('@')
      ? sp.email
      : String(design.email || '');

  return (
    <>
      <SiteHeader />
      <main id="main" tabIndex={-1} className="mx-auto max-w-lg px-4 py-16 outline-none">
        <h1 className="font-display text-3xl font-bold text-silver-bright">Pay your deposit</h1>
        <p className="mt-3 text-text-muted">
          Pay the deposit here. For a mailed kit, add the shipping address and tray size on this
          page. Photos or a dentist scan come after, on your order link.
        </p>
        <p className="mt-2 text-sm text-text-muted">
          Finished grills ship free. Gold and platinum orders ship insured with signature.
        </p>
        <p className="mt-2 text-sm text-steel">
          <Link href="/build" className="underline hover:text-silver">
            ← Back to builder
          </Link>
        </p>
        <div className="mt-8">
          <CheckoutForm
            designId={sp.design}
            foundingAvailable={
              founding.remaining > 0 &&
              tier === 'founding' &&
              isFoundingDiscountActive()
            }
            depositWithoutKitCents={depositWithoutKitCents}
            prefillEmail={prefillEmail}
            minimumHint={minimumHint}
          />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
