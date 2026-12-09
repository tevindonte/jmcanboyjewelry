import {
  formatCutsList,
  parseCutTextureIds,
  type CutTextureId,
} from './cuts.config';
import type { BallparkMetalId, QuoteMetalId } from './quote.config';

export type BallparkSnapshot = {
  low: number;
  high: number;
  metal: BallparkMetalId;
  configVersion: string;
};

export type FinalQuoteInputs = {
  metal: QuoteMetalId;
  volumeCm3: number;
  teeth: number;
  spotPerTroyOz: number | null;
  targetMargin: number;
  foundryCastingUsd: number | null;
  formulaPrice: number;
  styleSummary: string;
};

export type FinalQuoteSnapshot = {
  priceUsd: number;
  notes: string;
  savedAt: string;
  inputs: FinalQuoteInputs;
};

export type GoldColor = 'yellow' | 'white' | 'rose';
export type SilverFinishId = 'polished' | 'black' | 'gold_plated';

export type CustomRequestPayload = {
  enabled: boolean;
  notes: string;
  referenceUrl: string;
  /** Optional TikTok handle or phone from quote request form. */
  contactHandle?: string;
  /** Ballpark shown to the customer when they saved (gold/platinum only). */
  ballpark?: BallparkSnapshot;
  /** Admin-saved final quote (price + inputs). */
  finalQuote?: FinalQuoteSnapshot;
  /** Gold karat when metal is gold. */
  goldKarat?: 10 | 14 | 18 | 22;
  /** Gold color when metal is gold. */
  goldColor?: GoldColor;
  /** Silver surface finish (polished / black / gold plated). */
  finish?: SilverFinishId;
  /** Stones requested (upon request — quote only). */
  stones?: boolean;
  /** Quick-order “Something else” path. */
  somethingElse?: boolean;
  /** Optional cuts & textures. Priced at +$5 a tooth, capped at $40. */
  cuts?: CutTextureId[];
};

function parseGoldKarat(value: unknown): 10 | 14 | 18 | 22 | undefined {
  if (value === 10 || value === 14 || value === 18 || value === 22) return value;
  return undefined;
}

function parseBallpark(raw: unknown): BallparkSnapshot | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const o = raw as Record<string, unknown>;
  const low = typeof o.low === 'number' ? o.low : null;
  const high = typeof o.high === 'number' ? o.high : null;
  const metal = o.metal;
  const configVersion = typeof o.configVersion === 'string' ? o.configVersion : '';
  if (
    low == null ||
    high == null ||
    !(metal === 'gold10k' || metal === 'gold14k' || metal === 'platinum') ||
    !configVersion
  ) {
    return undefined;
  }
  return { low, high, metal, configVersion };
}

function isQuoteMetalId(v: unknown): v is QuoteMetalId {
  return (
    v === 'silver' || v === 'gold10k' || v === 'gold14k' || v === 'platinum'
  );
}

function parseFinalQuote(raw: unknown): FinalQuoteSnapshot | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const o = raw as Record<string, unknown>;
  const priceUsd = typeof o.priceUsd === 'number' ? o.priceUsd : null;
  const notes = typeof o.notes === 'string' ? o.notes : '';
  const savedAt = typeof o.savedAt === 'string' ? o.savedAt : '';
  const inputsRaw = o.inputs;
  if (priceUsd == null || !savedAt || !inputsRaw || typeof inputsRaw !== 'object') {
    return undefined;
  }
  const i = inputsRaw as Record<string, unknown>;
  if (!isQuoteMetalId(i.metal)) return undefined;
  const volumeCm3 = typeof i.volumeCm3 === 'number' ? i.volumeCm3 : null;
  const teeth = typeof i.teeth === 'number' ? i.teeth : null;
  const targetMargin = typeof i.targetMargin === 'number' ? i.targetMargin : null;
  const formulaPrice = typeof i.formulaPrice === 'number' ? i.formulaPrice : null;
  const styleSummary = typeof i.styleSummary === 'string' ? i.styleSummary : '';
  if (volumeCm3 == null || teeth == null || targetMargin == null || formulaPrice == null) {
    return undefined;
  }
  return {
    priceUsd,
    notes,
    savedAt,
    inputs: {
      metal: i.metal,
      volumeCm3,
      teeth,
      spotPerTroyOz: typeof i.spotPerTroyOz === 'number' ? i.spotPerTroyOz : null,
      targetMargin,
      foundryCastingUsd:
        typeof i.foundryCastingUsd === 'number' ? i.foundryCastingUsd : null,
      formulaPrice,
      styleSummary,
    },
  };
}

