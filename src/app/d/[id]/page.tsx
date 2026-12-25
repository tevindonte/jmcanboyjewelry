import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { getSettings, resolvePublicTier } from '@/lib/settings';
import { formatCents, formatUsd, type TeethMap } from '@/lib/pricing';
import { calculateServerEstimate } from '@/lib/foundry-rates';
import {
  normalizeMetalId,
  isQuoteOnlyMetal,
  pricing,
  type ArchChoice,
} from '@/lib/pricing.config';
import { DesignReadonly } from '@/components/DesignReadonly';
import { getDoc, col } from '@/lib/db';
import { parseCustomJson } from '@/lib/custom-request';
import { toPublicCustom } from '@/lib/public-design';
import { safeHttpUrl } from '@/lib/safe-url';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Saved design',
  description: 'Private saved grillz design.',
  path: '/d',
  index: false,
});

export default async function DesignSharePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const design = await getDoc(col.designs, id);
  if (!design) notFound();

  const teeth = JSON.parse(String(design.teeth_json ?? '{}')) as TeethMap;
  const metal = normalizeMetalId(design.metal);
  const settings = await getSettings();
  const tier = await resolvePublicTier();
  // Grill only. Checkout adds the kit fee when we provide materials.
  const storedCustom = parseCustomJson(design.custom_json);
  const estimate = await calculateServerEstimate({
    arch: design.arch as ArchChoice,
    teeth,
    fulfillment: 'dentist_scan',
    tier,
    appliedSpot: settings.applied_spot,
    karat: storedCustom?.goldKarat ?? 10,
    finish: storedCustom?.finish,
    hasCuts: Boolean(storedCustom?.cuts?.length),
    stones: Boolean(storedCustom?.stones),
    metal,
  });

  const custom = toPublicCustom(storedCustom);
  const quoteOnly =
    Boolean(custom?.enabled || custom?.stones || custom?.somethingElse) ||
    isQuoteOnlyMetal(metal) ||
    estimate.quoteOnly;
  const cta = quoteOnly
    ? { href: `/build`, label: 'Design Your Grillz' }
    : settings.site_mode === 'closed'
      ? { href: `/build`, label: 'Design Your Grillz' }
      : {
          href: `/checkout?design=${design.$id}`,
          label: 'Pay Deposit',
        };

  const metalLabel = pricing.metals[metal].label;
  const referenceHref = custom?.referenceUrl
    ? safeHttpUrl(custom.referenceUrl)
    : null;

  return (
    <>
      <SiteHeader />
      <main id="main" tabIndex={-1} className="mx-auto max-w-3xl px-4 py-12 outline-none">
        <h1 className="font-display text-3xl font-bold text-silver-bright">Saved design</h1>
        <p className="mt-2 text-text-muted">
          Read-only preview · {metalLabel}. Estimate:{' '}
          {estimate.ballparkUsd != null ? (
            <span className="text-silver-bright">Ballpark {formatUsd(estimate.ballparkUsd)}</span>
          ) : estimate.quoteOnly ? (
            <span className="text-silver-bright">Quoted per order</span>
          ) : estimate.priced &&
            tier === 'founding' &&
            estimate.regularToothSubtotalCents != null ? (
            <>
              <span className="mr-2 text-steel line-through">
                {formatCents(estimate.regularToothSubtotalCents)}
              </span>
              <span className="text-silver-bright">{formatCents(estimate.totalCents)}</span>
            </>
          ) : estimate.priced ? (
            formatCents(estimate.totalCents)
          ) : (
            'Quoted per order'
          )}
        </p>
        {quoteOnly && (
          <p className="mt-2 text-sm text-steel">
            {custom?.enabled
              ? 'Custom request. We will email a price.'
              : custom?.stones
                ? 'Stones are upon request. We will email a price.'
                : 'We will email a price for this design.'}
          </p>
        )}
        {custom?.enabled && custom.notes && (
          <div className="mt-4 rounded-md border border-border bg-bg-elevated p-4 text-sm">
            <p className="text-xs tracking-wide text-steel uppercase">Custom notes</p>
            <p className="mt-2 whitespace-pre-wrap text-text-muted">{custom.notes}</p>
            {custom.referenceUrl ? (
              referenceHref ? (
                <a
                  href={referenceHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-block break-all text-silver underline"
                >
                  {custom.referenceUrl}
                  <span className="sr-only"> (opens in a new window)</span>
                </a>
              ) : (
                <p className="mt-2 break-all text-steel">{custom.referenceUrl}</p>
              )
            ) : null}
          </div>
        )}
        <DesignReadonly arch={design.arch as ArchChoice} teeth={teeth} />
        <p className="mt-4 text-xs text-steel">
          This is a style preview, not your actual teeth. Fit comes from your mold.
        </p>
        <Link
          href={cta.href}
          className="mt-8 inline-block rounded-md bg-silver-bright px-6 py-3 text-sm font-semibold text-bg"
        >
          {cta.label}
        </Link>
      </main>
      <SiteFooter />
    </>
  );
}
