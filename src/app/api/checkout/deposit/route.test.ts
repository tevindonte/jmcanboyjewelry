import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getSettings: vi.fn(),
  resolvePublicTier: vi.fn(),
  getDoc: vi.fn(),
  createDoc: vi.fn(),
  updateDoc: vi.fn(),
  listDocs: vi.fn(),
  rateLimit: vi.fn(() => ({ ok: true })),
  getClientIp: vi.fn(() => '127.0.0.1'),
  generateAccessToken: vi.fn(() => 'access_test_token'),
  sessionsCreate: vi.fn(),
  alertPublicRateLimit: vi.fn(),
}));

vi.mock('@/lib/settings', () => ({
  getSettings: mocks.getSettings,
  resolvePublicTier: mocks.resolvePublicTier,
}));

vi.mock('@/lib/db', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/db')>();
  return {
    ...actual,
    getDoc: mocks.getDoc,
    createDoc: mocks.createDoc,
    updateDoc: mocks.updateDoc,
    listDocs: mocks.listDocs,
    col: {
      designs: 'designs',
      orders: 'orders',
      orderEvents: 'order_events',
    },
  };
});

vi.mock('@/lib/rate-limit', () => ({
  rateLimit: mocks.rateLimit,
  getClientIp: mocks.getClientIp,
}));

vi.mock('@/lib/security-alerts', () => ({
  alertPublicRateLimit: mocks.alertPublicRateLimit,
}));

vi.mock('@/lib/referral', () => ({
  generateAccessToken: mocks.generateAccessToken,
}));

vi.mock('@/lib/stripe', () => ({
  getStripe: () => ({
    checkout: { sessions: { create: mocks.sessionsCreate } },
  }),
}));

import { POST } from './route';
import { calculateEstimate, type TeethMap } from '@/lib/pricing';
import { pricing } from '@/lib/pricing.config';

const top6Plain: TeethMap = {
  U2: 'plain',
  U3: 'plain',
  U4: 'plain',
  U5: 'plain',
  U6: 'plain',
  U7: 'plain',
};