function parseGoldColor(raw: unknown): GoldColor | undefined {
  if (raw === 'yellow' || raw === 'white' || raw === 'rose') return raw;
  return undefined;
}

function parseFinish(raw: unknown): SilverFinishId | undefined {
  if (raw === 'polished' || raw === 'black' || raw === 'gold_plated') return raw;
  return undefined;
}

export function parseCustomJson(raw: unknown): CustomRequestPayload | null {
  if (raw == null || raw === '') return null;
  try {
    const parsed =
      typeof raw === 'string'
        ? (JSON.parse(raw) as Record<string, unknown>)
        : (raw as Record<string, unknown>);
    const enabled = Boolean(parsed.enabled);
    const notes = typeof parsed.notes === 'string' ? parsed.notes : '';
    const referenceUrl =
      typeof parsed.referenceUrl === 'string' ? parsed.referenceUrl : '';
    const contactHandle =
      typeof parsed.contactHandle === 'string' ? parsed.contactHandle.trim() : '';
    const ballpark = parseBallpark(parsed.ballpark);
    const finalQuote = parseFinalQuote(parsed.finalQuote);
    const goldKarat = parseGoldKarat(parsed.goldKarat);
    const goldColor = parseGoldColor(parsed.goldColor);
    const finish = parseFinish(parsed.finish);
    const stones = parsed.stones === true ? true : undefined;
    const somethingElse = parsed.somethingElse === true ? true : undefined;
    const cuts = parseCutTextureIds(parsed.cuts);
    if (
      !enabled &&
      !notes &&
      !referenceUrl &&
      !contactHandle &&
      !ballpark &&
      !finalQuote &&
      goldKarat == null &&
      !goldColor &&
      !finish &&
      !stones &&
      !somethingElse &&
      cuts.length === 0
    ) {
      return null;
    }
    return {
      enabled,
      notes,
      referenceUrl,
      ...(contactHandle ? { contactHandle } : {}),
      ...(ballpark ? { ballpark } : {}),
      ...(finalQuote ? { finalQuote } : {}),
      ...(goldKarat ? { goldKarat } : {}),
      ...(goldColor ? { goldColor } : {}),
      ...(finish ? { finish } : {}),
      ...(stones ? { stones } : {}),
      ...(somethingElse ? { somethingElse } : {}),
      ...(cuts.length ? { cuts } : {}),
    };
  } catch {
    return null;
  }
}

export function serializeCustomJson(payload: CustomRequestPayload): string {
  const contactHandle = (payload.contactHandle ?? '').trim();
  return JSON.stringify({
    enabled: payload.enabled,
    notes: payload.notes.trim(),
    referenceUrl: payload.referenceUrl.trim(),
    ...(contactHandle ? { contactHandle } : {}),
    ...(payload.ballpark ? { ballpark: payload.ballpark } : {}),
    ...(payload.finalQuote ? { finalQuote: payload.finalQuote } : {}),
    ...(payload.goldKarat ? { goldKarat: payload.goldKarat } : {}),
    ...(payload.goldColor ? { goldColor: payload.goldColor } : {}),
    ...(payload.finish ? { finish: payload.finish } : {}),
    ...(payload.stones ? { stones: true } : {}),
    ...(payload.somethingElse ? { somethingElse: true } : {}),
    ...(payload.cuts?.length ? { cuts: payload.cuts } : {}),
  });
}

export function cutsSummary(cuts: CutTextureId[] | undefined): string {
  if (!cuts?.length) return '';
  return formatCutsList(cuts);
}

export function formatBallparkRange(low: number, high: number): string {
  const fmt = (n: number) =>
    n.toLocaleString('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    });
  return `${fmt(low)} to ${fmt(high)}`;
}

export function finishLabel(finish: SilverFinishId): string {
  if (finish === 'black') return 'Black finish';
  if (finish === 'gold_plated') return 'Gold plated';
  return 'Polished';
}

export function goldColorLabel(color: GoldColor): string {
  if (color === 'white') return 'White';
  if (color === 'rose') return 'Rose';
  return 'Yellow';
}
