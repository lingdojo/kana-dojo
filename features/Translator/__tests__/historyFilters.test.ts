import { describe, expect, it } from 'vitest';

import { filterHistory, getDefaultFilters } from '../lib/historyFilters';
import type { TranslationEntry } from '../types';

const morning: TranslationEntry = {
  id: 'morning',
  sourceText: 'Good morning',
  translatedText: 'おはよう',
  romanization: 'Ohayou',
  sourceLanguage: 'en',
  targetLanguage: 'ja',
  timestamp: 0,
};
const evening: TranslationEntry = {
  ...morning,
  id: 'evening',
  sourceText: 'Good evening',
  translatedText: 'こんばんは',
  romanization: 'Konbanwa',
};
const entries = [morning, evening];

describe('filterHistory search', () => {
  it.each([' \tGOOD MORNING\n ', ' おはよう ', '  OHAYOU '])(
    'matches source, translation, or romanization for a padded query (%j)',
    searchQuery => {
      expect(
        filterHistory(entries, { ...getDefaultFilters(), searchQuery }),
      ).toEqual([morning]);
    },
  );

  it('leaves other filters in effect for a whitespace-only query', () => {
    expect(
      filterHistory(entries, {
        ...getDefaultFilters(),
        searchQuery: ' \t ',
        sourceLanguage: 'ja',
      }),
    ).toEqual([]);
  });
});
