'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { formatCents } from '@/lib/pricing';
import {
  parseShippingAddressJson,
  traySizeLabel,
  type TrayChoice,
} from '@/lib/shipping-address';
import {
  emptyShippingAddressFields,
  ShippingAddressFields,
  type ShippingAddressFieldsValue,
} from '@/components/ShippingAddressFields';
import { AdminOrderKitPanel } from '@/components/admin/AdminOrderKitPanel';
import type { BallparkSnapshot, FinalQuoteSnapshot } from '@/lib/custom-request';
import { safeHttpUrl } from '@/lib/safe-url';

type Detail = {
  order: {
    id: string;
    email: string;
    name: string;
    phone: string | null;
    status: string;
    tier: string;
    metal?: string;
    fulfillment: string;
    total_cents: number;
    deposit_cents: number;
    balance_cents: number;
    price_override_cents?: number;
    tracking_number: string | null;
    access_token: string;
    media_consent_at: string | null;
    shipping_address_json?: string | null;
    price_snapshot?: { kitFeeUsd?: number | null } | null;
  };
  design: {
    id?: string;
    arch: string;
    teeth: Record<string, string>;
    metal?: string;
    custom?: {
      enabled: boolean;
      notes: string;
      referenceUrl: string;
      contactHandle?: string;
      ballpark?: BallparkSnapshot;
      finalQuote?: FinalQuoteSnapshot;
    } | null;
  } | null;
  events: { type: string; note: string | null; created_at: string }[];
  photos: {
    id: string;
    status: string;
    reviewer_note: string | null;
    url: string | null;
  }[];
  scan: {
    file_id: string;
    filename: string;
    size_bytes: number;
    uploaded_at: string;
    status: string;
    download_url: string;
  } | null;
  cost: {
    totalCostUsd: number | null;
    foundryUsd: number | null;
    resinUsd: number | null;
    kitCostUsd: number | null;
    shippingUsd: number | null;
  } | null;
  marginCents: number | null;
};

function fulfillmentLabel(fulfillment: string) {
  if (fulfillment === 'kit_mail') return 'Mailed kit';
  if (fulfillment === 'local_impression') return 'In person';
  if (fulfillment === 'dentist_scan') return 'Dentist scan';
  return fulfillment.replace(/_/g, ' ') || 'unknown';
}

function designSummary(design: Detail['design']): string {
  if (!design) return 'No design linked';
  const teeth = Object.entries(design.teeth).filter(
    ([, style]) => style && style !== 'none',
  );
  const styles = teeth
    .map(([id, style]) => `${id} ${style === 'deepcut' ? 'deep cut' : style}`)
    .join(', ');
  const metal = design.metal || 'silver';
  if (!teeth.length) return `${design.arch} · ${metal} · no teeth selected`;
  return `${design.arch} · ${metal} · ${teeth.length} teeth (${styles})`;
}

const STATUSES = [
  'pending_deposit',
  'deposit_paid',
  'kit_shipped',
  'impression_scheduled',
  'mold_photos_pending',
  'mold_photos_approved',
  'mold_received',
  'designing',
  'casting',
  'final_photos_sent',
  'balance_paid',
  'shipped',
  'cancelled',
  'refunded',
];

