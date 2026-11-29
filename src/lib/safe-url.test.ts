import { describe, expect, it } from 'vitest';
import { isSafeHttpUrl, safeHttpUrl } from './safe-url';
import { saveDesignSchema } from './validations';

describe('safeHttpUrl', () => {
  it('accepts http and https', () => {
    expect(safeHttpUrl('https://example.com/ref')).toBe(
      'https://example.com/ref',
    );
    expect(isSafeHttpUrl('http://example.com')).toBe(true);
  });

  it('rejects javascript: and data: URLs', () => {
    expect(safeHttpUrl('javascript:alert(1)')).toBeNull();
    expect(safeHttpUrl('data:text/html,<script>')).toBeNull();
    expect(isSafeHttpUrl('javascript:void(0)')).toBe(false);
    expect(isSafeHttpUrl('data:image/png;base64,xxx')).toBe(false);
  });

  it('Zod saveDesignSchema rejects javascript: and data: reference URLs', () => {
    const base = {
      email: 'a@b.com',
      arch: 'top' as const,
      teeth: { U4: 'plain' as const },
      metal: 'silver' as const,
    };
    expect(
      saveDesignSchema.safeParse({
        ...base,
        customReferenceUrl: 'javascript:alert(1)',
      }).success,
    ).toBe(false);
    expect(
      saveDesignSchema.safeParse({
        ...base,
        customReferenceUrl: 'data:text/html,hi',
      }).success,
    ).toBe(false);
    expect(
      saveDesignSchema.safeParse({
        ...base,
        customReferenceUrl: 'https://tiktok.com/@x',
      }).success,
    ).toBe(true);
  });
});
