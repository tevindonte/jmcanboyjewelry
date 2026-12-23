/**
 * Client-safe kit shipping helpers.
 * Keep this file free of Appwrite, Node builtins, and admin notify.
 */
import { traySizeChoiceLabel } from '@/lib/tray.config';

export type ShippingAddress = {
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  tray_size?: 'large' | 'medium';
};

export function parseShippingAddressJson(raw: unknown): ShippingAddress | null {
  if (raw == null || raw === '') return null;
  try {
    const o =
      typeof raw === 'string'
        ? (JSON.parse(raw) as Record<string, unknown>)
        : (raw as Record<string, unknown>);
    if (typeof o.line1 !== 'string' || !o.line1.trim()) return null;
    const tray =
      o.tray_size === 'large' || o.tray_size === 'medium' ? o.tray_size : undefined;
    return {
      line1: String(o.line1),
      line2: typeof o.line2 === 'string' ? o.line2 : undefined,
      city: String(o.city ?? ''),
      state: String(o.state ?? ''),
      postal_code: String(o.postal_code ?? ''),
      country: String(o.country ?? 'US'),
      tray_size: tray,
    };
  } catch {
    return null;
  }
}

export function traySizeLabel(size: 'large' | 'medium' | undefined): string {
  return traySizeChoiceLabel(size);
}

export type TrayChoice = 'large' | 'medium' | 'unsure';

/** "Not sure" ships as Large. */
export function resolveTrayChoice(choice: TrayChoice | undefined): 'large' | 'medium' {
  return choice === 'medium' ? 'medium' : 'large';
}

export function orderNeedsShippingAddress(
  fulfillment: unknown,
  shippingAddressJson: unknown,
): boolean {
  return fulfillment === 'kit_mail' && parseShippingAddressJson(shippingAddressJson) == null;
}
