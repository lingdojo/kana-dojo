import { describe, it, expect } from 'vitest';
import { translateHistoryToCSV, withUtf8Bom } from '../lib/csvExport';
import type { TranslationEntry } from '../types';

const entry = (overrides: Partial<TranslationEntry>): TranslationEntry => ({
  id: '1',
  sourceText: 'hello',
  translatedText: 'こんにちは',
  sourceLanguage: 'en',
  targetLanguage: 'ja',
  timestamp: 0,
  ...overrides,
});

const dataRow = (csv: string) => csv.slice(csv.indexOf('\n') + 1);

describe('translateHistoryToCSV', () => {
  it('returns an empty string for an empty history', () => {
    expect(translateHistoryToCSV([])).toBe('');
  });

  it('quotes a field that contains a comma, a quote or a newline', () => {
    const csv = translateHistoryToCSV([
      entry({ sourceText: 'a, b', translatedText: 'say "hi"\nthere' }),
    ]);
    expect(dataRow(csv)).toContain('"a, b"');
    expect(dataRow(csv)).toContain('"say ""hi""\nthere"');
  });

  it('quotes a field that contains a carriage return', () => {
    const csv = translateHistoryToCSV([
      entry({ sourceText: 'line one\rline two' }),
    ]);
    expect(dataRow(csv)).toContain('"line one\rline two"');
  });
});

describe('withUtf8Bom', () => {
  it('puts a byte order mark in front of the content', () => {
    expect(withUtf8Bom('a,b')).toBe('\uFEFFa,b');
  });

  it('does not add a second byte order mark', () => {
    expect(withUtf8Bom('\uFEFFa,b')).toBe('\uFEFFa,b');
  });
});
