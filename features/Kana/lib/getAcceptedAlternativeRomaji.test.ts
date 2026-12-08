import { describe, expect, it } from 'vitest';
import { getAcceptedAlternativeRomaji } from './getAcceptedAlternativeRomaji';

describe('getAcceptedAlternativeRomaji', () => {
  it('returns null when the standard Hepburn spelling was typed', () => {
    expect(getAcceptedAlternativeRomaji('shiko', 'shiko', false)).toBeNull();
    expect(getAcceptedAlternativeRomaji(' Shi ko ', 'shiko', false)).toBeNull();
  });

  it('returns the input as typed when an alternative spelling was accepted', () => {
    // Regression for #34982: "Siko" for しこ was accepted with no hint that
    // "shiko" is the standard spelling.
    expect(getAcceptedAlternativeRomaji('Siko', 'shiko', false)).toBe('Siko');
    expect(getAcceptedAlternativeRomaji('tu', 'tsu', false)).toBe('tu');
  });

  it('keeps the case and inner spacing of the input and trims the ends', () => {
    expect(getAcceptedAlternativeRomaji('SIKO', 'shiko', false)).toBe('SIKO');
    expect(getAcceptedAlternativeRomaji(' si ko ', 'shiko', false)).toBe(
      'si ko',
    );
    expect(getAcceptedAlternativeRomaji('si　ko', 'shiko', false)).toBe(
      'si　ko',
    );
  });

  it('returns null in reverse mode and for empty input', () => {
    expect(getAcceptedAlternativeRomaji('し', 'し', true)).toBeNull();
    expect(getAcceptedAlternativeRomaji('   ', 'shi', false)).toBeNull();
  });
});
