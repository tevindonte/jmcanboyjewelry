import {
  parseCustomJson,
  type CustomRequestPayload,
} from '@/lib/custom-request';
import { safeHttpUrl } from '@/lib/safe-url';
import { normalizeMetalId } from '@/lib/pricing.config';
import type { TeethMap } from '@/lib/pricing';

/** Customer-safe custom fields — never includes finalQuote / costs / margins. */
export type PublicCustomPayload = {
  enabled: boolean;
  notes: string;
  referenceUrl: string;
  ballpark?: CustomRequestPayload['ballpark'];
  goldColor?: CustomRequestPayload['goldColor'];
  finish?: CustomRequestPayload['finish'];
  stones?: boolean;
  somethingElse?: boolean;
  cuts?: CustomRequestPayload['cuts'];
};

export function toPublicCustom(
  custom: CustomRequestPayload | null,
): PublicCustomPayload | null {
  if (!custom) return null;
  const referenceUrl = safeHttpUrl(custom.referenceUrl) ?? '';
  const out: PublicCustomPayload = {
    enabled: Boolean(custom.enabled),
    notes: custom.notes ?? '',
    referenceUrl,
  };
  if (custom.ballpark) out.ballpark = custom.ballpark;
  if (custom.goldColor) out.goldColor = custom.goldColor;
  if (custom.finish) out.finish = custom.finish;
  if (custom.stones) out.stones = true;
  if (custom.somethingElse) out.somethingElse = true;
  if (custom.cuts?.length) out.cuts = custom.cuts;
  return out;
}

export type PublicDesignResponse = {
  id: string;
  arch: unknown;
  metal: ReturnType<typeof normalizeMetalId>;
  teeth: TeethMap;
  estimate_cents: unknown;
  custom: PublicCustomPayload | null;
  created_at: unknown;
};

/** Whitelist for GET /api/designs/[id] — strips finalQuote and other admin fields. */
export function toPublicDesignResponse(
  data: Record<string, unknown> & { $id: string; $createdAt?: unknown },
): PublicDesignResponse {
  const teeth = JSON.parse(String(data.teeth_json ?? '{}')) as TeethMap;
  const custom = toPublicCustom(parseCustomJson(data.custom_json));
  return {
    id: data.$id,
    arch: data.arch,
    metal: normalizeMetalId(data.metal),
    teeth,
    estimate_cents: data.estimate_cents,
    custom,
    created_at: data.$createdAt,
  };
}
