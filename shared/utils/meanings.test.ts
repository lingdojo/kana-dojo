import { describe, expect, it } from 'vitest';
import {
  normalizeAnswerValue,
  normalizeMeaningAnswer,
} from '@/shared/utils/meanings';

describe('normalizeAnswerValue', () => {
  it('trims, lowercases, and applies NFC normalization', () => {
    expect(normalizeAnswerValue('  Ｈｅｌｌｏ  ')).toBe('ｈｅｌｌｏ');
    expect(normalizeAnswerValue('たへ\u3099る')).toBe('たべる');
  });

  it('strips invisible format characters introduced by copy-paste', () => {
    expect(normalizeAnswerValue('\uFEFFAmerica\u200B')).toBe('america');
    expect(normalizeAnswerValue('to\u200C\u200D\u2060\u00AD speak')).toBe(
      'to speak',
    );
  });

  it('collapses repeated, non-breaking, and full-width spaces', () => {
    expect(normalizeAnswerValue('United\u00A0\u00A0States')).toBe(
      'united states',
    );
    expect(normalizeAnswerValue('well\u3000then')).toBe('well then');
    expect(normalizeAnswerValue('  to   the\tpoint  ')).toBe('to the point');
  });
});

describe('normalizeMeaningAnswer', () => {
  it('folds the ellipsis character and runs of dots to "..."', () => {
    expect(normalizeMeaningAnswer('well then…')).toBe('well then...');
    expect(normalizeMeaningAnswer('well then...')).toBe('well then...');
    expect(normalizeMeaningAnswer('well then....')).toBe('well then...');
  });

  it('strips an optional leading article or infinitive', () => {
    expect(normalizeMeaningAnswer('a matter')).toBe('matter');
    expect(normalizeMeaningAnswer('to speak')).toBe('speak');
  });

  it('preserves compound prefixes that could change meaning', () => {
    expect(normalizeMeaningAnswer('to the point')).toBe('to the point');
  });
});
