import { describe, expect, it } from 'vitest';
import {
  orderNeedsShippingAddress,
  parseShippingAddressJson,
  resolveTrayChoice,
} from './shipping-address';

describe('shipping address helpers', () => {
  it('treats checkout JSON null as a missing mail-kit address', () => {
    expect(parseShippingAddressJson('null')).toBeNull();
    expect(orderNeedsShippingAddress('kit_mail', 'null')).toBe(true);
    expect(orderNeedsShippingAddress('kit_mail', '')).toBe(true);
    expect(orderNeedsShippingAddress('dentist_scan', '')).toBe(false);
  });

  it('does not flag a saved street address', () => {
    const raw = JSON.stringify({
      line1: '1 Main',
      city: 'Yonkers',
      state: 'NY',
      postal_code: '10701',
      country: 'US',
      tray_size: 'large',
    });
    expect(orderNeedsShippingAddress('kit_mail', raw)).toBe(false);
  });

  it('maps Not sure to Large', () => {
    expect(resolveTrayChoice('unsure')).toBe('large');
    expect(resolveTrayChoice('medium')).toBe('medium');
    expect(resolveTrayChoice('large')).toBe('large');
  });
});
