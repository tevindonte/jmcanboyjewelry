import { NextResponse } from 'next/server';
import { saveDesignSchema } from '@/lib/validations';
import { preciousCastingUsd, preciousStyleQuote, type PreciousSpecs } from '@/lib/pricing';
import { calculateServerEstimate, getCachedPreciousSpecs } from '@/lib/foundry-rates';
import type { TeethMap } from '@/lib/pricing';
import { normalizeMetalId, isQuoteOnlyMetal } from '@/lib/pricing.config';
import { getSettings, resolvePublicTier } from '@/lib/settings';
import { getClientIp, rateLimit } from '@/lib/rate-limit';
import { alertPublicRateLimit } from '@/lib/security-alerts';
import { createDoc, col } from '@/lib/db';
import { serializeCustomJson } from '@/lib/custom-request';
import { formatCutsList } from '@/lib/cuts.config';

function money(usd: number): string {
  return usd.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
}

function quoteMathLines(opts: {
  metal: string;
  karat: 10 | 14 | 18 | 22;
  teeth: TeethMap;
  hasCuts: boolean;
  stones: boolean;
  custom: boolean;
  shown: number | null;
  rule: string | null | undefined;
  specs?: PreciousSpecs;
}): string[] {
  const styles = Object.values(opts.teeth).filter((s) => s && s !== 'none');
  const toothCount = styles.length;
  const deepCutCount = styles.filter((s) => s === 'deepcut').length;
  const windowCount = styles.filter((s) => s === 'window').length;
  const metal =
    opts.metal === 'gold' || opts.metal === 'platinum' ? opts.metal : null;
  const quoted =
    metal &&
    preciousStyleQuote({
      metal,
      karat: opts.karat,
      toothCount,
      deepCutCount,
      windowCount,
      hasCuts: opts.hasCuts,
      specs: opts.specs,
    });
  const casting =
    quoted?.castingUsd ??
    (metal
      ? preciousCastingUsd({
          metal,
          karat: opts.karat,
          toothCount,
          deepCutCount,
          specs: opts.specs,
        })
      : null);
  const price = quoted?.priceUsd ?? opts.shown;
  const rule =
    quoted?.rule ??
    opts.rule ??
    (opts.stones
      ? 'stones: upon request'
      : opts.custom
        ? 'custom: use the real volume, then the checkout rule'
        : 'quote');
  return [
    `Estimated casting: ${casting == null ? 'n/a' : money(casting)}`,
    `Computed price: ${price == null ? 'n/a' : money(price)}`,
    `Rule applied: ${rule}`,
  ];
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = rateLimit(`designs:${ip}`, { limit: 20, windowMs: 60_000 });
  if (!rl.ok) {
    void alertPublicRateLimit('designs');
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  const parsed = saveDesignSchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return NextResponse.json(
      { error: issue?.message ?? 'Invalid design' },
      { status: 400 },
    );
  }
  if (parsed.data.honeypot) {
    return NextResponse.json({ ok: true, id: 'ok', url: '/' });
  }

  const metal = normalizeMetalId(parsed.data.metal);
  const customRequest = Boolean(parsed.data.customRequest);
  const settings = await getSettings();
  const tier = await resolvePublicTier();
  // Grill only. Checkout adds the kit fee when we provide materials.
  const cuts = Array.isArray(parsed.data.cuts) ? parsed.data.cuts : [];
  const finish = parsed.data.finish;
  const stones = Boolean(parsed.data.stones);
  const preciousSpecs = await getCachedPreciousSpecs();
  const estimate = await calculateServerEstimate({
    arch: parsed.data.arch,
    teeth: parsed.data.teeth,
    fulfillment: 'dentist_scan',
    tier,
    appliedSpot: settings.applied_spot,
    metal,
    karat: parsed.data.goldKarat ?? 10,
    finish,
    hasCuts: cuts.length > 0,
    stones,
    preciousSpecs,
  });

  const toothCount = estimate.selectedToothCount;
  const somethingElseEarly = Boolean(parsed.data.somethingElse) || customRequest;
  if (!somethingElseEarly && toothCount === 0) {
    return NextResponse.json(
      { error: 'Select at least one tooth before saving.' },
      { status: 400 },
    );
  }

  const quoteContact = (parsed.data.quoteContact ?? '').trim();
  const somethingElse = Boolean(parsed.data.somethingElse) || customRequest;
  const goldColor = parsed.data.goldColor;
  const hasCuts = cuts.length > 0;

  const custom_json = serializeCustomJson({
    enabled: customRequest || somethingElse,
    notes: parsed.data.customNotes ?? '',
    referenceUrl: parsed.data.customReferenceUrl ?? '',
    contactHandle: quoteContact,
    ...(metal === 'gold' ? { goldKarat: parsed.data.goldKarat ?? 10 } : {}),
    ...(metal === 'gold' && goldColor ? { goldColor } : {}),
    ...(metal === 'silver' && finish ? { finish } : {}),
    ...(stones ? { stones: true } : {}),
    ...(somethingElse ? { somethingElse: true } : {}),
    ...(hasCuts ? { cuts } : {}),
  });

  const quoteOnly =
    customRequest || somethingElse || stones || isQuoteOnlyMetal(metal) || estimate.quoteOnly;
  const metalLabel = metal === 'gold' ? `gold ${parsed.data.goldKarat ?? 10}k` : metal;

  try {
    const doc = await createDoc(col.designs, {
      email: parsed.data.email.toLowerCase(),
      arch: parsed.data.arch,
      teeth_json: JSON.stringify(parsed.data.teeth),
      metal,
      estimate_cents: quoteOnly ? 0 : (estimate.totalCents ?? 0),
      custom_json,
    });

    const base = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
    const designUrl = `${base}/d/${doc.$id}`;

    if (quoteOnly) {
      try {
        const teethEntries = Object.entries(parsed.data.teeth)
          .filter(([, s]) => s && s !== 'none')
          .map(([id, s]) => `${id}:${s}`)
          .sort();
        const { notifyAdmin, adminDesignPath } = await import('@/lib/admin-notify');
        await notifyAdmin({
          eventType: 'quote_request',
          entityId: doc.$id,
          subject: `Quote request · ${metalLabel} · ${parsed.data.email}`,
          summaryLines: [
            `Customer email: ${parsed.data.email.toLowerCase()}`,
            quoteContact ? `TikTok / phone: ${quoteContact}` : 'TikTok / phone: (none)',
            `Metal: ${metalLabel}`,
            metal === 'gold' && goldColor ? `Gold color: ${goldColor}` : '',
            finish ? `Finish: ${finish}` : '',
            stones ? 'Stones: yes (upon request)' : '',
            somethingElse ? 'Something else: yes' : '',
            hasCuts ? `Cuts & textures: ${formatCutsList(cuts)}` : '',
            ...quoteMathLines({
              metal,
              karat: parsed.data.goldKarat ?? 10,
              teeth: parsed.data.teeth,
              hasCuts,
              stones,
              custom: customRequest || somethingElse,
              shown:
                estimate.ballparkUsd != null
                  ? estimate.ballparkUsd
                  : estimate.priced && estimate.totalCents != null
                    ? estimate.totalCents / 100
                    : null,
              rule: estimate.quoteRule,
              specs: preciousSpecs,
            }),
            `Arch: ${parsed.data.arch}`,
            `Teeth: ${teethEntries.length ? teethEntries.join(', ') : '(custom / none listed)'}`,
            customRequest || somethingElse
              ? `Custom notes: ${(parsed.data.customNotes ?? '').trim() || '(none)'}`
              : 'Custom notes: (n/a)',
            parsed.data.customReferenceUrl
              ? `Reference: ${parsed.data.customReferenceUrl}`
              : '',
          ].filter(Boolean),
          linkPath: adminDesignPath(doc.$id),
        });
      } catch (e) {
        console.error('quote admin notify', e);
      }
      try {
        const { sendQuoteRequestAck } = await import('@/lib/email');
        await sendQuoteRequestAck({ to: parsed.data.email.toLowerCase() });
      } catch (e) {
        console.error('quote customer ack', e);
      }
    }

    return NextResponse.json({
      id: doc.$id,
      url: designUrl,
      estimate_cents: quoteOnly ? null : estimate.totalCents,
      priced: quoteOnly ? false : estimate.priced,
      quoteOnly,
      customRequest,
      metal,
      tier,
    });
  } catch (e) {
    console.error(e);
    const message = e instanceof Error ? e.message : String(e);
    const code =
      e && typeof e === 'object' && 'code' in e
        ? String((e as { code?: unknown }).code)
        : undefined;
    const type =
      e && typeof e === 'object' && 'type' in e
        ? String((e as { type?: unknown }).type)
        : undefined;

    let error = 'Could not save design';
    if (/paused|suspended|disabled/i.test(message)) {
      error =
        'Could not save design. Appwrite project looks paused or unavailable. Unpause it in the Appwrite console, then try again.';
    } else if (
      /unknown attribute|Invalid document structure|Attribute not found|custom_json|metal/i.test(
        message,
      )
    ) {
      error =
        'Could not save design. Appwrite designs table is missing a required column (metal and/or custom_json). Add them or run npm run setup:appwrite.';
    } else if (/Missing Appwrite|credentials|unauthorized|401|403/i.test(message)) {
      error =
        'Could not save design. Appwrite credentials on the server look wrong or missing. Check Render env vars.';
    } else if (/database_not_found|Database with the requested ID/i.test(message)) {
      error =
        'Could not save design. Appwrite database ID on the server does not match. Set APPWRITE_DATABASE_ID to your real database ID.';
    }

    return NextResponse.json(
      {
        error,
        detail: message.slice(0, 300),
        ...(code ? { code } : {}),
        ...(type ? { type } : {}),
      },
      { status: 500 },
    );
  }
}
