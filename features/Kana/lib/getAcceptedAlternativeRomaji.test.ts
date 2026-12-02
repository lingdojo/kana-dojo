import { describe, expect, it } from 'vitest';
import { getAcceptedAlternativeRomaji } from './getAcceptedAlternativeRomaji';

describe('getAcceptedAlternativeRomaji', () => {
  it('returns null when the standard Hepburn spelling was typed', () => {
    expect(getAcceptedAlternativeRomaji('shiko', 'shiko', false)).toBeNull();
    expect(getAcceptedAlternativeRomaji(' Shi ko ', 'shiko', false)).toBeNull();
  });

  it('returns the normalized input when an alternative spelling was accepted', () => {
    // Regression for #34982: "Siko" for しこ was accepted with no hint that
    // "shiko" is the standard spelling.
    expect(getAcceptedAlternativeRomaji('Siko', 'shiko', false)).toBe('siko');
    expect(getAcceptedAlternativeRomaji('tu', 'tsu', false)).toBe('tu');
  });

  it('returns null in reverse mode and for empty input', () => {
    expect(getAcceptedAlternativeRomaji('し', 'し', true)).toBeNull();
    expect(getAcceptedAlternativeRomaji('   ', 'shi', false)).toBeNull();
  });
});
