import { describe, expect, it } from 'vitest';
import { shippingReminderSkipReason } from './shipping-reminder';

const paidKit = {
  fulfillment: 'kit_mail',
  status: 'deposit_paid',
  shippingAddressJson: 'null',
  createdAt: '2026-12-20T00:00:00.000Z',
  now: Date.parse('2026-12-22T00:00:00.000Z'),
};

describe('shipping reminder skip rules', () => {
  it('sends only for a paid mail-kit order still missing an address after 24h', () => {
    expect(shippingReminderSkipReason(paidKit)).toBeNull();
  });

  it('skips when checkout, the customer, or admin saved an address', () => {
    expect(
      shippingReminderSkipReason({
        ...paidKit,
        shippingAddressJson: JSON.stringify({
          line1: '1 Main St',
          city: 'Yonkers',
          state: 'NY',
          postal_code: '10701',
          country: 'US',
        }),
      }),
    ).toBe('has_address');
  });

  it('skips when an address was saved even if the JSON is still empty', () => {
    expect(
      shippingReminderSkipReason({
        ...paidKit,
        events: [{ type: 'shipping_address', note: 'Admin saved kit shipping address' }],
      }),
    ).toBe('address_saved');
  });

  it('skips when the customer already replied', () => {
    expect(
      shippingReminderSkipReason({
        ...paidKit,
        events: [{ type: 'shipping_reminder_skip', note: 'Customer already replied' }],
      }),
    ).toBe('customer_replied');
  });

  it('skips orders younger than 24 hours', () => {
    expect(
      shippingReminderSkipReason({
        ...paidKit,
        createdAt: '2026-12-21T12:00:00.000Z',
      }),
    ).toBe('too_soon');
  });
});
