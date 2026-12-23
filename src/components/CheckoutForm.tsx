'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { siteConfig } from '@/lib/site.config';
import { pricing } from '@/lib/pricing.config';
import { formatCents, fulfillmentChargesKitFee, type FulfillmentChoice } from '@/lib/pricing';
import {
  emptyShippingAddressFields,
  ShippingAddressFields,
  type ShippingAddressFieldsValue,
} from '@/components/ShippingAddressFields';

export function CheckoutForm({
  designId,
  foundingAvailable,
  depositWithoutKitCents,
  prefillEmail,
  minimumHint,
}: {
  designId: string;
  foundingAvailable: boolean;
  /** Server-calculated deposit before kit fee (null if unpriced). */
  depositWithoutKitCents: number | null;
  prefillEmail?: string;
  /** Shown when under the minimum order after founding discount. */
  minimumHint?: string | null;
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState(prefillEmail ?? '');
  const [fulfillment, setFulfillment] = useState<FulfillmentChoice>('kit_mail');
  const [shipping, setShipping] = useState<ShippingAddressFieldsValue>(
    emptyShippingAddressFields,
  );
  const [terms, setTerms] = useState(false);
  const [mediaConsent, setMediaConsent] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorField, setErrorField] = useState<
    'email' | 'name' | 'shipping' | 'terms' | 'media' | 'form' | null
  >(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const termsRef = useRef<HTMLInputElement>(null);
  const mediaRef = useRef<HTMLInputElement>(null);

  const kitFeeCents =
    pricing.kitFee != null && fulfillmentChargesKitFee(fulfillment)
      ? Math.round(pricing.kitFee * 100)
      : 0;
  const depositCents =
    depositWithoutKitCents != null ? depositWithoutKitCents + kitFeeCents : null;

  useEffect(() => {
    if (!error || !errorField) return;
    const target =
      errorField === 'email'
        ? emailRef.current
        : errorField === 'name'
          ? nameRef.current
          : errorField === 'terms'
            ? termsRef.current
            : errorField === 'media'
              ? mediaRef.current
              : errorRef.current;
    target?.focus();
  }, [error, errorField]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) {
      setError('Enter the email for your receipt and order link.');
      setErrorField('email');
      return;
    }
    if (!name.trim()) {
      setError('Enter your name so we can email your order link.');
      setErrorField('name');
      return;
    }
    if (fulfillment === 'kit_mail') {
      if (
        !shipping.line1.trim() ||
        !shipping.city.trim() ||
        !shipping.state.trim() ||
        !shipping.postal.trim()
      ) {
        setError('Enter the shipping address for your mailed kit.');
        setErrorField('shipping');
        return;
      }
    }
    if (!terms) {
      setError('Accept the Disclaimer & Care page and Terms to continue.');
      setErrorField('terms');
      return;
    }
    if (foundingAvailable && !mediaConsent) {
      setError('This discount needs the filming/posting consent checkbox.');
      setErrorField('media');
      return;
    }
    setLoading(true);
    setError(null);
    setErrorField(null);
    try {
      const res = await fetch('/api/checkout/deposit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          designId,
          name: name.trim(),
          email: email.trim(),
          phone: null,
          fulfillment,
          termsAccepted: true,
          mediaConsent: foundingAvailable ? mediaConsent : undefined,
          honeypot,
          shippingAddress:
            fulfillment === 'kit_mail'
              ? {
                  line1: shipping.line1.trim(),
                  line2: shipping.line2.trim() || undefined,
                  city: shipping.city.trim(),
                  state: shipping.state.trim(),
                  postal_code: shipping.postal.trim(),
                  country: 'US',
                  tray_size: shipping.trayChoice,
                }
              : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Checkout failed');
      if (data.url) window.location.href = data.url;
      else throw new Error('Stripe did not return a checkout URL. Try again.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed');
      setErrorField('form');
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {foundingAvailable && (
        <div className="rounded-md border border-border bg-bg-elevated p-3 text-sm text-text-muted">
          Early-client discount: {pricing.founding.discountPercent}% off. Production is still
          getting dialed in, so expect a fit check.
        </div>
      )}

      {minimumHint && (
        <p className="rounded-md border border-border px-3 py-2 text-sm text-steel">{minimumHint}</p>
      )}

      {error && (
        <div
          ref={errorRef}
          id="checkout-error"
          role="alert"
          tabIndex={-1}
          className="rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger outline-none"
        >
          {error}
        </div>
      )}

      <label className="block text-sm text-text-muted">
        Email
        <input
          ref={emailRef}
          type="email"
          required
          autoComplete="email"
          value={email}
          aria-invalid={errorField === 'email'}
          aria-describedby={errorField === 'email' ? 'checkout-error' : undefined}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-1 w-full rounded-md border border-border bg-bg-elevated px-3 py-2 outline-none focus:border-silver"
        />
      </label>
      <label className="block text-sm text-text-muted">
        Name
        <span className="text-xs text-steel"> (for your order emails)</span>
        <input
          ref={nameRef}
          required
          autoComplete="name"
          value={name}
          aria-invalid={errorField === 'name'}
          aria-describedby={errorField === 'name' ? 'checkout-error' : undefined}
          onChange={(e) => setName(e.target.value)}
          className="mt-1 w-full rounded-md border border-border bg-bg-elevated px-3 py-2 outline-none focus:border-silver"
        />
      </label>

      <fieldset>
        <legend className="text-sm text-text-muted">How we get your fit</legend>
        <p className="mt-1 text-xs text-steel">
          For a mailed kit, enter the shipping address and tray size before you pay. Mold photos
          or a dentist scan come after, on your order link.
        </p>
        <div className="mt-2 space-y-2">
          <label className="flex min-h-11 items-start gap-2 text-sm">
            <input
              type="radio"
              name="fulfillment"
              className="mt-1"
              checked={fulfillment === 'kit_mail'}
              onChange={() => setFulfillment('kit_mail')}
            />
            Mail me an impression kit. I place the tray
            {pricing.kitFee != null && (
              <span className="text-xs text-steel">(+${pricing.kitFee} in deposit)</span>
            )}
          </label>
          <label className="flex min-h-11 items-start gap-2 text-sm">
            <input
              type="radio"
              name="fulfillment"
              className="mt-1"
              checked={fulfillment === 'local_impression'}
              onChange={() => setFulfillment('local_impression')}
            />
            Meet in person ({siteConfig.location}). I place the tray
            {pricing.kitFee != null && (
              <span className="text-xs text-steel">(+${pricing.kitFee} kit materials)</span>
            )}
          </label>
          <label className="flex min-h-11 items-start gap-2 text-sm">
            <input
              type="radio"
              name="fulfillment"
              className="mt-1"
              checked={fulfillment === 'dentist_scan'}
              onChange={() => setFulfillment('dentist_scan')}
            />
            I have a dentist 3D scan
            <span className="text-xs text-steel">(no kit fee unless we provide kit materials)</span>
          </label>
        </div>
      </fieldset>

      {fulfillment === 'kit_mail' && (
        <div className="rounded-md border border-border p-3">
          <h2 className="font-display text-lg text-silver-bright">Add your shipping address</h2>
          <p className="mt-1 text-sm text-text-muted">
            We mail the impression kit to this address.
          </p>
          <div className="mt-3">
            <ShippingAddressFields
              idPrefix="checkout"
              value={shipping}
              onChange={setShipping}
            />
          </div>
        </div>
      )}

      {depositCents != null && (
        <p
          className="rounded-md border border-border bg-bg-elevated px-3 py-2 text-sm"
          aria-live="polite"
          aria-atomic="true"
        >
          Deposit due today:{' '}
          <span className="font-medium text-silver-bright">{formatCents(depositCents)}</span>
          {kitFeeCents > 0 && pricing.kitFee != null && (
            <span className="text-text-muted">
              {' '}
              (includes ${pricing.kitFee} kit fee, charged on top of the grill)
            </span>
          )}
          {fulfillment === 'dentist_scan' && (
            <span className="text-text-muted">
              {' '}
              (no kit fee unless we provide kit materials)
            </span>
          )}
        </p>
      )}

      <label className="flex min-h-11 items-start gap-2 text-sm text-text-muted">
        <input
          ref={termsRef}
          type="checkbox"
          checked={terms}
          aria-invalid={errorField === 'terms'}
          onChange={(e) => setTerms(e.target.checked)}
          className="mt-1"
          required
        />
        <span>
          I have read and agree to the{' '}
          <Link href="/disclaimer" className="text-silver underline">
            Disclaimer &amp; Care
          </Link>{' '}
          page and{' '}
          <Link href="/terms" className="text-silver underline">
            Terms
          </Link>
          ,
        </span>
      </label>

      {foundingAvailable && (
        <label className="flex min-h-11 items-start gap-2 text-sm text-text-muted">
          <input
            ref={mediaRef}
            type="checkbox"
            checked={mediaConsent}
            aria-invalid={errorField === 'media'}
            onChange={(e) => setMediaConsent(e.target.checked)}
            className="mt-1"
            required
          />
          <span>
            Discount: I agree you may film and post my impression, fit, and results
            (TikTok/IG/etc). I can revoke consent for future posts by emailing{' '}
            {siteConfig.contactEmail}. Past posts already up may stay.
          </span>
        </label>
      )}

      <input
        type="text"
        name="company"
        value={honeypot}
        onChange={(e) => setHoneypot(e.target.value)}
        className="hidden"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden
      />

      <button
        type="submit"
        disabled={loading}
        aria-busy={loading}
        className="min-h-11 w-full rounded-md bg-silver-bright px-4 py-3 text-sm font-semibold text-bg disabled:opacity-50"
      >
        {loading
          ? 'Redirecting to Stripe…'
          : depositCents != null
            ? `Pay deposit ${formatCents(depositCents)}`
            : 'Pay deposit'}
      </button>
      <p className="text-xs text-steel">
        Card payment opens on Stripe Checkout (hosted page with its own accessibility controls).
      </p>
    </form>
  );
}
