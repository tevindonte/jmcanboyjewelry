import { pricing } from './pricing.config';

type MutablePricing = { foundingDiscountEnabled: boolean };

/** Enable founding discount for tests that assert discount math; always restore. */
export function withFoundingDiscountEnabled<T>(fn: () => T): T {
  const mutable = pricing as unknown as MutablePricing;
  const prev = mutable.foundingDiscountEnabled;
  mutable.foundingDiscountEnabled = true;
  try {
    return fn();
  } finally {
    mutable.foundingDiscountEnabled = prev;
  }
}
