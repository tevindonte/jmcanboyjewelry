'use client';

import { useEffect, useState, type FormEvent } from 'react';
import type { FoundryRates } from '@/lib/foundry-rates';

const LABELS: Record<FoundryRates['metals'][number]['id'], string> = {
  gold10k: '10k',
  gold14k: '14k',
  gold18k: '18k',
  gold22k: '22k',
  platinum: 'Platinum',
};

function spotDate(value: string | null): string {
  if (!value) return 'not recorded';
  const day = value.slice(0, 10);
  return day || value;
}

export function AdminFoundryRatesPanel() {
  const [rates, setRates] = useState<FoundryRates | null>(null);
  const [stale, setStale] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    const res = await fetch('/api/admin/foundry-rates');
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error ?? 'Could not load rates');
      return;
    }
    setRates(data.rates);
    setStale(Boolean(data.stale));
  }

  useEffect(() => {
    void load();
  }, []);

  function updateMetal(
    id: FoundryRates['metals'][number]['id'],
    field: 'perCm3' | 'base' | 'multiplier',
    raw: string,
  ) {
    const value = Number(raw);
    setRates((current) => {
      if (!current) return current;
      return {
        ...current,
        metals: current.metals.map((row) =>
          row.id === id ? { ...row, [field]: value } : row,
        ),
      };
    });
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!rates) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch('/api/admin/foundry-rates', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          metals: rates.metals,
          lastCheckedAt: rates.lastCheckedAt,
          note: rates.note,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Save failed');
      setRates(data.rates);
      setStale(Boolean(data.stale));
      setMsg(
        data.spotUpdated
          ? 'Rates saved. Spot reference is the latest fetched spot.'
          : 'Rates saved. No fetched spot was available, so the reference was left as it was.',
      );
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  }

  if (!rates) {
    return <p className="px-4 py-10 text-sm text-text-muted">Loading rates…</p>;
  }

  return (
    <form onSubmit={save} className="mx-auto max-w-3xl space-y-4 px-4 py-10">
      <div>
        <h1 className="font-display text-2xl font-bold text-silver-bright">Foundry rates</h1>
        <p className="mt-2 text-sm text-text-muted">
          Admin only. These numbers stay off the customer site. Saving records the current
          fetched spot as the reference.
        </p>
      </div>

      {stale && (
        <p
          role="alert"
          className="rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger"
        >
          Rates were last checked on {rates.lastCheckedAt}, more than 30 days ago. Recheck
          before you quote.
        </p>
      )}

      <p className="text-sm text-text-muted">
        Spot reference:{' '}
        <span className="text-silver-bright">
          {rates.spotReferenceUsd == null
            ? 'not recorded'
            : `$${rates.spotReferenceUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
        </span>
        {' · '}
        {spotDate(rates.spotReferenceAt)}
      </p>

      <div className="overflow-x-auto rounded-md border border-border">
        <table className="w-full text-left text-sm">
          <thead className="text-steel">
            <tr>
              <th className="px-3 py-2 font-medium">Metal</th>
              <th className="px-3 py-2 font-medium">Rate / cm³</th>
              <th className="px-3 py-2 font-medium">Base fee</th>
              <th className="px-3 py-2 font-medium">Multiplier</th>
            </tr>
          </thead>
          <tbody>
            {rates.metals.map((row) => (
              <tr key={row.id} className="border-t border-border">
                <th className="px-3 py-2 font-medium text-silver-bright">{LABELS[row.id]}</th>
                <td className="px-3 py-2">
                  <input
                    aria-label={`${LABELS[row.id]} rate`}
                    type="number"
                    step="0.01"
                    min="0"
                    value={Number.isFinite(row.perCm3) ? row.perCm3 : ''}
                    onChange={(e) => updateMetal(row.id, 'perCm3', e.target.value)}
                    className="w-32 rounded-md border border-border bg-bg px-2 py-1"
                  />
                </td>
                <td className="px-3 py-2">
                  <input
                    aria-label={`${LABELS[row.id]} base fee`}
                    type="number"
                    step="0.01"
                    min="0"
                    value={Number.isFinite(row.base) ? row.base : ''}
                    onChange={(e) => updateMetal(row.id, 'base', e.target.value)}
                    className="w-28 rounded-md border border-border bg-bg px-2 py-1"
                  />
                </td>
                <td className="px-3 py-2">
                  <input
                    aria-label={`${LABELS[row.id]} multiplier`}
                    type="number"
                    step="0.01"
                    min="0"
                    value={Number.isFinite(row.multiplier) ? row.multiplier : ''}
                    onChange={(e) => updateMetal(row.id, 'multiplier', e.target.value)}
                    className="w-24 rounded-md border border-border bg-bg px-2 py-1"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <label className="block text-sm text-text-muted">
        Last checked
        <input
          type="date"
          value={rates.lastCheckedAt}
          onChange={(e) => setRates({ ...rates, lastCheckedAt: e.target.value })}
          className="mt-1 block rounded-md border border-border bg-bg px-3 py-2"
        />
      </label>

      <label className="block text-sm text-text-muted">
        Note
        <textarea
          value={rates.note}
          onChange={(e) => setRates({ ...rates, note: e.target.value })}
          rows={3}
          className="mt-1 block w-full rounded-md border border-border bg-bg px-3 py-2"
        />
      </label>

      <button
        type="submit"
        disabled={busy}
        className="rounded-md bg-silver-bright px-4 py-2 text-sm font-semibold text-bg disabled:opacity-50"
      >
        {busy ? 'Saving…' : 'Save rates'}
      </button>
      {msg && <p className="text-sm text-text-muted">{msg}</p>}
    </form>
  );
}