export function AdminOrderDetail({ orderId }: { orderId: string }) {
  const [data, setData] = useState<Detail | null>(null);
  const [status, setStatus] = useState('');
  const [tracking, setTracking] = useState('');
  const [note, setNote] = useState('');
  const [manualPrice, setManualPrice] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [shippingForm, setShippingForm] = useState<ShippingAddressFieldsValue>(
    emptyShippingAddressFields,
  );
  const [savingShipping, setSavingShipping] = useState(false);

  async function load() {
    const res = await fetch(`/api/admin/orders/${orderId}`);
    if (!res.ok) return;
    const j = await res.json();
    setData(j);
    setStatus(j.order.status);
    setTracking(j.order.tracking_number ?? '');
    const override = Number(j.order.price_override_cents ?? 0);
    setManualPrice(override > 0 ? String(override / 100) : '');
    const saved = parseShippingAddressJson(j.order.shipping_address_json);
    setShippingForm(
      saved
        ? {
            line1: saved.line1,
            line2: saved.line2 ?? '',
            city: saved.city,
            state: saved.state,
            postal: saved.postal_code,
            trayChoice: (saved.tray_size ?? 'unsure') as TrayChoice,
          }
        : emptyShippingAddressFields(),
    );
  }

  useEffect(() => {
    load();
  }, [orderId]);

  async function patch(body: Record<string, unknown>) {
    const res = await fetch(`/api/admin/orders/${orderId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const j = await res.json();
    if (!res.ok) setMsg(j.error ?? 'Failed');
    else {
      setMsg('Saved');
      if (j.deleted) {
        window.location.href = '/admin';
        return;
      }
      await load();
    }
  }

  async function reviewPhoto(photoId: string, photoStatus: 'approved' | 'rejected') {
    const res = await fetch(`/api/admin/orders/${orderId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ photoId, status: photoStatus, note }),
    });
    if (res.ok) {
      setMsg(`Photo ${photoStatus}`);
      await load();
    }
  }

  async function sendBalance() {
    const res = await fetch('/api/checkout/balance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId }),
    });
    const j = await res.json();
    setMsg(res.ok ? 'Balance link emailed' : j.error ?? 'Failed');
  }

  async function sendDepositLink() {
    const res = await fetch(`/api/admin/orders/${orderId}/payment-link`, {
      method: 'POST',
    });
    const j = await res.json();
    if (res.ok) setMsg('Deposit payment link emailed');
    else setMsg(j.error ?? 'Failed');
    if (j.url) {
      try {
        await navigator.clipboard.writeText(j.url);
        setMsg((m) => `${m ?? ''} (URL copied)`);
      } catch {
        /* ignore */
      }
    }
    await load();
  }

  async function reviewScan(scanStatus: 'approved' | 'needs_new_scan') {
    const reason =
      scanStatus === 'needs_new_scan'
        ? note || window.prompt('Reason for needing a new scan') || ''
        : note;
    if (scanStatus === 'needs_new_scan' && !reason.trim()) {
      setMsg('Reason required to reject a scan');
      return;
    }
    const res = await fetch(`/api/admin/orders/${orderId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scanStatus, scanReason: reason }),
    });
    if (res.ok) {
      setMsg(scanStatus === 'approved' ? 'Scan approved' : 'Scan needs new upload');
      await load();
    } else {
      const j = await res.json();
      setMsg(j.error ?? 'Failed');
    }
  }

  if (!data) return <main className="p-8 text-text-muted">Loading…</main>;
  const { order, photos, scan, events, cost, marginCents } = data;
  const shipping = parseShippingAddressJson(order.shipping_address_json);

  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <Link href="/admin" className="text-sm text-steel hover:text-silver">
        ← Orders
      </Link>
      <h1 className="mt-4 font-display text-2xl font-bold text-silver-bright">{order.name}</h1>
      <p className="text-sm text-text-muted">
        {order.email} · {order.phone ?? 'no phone'} · tier {order.tier} · metal{' '}
        {order.metal || data.design?.metal || 'silver'}
        {data.design?.custom?.enabled ? ' · custom request' : ''}
      </p>
      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-text-muted">Fulfillment</dt>
          <dd>{fulfillmentLabel(order.fulfillment)}</dd>
        </div>
        <div>
          <dt className="text-text-muted">Tray size</dt>
          <dd>{traySizeLabel(shipping?.tray_size)}</dd>
        </div>
        <div className="col-span-2">
          <dt className="text-text-muted">Design</dt>
          <dd>{designSummary(data.design)}</dd>
        </div>
        <div>
          <dt className="text-text-muted">Kit fee</dt>
          <dd>
            {order.price_snapshot?.kitFeeUsd != null
              ? formatCents(Math.round(Number(order.price_snapshot.kitFeeUsd) * 100))
              : '—'}
          </dd>
        </div>
      </dl>
      {(order.fulfillment === 'kit_mail' || shipping) && (
        <form
          className="mt-4 space-y-3 rounded-md border border-border bg-bg-elevated p-4 text-sm"
          onSubmit={async (e) => {
            e.preventDefault();
            setSavingShipping(true);
            try {
              await patch({
                shippingAddress: {
                  line1: shippingForm.line1.trim(),
                  line2: shippingForm.line2.trim() || undefined,
                  city: shippingForm.city.trim(),
                  state: shippingForm.state.trim(),
                  postal_code: shippingForm.postal.trim(),
                  country: 'US',
                  tray_size: shippingForm.trayChoice,
                },
              });
            } finally {
              setSavingShipping(false);
            }
          }}
        >
          <p className="text-xs tracking-wide text-steel uppercase">
            {shipping ? 'Kit shipping' : 'Add shipping address'}
          </p>
          {!shipping && (
            <p className="text-sm text-danger">
              This mail-kit order has no shipping address yet.
            </p>
          )}
          {!shipping &&
            !events.some((e) => e.type === 'shipping_reminder_skip') && (
              <button
                type="button"
                className="rounded-md border border-border px-3 py-2 text-sm text-text-muted"
                onClick={() =>
                  patch({
                    skipShippingReminder: true,
                    note: 'Customer already replied',
                  })
                }
              >
                Customer already replied
              </button>
            )}
          {!shipping &&
            events.some((e) => e.type === 'shipping_reminder_skip') && (
              <p className="text-sm text-text-muted">
                Reminder skipped. Customer already replied.
              </p>
            )}
          <ShippingAddressFields
            idPrefix="admin-ship"
            value={shippingForm}
            onChange={setShippingForm}
          />
          <button
            type="submit"
            disabled={savingShipping}
            className="rounded-md bg-silver-bright px-3 py-2 text-sm font-semibold text-bg disabled:opacity-50"
          >
            {savingShipping ? 'Saving…' : shipping ? 'Save address' : 'Add address'}
          </button>
          {shipping && <AdminOrderKitPanel traySize={shipping.tray_size} />}
        </form>
      )}
      {data.design?.id && (
        <p className="mt-3 text-sm">
          <Link
            href={`/admin/designs/${data.design.id}`}
            className="text-silver underline"
          >
            Open design quote calculator
          </Link>
        </p>
      )}
      {data.design?.custom?.enabled && (
        <div className="mt-4 rounded-md border border-border bg-bg-elevated p-4 text-sm">
          <p className="text-xs tracking-wide text-steel uppercase">Custom request</p>
          <p className="mt-2 whitespace-pre-wrap text-text-muted">
            {data.design.custom.notes || '(no notes)'}
          </p>
          {data.design.custom.referenceUrl &&
            (safeHttpUrl(data.design.custom.referenceUrl) ? (
              <a
                href={safeHttpUrl(data.design.custom.referenceUrl)!}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-block break-all text-silver underline"
              >
                {data.design.custom.referenceUrl}
              </a>
            ) : (
              <p className="mt-2 break-all text-steel">
                {data.design.custom.referenceUrl}
              </p>
            ))}
          {data.design.custom.contactHandle && (
            <p className="mt-2 text-steel">
              TikTok / phone: {data.design.custom.contactHandle}
            </p>
          )}
        </div>
      )}
      {!data.design?.custom?.enabled && data.design?.custom?.contactHandle && (
        <p className="mt-2 text-sm text-steel">
          TikTok / phone: {data.design.custom.contactHandle}
        </p>
      )}
      {data.design?.custom?.ballpark && (
        <div className="mt-4 rounded-md border border-border bg-bg-elevated p-4 text-sm">
          <p className="text-xs tracking-wide text-steel uppercase">
            Ballpark shown to customer
          </p>
          <p className="mt-2 text-silver-bright">
            ${data.design.custom.ballpark.low.toLocaleString('en-US')} to $
            {data.design.custom.ballpark.high.toLocaleString('en-US')}
          </p>
          <p className="mt-1 text-xs text-steel">
            {data.design.custom.ballpark.metal} · config{' '}
            {data.design.custom.ballpark.configVersion}
          </p>
        </div>
      )}
      <p className="mt-1 text-xs text-steel">
        Media consent:{' '}
        {order.media_consent_at
          ? new Date(order.media_consent_at).toLocaleString()
          : 'none'}
        {' · '}
        <a href={`/order/${order.access_token}`} className="underline">
          Customer order link
        </a>
      </p>

      {msg && <p className="mt-4 text-sm text-ok">{msg}</p>}

      <dl className="mt-6 grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-text-muted">Total</dt>
          <dd>{formatCents(order.total_cents)}</dd>
        </div>
        <div>
          <dt className="text-text-muted">Deposit / Balance</dt>
          <dd>
            {formatCents(order.deposit_cents)} / {formatCents(order.balance_cents)}
          </dd>
        </div>
        <div>
          <dt className="text-text-muted">Est. cost</dt>
          <dd>
            {cost?.totalCostUsd != null
              ? `$${cost.totalCostUsd.toFixed(2)}`
              : '—'}
          </dd>
        </div>
        <div>
          <dt className="text-text-muted">Est. margin</dt>
          <dd>{marginCents != null ? formatCents(marginCents) : '—'}</dd>
        </div>
      </dl>

      <section className="mt-8 space-y-3 rounded-lg border border-border p-4">
        <label className="block text-sm">
          Status
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="mt-1 w-full rounded-md border border-border bg-bg px-2 py-2"
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          Note
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="mt-1 w-full rounded-md border border-border bg-bg px-2 py-2"
          />
        </label>
        <label className="block text-sm">
          Tracking
          <input
            value={tracking}
            onChange={(e) => setTracking(e.target.value)}
            className="mt-1 w-full rounded-md border border-border bg-bg px-2 py-2"
          />
        </label>
        <label className="block text-sm">
          Manual price (USD)
          <span className="mt-0.5 block text-xs text-steel">
            Use for gold quotes (or friend overrides). Sets total, deposit, and balance.
          </span>
          <input
            type="number"
            min={1}
            step={1}
            value={manualPrice}
            onChange={(e) => setManualPrice(e.target.value)}
            placeholder="e.g. 1200"
            className="mt-1 w-full rounded-md border border-border bg-bg px-2 py-2"
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => patch({ status, tracking_number: tracking, note })}
            className="rounded-md bg-silver-bright px-3 py-2 text-sm font-semibold text-bg"
          >
            Save status
          </button>
          <button
            type="button"
            onClick={() => {
              const usd = Number(manualPrice);
              if (!Number.isFinite(usd) || usd <= 0) {
                setMsg('Enter a valid manual price in USD');
                return;
              }
              patch({
                price_override_cents: Math.round(usd * 100),
                note: note || `Manual price $${usd}`,
              });
            }}
            className="rounded-md border border-border px-3 py-2 text-sm"
          >
            Save manual price
          </button>
          {order.status === 'pending_deposit' && (
            <button
              type="button"
              onClick={sendDepositLink}
              className="rounded-md border border-border px-3 py-2 text-sm"
            >
              Send payment link
            </button>
          )}
          <button
            type="button"
            onClick={sendBalance}
            className="rounded-md border border-border px-3 py-2 text-sm"
          >
            Send balance link
          </button>
          <button
            type="button"
            onClick={() => {
              const n = window.prompt('Required note for in-person balance');
              if (n) patch({ markBalancePaidInPerson: true, note: n });
            }}
            className="rounded-md border border-border px-3 py-2 text-sm"
          >
            Mark balance paid (in person)
          </button>
          {order.tier === 'founding' && !order.media_consent_at && (
            <button
              type="button"
              onClick={() =>
                patch({
                  waiveMediaConsent: true,
                  note: 'Admin waived media consent',
                })
              }
              className="rounded-md border border-border px-3 py-2 text-sm"
            >
              Waive media consent
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (window.confirm('Delete customer data and photos?')) {
                patch({ deleteCustomerData: true });
              }
            }}
            className="rounded-md border border-danger px-3 py-2 text-sm text-danger"
          >
            Delete data
          </button>
        </div>
      </section>

      <section className="mt-8">
        <h2 className="font-display text-lg text-silver-bright">Dentist scan</h2>
        {scan ? (
          <div className="mt-3 rounded-md border border-border p-3 text-sm">
            <p>
              <a href={scan.download_url} className="text-silver underline">
                Download {scan.filename}
              </a>
              <span className="text-text-muted">
                {' '}
                · {(scan.size_bytes / (1024 * 1024)).toFixed(1)} MB ·{' '}
                {scan.status.replace(/_/g, ' ')}
              </span>
            </p>
            {scan.uploaded_at && (
              <p className="mt-1 text-xs text-steel">
                Uploaded {new Date(scan.uploaded_at).toLocaleString()}
              </p>
            )}
            <p className="mt-1 text-xs text-steel">Signed link expires in ~15 minutes.</p>
            <div className="mt-3 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => reviewScan('approved')}
                className="text-xs text-ok underline"
              >
                Approve
              </button>
              <button
                type="button"
                onClick={() => reviewScan('needs_new_scan')}
                className="text-xs text-danger underline"
              >
                Needs new scan
              </button>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('Permanently delete this scan file?')) {
                    patch({ purgeScan: true, note: 'Admin purged dentist scan' });
                  }
                }}
                className="text-xs text-danger underline"
              >
                Purge scan
              </button>
            </div>
          </div>
        ) : (
          <p className="mt-2 text-sm text-text-muted">No scan uploaded.</p>
        )}
      </section>

      <section className="mt-8">
        <h2 className="font-display text-lg text-silver-bright">Mold photos</h2>
        <ul className="mt-3 space-y-4">
          {photos.map((p) => (
            <li key={p.id} className="rounded-md border border-border p-3">
              {p.url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.url} alt="Mold" className="max-h-48 rounded" />
              ) : (
                <p className="text-sm text-steel">No signed URL</p>
              )}
              <p className="mt-2 text-xs text-steel">{p.status}</p>
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => reviewPhoto(p.id, 'approved')}
                  className="text-xs text-ok underline"
                >
                  Approve
                </button>
                <button
                  type="button"
                  onClick={() => reviewPhoto(p.id, 'rejected')}
                  className="text-xs text-danger underline"
                >
                  Reject
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8">
        <h2 className="font-display text-lg text-silver-bright">Events</h2>
        <ol className="mt-3 space-y-1 text-sm text-text-muted">
          {events.map((e, i) => (
            <li key={i}>
              {new Date(e.created_at).toLocaleString()}: {e.type}
              {e.note ? `: ${e.note}` : ''}
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
