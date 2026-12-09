import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import {
  foundryRatesSaveSchema,
  foundryRatesStale,
  getFoundryRates,
  saveFoundryRates,
  type FoundryRates,
} from '@/lib/foundry-rates';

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
  const parsed = foundryRatesSaveSchema.safeParse(body);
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
