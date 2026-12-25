import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Random } from 'random-js';
import KanaTilesMode from '@/features/Kana/components/Game/TilesMode';
import useKanaStore from '@/features/Kana/store/useKanaStore';
import { useStatsStore } from '@/features/Progress';
import { getGlobalAdaptiveSelector } from '@/shared/utils/adaptiveSelection';
import { kana } from '@/features/Kana/data/kana';

vi.mock('@/core/i18n/routing', () => ({
  Link: ({
    children,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a {...props}>{children}</a>
  ),
  usePathname: () => '/kana/train',
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock('@/features/Preferences', () => ({
  useThemePreferences: () => ({ isGlassMode: false }),
}));

vi.mock('framer-motion', () => ({
  AnimatePresence: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
  motion: {
    button: ({
      children,
      layout: _layout,
      layoutId: _layoutId,
      variants: _variants,
      transition: _transition,
      ...props
    }: React.ButtonHTMLAttributes<HTMLButtonElement> &
      Record<string, unknown>) => <button {...props}>{children}</button>,
    div: ({
      children,
      variants: _variants,
      initial: _initial,
      animate: _animate,
      exit: _exit,
      transition: _transition,
      ...props
    }: React.HTMLAttributes<HTMLDivElement> & Record<string, unknown>) => (
      <div {...props}>{children}</div>
    ),
    p: ({
      children,
      initial: _initial,
      animate: _animate,
      ...props
    }: React.HTMLAttributes<HTMLParagraphElement> &
      Record<string, unknown>) => <p {...props}>{children}</p>,
  },
}));

vi.mock('@/shared/hooks/generic/useAudio', () => ({
  useCorrect: () => ({ playCorrect: vi.fn() }),
  useError: () => ({ playError: vi.fn(), playErrorTwice: vi.fn() }),
  useClick: () => ({ playClick: vi.fn() }),
}));

const adaptiveSelector = getGlobalAdaptiveSelector();

const findGroupIndex = (groupName: string) =>
  kana.findIndex(group => group.groupName === groupName);

const buildKanaToRomaji = () => {
  const map = new Map<string, string>();
  kana.forEach(group => {
    group.kana.forEach((char, idx) => {
      map.set(char, group.romanji[idx]);
    });
  });
  return map;
};

const kanaToRomaji = buildKanaToRomaji();

const getTileButtons = () =>
  screen.getAllByRole('button').filter(btn => {
    const label = btn.textContent?.trim() ?? '';
    return (
      label.length > 0 &&
      label !== 'check' &&
      label !== 'next' &&
      label !== 'try again'
    );
  });

const mockAdaptiveSequence = (sequence: string[]) => {
  let callCount = 0;
  vi.spyOn(adaptiveSelector, 'selectWeightedCharacter').mockImplementation(
    available => {
      const next = sequence[callCount % sequence.length];
      callCount += 1;
      return available.includes(next) ? next : available[0];
    },
  );
  vi.spyOn(adaptiveSelector, 'markCharacterSeen').mockImplementation(() => {});
};

describe('KanaTilesMode multiple choice validation and options', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: vi.fn().mockImplementation(() => ({
        matches: false,
        media: '',
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
    useStatsStore.getState().resetStats();
    useKanaStore.setState({
      selectedGameModeKana: 'Pick',
      kanaGroupIndices: [],
    });
  });

  it('does not offer equivalent Hiragana/Katakana duplicates in mixed reverse mode and scores correct answer', () => {
    const hR = findGroupIndex('h.b.r');
    const kR = findGroupIndex('k.b.r');
    const hRy = findGroupIndex('h.y.ry');
    const kRy = findGroupIndex('k.y.ry');
    const hT = findGroupIndex('h.b.t');

    useKanaStore.setState({
      kanaGroupIndices: [kR, hR, hRy, kRy, hT],
    });

    mockAdaptiveSequence(['ru', 'ryu', 'ri']);
    vi.spyOn(Random.prototype, 'integer').mockImplementation((min, max) =>
      Math.min(max, Math.max(min, 0)),
    );

    render(<KanaTilesMode isHidden={false} isReverse={true} wordLength={3} />);

    expect(screen.getByText('ruryuri')).toBeTruthy();

    const tileButtons = getTileButtons();
    expect(tileButtons).toHaveLength(5);

    const tileRomaji = tileButtons.map(btn =>
      kanaToRomaji.get(btn.textContent?.trim() ?? ''),
    );
    expect(new Set(tileRomaji).size).toBe(5);

    const tileByRomaji = new Map(
      tileButtons.map(btn => [
        kanaToRomaji.get(btn.textContent?.trim() ?? ''),
        btn,
      ]),
    );

    fireEvent.click(tileByRomaji.get('ru')!);
    fireEvent.click(tileByRomaji.get('ryu')!);
    fireEvent.click(tileByRomaji.get('ri')!);
    fireEvent.click(screen.getByRole('button', { name: 'check' }));

    expect(screen.getByText('Nicely done!')).toBeTruthy();
    const stats = useStatsStore.getState();
    expect(stats.numCorrectAnswers).toBe(1);
    expect(stats.numWrongAnswers).toBe(0);
    expect(stats.currentStreak).toBe(1);
    expect(stats.score).toBe(3);
  });

  it('marks wrong selections as incorrect and resets streak in mixed reverse mode', () => {
    const hR = findGroupIndex('h.b.r');
    const kR = findGroupIndex('k.b.r');
    const hRy = findGroupIndex('h.y.ry');
    const kRy = findGroupIndex('k.y.ry');
    const hT = findGroupIndex('h.b.t');

    useKanaStore.setState({
      kanaGroupIndices: [kR, hR, hRy, kRy, hT],
    });
    useStatsStore.setState({ score: 5, currentStreak: 2 });

    mockAdaptiveSequence(['ru', 'ryu', 'ri']);
    vi.spyOn(Random.prototype, 'integer').mockImplementation((min, max) =>
      Math.min(max, Math.max(min, 0)),
    );

    render(<KanaTilesMode isHidden={false} isReverse={true} wordLength={3} />);

    const tileButtons = getTileButtons();
    const tileByRomaji = new Map(
      tileButtons.map(btn => [
        kanaToRomaji.get(btn.textContent?.trim() ?? ''),
        btn,
      ]),
    );
    const wrongTile = tileButtons.find(btn => {
      const romaji = kanaToRomaji.get(btn.textContent?.trim() ?? '');
      return romaji !== 'ru' && romaji !== 'ryu' && romaji !== 'ri';
    });
    expect(wrongTile).toBeTruthy();

    fireEvent.click(tileByRomaji.get('ru')!);
    fireEvent.click(tileByRomaji.get('ryu')!);
    fireEvent.click(wrongTile!);
    fireEvent.click(screen.getByRole('button', { name: 'check' }));

    expect(screen.getByText('Wrong! Correct answer:')).toBeTruthy();
    const stats = useStatsStore.getState();
    expect(stats.numWrongAnswers).toBe(1);
    expect(stats.numCorrectAnswers).toBe(0);
    expect(stats.currentStreak).toBe(0);
    expect(stats.score).toBe(4);
  });

  it('handles mixed Hiragana/Katakana in normal mode (kana prompt -> romaji tiles)', () => {
    const hR = findGroupIndex('h.b.r');
    const kRy = findGroupIndex('k.y.ry');
    const hT = findGroupIndex('h.b.t');

    useKanaStore.setState({
      kanaGroupIndices: [hR, kRy, hT],
    });

    mockAdaptiveSequence(['る', 'リュ', 'り']);

    render(<KanaTilesMode isHidden={false} isReverse={false} wordLength={3} />);

    expect(screen.getByText('るリュり')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'ru' }));
    fireEvent.click(screen.getByRole('button', { name: 'ryu' }));
    fireEvent.click(screen.getByRole('button', { name: 'ri' }));
    fireEvent.click(screen.getByRole('button', { name: 'check' }));

    expect(screen.getByText('Nicely done!')).toBeTruthy();
    const stats = useStatsStore.getState();
    expect(stats.numCorrectAnswers).toBe(1);
    expect(stats.allTimeStats.hiraganaCorrect).toBe(2);
    expect(stats.allTimeStats.katakanaCorrect).toBe(1);
  });

  it('works in Hiragana-only mode and Katakana-only mode', () => {
    const hR = findGroupIndex('h.b.r');
    const hT = findGroupIndex('h.b.t');
    useKanaStore.setState({ kanaGroupIndices: [hR, hT] });

    mockAdaptiveSequence(['ra', 'ri', 'ru']);
    const { unmount } = render(
      <KanaTilesMode isHidden={false} isReverse={true} wordLength={3} />,
    );

    expect(screen.getByText('rariru')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'ら' }));
    fireEvent.click(screen.getByRole('button', { name: 'り' }));
    fireEvent.click(screen.getByRole('button', { name: 'る' }));
    fireEvent.click(screen.getByRole('button', { name: 'check' }));
    expect(screen.getByText('Nicely done!')).toBeTruthy();

    unmount();
    useStatsStore.getState().resetStats();

    const kR = findGroupIndex('k.b.r');
    const kT = findGroupIndex('k.b.t');
    useKanaStore.setState({ kanaGroupIndices: [kR, kT] });

    mockAdaptiveSequence(['ra', 'ri', 'ru']);
    render(<KanaTilesMode isHidden={false} isReverse={true} wordLength={3} />);

    expect(screen.getByText('rariru')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'ラ' }));
    fireEvent.click(screen.getByRole('button', { name: 'リ' }));
    fireEvent.click(screen.getByRole('button', { name: 'ル' }));
    fireEvent.click(screen.getByRole('button', { name: 'check' }));
    expect(screen.getByText('Nicely done!')).toBeTruthy();
  });

  it('avoids duplicate ji/zu kana tiles when equivalent dakuon groups are mixed', () => {
    const hZ = findGroupIndex('h.d.z');
    const hD = findGroupIndex('h.d.d');
    const kZ = findGroupIndex('k.d.z');
    const kD = findGroupIndex('k.d.d');

    useKanaStore.setState({
      kanaGroupIndices: [hZ, hD, kZ, kD],
    });

    mockAdaptiveSequence(['ji', 'zu', 'za']);

    render(<KanaTilesMode isHidden={false} isReverse={true} wordLength={3} />);

    const tileRomaji = getTileButtons().map(btn =>
      kanaToRomaji.get(btn.textContent?.trim() ?? ''),
    );
    expect(tileRomaji).toHaveLength(5);
    expect(new Set(tileRomaji).size).toBe(5);
  });
});
