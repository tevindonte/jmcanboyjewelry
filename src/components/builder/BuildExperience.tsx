'use client';

import { useState } from 'react';
import { BuilderShell } from '@/components/builder/BuilderShell';
import { QuickOrderFlow } from '@/components/builder/QuickOrderFlow';
import type { PreciousSpecs } from '@/lib/pricing';
import { isFoundingDiscountActive } from '@/lib/pricing.config';
import { siteConfig, type SiteMode } from '@/lib/site.config';

type Props = {
  siteMode: SiteMode;
  foundingRemaining: number;
  foundingTotal: number;
  appliedSpot: number;
  preciousSpecs?: PreciousSpecs;
  deepLink?: {
    preset?: string | null;
    style?: string | null;
    metal?: string | null;
  };
};

export function BuildExperience({
  siteMode,
  foundingRemaining,
  foundingTotal,
  appliedSpot,
  preciousSpecs,
  deepLink,
}: Props) {
  const [mode, setMode] = useState<'quick' | 'builder'>('quick');
  const tier =
    foundingRemaining > 0 && isFoundingDiscountActive() ? 'founding' : 'standard';

  return (
    <div>
      {mode === 'quick' ? (
        <QuickOrderFlow
          siteMode={siteMode}
          tier={tier}
          appliedSpot={appliedSpot}
          preciousSpecs={preciousSpecs}
          deepLink={deepLink}
          onCustomize={() => setMode('builder')}
        />
      ) : (
        <div>
          <div className="mx-auto max-w-6xl px-4 pt-6">
            <button
              type="button"
              onClick={() => {
                window.dispatchEvent(new Event('jmcanboy:quick-order-back'));
                setMode('quick');
              }}
              className="min-h-11 text-sm text-steel underline-offset-2 hover:text-silver hover:underline"
            >
              ← Back to quick order
            </button>
          </div>
          <BuilderShell
            siteMode={siteMode}
            foundingRemaining={foundingRemaining}
            foundingTotal={foundingTotal}
            appliedSpot={appliedSpot}
            preciousSpecs={preciousSpecs}
          />
        </div>
      )}

      <p className="mx-auto max-w-lg px-4 pb-12 pt-4 text-center text-sm text-text-muted sm:max-w-xl">
        Not sure?{' '}
        <a
          href={siteConfig.socials.tiktok}
          target="_blank"
          rel="noopener noreferrer"
          className="text-silver underline underline-offset-2 hover:text-silver-bright"
        >
          Message me on TikTok
          <span className="sr-only"> (opens in a new window)</span>
        </a>
      </p>
    </div>
  );
}
