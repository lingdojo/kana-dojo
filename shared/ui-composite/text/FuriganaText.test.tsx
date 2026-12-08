import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import FuriganaText from './FuriganaText';

vi.mock('@/features/Preferences', () => ({
  useThemePreferences: () => ({ furiganaEnabled: true }),
}));

describe('FuriganaText', () => {
  it('removes the romaji prefix from data-formatted readings in both render paths', () => {
    const { rerender } = render(
      <FuriganaText text='男' reading='otoko おとこ' />,
    );

    expect(screen.getByText('おとこ')).not.toBeNull();
    expect(screen.queryByText('otoko おとこ')).toBeNull();

    rerender(
      <FuriganaText text='unused' reading='otoko おとこ'>
        男
      </FuriganaText>,
    );

    expect(screen.getByText('おとこ')).not.toBeNull();
    expect(screen.queryByText('otoko おとこ')).toBeNull();
  });

  it('leaves kana-only readings unchanged', () => {
    render(<FuriganaText text='男' reading='おとこ' />);

    expect(screen.getByText('おとこ')).not.toBeNull();
  });

  it('shows the reading above the kanji only for mixed kanji/kana words', () => {
    const { container } = render(<FuriganaText text='青い' reading='あおい' />);

    const readings = [...container.querySelectorAll('rt')].map(
      rt => rt.textContent,
    );
    expect(readings).toEqual(['あお']);
    expect(container.querySelector('ruby')?.textContent).toBe('青あお');
    expect(container.textContent).toBe('青あおい');
  });

  it('adds one reading per kanji part', () => {
    const { container } = render(
      <FuriganaText text='食べ物' reading='たべもの' />,
    );

    const readings = [...container.querySelectorAll('rt')].map(
      rt => rt.textContent,
    );
    expect(readings).toEqual(['た', 'もの']);
  });

  it('keeps the whole-word reading for kanji-only words', () => {
    const { container } = render(<FuriganaText text='今日' reading='きょう' />);

    expect(container.querySelectorAll('ruby')).toHaveLength(1);
    expect(container.querySelector('rt')?.textContent).toBe('きょう');
  });
});
