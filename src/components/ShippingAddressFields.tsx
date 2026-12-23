'use client';

import {
  trayConfig,
  trayMeasurementGuide,
} from '@/lib/tray.config';
import type { TrayChoice } from '@/lib/shipping-address';

export type ShippingAddressFieldsValue = {
  line1: string;
  line2: string;
  city: string;
  state: string;
  postal: string;
  trayChoice: TrayChoice;
};

export function ShippingAddressFields({
  value,
  onChange,
  idPrefix = 'ship',
}: {
  value: ShippingAddressFieldsValue;
  onChange: (next: ShippingAddressFieldsValue) => void;
  idPrefix?: string;
}) {
  const trayGuide = trayMeasurementGuide();

  function set<K extends keyof ShippingAddressFieldsValue>(
    key: K,
    next: ShippingAddressFieldsValue[K],
  ) {
    onChange({ ...value, [key]: next });
  }

  return (
    <div className="space-y-3">
      <label className="block text-sm text-text-muted" htmlFor={`${idPrefix}-line1`}>
        Street address
        <input
          id={`${idPrefix}-line1`}
          required
          autoComplete="address-line1"
          value={value.line1}
          onChange={(e) => set('line1', e.target.value)}
          className="mt-1 w-full rounded-md border border-border bg-bg-elevated px-3 py-2 text-sm text-text"
        />
      </label>
      <label className="block text-sm text-text-muted" htmlFor={`${idPrefix}-line2`}>
        Apt, suite, etc. <span className="text-steel">(optional)</span>
        <input
          id={`${idPrefix}-line2`}
          autoComplete="address-line2"
          value={value.line2}
          onChange={(e) => set('line2', e.target.value)}
          className="mt-1 w-full rounded-md border border-border bg-bg-elevated px-3 py-2 text-sm text-text"
        />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="block text-sm text-text-muted" htmlFor={`${idPrefix}-city`}>
          City
          <input
            id={`${idPrefix}-city`}
            required
            autoComplete="address-level2"
            value={value.city}
            onChange={(e) => set('city', e.target.value)}
            className="mt-1 w-full rounded-md border border-border bg-bg-elevated px-3 py-2 text-sm text-text"
          />
        </label>
        <label className="block text-sm text-text-muted" htmlFor={`${idPrefix}-state`}>
          State
          <input
            id={`${idPrefix}-state`}
            required
            autoComplete="address-level1"
            value={value.state}
            onChange={(e) => set('state', e.target.value)}
            className="mt-1 w-full rounded-md border border-border bg-bg-elevated px-3 py-2 text-sm text-text"
          />
        </label>
      </div>
      <label className="block text-sm text-text-muted" htmlFor={`${idPrefix}-zip`}>
        ZIP
        <input
          id={`${idPrefix}-zip`}
          required
          autoComplete="postal-code"
          value={value.postal}
          onChange={(e) => set('postal', e.target.value)}
          className="mt-1 w-full rounded-md border border-border bg-bg-elevated px-3 py-2 text-sm text-text"
        />
      </label>
      <fieldset className="space-y-2">
        <legend className="text-sm text-text-muted">
          Tray size <span className="text-steel">(required)</span>
        </legend>
        <p className="text-xs text-steel">{trayConfig.helperText}</p>
        {trayGuide && <p className="text-xs text-steel">{trayGuide}</p>}
        {(['large', 'medium', 'unsure'] as const).map((choice) => (
          <label
            key={choice}
            className="flex min-h-11 items-center gap-2 text-sm text-text-muted"
          >
            <input
              type="radio"
              name={`${idPrefix}-tray`}
              required
              checked={value.trayChoice === choice}
              onChange={() => set('trayChoice', choice)}
            />
            {trayConfig.labels[choice]}
          </label>
        ))}
      </fieldset>
    </div>
  );
}

export const emptyShippingAddressFields = (): ShippingAddressFieldsValue => ({
  line1: '',
  line2: '',
  city: '',
  state: '',
  postal: '',
  trayChoice: 'unsure',
});
