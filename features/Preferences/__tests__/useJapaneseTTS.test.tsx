import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useJapaneseTTS } from '@/features/Preferences/hooks/useJapaneseTTS';
import { useAudioPreferences } from '@/features/Preferences';

vi.mock('@/features/Preferences', () => ({
  useAudioPreferences: vi.fn(),
}));

interface MockUtterance {
  text: string;
  lang: string;
  rate: number;
  pitch: number;
  volume: number;
  voice: SpeechSynthesisVoice | null;
  onstart: ((event: Event) => void) | null;
  onend: ((event: Event) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
}

const createMockVoice = (name: string, lang: string): SpeechSynthesisVoice =>
  ({
    name,
    lang,
    default: false,
    localService: true,
    voiceURI: name,
  }) as SpeechSynthesisVoice;

describe('useJapaneseTTS', () => {
  let mockVoices: SpeechSynthesisVoice[];
  let listeners: Map<string, Set<EventListener>>;
  let spokenUtterances: MockUtterance[];
  let mockSpeechSynthesis: {
    getVoices: ReturnType<typeof vi.fn>;
    speak: ReturnType<typeof vi.fn>;
    cancel: ReturnType<typeof vi.fn>;
    addEventListener: ReturnType<typeof vi.fn>;
    removeEventListener: ReturnType<typeof vi.fn>;
    speaking: boolean;
    pending: boolean;
  };
  let setPronunciationVoiceNameMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.useFakeTimers();
    mockVoices = [];
    listeners = new Map();
    spokenUtterances = [];
    setPronunciationVoiceNameMock = vi.fn();

    vi.mocked(useAudioPreferences).mockReturnValue({
      pronunciationEnabled: true,
      pronunciationVoiceName: null,
      setPronunciationVoiceName: setPronunciationVoiceNameMock,
    } as unknown as ReturnType<typeof useAudioPreferences>);

    mockSpeechSynthesis = {
      getVoices: vi.fn(() => mockVoices),
      speak: vi.fn((utterance: MockUtterance) => {
        spokenUtterances.push(utterance);
      }),
      cancel: vi.fn(() => {
        mockSpeechSynthesis.speaking = false;
        mockSpeechSynthesis.pending = false;
      }),
      addEventListener: vi.fn((event: string, cb: EventListener) => {
        if (!listeners.has(event)) {
          listeners.set(event, new Set());
        }
        listeners.get(event)!.add(cb);
      }),
      removeEventListener: vi.fn((event: string, cb: EventListener) => {
        listeners.get(event)?.delete(cb);
      }),
      speaking: false,
      pending: false,
    };

    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      writable: true,
      value: mockSpeechSynthesis,
    });

