import { NextResponse } from 'next/server';
import { depositCheckoutSchema } from '@/lib/validations';
import { calculateEstimate, type TeethMap } from '@/lib/pricing';
import { getSettings, resolvePublicTier } from '@/lib/settings';
import { getStripe } from '@/lib/stripe';
import { generateAccessToken } from '@/lib/referral';
import { siteConfig } from '@/lib/site.config';
import { getClientIp, rateLimit } from '@/lib/rate-limit';
import { normalizeMetalId, isQuoteOnlyMetal, type ArchChoice } from '@/lib/pricing.config';
import { createDoc, getDoc, updateDoc, listDocs, col, Query } from '@/lib/db';
import { parseCustomJson } from '@/lib/custom-request';
import { alertPublicRateLimit } from '@/lib/security-alerts';
import {
  expiredPendingOrders,
  planDepositOrder,
  type DepositOrderLike,
} from '@/lib/deposit-order-guard';

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = rateLimit(`deposit:${ip}`, { limit: 10, windowMs: 60_000 });
  if (!rl.ok) {
    void alertPublicRateLimit('deposit');
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  const settings = await getSettings();
  if (settings.site_mode === 'closed') {
    return NextResponse.json(
      { error: 'Orders are closed right now. Email us to request a slot.' },
      { status: 400 },
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = depositCheckoutSchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path?.join('.') ?? '';
    let error = 'Check the form and try again.';
    if (path.includes('email')) error = 'Enter a valid email for your receipt and order link.';
    else if (path.includes('name')) error = 'Enter your name so we can email your order link.';
    else if (path.includes('designId')) error = 'Design missing. Go back to the builder and save again.';
    else if (path.includes('fulfillment'))
      error = 'Choose how we get your fit (mailed kit, in person, or dentist scan).';
    else if (path.includes('termsAccepted'))
      error = 'Accept the Disclaimer & Care page and Terms to continue.';
    else if (path.includes('shippingAddress')) error = 'Shipping is collected after payment on your order link.';
    else if (issue?.message) error = issue.message;
    return NextResponse.json({ error }, { status: 400 });
  }
  if (parsed.data.honeypot) {
    return NextResponse.json({ ok: true });
  }

  const tier = await resolvePublicTier();
  if (tier === 'founding' && !parsed.data.mediaConsent) {
    return NextResponse.json(
      {
        error:
          'This discount requires consent to film/post your impression, fit, and results.',
      },
      { status: 400 },
    );
  }

  const design = await getDoc(col.designs, parsed.data.designId);
  if (!design) {
    return NextResponse.json({ error: 'Design not found' }, { status: 404 });
  }

  const checkoutEmail = parsed.data.email.toLowerCase();
  const designEmail = String(design.email || '').toLowerCase();
  // Match when the design already has an email. Legacy / email-less designs
  // may proceed; we backfill the checkout email onto the design.
  if (designEmail && designEmail !== checkoutEmail) {
    return NextResponse.json(
      {
        error:
          'Use the same email you saved this design with. Check your save confirmation email.',
      },
      { status: 403 },
    );
  }

  const { documents: existingOrders } = await listDocs(col.orders, [
    Query.equal('design_id', design.$id),
    Query.limit(50),
  ]);
  const plan = planDepositOrder(existingOrders as DepositOrderLike[], checkoutEmail);
  if (plan.action === 'block') {
    return NextResponse.json(
      {
        error:
          'An order already exists for this design. Open your order link from email, or contact us.',
      },
      { status: 409 },
    );
  }

  const metal = normalizeMetalId(design.metal);
  const custom = parseCustomJson(design.custom_json);
  if (custom?.enabled || custom?.somethingElse) {
    return NextResponse.json(
      {
        error:
          'Custom requests are quote-only and cannot check out online. We will email a price.',
      },
      { status: 400 },
    );
  }
  if (custom?.stones) {
    return NextResponse.json(
      {
        error:
          'Stones are upon request and cannot check out online. We will email a price.',
      },
      { status: 400 },
    );
  }
  if (custom?.cuts && custom.cuts.length > 0) {
    return NextResponse.json(
      {
        error:
          'Cuts & textures are upon request and cannot check out online. We will email a price.',
      },
      { status: 400 },
    );
  }
  if (custom?.finish && custom.finish !== 'polished') {
    return NextResponse.json(
      {
        error:
          'This finish is upon request and cannot check out online. We will email a price.',
      },
      { status: 400 },
    );
  }
  if (isQuoteOnlyMetal(metal)) {
    return NextResponse.json(
      {
        error:
          'This metal is quoted per order and cannot check out online. Save your design and we will email a price.',
      },
      { status: 400 },
    );
  }

  const teeth = JSON.parse(String(design.teeth_json ?? '{}')) as TeethMap;
  const estimate = calculateEstimate({
    arch: design.arch as ArchChoice,
    teeth,
    fulfillment: parsed.data.fulfillment,
    tier,
    appliedSpot: settings.applied_spot,
    metal,
  });

  if (estimate.selectedToothCount === 0) {
    return NextResponse.json(
      { error: 'Pick at least one tooth to continue. Go back to the builder.' },
      { status: 400 },
    );
  }

  if (!estimate.priced || estimate.depositCents == null || estimate.totalCents == null) {
    return NextResponse.json(
      {
        error: 'Pricing is not available for this design yet. Email us for a quote.',
      },
      { status: 400 },
    );
  }

  try {
    // Auto-cancel expired abandoned checkouts so they never stick around.
    for (const expired of expiredPendingOrders(existingOrders as DepositOrderLike[])) {
      await updateDoc(col.orders, expired.$id, { status: 'cancelled' });
      await createDoc(col.orderEvents, {
        order_id: expired.$id,
        type: 'checkout_expired',
        note: 'Auto-cancelled pending_deposit past Stripe session TTL',
      });
    }

    if (!designEmail) {
      await updateDoc(col.designs, design.$id, { email: checkoutEmail });
    }

    const orderFields = {
      email: checkoutEmail,
      name: parsed.data.name,
      phone: parsed.data.phone ?? '',
      fulfillment: parsed.data.fulfillment,
      status: 'pending_deposit' as const,
      tier,
      metal,
      media_consent_at:
        tier === 'founding' && parsed.data.mediaConsent
          ? new Date().toISOString()
          : '',
      total_cents: estimate.totalCents,
      deposit_cents: estimate.depositCents,
      balance_cents: estimate.balanceCents ?? 0,
      price_snapshot_json: JSON.stringify(estimate.priceSnapshot),
      terms_version: siteConfig.termsVersion,
      terms_accepted_at: new Date().toISOString(),
      terms_accepted_ip: ip,
      shipping_address_json:
        parsed.data.fulfillment === 'kit_mail'
          ? JSON.stringify(parsed.data.shippingAddress ?? null)
          : '',
    };

    let orderId: string;
    let accessToken: string;
    let eventNote: string;

    if (plan.action === 'reuse') {
      orderId = plan.order.$id;
      accessToken = String(plan.order.access_token || '');
      if (!accessToken) {
        accessToken = generateAccessToken();
        await updateDoc(col.orders, orderId, {
          ...orderFields,
          access_token: accessToken,
          stripe_deposit_session_id: '',
        });
      } else {
        await updateDoc(col.orders, orderId, {
          ...orderFields,
          stripe_deposit_session_id: '',
        });
      }
      eventNote = `Deposit checkout retry · tier=${tier}`;
    } else {
      accessToken = generateAccessToken();
      const order = await createDoc(col.orders, {
        access_token: accessToken,
        design_id: design.$id,
        ...orderFields,
        price_override_cents: 0,
        stripe_deposit_session_id: '',
        stripe_balance_session_id: '',
        tracking_number: '',
        scan_file_id: '',
        scan_filename: '',
        scan_size_bytes: 0,
        scan_uploaded_at: '',
        scan_status: '',
      });
      orderId = order.$id;
      eventNote = `Deposit checkout · tier=${tier}`;
    }

    await createDoc(col.orderEvents, {
      order_id: orderId,
      type: 'checkout_started',
      note: eventNote,
    });

    const base = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
    const stripe = getStripe();

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      allowed_payment_method_types: ['card', 'cashapp'],
      customer_email: checkoutEmail,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: 'usd',
            unit_amount: estimate.depositCents,
            product_data: {
              name: 'JMCANBOY Jewelry deposit',
              description: 'Deposit for custom sterling grill',
            },
          },
        },
      ],
      metadata: { order_id: orderId, type: 'deposit' },
      success_url: `${base}/order/${accessToken}?paid=1`,
      cancel_url: `${base}/build?cancelled=1`,
    });

    await updateDoc(col.orders, orderId, {
      stripe_deposit_session_id: session.id,
    });

    return NextResponse.json({ url: session.url, orderId });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Could not create order' }, { status: 500 });
  }
}
