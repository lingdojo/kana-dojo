'use client';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { useAudioPreferences } from '@/features/Preferences';

interface JapaneseVoice {
  name: string;
  lang: string;
  voice: SpeechSynthesisVoice;
}

const hasSpeechSynthesisSupport = (): boolean =>
  typeof window !== 'undefined' &&
  'speechSynthesis' in window &&
  typeof SpeechSynthesisUtterance !== 'undefined';

const isJapaneseVoice = (voice: SpeechSynthesisVoice): boolean => {
  const lowerName = voice.name.toLowerCase();
  return (
    voice.lang.startsWith('ja') ||
    lowerName.includes('japanese') ||
    lowerName.includes('japan')
  );
};

const getSortedJapaneseVoices = (
  voices: SpeechSynthesisVoice[],
): JapaneseVoice[] =>
  voices
    .filter(isJapaneseVoice)
    .map(voice => ({
      name: voice.name,
      lang: voice.lang,
      voice,
    }))
    .sort((a, b) => {
      if (a.lang === 'ja-JP' && b.lang !== 'ja-JP') return -1;
      if (b.lang === 'ja-JP' && a.lang !== 'ja-JP') return 1;
      if (a.lang.startsWith('ja') && !b.lang.startsWith('ja')) return -1;
      if (b.lang.startsWith('ja') && !a.lang.startsWith('ja')) return 1;
      return a.name.localeCompare(b.name);
    });

const selectPreferredJapaneseVoice = (
  japaneseVoices: JapaneseVoice[],
  preferredName: string | null,
): JapaneseVoice | null => {
  const preferred = preferredName
    ? japaneseVoices.find(v => v.name === preferredName) || null
    : null;
  return preferred || japaneseVoices[0] || null;
};

