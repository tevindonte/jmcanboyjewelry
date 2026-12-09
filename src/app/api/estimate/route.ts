import { NextResponse } from 'next/server';
import { z } from 'zod';
import { calculateServerEstimate } from '@/lib/foundry-rates';
import { pricing, type MetalId } from '@/lib/pricing.config';
import { getClientIp, rateLimit } from '@/lib/rate-limit';
import { teethMapSchema } from '@/lib/validations';

/**
 * Public price. Response body is ONLY { low, high }.
 * For a checkout price, low and high are the same number.
 * Never includes cost breakdown, labor, margin, casting rates, or spot.
 */
const estimateBodySchema = z.object({
  metal: z.enum([
    'gold',
    'gold10k',
    'gold14k',
    'gold18k',
    'gold22k',
    'platinum',
    'plating',
    'silver',
  ]),
  teeth: teethMapSchema,
  /** Used when metal is generic "gold". Default 10k. */
  goldKarat: z
    .union([z.literal(10), z.literal(14), z.literal(18), z.literal(22)])
    .optional()
    .default(10),
  /** Optional single style hint — ignored; volume comes from teeth map. */
  style: z.enum(['plain', 'window', 'deepcut']).optional(),
});

function metalAndKarat(metal: string, goldKarat: 10 | 14 | 18 | 22): {
  metal: MetalId;
  karat: 10 | 14 | 18 | 22;
} {
  if (metal === 'gold14k') return { metal: 'gold', karat: 14 };
  if (metal === 'gold18k') return { metal: 'gold', karat: 18 };
  if (metal === 'gold22k') return { metal: 'gold', karat: 22 };
  if (metal === 'gold10k') return { metal: 'gold', karat: 10 };
  if (metal === 'gold') return { metal: 'gold', karat: goldKarat };
  if (metal === 'platinum') return { metal: 'platinum', karat: 10 };
  if (metal === 'plating') return { metal: 'plating', karat: 10 };
  return { metal: 'silver', karat: 10 };
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = rateLimit(`estimate:${ip}`, { limit: 60, windowMs: 60_000 });
  if (!rl.ok) {
    return NextResponse.json({ low: null, high: null }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  const parsed = estimateBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ low: null, high: null }, { status: 400 });
  }

  const choice = metalAndKarat(parsed.data.metal, parsed.data.goldKarat);
  const estimate = await calculateServerEstimate({
    arch: 'both',
    teeth: parsed.data.teeth,
    fulfillment: 'dentist_scan',
    tier: 'standard',
    appliedSpot: pricing.metal.spotReference,
    metal: choice.metal,
    karat: choice.karat,
  });

  if (!estimate.priced || estimate.totalCents == null || estimate.totalCents <= 0) {
    return NextResponse.json({ low: null, high: null });
  }

  const usd = estimate.totalCents / 100;
  return NextResponse.json({ low: usd, high: usd });
}
