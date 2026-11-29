/**
 * Helpers for the WAI-ARIA radiogroup keyboard pattern.
 * Arrow keys move + select; Tab enters/exits; only the selected option is tabbable
 * (or the first option when none is selected).
 */

export type RadioNavKey =
  | 'ArrowRight'
  | 'ArrowLeft'
  | 'ArrowDown'
  | 'ArrowUp'
  | 'Home'
  | 'End';

export function isRadioNavKey(key: string): key is RadioNavKey {
  return (
    key === 'ArrowRight' ||
    key === 'ArrowLeft' ||
    key === 'ArrowDown' ||
    key === 'ArrowUp' ||
    key === 'Home' ||
    key === 'End'
  );
}

/** Next option index for a radiogroup key, or null if the key is not a radio nav key. */
export function nextRadioIndex(
  currentIndex: number,
  length: number,
  key: string,
): number | null {
  if (length <= 0) return null;
  const i = Math.min(Math.max(currentIndex, 0), length - 1);
  switch (key) {
    case 'ArrowRight':
    case 'ArrowDown':
      return (i + 1) % length;
    case 'ArrowLeft':
    case 'ArrowUp':
      return (i - 1 + length) % length;
    case 'Home':
      return 0;
    case 'End':
      return length - 1;
    default:
      return null;
  }
}

/**
 * Index that should receive Tab focus: the selected option, or 0 when none selected.
 */
export function radioFocusIndex(selectedIndex: number, length: number): number {
  if (length <= 0) return 0;
  if (selectedIndex >= 0 && selectedIndex < length) return selectedIndex;
  return 0;
}

/** tabIndex for an option: 0 for the focus target, -1 for the rest. */
export function radioTabIndex(optionIndex: number, focusIndex: number): 0 | -1 {
  return optionIndex === focusIndex ? 0 : -1;
}
