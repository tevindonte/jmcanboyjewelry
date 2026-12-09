'use client';

import dynamic from 'next/dynamic';
import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { BuilderControls } from './BuilderControls';
import { ToothChart2D } from './ToothChart2D';
import { SaveDesignPanel } from './SaveDesignPanel';
import { DesignA11ySummary } from './DesignA11ySummary';
import { useBuilderStore } from '@/store/builder-store';
import { calculateEstimate, type PreciousSpecs } from '@/lib/pricing';
import { siteConfig, type SiteMode } from '@/lib/site.config';
import { isFoundingDiscountActive, type OrderTier } from '@/lib/pricing.config';

const GrillCanvas = dynamic(
  () => import('./GrillCanvas').then((m) => m.GrillCanvas),
  {
    ssr: false,
    loading: () => (
      <div
        role="status"
        className="flex h-full min-h-[240px] items-center justify-center text-sm text-text-muted"
      >
        Loading 3D…
      </div>
    ),
  },
);

export function BuilderShell({
  siteMode,
  foundingRemaining,
  appliedSpot,
  preciousSpecs,
}: {
  siteMode: SiteMode;
  foundingRemaining: number;
  foundingTotal?: number;
  appliedSpot: number;
  preciousSpecs?: PreciousSpecs;
}) {
  const [webglFailed, setWebglFailed] = useState(false);
  const onFallback = useCallback(() => setWebglFailed(true), []);
  const tier: OrderTier =
    foundingRemaining > 0 && isFoundingDiscountActive() ? 'founding' : 'standard';
  const arch = useBuilderStore((s) => s.arch);
  const metal = useBuilderStore((s) => s.metal);
  const goldKarat = useBuilderStore((s) => s.goldKarat);
  const silverFinish = useBuilderStore((s) => s.silverFinish);
  const cuts = useBuilderStore((s) => s.cuts);
  const teeth = useBuilderStore((s) => s.teeth);
  const estimate = useMemo(
    () =>
      calculateEstimate({
        arch,
        teeth,
        fulfillment: 'kit_mail',
        tier,
        appliedSpot,
        metal,
        karat: goldKarat,
        finish: metal === 'silver' ? silverFinish : null,
        hasCuts: cuts.length > 0,
        preciousSpecs,
      }),
    [arch, teeth, tier, appliedSpot, metal, goldKarat, silverFinish, cuts, preciousSpecs],
  );
  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.95fr)]">
      <DesignA11ySummary
        estimateTotalCents={estimate.totalCents}
        quoteOnly={estimate.quoteOnly}
      />
      {/* Visual column: 2D chart + 3D */}
      <div className="min-w-0 space-y-4">
        <h1 className="font-display text-2xl font-bold text-silver-bright">Build yours</h1>

        {/* Mobile: 2D first. Desktop: chart beside / above 3D in a split. */}
        <div className="flex flex-col gap-4 lg:gap-3">
          <div className="rounded-lg border border-border/50 bg-bg-elevated/40 px-2 py-4 sm:px-4 sm:py-5">
            <p className="mb-3 px-1 text-xs tracking-wide text-steel uppercase">
              Tooth chart
            </p>
            <ToothChart2D />
          </div>

          {!webglFailed ? (
            <div className="relative min-h-[280px] overflow-hidden bg-transparent sm:min-h-[320px] lg:aspect-[5/4] lg:min-h-0">
              <GrillCanvas
                onFallback={onFallback}
                mode="builder"
                className="h-full min-h-[280px] w-full sm:min-h-[320px]"
                showViewControls
              />
            </div>
          ) : (
            <p className="rounded-md border border-border px-4 py-6 text-center text-sm text-steel">
              3D preview unavailable. Use the tooth chart above.
            </p>
          )}
        </div>
      </div>

      <div className="min-w-0 space-y-6">
        <BuilderControls tier={tier} appliedSpot={appliedSpot} preciousSpecs={preciousSpecs} />
        <SaveDesignPanel siteMode={siteMode} />
        <p className="text-sm text-text-muted">
          Meeting us in <span className="text-silver">{siteConfig.location}</span>? You still take
          your own impression. We can coach you by voice, but you place the tray. We do not place
          or hold it. Choose that at checkout.{' '}
          <Link href="/kit" className="text-silver underline-offset-2 hover:underline">
            Kit
          </Link>
          .{' '}
          <Link href="/disclaimer" className="text-silver underline-offset-2 hover:underline">
            Disclaimer &amp; Care
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
