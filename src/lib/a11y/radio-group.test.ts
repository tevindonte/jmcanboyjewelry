import { describe, expect, it } from 'vitest';
import {
  isRadioNavKey,
  nextRadioIndex,
  radioFocusIndex,
  radioTabIndex,
} from './radio-group';

describe('radiogroup keyboard helpers', () => {
  it('moves with arrows and wraps', () => {
    expect(nextRadioIndex(0, 3, 'ArrowRight')).toBe(1);
    expect(nextRadioIndex(2, 3, 'ArrowRight')).toBe(0);
    expect(nextRadioIndex(0, 3, 'ArrowLeft')).toBe(2);
    expect(nextRadioIndex(1, 3, 'ArrowDown')).toBe(2);
    expect(nextRadioIndex(1, 3, 'ArrowUp')).toBe(0);
  });

  it('supports Home and End', () => {
    expect(nextRadioIndex(2, 4, 'Home')).toBe(0);
    expect(nextRadioIndex(0, 4, 'End')).toBe(3);
  });

  it('ignores non-nav keys', () => {
    expect(nextRadioIndex(1, 3, 'Tab')).toBeNull();
    expect(nextRadioIndex(1, 3, 'Enter')).toBeNull();
    expect(isRadioNavKey('Tab')).toBe(false);
    expect(isRadioNavKey('ArrowRight')).toBe(true);
  });

  it('returns null for empty groups', () => {
    expect(nextRadioIndex(0, 0, 'ArrowRight')).toBeNull();
  });

  it('focuses selected option, else first', () => {
    expect(radioFocusIndex(2, 4)).toBe(2);
    expect(radioFocusIndex(-1, 4)).toBe(0);
    expect(radioFocusIndex(99, 4)).toBe(0);
  });

  it('only the focus target is in the tab order', () => {
    const focus = radioFocusIndex(1, 3);
    expect(radioTabIndex(0, focus)).toBe(-1);
    expect(radioTabIndex(1, focus)).toBe(0);
    expect(radioTabIndex(2, focus)).toBe(-1);
  });

  it('when none selected, only the first option is tabbable', () => {
    const focus = radioFocusIndex(-1, 3);
    expect(radioTabIndex(0, focus)).toBe(0);
    expect(radioTabIndex(1, focus)).toBe(-1);
    expect(radioTabIndex(2, focus)).toBe(-1);
  });
});