    const MockSpeechSynthesisUtterance = vi.fn(function (
      this: MockUtterance,
      text: string,
    ) {
      this.text = text;
      this.lang = '';
      this.rate = 1;
      this.pitch = 1;
      this.volume = 1;
      this.voice = null;
      this.onstart = null;
      this.onend = null;
      this.onerror = null;
    });

    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      configurable: true,
      writable: true,
      value: MockSpeechSynthesisUtterance,
    });
    Object.defineProperty(globalThis, 'SpeechSynthesisUtterance', {
      configurable: true,
      writable: true,
      value: MockSpeechSynthesisUtterance,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it('selects Japanese voices preferring ja-JP and respects saved preference', () => {
    const enVoice = createMockVoice('Samantha', 'en-US');
    const jaShort = createMockVoice('Kyoko', 'ja');
    const jaFull = createMockVoice('Google 日本語', 'ja-JP');
    const jaAlt = createMockVoice('O-Ren', 'ja-JP');
    mockVoices = [enVoice, jaShort, jaFull, jaAlt];

    const { result } = renderHook(() => useJapaneseTTS());

    expect(result.current.isSupported).toBe(true);
    expect(result.current.hasJapaneseVoices).toBe(true);
    expect(result.current.availableVoices.map(v => v.name)).toEqual([
      'Google 日本語',
      'O-Ren',
      'Kyoko',
    ]);
    expect(result.current.currentVoice?.name).toBe('Google 日本語');

    vi.mocked(useAudioPreferences).mockReturnValue({
      pronunciationEnabled: true,
      pronunciationVoiceName: 'O-Ren',
      setPronunciationVoiceName: setPronunciationVoiceNameMock,
    } as unknown as ReturnType<typeof useAudioPreferences>);

    const { result: preferredResult } = renderHook(() => useJapaneseTTS());
    expect(preferredResult.current.currentVoice?.name).toBe('O-Ren');
  });

  it('still invokes speechSynthesis.speak with lang=ja-JP when getVoices() returns an empty list', async () => {
    mockVoices = [];
    const { result } = renderHook(() => useJapaneseTTS());

    expect(result.current.isSupported).toBe(true);
    expect(result.current.hasJapaneseVoices).toBe(false);
    expect(result.current.availableVoices).toEqual([]);

    let resolved = false;
    let speakPromise!: Promise<void>;
    act(() => {
      speakPromise = result.current.speak('こんにちは').then(() => {
        resolved = true;
      });
    });

    await act(async () => {
      vi.advanceTimersByTime(100);
    });

    expect(mockSpeechSynthesis.speak).toHaveBeenCalledTimes(1);
    const utterance = spokenUtterances[0];
    expect(utterance.text).toBe('こんにちは');
    expect(utterance.lang).toBe('ja-JP');
    expect(utterance.voice).toBeNull();

    act(() => {
      utterance.onstart?.(new Event('start'));
    });
    expect(result.current.isPlaying).toBe(true);

    await act(async () => {
      utterance.onend?.(new Event('end'));
      await speakPromise;
    });
    expect(resolved).toBe(true);
    expect(result.current.isPlaying).toBe(false);
  });

  it('loads voices asynchronously when voiceschanged fires', () => {
    mockVoices = [];
    const { result } = renderHook(() => useJapaneseTTS());

    expect(result.current.hasJapaneseVoices).toBe(false);
    expect(result.current.availableVoices).toEqual([]);

    const jaVoice = createMockVoice('Google 日本語', 'ja-JP');
    mockVoices = [jaVoice];

    act(() => {
      listeners
        .get('voiceschanged')
        ?.forEach(cb => cb(new Event('voiceschanged')));
    });

    expect(result.current.hasJapaneseVoices).toBe(true);
    expect(result.current.currentVoice?.name).toBe('Google 日本語');
  });

  it('does not fall back to an English voice when no Japanese voice is available', async () => {
    const enVoice = createMockVoice('Samantha', 'en-US');
    mockVoices = [enVoice];

    const { result } = renderHook(() => useJapaneseTTS());

    expect(result.current.isSupported).toBe(true);
    expect(result.current.hasJapaneseVoices).toBe(false);
    expect(result.current.availableVoices).toEqual([]);
    expect(result.current.currentVoice).toBeNull();

    let speakPromise!: Promise<void>;
    act(() => {
      speakPromise = result.current.speak('ねこ');
    });

    await act(async () => {
      vi.advanceTimersByTime(100);
    });

    expect(mockSpeechSynthesis.speak).toHaveBeenCalledTimes(1);
    const utterance = spokenUtterances[0];
    expect(utterance.lang).toBe('ja-JP');
    expect(utterance.voice).toBeNull();

    await act(async () => {
      utterance.onend?.(new Event('end'));
      await speakPromise;
    });
  });

  it('resets isPlaying and resolves on playback errors', async () => {
    const { result } = renderHook(() => useJapaneseTTS());

    let speakPromise!: Promise<void>;
    act(() => {
      speakPromise = result.current.speak('いぬ');
    });

    await act(async () => {
      vi.advanceTimersByTime(100);
    });

    const utterance = spokenUtterances[0];
    act(() => {
      utterance.onstart?.(new Event('start'));
    });
    expect(result.current.isPlaying).toBe(true);

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await act(async () => {
      utterance.onerror?.({ error: 'synthesis-failed' });
      await speakPromise;
    });

    expect(warnSpy).toHaveBeenCalledWith('TTS Error:', 'synthesis-failed');
    expect(result.current.isPlaying).toBe(false);
  });

  it('handles missing speechSynthesis gracefully without throwing', async () => {
    // @ts-expect-error testing unsupported environment
    delete window.speechSynthesis;

    const { result } = renderHook(() => useJapaneseTTS());

    expect(result.current.isSupported).toBe(false);

    await act(async () => {
      await expect(result.current.speak('さくら')).resolves.toBeUndefined();
    });
    expect(result.current.isPlaying).toBe(false);
  });

  it('cancels previous speech on rapid clicks and resets state on stop()', async () => {
    const jaVoice = createMockVoice('Google 日本語', 'ja-JP');
    mockVoices = [jaVoice];
    const { result } = renderHook(() => useJapaneseTTS());

    mockSpeechSynthesis.speaking = true;

    let firstResolved = false;
    let secondPromise!: Promise<void>;

    act(() => {
      void result.current.speak('ひとつ').then(() => {
        firstResolved = true;
      });
      secondPromise = result.current.speak('ふたつ');
    });

    await act(async () => {
      vi.advanceTimersByTime(100);
    });

    expect(mockSpeechSynthesis.cancel).toHaveBeenCalled();
    expect(mockSpeechSynthesis.speak).toHaveBeenCalledTimes(1);
    expect(spokenUtterances[0].text).toBe('ふたつ');

    act(() => {
      spokenUtterances[0].onstart?.(new Event('start'));
    });
    expect(result.current.isPlaying).toBe(true);

    act(() => {
      result.current.stop();
    });
    expect(mockSpeechSynthesis.cancel).toHaveBeenCalled();
    expect(result.current.isPlaying).toBe(false);

    await act(async () => {
      spokenUtterances[0].onend?.(new Event('end'));
      await secondPromise;
    });
    expect(firstResolved).toBe(true);
  });

  it('prevents pending delayed speech if stop() is called before the cancel delay elapses', async () => {
    const jaVoice = createMockVoice('Google 日本語', 'ja-JP');
    mockVoices = [jaVoice];
    const { result } = renderHook(() => useJapaneseTTS());

    mockSpeechSynthesis.speaking = true;

    let cancelledPromise!: Promise<void>;
    let resolved = false;
    act(() => {
      cancelledPromise = result.current.speak('みっつ').then(() => {
        resolved = true;
      });
      result.current.stop();
    });

    await act(async () => {
      vi.advanceTimersByTime(100);
      await cancelledPromise;
    });

    expect(mockSpeechSynthesis.speak).not.toHaveBeenCalled();
    expect(resolved).toBe(true);
    expect(result.current.isPlaying).toBe(false);
  });

  it('preserves and clamps rate, pitch, and volume preferences and skips when disabled', async () => {
    const jaVoice = createMockVoice('Google 日本語', 'ja-JP');
    mockVoices = [jaVoice];

    const { result } = renderHook(() => useJapaneseTTS());

    let speakPromise!: Promise<void>;
    act(() => {
      speakPromise = result.current.speak('みず', {
        rate: 2.5,
        pitch: 0.2,
        volume: 0.65,
      });
    });

    await act(async () => {
      vi.advanceTimersByTime(100);
    });

    const utterance = spokenUtterances[0];
    expect(utterance.rate).toBe(1.5);
    expect(utterance.pitch).toBe(0.5);
    expect(utterance.volume).toBe(0.65);

    await act(async () => {
      utterance.onend?.(new Event('end'));
      await speakPromise;
    });

    vi.mocked(useAudioPreferences).mockReturnValue({
      pronunciationEnabled: false,
      pronunciationVoiceName: null,
      setPronunciationVoiceName: setPronunciationVoiceNameMock,
    } as unknown as ReturnType<typeof useAudioPreferences>);

    const { result: disabledResult } = renderHook(() => useJapaneseTTS());
    await act(async () => {
      await disabledResult.current.speak('ひ');
    });
    expect(mockSpeechSynthesis.speak).toHaveBeenCalledTimes(1);
  });
});
