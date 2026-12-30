import { fireEvent, render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import TrainingActionBar from './TrainingActionBar';

const pushMock = vi.fn();
const clearAutoLearningHandoffMock = vi.fn();
const playClickMock = vi.fn();

vi.mock('@/core/i18n/routing', () => ({
  useRouter: () => ({ push: pushMock }),
}));

vi.mock('@/features/Kana', () => ({
  useKanaSelection: () => ({ selectedGroupIndices: [10] }),
}));

vi.mock('@/features/Kanji', () => ({
  useKanjiSelection: () => ({ selectedKanji: [] }),
}));

vi.mock('@/features/Vocabulary', () => ({
  useVocabSelection: () => ({ selectedVocab: [], selectedSets: [] }),
}));

vi.mock('@/features/Preferences', () => ({
  useInputPreferences: () => ({ hotkeysOn: true }),
}));

vi.mock('@/features/Preferences/store/usePreferencesStore', () => ({
  default: (selector: (state: { showExperimentalModes: boolean }) => boolean) =>
    selector({ showExperimentalModes: false }),
}));

vi.mock('@/shared/hooks/generic/useAudio', () => ({
  useClick: () => ({ playClick: playClickMock }),
}));

vi.mock('@/shared/hooks/generic/useScrollVisibility', () => ({
  useScrollVisibility: () => true,
}));

vi.mock('@/features/Progress', () => ({
  clearAutoLearningHandoff: () => clearAutoLearningHandoffMock(),
  useAutoLearningStore: (
    selector: (state: {
      activeSelections: { kana: boolean; kanji: boolean; vocabulary: boolean };
    }) => boolean,
  ) =>
    selector({
      activeSelections: { kana: false, kanji: false, vocabulary: false },
    }),
}));

vi.mock('@/shared/ui-composite/Menu/ModeSetupMenu', () => ({
  default: () => null,
}));

describe('TrainingActionBar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation(() => ({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });
  });

  it('starts training with selected groups instead of triggering auto-learning on Go click', () => {
    const autoLearningClickMock = vi.fn();
    const autoLearningButton = document.createElement('button');
    autoLearningButton.setAttribute('data-auto-learning-dojo', 'kana');
    autoLearningButton.addEventListener('click', autoLearningClickMock);
    document.body.appendChild(autoLearningButton);

    const { container } = render(<TrainingActionBar currentDojo='kana' />);
    const buttons = container.querySelectorAll('#main-training-action-bar button');
    const goButton = buttons[buttons.length - 1];

    fireEvent.click(goButton);

    expect(clearAutoLearningHandoffMock).toHaveBeenCalledTimes(1);
    expect(pushMock).toHaveBeenCalledWith('/kana/train');
    expect(autoLearningClickMock).not.toHaveBeenCalled();

    autoLearningButton.remove();
  });

  it('starts training with selected groups instead of triggering auto-learning on Enter', () => {
    const autoLearningClickMock = vi.fn();
    const autoLearningButton = document.createElement('button');
    autoLearningButton.setAttribute('data-auto-learning-dojo', 'kana');
    autoLearningButton.addEventListener('click', autoLearningClickMock);
    document.body.appendChild(autoLearningButton);

    render(<TrainingActionBar currentDojo='kana' />);

    fireEvent.keyDown(window, { key: 'Enter' });

    expect(clearAutoLearningHandoffMock).toHaveBeenCalledTimes(1);
    expect(pushMock).toHaveBeenCalledWith('/kana/train');
    expect(autoLearningClickMock).not.toHaveBeenCalled();

    autoLearningButton.remove();
  });
});
