/**
 * Impression tray size choice on the order-link kit shipping form.
 * Buy URLs stay in kit-sources.config — this file is labels + measurement guide.
 */
export const trayConfig = {
  /** Default selection on the customer form. */
  defaultSize: 'large' as const,
  /**
   * When set (mm), show a measurement tip on the order link.
   * null = hide the guide until you have a real number.
   */
  trayMediumMaxMm: null as number | null,
  labels: {
    large: 'Large (default)',
    medium: 'Medium (smaller mouth)',
    unsure: 'Not sure (we send Large)',
  },
  helperText: 'Not sure? Choose Not sure or Large. A slightly big tray still works.',
} as const;

export type TraySizeChoice = 'large' | 'medium';

export function traySizeChoiceLabel(size: TraySizeChoice | undefined): string {
  if (size === 'medium') return trayConfig.labels.medium;
  if (size === 'large') return trayConfig.labels.large;
  return 'not set';
}

/** Measurement guide copy, or null while trayMediumMaxMm is unset. */
export function trayMeasurementGuide(
  maxMm: number | null = trayConfig.trayMediumMaxMm,
): string | null {
  if (maxMm == null || !Number.isFinite(maxMm) || maxMm <= 0) return null;
  return `Measure across your upper back teeth with a ruler or a strip of paper. If it's under ${maxMm} mm, choose Medium.`;
}
