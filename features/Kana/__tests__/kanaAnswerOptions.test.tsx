import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import useKanaStore from '@/features/Kana/store/useKanaStore';
import { kana } from '@/features/Kana/data/kana';

const { mockRandomBool, mockAdaptiveState } = vi.hoisted(() => ({
  mockRandomBool: vi.fn(() => true),
  mockAdaptiveState: {
    callCount: 0,
  },
}));

vi.mock('random-js', () => ({
  Random: class {
    bool() {
      return mockRandomBool();
    }
    integer(min: number, max: number) {
      return Math.min(max, Math.max(min, min));
    }
    real(min: number, max: number) {
      return (min + max) / 2;
    }
  },
}));

vi.mock('framer-motion', () => {
  const createMotionComponent = (Tag: 'div' | 'button' | 'p') => {
    const Component = ({
      children,
      layout: _layout,
      layoutId: _layoutId,
      variants: _variants,
      initial: _initial,
      animate: _animate,
      exit: _exit,
      transition: _transition,
      ...props
    }: React.HTMLAttributes<HTMLElement> & Record<string, unknown>) =>
      React.createElement(Tag, props, children);
    return Component;
  };
  return {
    AnimatePresence: ({ children }: { children: React.ReactNode }) => (
      <>{children}</>
    ),
    motion: {
      div: createMotionComponent('div'),
      button: createMotionComponent('button'),
      p: createMotionComponent('p'),
    },
  };
});

