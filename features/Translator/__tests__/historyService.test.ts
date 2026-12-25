import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  clearAll,
  deleteEntry,
  loadHistory,
  saveEntry,
} from '../services/historyService';
import type { TranslationEntry } from '../types';

const storage = vi.hoisted(() => ({
  getItem: vi.fn(),
  setItem: vi.fn(),
}));

vi.mock('localforage', () => ({
  default: { createInstance: () => storage },
}));

const older: TranslationEntry = {
  id: 'older',
  sourceText: 'Hello',
  translatedText: 'こんにちは',
  sourceLanguage: 'en',
  targetLanguage: 'ja',
  timestamp: 1,
};

const newer: TranslationEntry = {
  ...older,
  id: 'newer',
  sourceText: 'Good evening',
  translatedText: 'こんばんは',
  timestamp: 2,
};

describe('translation history mutations', () => {
  let stored: TranslationEntry[];

  beforeEach(() => {
    stored = [];
    storage.getItem.mockReset();
    storage.setItem.mockReset();
    storage.getItem.mockImplementation(async () => structuredClone(stored));
    storage.setItem.mockImplementation(async (_key, value) => {
      stored = structuredClone(value);
      return value;
    });
  });

  it('retains both entries when saves overlap', async () => {
    await Promise.all([saveEntry(older), saveEntry(newer)]);

    expect(await loadHistory()).toEqual([newer, older]);
  });

  it('does not resurrect an entry when saving after a delete', async () => {
    stored = [older];

    await Promise.all([deleteEntry(older.id), saveEntry(newer)]);

    expect(await loadHistory()).toEqual([newer]);
  });

  it('preserves call order when clearing during a save', async () => {
    await Promise.all([saveEntry(older), clearAll()]);

    expect(await loadHistory()).toEqual([]);
  });

  it('does not overwrite history after a read failure and allows later writes', async () => {
    stored = [older];
    storage.getItem.mockRejectedValueOnce(new Error('Storage unavailable'));
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      await expect(saveEntry(newer)).rejects.toThrow('Storage unavailable');
      expect(storage.setItem).not.toHaveBeenCalled();
      expect(await saveEntry(newer)).toEqual([newer, older]);
    } finally {
      log.mockRestore();
    }
  });
});
