import { describe, expect, it } from 'vitest';
import {
  formatCutsList,
  parseCutTextureIds,
  toggleCutTexture,
} from './cuts.config';
import {
  parseCustomJson,
  serializeCustomJson,
} from './custom-request';
import { quickOrderCheckoutPath } from './quick-order';

describe('cuts & textures', () => {
  it('saves cuts in custom_json and formats labels', () => {
    const raw = serializeCustomJson({
      enabled: false,
      notes: '',
      referenceUrl: '',
      cuts: ['diamond', 'starburst'],
    });
    const parsed = parseCustomJson(raw);
    expect(parsed?.cuts).toEqual(['diamond', 'starburst']);
    expect(formatCutsList(parsed!.cuts!)).toBe('Diamond cut, Starburst');
  });

  it('routes to quote when any chip is selected — never Stripe', () => {
    expect(
      quickOrderCheckoutPath({
        metal: 'silver',
        style: 'plain',
        finish: 'polished',
        cuts: ['trillion'],
      }),
    ).toBe('quote');
    expect(
      quickOrderCheckoutPath({
        metal: 'silver',
        style: 'plain',
        finish: 'polished',
        cuts: [],
      }),
    ).toBe('deposit');
  });

  it('ignores invalid cut ids and toggles multi-select', () => {
    expect(parseCutTextureIds(['diamond', 'nope', 'diamond', 'stardust'])).toEqual([
      'diamond',
      'stardust',
    ]);
    expect(toggleCutTexture(['diamond'], 'trillion')).toEqual([
      'diamond',
      'trillion',
    ]);
    expect(toggleCutTexture(['diamond', 'trillion'], 'diamond')).toEqual([
      'trillion',
    ]);
  });

  it('admin-facing payload retains cuts for display', () => {
    const parsed = parseCustomJson(
      JSON.stringify({
        enabled: false,
        notes: '',
        referenceUrl: '',
        cuts: ['starburst', 'stardust'],
      }),
    );
    expect(parsed?.cuts).toEqual(['starburst', 'stardust']);
    expect(formatCutsList(parsed!.cuts!)).toContain('Star dust');
  });
});