vi.mock('@/core/i18n/routing', () => ({
  Link: ({
    children,
    prefetch: _prefetch,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & {
    prefetch?: boolean;
  }) => <a {...props}>{children}</a>,
  usePathname: () => '/kana/train',
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock('@/features/Preferences', () => ({
  useThemePreferences: () => ({ isGlassMode: false }),
}));

vi.mock('@/shared/hooks/generic/useAudio', () => ({
  useCorrect: () => ({ playCorrect: vi.fn() }),
  useError: () => ({ playError: vi.fn(), playErrorTwice: vi.fn() }),
  useClick: () => ({ playClick: vi.fn() }),
}));

vi.mock('@/features/CrazyMode/hooks/useCrazyModeTrigger', () => ({
  useCrazyModeTrigger: () => ({ trigger: vi.fn() }),
}));

vi.mock('@/shared/hooks/game/useSmartReverseMode', () => ({
  useSmartReverseMode: () => ({
    isReverse: true,
    decideNextMode: vi.fn(),
    recordWrongAnswer: vi.fn(),
    consecutiveSameMode: 0,
  }),
}));

vi.mock('@/shared/hooks/game/useAdaptiveOptionCount', () => ({
  useAdaptiveOptionCount: () => ({
    optionCount: 4,
    recordCorrect: vi.fn(),
    recordWrong: vi.fn(),
  }),
}));

vi.mock('@/shared/hooks/generic/useHasFinePointer', () => ({
  useHasFinePointer: () => false,
}));

vi.mock('@/shared/utils/adaptiveSelection', () => ({
  getGlobalAdaptiveSelector: () => ({
    selectWeightedCharacter: (chars: string[]) => {
      if (chars.length === 0) return '';
      const idx = mockAdaptiveState.callCount % chars.length;
      mockAdaptiveState.callCount += 1;
      return chars[idx];
    },
    markCharacterSeen: vi.fn(),
    updateCharacterWeight: vi.fn(),
  }),
}));

vi.mock('@/shared/ui-composite/Game/Stars', () => ({
  default: () => <div data-testid='stars' />,
}));

import KanaTilesMode from '@/features/Kana/components/Game/TilesMode';
import KanaMCQ from '@/features/Kana/components/Game/MCQ';

describe('Kana Quiz Option Generation Regression (#28102)', () => {
  beforeEach(() => {
    mockAdaptiveState.callCount = 0;
    mockRandomBool.mockReset();
    mockRandomBool.mockReturnValue(true);
    useKanaStore.setState({ kanaGroupIndices: [] });
  });

  it('does not include conflicting same-romaji trap tiles when Hiragana and Katakana are both selected in TilesMode reverse mode', () => {
    // Select や-group (index 7: や, ゆ, よ) and ヤ-group (index 33: ヤ, ユ, ヨ).
    // All 6 items share only 3 romaji ('ya', 'yu', 'yo').
    useKanaStore.setState({ kanaGroupIndices: [7, 33] });

    render(<KanaTilesMode isHidden={false} isReverse={true} wordLength={3} />);

    const tileButtons = screen
      .getAllByRole('button')
      .map(btn => btn.textContent?.trim() ?? '')
      .filter(text => ['や', 'ゆ', 'よ', 'ヤ', 'ユ', 'ヨ'].includes(text));

    // Every rendered kana tile must correspond to a distinct romaji; there must
    // not be both Hiragana and Katakana tiles for the same romaji (e.g., や and ヤ)
    // where one is silently rejected as wrong.
    const romajiByKana = new Map<string, string>();
    [7, 33].forEach(idx => {
      kana[idx].kana.forEach((k, i) => {
        romajiByKana.set(k, kana[idx].romanji[i]);
      });
    });
    const renderedRomaji = tileButtons.map(k => romajiByKana.get(k));
    expect(new Set(renderedRomaji).size).toBe(tileButtons.length);
  });

  it('keeps reverse MCQ options stable across re-renders when multiple scripts share romaji', () => {
    useKanaStore.setState({ kanaGroupIndices: [0, 26] });
    // First render returns true -> selects Katakana; subsequent render flips false -> Hiragana
    mockRandomBool.mockReturnValueOnce(true).mockReturnValue(false);

    render(<KanaMCQ isHidden={false} />);

    const getRenderedOptions = () =>
      screen
        .getAllByRole('button')
        .map(btn => btn.firstChild?.textContent?.trim() ?? '');

    const initialOptions = getRenderedOptions();
    expect(initialOptions.length).toBeGreaterThanOrEqual(3);
    expect(initialOptions.every(Boolean)).toBe(true);

    // Click a wrong option (guaranteed at least 1 wrong option in 4 options)
    const wrongOptionText = initialOptions.find(
      opt => opt !== 'あ' && opt !== 'ア',
    );
    expect(wrongOptionText).toBeDefined();

    const wrongButton = screen
      .getAllByRole('button')
      .find(btn => btn.firstChild?.textContent?.trim() === wrongOptionText)!;

    act(() => {
      fireEvent.click(wrongButton);
    });

    // Clicking a wrong answer must NOT regenerate or swap out the displayed options mid-question
    const optionsAfterWrongClick = getRenderedOptions();
    expect(optionsAfterWrongClick).toEqual(initialOptions);
  });

  it('updates MCQ options cleanly when kanaGroupIndices populates after mount', () => {
    useKanaStore.setState({ kanaGroupIndices: [] });

    render(<KanaMCQ isHidden={false} />);

    act(() => {
      useKanaStore.setState({ kanaGroupIndices: [0] });
    });

    const optionButtons = screen.getAllByRole('button');
    const optionLabels = optionButtons.map(
      btn => btn.firstChild?.textContent?.trim() ?? '',
    );

    expect(optionLabels.length).toBeGreaterThanOrEqual(3);
    expect(
      optionLabels.every(label =>
        ['あ', 'い', 'う', 'え', 'お'].includes(label),
      ),
    ).toBe(true);
  });

  it('allows answering consecutive multi-character reverse TilesMode questions with all required kana tiles present', () => {
    useKanaStore.setState({ kanaGroupIndices: [0, 1] });

    render(<KanaTilesMode isHidden={false} isReverse={true} wordLength={2} />);

    const romajiToKana = new Map<string, string>();
    [0, 1].forEach(idx => {
      kana[idx].romanji.forEach((r, i) => {
        romajiToKana.set(r, kana[idx].kana[i]);
      });
    });

    for (let round = 0; round < 3; round += 1) {
      const promptEl = document.querySelector('p');
      const promptText = promptEl?.textContent?.trim() ?? '';
      expect(promptText.length).toBeGreaterThanOrEqual(2);

      // Parse prompt romaji tokens left-to-right (all tokens in groups 0 & 1 are 1 or 2 chars)
      const expectedKana: string[] = [];
      let remaining = promptText;
      while (remaining.length > 0) {
        const two = remaining.slice(0, 2);
        if (romajiToKana.has(two)) {
          expectedKana.push(romajiToKana.get(two)!);
          remaining = remaining.slice(2);
        } else {
          expectedKana.push(romajiToKana.get(remaining[0])!);
          remaining = remaining.slice(1);
        }
      }

      for (const k of expectedKana) {
        const tileBtn = screen
          .getAllByRole('button')
          .find(btn => btn.textContent?.trim() === k);
        expect(tileBtn).toBeDefined();
        act(() => {
          fireEvent.click(tileBtn!);
        });
      }

      const checkBtn = screen.getByRole('button', { name: /check/i });
      act(() => {
        fireEvent.click(checkBtn);
      });

      const nextBtn = screen.getByRole('button', { name: /next/i });
      expect(nextBtn).toBeTruthy();

      act(() => {
        fireEvent.click(nextBtn);
      });
    }
  });

  it('allows answering consecutive MCQ questions across Katakana and mixed scripts', () => {
    useKanaStore.setState({ kanaGroupIndices: [26, 27] });

    render(<KanaMCQ isHidden={false} />);

    const romajiToKatakana = new Map<string, string>();
    [26, 27].forEach(idx => {
      kana[idx].romanji.forEach((r, i) => {
        romajiToKatakana.set(r, kana[idx].kana[i]);
      });
    });

    for (let round = 0; round < 3; round += 1) {
      const promptText = document.querySelector('p')?.textContent?.trim() ?? '';
      const expectedOption = romajiToKatakana.get(promptText);
      expect(expectedOption).toBeDefined();

      const matchingBtn = screen
        .getAllByRole('button')
        .find(btn => btn.firstChild?.textContent?.trim() === expectedOption);
      expect(matchingBtn).toBeDefined();

      act(() => {
        fireEvent.click(matchingBtn!);
      });
    }
  });
});
