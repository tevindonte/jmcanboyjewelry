import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  trayConfig,
  trayMeasurementGuide,
  traySizeChoiceLabel,
} from './tray.config';

/** Mirrors the order-link shippingAddress tray_size rule. */
const traySizeSchema = z.enum(['large', 'medium']);
const shippingWithTraySchema = z.object({
  line1: z.string().min(1),
  city: z.string().min(1),
  state: z.string().min(2),
  postal_code: z.string().min(3),
  country: z.string().length(2).default('US'),
  tray_size: traySizeSchema,
});

describe('tray size choice', () => {
  it('defaults to Large', () => {
    expect(trayConfig.defaultSize).toBe('large');
    expect(traySizeChoiceLabel('large')).toBe('Large (default)');
    expect(traySizeChoiceLabel('medium')).toBe('Medium (smaller mouth)');
    expect(trayConfig.labels.unsure).toMatch(/Not sure/);
  });

  it('requires tray_size on kit shipping address', () => {
    const missing = shippingWithTraySchema.safeParse({
      line1: '1 Main',
      city: 'Yonkers',
      state: 'NY',
      postal_code: '10701',
      country: 'US',
    });
    expect(missing.success).toBe(false);

    const ok = shippingWithTraySchema.safeParse({
      line1: '1 Main',
      city: 'Yonkers',
      state: 'NY',
      postal_code: '10701',
      country: 'US',
      tray_size: 'large',
    });
    expect(ok.success).toBe(true);
    expect(ok.data?.tray_size).toBe('large');
  });

  it('hides measurement guide while trayMediumMaxMm is null', () => {
    expect(trayConfig.trayMediumMaxMm).toBeNull();
    expect(trayMeasurementGuide()).toBeNull();
    expect(trayMeasurementGuide(null)).toBeNull();
  });

  it('shows measurement guide when max mm is set', () => {
    const guide = trayMeasurementGuide(52);
    expect(guide).toContain('52 mm');
    expect(guide).toContain('choose Medium');
    expect(guide).toMatch(/upper back teeth/i);
  });
});