export const useJapaneseTTS = () => {
  const {
    pronunciationEnabled,
    pronunciationVoiceName,
    setPronunciationVoiceName,
  } = useAudioPreferences();

  const [isPlaying, setIsPlaying] = useState(false);
  const [voiceTick, setVoiceTick] = useState(0);
  const [selectedVoiceOverride, setSelectedVoiceOverride] =
    useState<JapaneseVoice | null>(null);

  // SSR-safe check for browser environment
  const isClient = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  const isSupported = isClient && hasSpeechSynthesisSupport();

  const availableVoices = useMemo(() => {
    void voiceTick;
    if (!isSupported) return [];
    return getSortedJapaneseVoices(speechSynthesis.getVoices());
  }, [isSupported, voiceTick]);

  const hasJapaneseVoices = availableVoices.length > 0;

  const currentVoice = useMemo(
    () =>
      selectedVoiceOverride ||
      selectPreferredJapaneseVoice(availableVoices, pronunciationVoiceName),
    [availableVoices, pronunciationVoiceName, selectedVoiceOverride],
  );

  // Use ref to store current voice for access in callbacks without stale closures
  const currentVoiceRef = useRef<JapaneseVoice | null>(currentVoice);
  const speakRequestIdRef = useRef(0);

  useEffect(() => {
    currentVoiceRef.current = currentVoice;
  }, [currentVoice]);

  const refreshVoices = useCallback(() => {
    if (!isSupported) return;
    setVoiceTick(tick => tick + 1);
  }, [isSupported]);

  // Listen for asynchronous voice loading
  useEffect(() => {
    if (!isSupported) return;

    const handleVoicesChanged = () => {
      setVoiceTick(tick => tick + 1);
    };

    speechSynthesis.addEventListener('voiceschanged', handleVoicesChanged);

    const isFirefox = /Firefox/i.test(navigator.userAgent);
    const retryDelays = isFirefox ? [100, 500, 1000, 2000] : [100, 500];
    const timerIds = retryDelays.map(delay =>
      setTimeout(handleVoicesChanged, delay),
    );

    return () => {
      speechSynthesis.removeEventListener('voiceschanged', handleVoicesChanged);
      timerIds.forEach(clearTimeout);
    };
  }, [isSupported]);

  const speak = useCallback(
    (
      text: string,
      options?: {
        rate?: number;
        pitch?: number;
        volume?: number;
        voice?: JapaneseVoice;
      },
    ) => {
      if (
        !isClient ||
        !pronunciationEnabled ||
        !hasSpeechSynthesisSupport() ||
        !text.trim()
      ) {
        return Promise.resolve();
      }

      return new Promise<void>(resolve => {
        const requestId = ++speakRequestIdRef.current;

        const finishWithError = (error: unknown) => {
          console.warn('Speech synthesis error:', error);
          if (requestId === speakRequestIdRef.current) {
            setIsPlaying(false);
          }
          resolve();
        };

        try {
          const voices = speechSynthesis.getVoices();
          const japaneseVoices = getSortedJapaneseVoices(voices);

          const utterance = new SpeechSynthesisUtterance(text);
          utterance.lang = 'ja-JP';

          // Validate and apply rate (0.5-1.5)
          const rate = options?.rate ?? 1.0;
          utterance.rate = Math.max(0.5, Math.min(1.5, rate));

          // Validate and apply pitch (0.5-1.5)
          const pitch = options?.pitch ?? 1.0;
          utterance.pitch = Math.max(0.5, Math.min(1.5, pitch));

          // Validate and apply volume (0-1)
          const volume = options?.volume ?? 0.8;
          utterance.volume = Math.max(0, Math.min(1, volume));

          // Select a Japanese voice if available; otherwise leave utterance.voice unset
          // so the browser uses its default ja-JP speech engine rather than an English fallback.
          const selectedVoice = options?.voice || currentVoiceRef.current;
          if (selectedVoice) {
            const matchedVoice = voices.find(
              v =>
                v.name === selectedVoice.name && v.lang === selectedVoice.lang,
            );
            if (matchedVoice && isJapaneseVoice(matchedVoice)) {
              utterance.voice = matchedVoice;
            } else if (japaneseVoices.length > 0) {
              utterance.voice = japaneseVoices[0].voice;
            }
          } else if (japaneseVoices.length > 0) {
            utterance.voice = japaneseVoices[0].voice;
          }

          utterance.onstart = () => {
            if (requestId !== speakRequestIdRef.current) return;
            setIsPlaying(true);
          };

          utterance.onend = () => {
            if (requestId !== speakRequestIdRef.current) {
              resolve();
              return;
            }
            setIsPlaying(false);
            resolve();
          };

          utterance.onerror = event => {
            if (requestId !== speakRequestIdRef.current) {
              resolve();
              return;
            }

            if (event.error !== 'interrupted') {
              console.warn('TTS Error:', event.error);
            }
            setIsPlaying(false);
            resolve();
          };

          const wasActive = speechSynthesis.speaking || speechSynthesis.pending;
          if (wasActive) {
            speechSynthesis.cancel();
            setTimeout(() => {
              if (requestId !== speakRequestIdRef.current) {
                resolve();
                return;
              }
              try {
                speechSynthesis.speak(utterance);
              } catch (error) {
                finishWithError(error);
              }
            }, 50);
          } else {
            speechSynthesis.speak(utterance);
          }
        } catch (error) {
          finishWithError(error);
        }
      });
    },
    [isClient, pronunciationEnabled],
  );

  const stop = useCallback(() => {
    speakRequestIdRef.current += 1;
    if (isClient && hasSpeechSynthesisSupport()) {
      speechSynthesis.cancel();
      setIsPlaying(false);
    }
  }, [isClient]);

  const setVoice = useCallback(
    (voice: JapaneseVoice) => {
      setSelectedVoiceOverride(voice);
      setPronunciationVoiceName(voice?.name ?? null);
      // Update ref immediately to avoid race conditions
      currentVoiceRef.current = voice;
    },
    [setPronunciationVoiceName],
  );

  return {
    speak,
    stop,
    setVoice,
    refreshVoices,
    isPlaying,
    isSupported,
    availableVoices,
    currentVoice,
    hasJapaneseVoices,
  };
};
