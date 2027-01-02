import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AudioButton from './AudioButton';

const speakMock = vi.fn().mockResolvedValue(undefined);
const stopMock = vi.fn();
const refreshVoicesMock = vi.fn();

vi.mock('@/features/Preferences/hooks/useJapaneseTTS', () => ({
  useJapaneseTTS: () => ({
    speak: speakMock,
    stop: stopMock,
    isPlaying: false,
    isSupported: true,
    refreshVoices: refreshVoicesMock,
  }),
}));

vi.mock('@/features/Preferences', () => ({
  useAudioPreferences: () => ({
    pronunciationEnabled: true,
    pronunciationSpeed: 1,
    pronunciationPitch: 1,
    pronunciationAutoPlay: false,
  }),
}));

describe('AudioButton', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  it('calls speak synchronously without delay when voices are already loaded', () => {
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        getVoices: vi.fn(() => [{ name: 'Japanese', lang: 'ja-JP' }]),
      },
    });

    render(<AudioButton text='あ' variant='icon-only' />);
    fireEvent.click(screen.getByRole('button'));

    expect(refreshVoicesMock).toHaveBeenCalledTimes(1);
    expect(speakMock).toHaveBeenCalledTimes(1);
    expect(speakMock).toHaveBeenCalledWith('あ', {
      rate: 1,
      pitch: 1,
      volume: 0.8,
    });
  });

  it('waits briefly before speaking when voices have not loaded yet', async () => {
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        getVoices: vi.fn(() => []),
      },
    });

    render(<AudioButton text='か' variant='icon-only' />);
    fireEvent.click(screen.getByRole('button'));

    expect(speakMock).not.toHaveBeenCalled();

    await vi.runAllTimersAsync();

    expect(speakMock).toHaveBeenCalledTimes(1);
    expect(speakMock).toHaveBeenCalledWith('か', {
      rate: 1,
      pitch: 1,
      volume: 0.8,
    });
  });
});
