import { describe, expect, it } from 'vitest';
import {
  filterHistory,
  getDefaultFilters,
} from '@/features/Translator/lib/historyFilters';
import type { TranslationEntry } from '@/features/Translator/types';

const entry: TranslationEntry = {
  id: '1',
  sourceText: 'cat',
  translatedText: '猫',
  sourceLanguage: 'en',
  targetLanguage: 'ja',
  timestamp: Date.now(),
} as TranslationEntry;

describe('filterHistory', () => {
  it('ignores surrounding whitespace in the search query', () => {
    const filters = { ...getDefaultFilters(), searchQuery: '  cat ' };
    expect(filterHistory([entry], filters)).toEqual([entry]);
  });
});