describe('POST /api/checkout/deposit', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.rateLimit.mockReturnValue({ ok: true });
    mocks.getSettings.mockResolvedValue({
      site_mode: 'preorder',
      site_public: true,
      founding_slots_total: 5,
      applied_spot: pricing.metal.spotReference,
    });
    mocks.resolvePublicTier.mockResolvedValue('standard');
    mocks.getDoc.mockResolvedValue({
      $id: '6ac9671d00283e8a9dfe',
      arch: 'top',
      teeth_json: JSON.stringify(top6Plain),
      metal: 'silver',
      email: 'buyer@example.com',
    });
    mocks.listDocs.mockResolvedValue({ documents: [], total: 0 });
    mocks.createDoc.mockImplementation(async (_c: string, data: Record<string, unknown>) => ({
      $id: 'ord_created_1',
      ...data,
    }));
    mocks.updateDoc.mockResolvedValue({ $id: 'ord_created_1' });
    mocks.sessionsCreate.mockResolvedValue({
      id: 'cs_test_mock',
      url: 'https://checkout.stripe.com/test',
    });
  });

  it('charges Stripe deposit equal to the price snapshot for dentist_scan (no kit fee)', async () => {
    const estimate = calculateEstimate({
      arch: 'top',
      teeth: top6Plain,
      fulfillment: 'dentist_scan',
      tier: 'standard',
      appliedSpot: pricing.metal.spotReference,
      metal: 'silver',
    });

    const res = await POST(
      new Request('http://localhost/api/checkout/deposit', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          designId: '6ac9671d00283e8a9dfe',
          name: 'Test Buyer',
          email: 'buyer@example.com',
          fulfillment: 'dentist_scan',
          termsAccepted: true,
        }),
      }),
    );

    expect(res.status).toBe(200);
    expect(mocks.sessionsCreate).toHaveBeenCalledTimes(1);
    const arg = mocks.sessionsCreate.mock.calls[0][0];
    expect(arg.line_items[0].price_data.unit_amount).toBe(estimate.depositCents);
    expect(estimate.kitFeeCents).toBe(0);
    expect(arg.metadata).toEqual({
      order_id: 'ord_created_1',
      type: 'deposit',
    });
  });

  it('rejects mail-kit checkout without a shipping address', async () => {
    const res = await POST(
      new Request('http://localhost/api/checkout/deposit', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          designId: '6ac9671d00283e8a9dfe',
          name: 'Test Buyer',
          email: 'buyer@example.com',
          fulfillment: 'kit_mail',
          termsAccepted: true,
          shippingAddress: null,
        }),
      }),
    );
    expect(res.status).toBe(400);
    expect(mocks.sessionsCreate).not.toHaveBeenCalled();
    expect(mocks.createDoc).not.toHaveBeenCalled();
  });

  it('stores a mail-kit address and maps Not sure to Large', async () => {
    const res = await POST(
      new Request('http://localhost/api/checkout/deposit', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          designId: '6ac9671d00283e8a9dfe',
          name: 'Test Buyer',
          email: 'buyer@example.com',
          fulfillment: 'kit_mail',
          termsAccepted: true,
          shippingAddress: {
            line1: '1 Main St',
            city: 'Yonkers',
            state: 'NY',
            postal_code: '10701',
            country: 'US',
            tray_size: 'unsure',
          },
        }),
      }),
    );
    expect(res.status).toBe(200);
    expect(mocks.createDoc).toHaveBeenCalledWith(
      'orders',
      expect.objectContaining({
        shipping_address_json: JSON.stringify({
          line1: '1 Main St',
          city: 'Yonkers',
          state: 'NY',
          postal_code: '10701',
          country: 'US',
          tray_size: 'large',
        }),
      }),
    );
  });

  it('does not call Stripe when site is closed', async () => {
    mocks.getSettings.mockResolvedValue({
      site_mode: 'closed',
      site_public: false,
      founding_slots_total: 5,
      applied_spot: pricing.metal.spotReference,
    });
    const res = await POST(
      new Request('http://localhost/api/checkout/deposit', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          designId: '6ac9671d00283e8a9dfe',
          name: 'Test Buyer',
          email: 'buyer@example.com',
          fulfillment: 'kit_mail',
          termsAccepted: true,
        }),
      }),
    );
    expect(res.status).toBe(400);
    expect(mocks.sessionsCreate).not.toHaveBeenCalled();
    expect(mocks.createDoc).not.toHaveBeenCalled();
  });

  it('rejects when checkout email does not match design.email', async () => {
    const res = await POST(
      new Request('http://localhost/api/checkout/deposit', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          designId: '6ac9671d00283e8a9dfe',
          name: 'Other',
          email: 'other@example.com',
          fulfillment: 'dentist_scan',
          termsAccepted: true,
        }),
      }),
    );
    expect(res.status).toBe(403);
    expect(mocks.sessionsCreate).not.toHaveBeenCalled();
  });

  it('rejects when a paid order already exists for the design', async () => {
    mocks.listDocs.mockResolvedValue({
      documents: [{ $id: 'ord_existing', status: 'deposit_paid' }],
      total: 1,
    });
    const res = await POST(
      new Request('http://localhost/api/checkout/deposit', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          designId: '6ac9671d00283e8a9dfe',
          name: 'Test Buyer',
          email: 'buyer@example.com',
          fulfillment: 'dentist_scan',
          termsAccepted: true,
        }),
      }),
    );
    expect(res.status).toBe(409);
    expect(mocks.sessionsCreate).not.toHaveBeenCalled();
  });

  it('allows checkout when prior orders are only cancelled/refunded', async () => {
    mocks.listDocs.mockResolvedValue({
      documents: [
        { $id: 'ord_old', status: 'cancelled' },
        { $id: 'ord_ref', status: 'refunded' },
      ],
      total: 2,
    });
    const res = await POST(
      new Request('http://localhost/api/checkout/deposit', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          designId: '6ac9671d00283e8a9dfe',
          name: 'Test Buyer',
          email: 'Buyer@Example.com',
          fulfillment: 'dentist_scan',
          termsAccepted: true,
        }),
      }),
    );
    expect(res.status).toBe(200);
    expect(mocks.sessionsCreate).toHaveBeenCalled();
  });

  it('reuses a fresh pending_deposit instead of blocking abandoned Stripe retry', async () => {
    mocks.listDocs.mockResolvedValue({
      documents: [
        {
          $id: 'ord_pending',
          status: 'pending_deposit',
          email: 'buyer@example.com',
          access_token: 'existing_token',
          $createdAt: new Date().toISOString(),
        },
      ],
      total: 1,
    });
    const res = await POST(
      new Request('http://localhost/api/checkout/deposit', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          designId: '6ac9671d00283e8a9dfe',
          name: 'Test Buyer',
          email: 'buyer@example.com',
          fulfillment: 'dentist_scan',
          termsAccepted: true,
        }),
      }),
    );
    expect(res.status).toBe(200);
    expect(mocks.createDoc).not.toHaveBeenCalledWith(
      'orders',
      expect.anything(),
    );
    expect(mocks.sessionsCreate).toHaveBeenCalledTimes(1);
    const arg = mocks.sessionsCreate.mock.calls[0][0];
    expect(arg.metadata).toEqual({ order_id: 'ord_pending', type: 'deposit' });
    expect(arg.success_url).toContain('/order/existing_token');
  });

  it('auto-cancels expired pending_deposit and creates a new order', async () => {
    const stale = new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString();
    mocks.listDocs.mockResolvedValue({
      documents: [
        {
          $id: 'ord_stale',
          status: 'pending_deposit',
          email: 'buyer@example.com',
          access_token: 'old_tok',
          $createdAt: stale,
        },
      ],
      total: 1,
    });
    const res = await POST(
      new Request('http://localhost/api/checkout/deposit', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          designId: '6ac9671d00283e8a9dfe',
          name: 'Test Buyer',
          email: 'buyer@example.com',
          fulfillment: 'dentist_scan',
          termsAccepted: true,
        }),
      }),
    );
    expect(res.status).toBe(200);
    expect(mocks.updateDoc).toHaveBeenCalledWith('orders', 'ord_stale', {
      status: 'cancelled',
    });
    expect(mocks.createDoc).toHaveBeenCalledWith(
      'orders',
      expect.objectContaining({ status: 'pending_deposit' }),
    );
    expect(mocks.sessionsCreate).toHaveBeenCalled();
  });

  it('allows checkout and backfills email when the design has none', async () => {
    mocks.getDoc.mockResolvedValue({
      $id: '6ac9671d00283e8a9dfe',
      arch: 'top',
      teeth_json: JSON.stringify(top6Plain),
      metal: 'silver',
      email: '',
    });
    const res = await POST(
      new Request('http://localhost/api/checkout/deposit', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          designId: '6ac9671d00283e8a9dfe',
          name: 'Legacy Buyer',
          email: 'legacy@example.com',
          fulfillment: 'dentist_scan',
          termsAccepted: true,
        }),
      }),
    );
    expect(res.status).toBe(200);
    expect(mocks.updateDoc).toHaveBeenCalledWith(
      'designs',
      '6ac9671d00283e8a9dfe',
      { email: 'legacy@example.com' },
    );
    expect(mocks.sessionsCreate).toHaveBeenCalled();
  });
});

