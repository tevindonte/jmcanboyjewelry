import { describe, expect, it } from 'vitest';
import { serializeCustomJson } from './custom-request';
import { toPublicCustom, toPublicDesignResponse } from './public-design';

describe('toPublicDesignResponse', () => {
  it('omits finalQuote and other admin fields from the public payload', () => {
    const custom_json = serializeCustomJson({
      enabled: true,
      notes: 'Want fangs',
      referenceUrl: 'https://example.com/ref',
      contactHandle: '@secret',
      finalQuote: {
        priceUsd: 999,
        notes: 'admin only margin notes',
        savedAt: '2026-01-01T00:00:00.000Z',
        inputs: {
          metal: 'silver',
          volumeCm3: 1,
          teeth: 6,
          spotPerTroyOz: 40,
          targetMargin: 0.25,
          foundryCastingUsd: 50,
          formulaPrice: 400,
          styleSummary: 'plain',
        },
      },
    });

    const pub = toPublicDesignResponse({
      $id: 'des_1',
      arch: 'top',
      metal: 'silver',
      teeth_json: JSON.stringify({ U4: 'plain' }),
      estimate_cents: 15000,
      custom_json,
      $createdAt: '2026-01-01T00:00:00.000Z',
    });

    expect(pub.custom).not.toBeNull();
    expect(pub.custom).not.toHaveProperty('finalQuote');
    expect(JSON.stringify(pub)).not.toContain('finalQuote');
    expect(JSON.stringify(pub)).not.toContain('targetMargin');
    expect(JSON.stringify(pub)).not.toContain('foundryCasting');
    expect(JSON.stringify(pub)).not.toContain('@secret');
    expect(pub.custom?.notes).toBe('Want fangs');
    expect(pub.custom?.referenceUrl).toBe('https://example.com/ref');
  });

  it('strips unsafe referenceUrl schemes in public custom', () => {
    const custom = toPublicCustom({
      enabled: true,
      notes: 'x',
      referenceUrl: 'javascript:alert(1)',
    });
    expect(custom?.referenceUrl).toBe('');
  });
});
