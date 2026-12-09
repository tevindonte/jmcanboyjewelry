import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/auth';
import {
  FOUNDRY_METAL_IDS,
  foundryRatesStale,
  getFoundryRates,
  saveFoundryRates,
  type FoundryRates,
} from '@/lib/foundry-rates';

const metalSchema = z.object({
  id: z.enum(FOUNDRY_METAL_IDS),
  perCm3: z.number().positive(),
  base: z.number().min(0),
  multiplier: z.number().positive(),
});

const bodySchema = z.object({
  metals: z.array(metalSchema).length(FOUNDRY_METAL_IDS.length),
  lastCheckedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  note: z.string().max(2000),
});

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: 401 });
  const rates = await getFoundryRates();
  return NextResponse.json({
    rates,
    stale: foundryRatesStale(rates.lastCheckedAt),
  });
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: 401 });
  const body = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid rates' }, { status: 400 });
  }
  const current = await getFoundryRates();
  const next: FoundryRates = {
    ...current,
    metals: parsed.data.metals,
    lastCheckedAt: parsed.data.lastCheckedAt,
    note: parsed.data.note,
  };
  const saved = await saveFoundryRates(next);
  return NextResponse.json({
    rates: saved.rates,
    stale: foundryRatesStale(saved.rates.lastCheckedAt),
    spotUpdated: saved.spotUpdated,
  });
}
