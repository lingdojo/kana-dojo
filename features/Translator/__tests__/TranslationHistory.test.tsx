import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import TranslationHistory from '../components/TranslationHistory';
import { exportHistoryToCSV } from '../lib/csvExport';
import type { TranslationEntry } from '../types';

vi.mock('@/features/Preferences', () => ({
  useThemePreferences: () => ({ isGlassMode: false }),
}));

vi.mock('../lib/csvExport', () => ({
  exportHistoryToCSV: vi.fn(),
}));

const entries: TranslationEntry[] = [
  {
    id: '1',
    sourceText: 'Hello',
    translatedText: 'こんにちは',
    sourceLanguage: 'en',
    targetLanguage: 'ja',
    timestamp: Date.UTC(2026, 0, 1),
  },
  {
    id: '2',
    sourceText: 'Good morning',
    translatedText: 'おはよう',
    sourceLanguage: 'en',
    targetLanguage: 'ja',
    timestamp: Date.UTC(2026, 0, 1),
  },
];

describe('TranslationHistory CSV export', () => {
  it('exports the visible entries and disables export when none match', () => {
    render(
      <TranslationHistory
        entries={entries}
        onSelect={vi.fn()}
        onDelete={vi.fn()}
        onClearAll={vi.fn()}
      />,
    );

    const exportButton = screen.getByRole<HTMLButtonElement>('button', {
      name: 'Export',
    });
    const search = screen.getByPlaceholderText('Search translations...');

    fireEvent.click(exportButton);
    expect(exportHistoryToCSV).toHaveBeenLastCalledWith(entries);

    fireEvent.change(search, { target: { value: 'Hello' } });
    fireEvent.click(exportButton);
    expect(exportHistoryToCSV).toHaveBeenLastCalledWith([entries[0]]);

    fireEvent.change(search, { target: { value: 'no match' } });
    fireEvent.click(exportButton);
    expect(exportButton.disabled).toBe(true);
    expect(exportHistoryToCSV).toHaveBeenCalledTimes(2);

    fireEvent.click(screen.getByRole('button', { name: 'Clear Filters' }));
    expect(exportButton.disabled).toBe(false);
    fireEvent.click(exportButton);
    expect(exportHistoryToCSV).toHaveBeenLastCalledWith(entries);
  });
});
