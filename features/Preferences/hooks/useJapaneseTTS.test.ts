import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useJapaneseTTS } from './useJapaneseTTS';

vi.mock('@/features/Preferences', () => ({
  useAudioPreferences: () => ({
    pronunciationEnabled: true,
    pronunciationVoiceName: null,
    setPronunciationVoiceName: vi.fn(),
  }),
}));

class MockSpeechSynthesisUtterance {
  text: string;
  lang = '';
  rate = 1;
  pitch = 1;
  volume = 1;
  voice: SpeechSynthesisVoice | null = null;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;

  constructor(text: string) {
    this.text = text;
  }
}

describe('useJapaneseTTS', () => {
  const jaVoice = {
    name: 'Kyoko',
    lang: 'ja-JP',
    default: true,
    localService: true,
    voiceURI: 'kyoko',
  } as SpeechSynthesisVoice;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('SpeechSynthesisUtterance', MockSpeechSynthesisUtterance);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('calls speechSynthesis.speak synchronously when nothing is currently speaking', async () => {
    const speak = vi.fn((utterance: MockSpeechSynthesisUtterance) => {
      utterance.onend?.();
    });
    const cancel = vi.fn();

    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        speaking: false,
        pending: false,
        getVoices: vi.fn(() => [jaVoice]),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        speak,
        cancel,
      },
    });

    const { result } = renderHook(() => useJapaneseTTS());

    await act(async () => {
      await result.current.speak('こんにちは');
    });

    expect(cancel).not.toHaveBeenCalled();
    expect(speak).toHaveBeenCalledTimes(1);
    const spoken = speak.mock.calls[0][0] as MockSpeechSynthesisUtterance;
    expect(spoken.lang).toBe('ja-JP');
    expect(spoken.voice).toBe(jaVoice);
  });

  it('cancels active speech and waits before speaking the next utterance', async () => {
    const speak = vi.fn((utterance: MockSpeechSynthesisUtterance) => {
      utterance.onend?.();
    });
    const cancel = vi.fn();

    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        speaking: true,
        pending: false,
        getVoices: vi.fn(() => [jaVoice]),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        speak,
        cancel,
      },
    });

    const { result } = renderHook(() => useJapaneseTTS());

    let done!: Promise<void>;
    act(() => {
      done = result.current.speak('ありがとう');
    });

    expect(cancel).toHaveBeenCalledTimes(1);
    expect(speak).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(50);
      await done;
    });

    expect(speak).toHaveBeenCalledTimes(1);
  });

  it('falls back to speaking with ja-JP lang when voices remain empty after retries', async () => {
    const speak = vi.fn((utterance: MockSpeechSynthesisUtterance) => {
      utterance.onend?.();
    });

    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        speaking: false,
        pending: false,
        getVoices: vi.fn(() => []),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        speak,
        cancel: vi.fn(),
      },
    });

    const { result } = renderHook(() => useJapaneseTTS());

    let done!: Promise<void>;
    act(() => {
      done = result.current.speak('さようなら');
    });

    await act(async () => {
      await vi.runAllTimersAsync();
      await done;
    });

    expect(speak).toHaveBeenCalledTimes(1);
    const spoken = speak.mock.calls[0][0] as MockSpeechSynthesisUtterance;
    expect(spoken.lang).toBe('ja-JP');
    expect(spoken.voice).toBeNull();
  });
});
