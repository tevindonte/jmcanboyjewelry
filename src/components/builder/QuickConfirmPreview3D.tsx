'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useState } from 'react';

const GrillCanvas = dynamic(
  () => import('@/components/builder/GrillCanvas').then((m) => m.GrillCanvas),
  {
    ssr: false,
    loading: () => (
      <StaticPreviewPlaceholder label="Loading 3D preview…" />
    ),
  },
);

function StaticPreviewPlaceholder({ label }: { label: string }) {
  return (
    <div
      className="relative flex min-h-[200px] items-center justify-center overflow-hidden rounded-md border border-border bg-bg-soft sm:min-h-[240px]"
      role="img"
      aria-label={label}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- static SVG placeholder */}
      <img
        src="/images/grill-preview-placeholder.svg"
        alt=""
        width={320}
        height={160}
        className="h-auto w-full max-w-sm opacity-90"
      />
      <span className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded bg-bg/80 px-2 py-1 text-xs text-steel">
        {label}
      </span>
    </div>
  );
}

function isLikelySlowDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string };
  };
  if (nav.connection?.saveData) return true;
  const et = nav.connection?.effectiveType;
  if (et === '2g' || et === 'slow-2g') return true;
  if (
    typeof nav.hardwareConcurrency === 'number' &&
    nav.hardwareConcurrency > 0 &&
    nav.hardwareConcurrency <= 2
  ) {
    return true;
  }
  return false;
}

/**
 * Lazy 3D for the Quick order confirm step only.
 * Parent must not mount this until step === 5 (see shouldMountQuickConfirmPreview).
 * GrillCanvas already disables auto-rotation when prefers-reduced-motion is set.
 */
export function QuickConfirmPreview3D() {
  const [webglFailed, setWebglFailed] = useState(false);
  const [use2dFallback, setUse2dFallback] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (isLikelySlowDevice()) {
      setUse2dFallback(true);
      return;
    }
    const id = window.requestAnimationFrame(() => setReady(true));
    return () => window.cancelAnimationFrame(id);
  }, []);

  const onFallback = useCallback(() => {
    setWebglFailed(true);
  }, []);

  const show3d = ready && !webglFailed && !use2dFallback;

  return (
    <div className="space-y-2">
      {show3d ? (
        <div className="relative min-h-[200px] overflow-hidden rounded-md border border-border sm:min-h-[240px]">
          <GrillCanvas
            onFallback={onFallback}
            mode="builder"
            interactive={false}
            showViewControls={false}
            className="h-full min-h-[200px] w-full sm:min-h-[240px]"
          />
        </div>
      ) : webglFailed || use2dFallback ? (
        <div className="space-y-2">
          <StaticPreviewPlaceholder
            label={
              use2dFallback && !webglFailed
                ? '2D chart below — simpler preview on this device'
                : '2D chart below — 3D unavailable'
            }
          />
          <p className="text-xs text-steel">
            {use2dFallback && !webglFailed
              ? 'Using the tooth chart for a lighter preview on this device.'
              : '3D preview unavailable. Confirm teeth on the chart below.'}
          </p>
        </div>
      ) : (
        <StaticPreviewPlaceholder label="Preparing 3D preview…" />
      )}
      <p className="text-xs text-steel">
        Style preview only. Fit comes from your mold.
      </p>
    </div>
  );
}
