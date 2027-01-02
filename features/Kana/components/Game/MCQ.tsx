'use client';
import clsx from 'clsx';
import { useState, useEffect, useRef, useMemo, useCallback, memo } from 'react';
import useKanaStore from '@/features/Kana/store/useKanaStore';
import type { KanaCharacter } from '@/features/Kana/lib/flattenKanaGroup';
import {
  buildKanaMcqOptions,
  getUniqueKanaItems,
  selectKanaMcqQuestion,
} from '@/features/Kana/lib/kanaQuizOptions';
import { useCorrect, useError } from '@/shared/hooks/generic/useAudio';
// import GameIntel from '@/shared/ui-composite/Game/GameIntel';
import { buttonBorderStyles } from '@/shared/utils/styles';
import { mcqKeyMappings } from '@/shared/utils/keyMappings';
import { useStatsStore } from '@/features/Progress';
import { useShallow } from 'zustand/react/shallow';
import Stars from '@/shared/ui-composite/Game/Stars';
import { useCrazyModeTrigger } from '@/features/CrazyMode/hooks/useCrazyModeTrigger';
import { getGlobalAdaptiveSelector } from '@/shared/utils/adaptiveSelection';
import { useSmartReverseMode } from '@/shared/hooks/game/useSmartReverseMode';
import { useAdaptiveOptionCount } from '@/shared/hooks/game/useAdaptiveOptionCount';
import useClassicSessionStore from '@/shared/store/useClassicSessionStore';

// Get the global adaptive selector for weighted character selection
const adaptiveSelector = getGlobalAdaptiveSelector();

// Helper function to determine if a kana character is hiragana or katakana
const isHiragana = (char: string): boolean => {
  // Hiragana Unicode range: U+3040 to U+309F
  const code = char.charCodeAt(0);
  return code >= 0x3040 && code <= 0x309f;
};

const isKatakana = (char: string): boolean => {
  // Katakana Unicode range: U+30A0 to U+30FF
  const code = char.charCodeAt(0);
  return code >= 0x30a0 && code <= 0x30ff;
};

// Memoized option button component to prevent unnecessary re-renders
interface OptionButtonProps {
  variantChar: string;
  index: number;
  isWrong: boolean;
  onClick: (char: string) => void;
  buttonRef?: (elem: HTMLButtonElement | null) => void;
}

const OptionButton = memo(
  ({ variantChar, index, isWrong, onClick, buttonRef }: OptionButtonProps) => {
    return (
      <button
        ref={buttonRef}
        key={variantChar + index}
        type='button'
        disabled={isWrong}
        className={clsx(
          'relative flex w-full flex-row items-center justify-center gap-1 pt-3 pb-6 text-5xl font-semibold sm:w-1/5',
          buttonBorderStyles,
          'border-b-4',
          isWrong &&
            'text-(--border-color) hover:border-(--border-color) hover:bg-(--card-color)',
          !isWrong &&
            'border-(--secondary-color)/50 text-(--secondary-color) hover:border-(--secondary-color)',
        )}
        onClick={() => onClick(variantChar)}
      >
        <span>{variantChar}</span>
        <span
          className={clsx(
            'absolute top-1/2 right-4 hidden h-5 min-w-5 -translate-y-1/2 items-center justify-center rounded-full bg-(--border-color) px-1 text-xs leading-none lg:inline-flex',
            isWrong ? 'text-(--border-color)' : 'text-(--secondary-color)',
          )}
        >
          {index + 1}
        </span>
      </button>
    );
  },
);

OptionButton.displayName = 'OptionButton';

interface KanaMCQProps {
  isHidden: boolean;
}

const KanaMCQ = ({ isHidden }: KanaMCQProps) => {
  const logAttempt = useClassicSessionStore(state => state.logAttempt);
  const { isReverse, decideNextMode, recordWrongAnswer } =
    useSmartReverseMode();
  const {
    optionCount,
    recordCorrect: recordDifficultyCorrect,
    recordWrong: recordDifficultyWrong,
  } = useAdaptiveOptionCount({
    minOptions: 3,
    maxOptions: 6,
    streakPerLevel: 5,
    wrongsToDecrease: 2,
  });

  const {
    score,
    setScore,
    incrementHiraganaCorrect,
    incrementKatakanaCorrect,
    incrementWrongStreak,
    resetWrongStreak,
    incrementCorrectAnswers,
    incrementWrongAnswers,
    addCharacterToHistory,
    incrementCharacterScore,
  } = useStatsStore(
    useShallow(state => ({
      score: state.score,
      setScore: state.setScore,
      incrementHiraganaCorrect: state.incrementHiraganaCorrect,
      incrementKatakanaCorrect: state.incrementKatakanaCorrect,
      incrementWrongStreak: state.incrementWrongStreak,
      resetWrongStreak: state.resetWrongStreak,
      incrementCorrectAnswers: state.incrementCorrectAnswers,
      incrementWrongAnswers: state.incrementWrongAnswers,
      addCharacterToHistory: state.addCharacterToHistory,
      incrementCharacterScore: state.incrementCharacterScore,
    })),
  );

  const { playCorrect } = useCorrect();
  const { playErrorTwice } = useError();
  const { trigger: triggerCrazyMode } = useCrazyModeTrigger();

  const kanaGroupIndices = useKanaStore(state => state.kanaGroupIndices);

  const isProcessingRef = useRef(false);

  const selectedKanaItems = useMemo(
    () => getUniqueKanaItems(kanaGroupIndices),
    [kanaGroupIndices],
  );

  // Store the chosen KanaCharacter in state so reverse mode never re-rolls mid-question
  const [currentQuestion, setCurrentQuestion] = useState<KanaCharacter | null>(
    () =>
      selectKanaMcqQuestion({
        items: selectedKanaItems,
        isReverse,
        selector: adaptiveSelector,
      }),
  );

  useEffect(() => {
    if (selectedKanaItems.length === 0) return;

    // Sync active question when the selected kana pool populates or changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCurrentQuestion(prev => {
      if (
        prev &&
        selectedKanaItems.some(
          item => item.kana === prev.kana && item.romaji === prev.romaji,
        )
      ) {
        return prev;
      }
      return selectKanaMcqQuestion({
        items: selectedKanaItems,
        isReverse,
        selector: adaptiveSelector,
      });
    });
  }, [selectedKanaItems, isReverse]);

  const correctKanaChar = currentQuestion?.kana ?? '';
  const correctRomajiChar = currentQuestion?.romaji ?? '';
  const correctRomajiCharReverse = correctRomajiChar;
  const correctKanaCharReverse = correctKanaChar;

  const [shuffledVariants, setShuffledVariants] = useState(() =>
    buildKanaMcqOptions({
      question: currentQuestion,
      items: selectedKanaItems,
      isReverse,
      optionCount,
    }),
  );

  const [wrongSelectedAnswers, setWrongSelectedAnswers] = useState<string[]>(
    [],
  );

  const optionsKey = useMemo(
    () =>
      `${currentQuestion?.kana ?? ''}:${currentQuestion?.romaji ?? ''}:${isReverse ? 'r' : 'n'}:${optionCount}:${selectedKanaItems.map(item => item.kana).join(',')}`,
    [currentQuestion, isReverse, optionCount, selectedKanaItems],
  );
  const lastOptionsKeyRef = useRef<string | null>(null);

  // Update shuffled variants only when the question, script pool, mode, or option count changes
  useEffect(() => {
    if (
      currentQuestion &&
      !selectedKanaItems.some(
        item =>
          item.kana === currentQuestion.kana &&
          item.romaji === currentQuestion.romaji,
      )
    ) {
      return;
    }

    if (lastOptionsKeyRef.current === null) {
      lastOptionsKeyRef.current = optionsKey;
      return;
    }
    if (lastOptionsKeyRef.current === optionsKey) return;
    lastOptionsKeyRef.current = optionsKey;

    setShuffledVariants(
      buildKanaMcqOptions({
        question: currentQuestion,
        items: selectedKanaItems,
        isReverse,
        optionCount,
      }),
    );
    setWrongSelectedAnswers([]);
  }, [optionsKey, currentQuestion, selectedKanaItems, isReverse, optionCount]);

  useEffect(() => {
    isProcessingRef.current = false;
  }, [optionsKey, wrongSelectedAnswers]);

  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const index = mcqKeyMappings[event.code];
      if (index !== undefined && index < shuffledVariants.length) {
        buttonRefs.current[index]?.click();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [shuffledVariants.length]);

  // Split variants into rows: first row always has 3, second row has the rest (0-3)
  const { topRow, bottomRow } = useMemo(() => {
    return {
      topRow: shuffledVariants.slice(0, 3),
      bottomRow: shuffledVariants.slice(3),
    };
  }, [shuffledVariants]);

  const handleCorrectAnswer = useCallback(
    (correctChar: string) => {
      playCorrect();
      addCharacterToHistory(correctChar);
      incrementCharacterScore(correctChar, 'correct');
      incrementCorrectAnswers();
      setScore(score + 1);
      setWrongSelectedAnswers([]);
      triggerCrazyMode();
      // Update adaptive weight system - reduces probability of mastered characters
      adaptiveSelector.updateCharacterWeight(correctChar, true);
      // Smart algorithm decides next mode based on performance
      decideNextMode();
      // Progressive difficulty - track correct answer
      recordDifficultyCorrect();
      // Track content-specific stats for achievements (Requirements 1.1-1.8)
      if (isHiragana(correctChar)) {
        incrementHiraganaCorrect();
      } else if (isKatakana(correctChar)) {
        incrementKatakanaCorrect();
      }
      // Reset wrong streak on correct answer (Requirement 10.2)
      resetWrongStreak();
      logAttempt({
        questionId: correctChar,
        questionPrompt: isReverse ? correctRomajiCharReverse : correctKanaChar,
        expectedAnswers: [
          isReverse ? correctKanaCharReverse : correctRomajiChar,
        ],
        userAnswer: isReverse ? correctKanaCharReverse : correctRomajiChar,
        inputKind: 'pick',
        isCorrect: true,
        optionsShown: shuffledVariants,
        extra: { isReverse },
      });
    },
    [
      playCorrect,
      addCharacterToHistory,
      incrementCharacterScore,
      incrementCorrectAnswers,
      score,
      setScore,
      triggerCrazyMode,
      decideNextMode,
      recordDifficultyCorrect,
      incrementHiraganaCorrect,
      incrementKatakanaCorrect,
      resetWrongStreak,
      logAttempt,
      correctKanaChar,
      correctKanaCharReverse,
      correctRomajiChar,
      correctRomajiCharReverse,
      shuffledVariants,
      isReverse,
    ],
  );

  const handleWrongAnswer = useCallback(
    (selectedChar: string) => {
      setWrongSelectedAnswers([...wrongSelectedAnswers, selectedChar]);
      playErrorTwice();
      const currentChar = isReverse
        ? correctRomajiCharReverse
        : correctKanaChar;
      incrementCharacterScore(currentChar, 'wrong');
      incrementWrongAnswers();
      if (score - 1 < 0) {
        setScore(0);
      } else {
        setScore(score - 1);
      }
      triggerCrazyMode();
      // Update adaptive weight system - increases probability of difficult characters
      adaptiveSelector.updateCharacterWeight(currentChar, false);
      // Reset consecutive streak without changing mode (avoids rerolling the question)
      recordWrongAnswer();
      // Progressive difficulty - track wrong answer
      recordDifficultyWrong();
      // Track wrong streak for achievements (Requirement 10.2)
      incrementWrongStreak();
      logAttempt({
        questionId: isReverse ? correctRomajiCharReverse : correctKanaChar,
        questionPrompt: isReverse ? correctRomajiCharReverse : correctKanaChar,
        expectedAnswers: [
          isReverse ? correctKanaCharReverse : correctRomajiChar,
        ],
        userAnswer: selectedChar,
        inputKind: 'pick',
        isCorrect: false,
        optionsShown: shuffledVariants,
        extra: { isReverse },
      });
    },
    [
      wrongSelectedAnswers,
      playErrorTwice,
      isReverse,
      correctRomajiCharReverse,
      correctKanaChar,
      incrementCharacterScore,
      incrementWrongAnswers,
      score,
      setScore,
      triggerCrazyMode,
      recordWrongAnswer,
      recordDifficultyWrong,
      incrementWrongStreak,
      logAttempt,
      correctKanaCharReverse,
      correctRomajiChar,
      shuffledVariants,
    ],
  );

  const handleOptionClick = useCallback(
    (selectedChar: string) => {
      if (isProcessingRef.current || !currentQuestion) return;
      isProcessingRef.current = true;

      const expectedOption = isReverse ? correctKanaChar : correctRomajiChar;
      const trackingKey = isReverse ? correctRomajiChar : correctKanaChar;

      if (selectedChar === expectedOption) {
        handleCorrectAnswer(trackingKey);
        setCurrentQuestion(
          selectKanaMcqQuestion({
            items: selectedKanaItems,
            isReverse,
            previousPrompt: trackingKey,
            selector: adaptiveSelector,
          }),
        );
      } else {
        handleWrongAnswer(selectedChar);
      }
    },
    [
      currentQuestion,
      isReverse,
      correctKanaChar,
      correctRomajiChar,
      handleCorrectAnswer,
      selectedKanaItems,
      handleWrongAnswer,
    ],
  );

  const displayChar = isReverse ? correctRomajiCharReverse : correctKanaChar;
  if (selectedKanaItems.length === 0 || !currentQuestion) {
    return null;
  }

  return (
    <div
      className={clsx(
        'flex w-full flex-col items-center gap-4 sm:w-4/5 sm:gap-10',
        isHidden ? 'hidden' : '',
      )}
    >
      {/* <GameIntel gameMode='mcq' /> */}
      <div className='flex flex-row items-center gap-1'>
        <p className='text-8xl font-medium sm:text-9xl'>{displayChar}</p>
      </div>
      {/* First row - always 3 options */}
      <div className='flex w-full flex-row gap-5 sm:justify-evenly sm:gap-0'>
        {topRow.map((variantChar: string, i: number) => (
          <OptionButton
            key={variantChar + i}
            variantChar={variantChar}
            index={i}
            isWrong={wrongSelectedAnswers.includes(variantChar)}
            onClick={handleOptionClick}
            buttonRef={elem => {
              buttonRefs.current[i] = elem;
            }}
          />
        ))}
      </div>
      {/* Second row - progressively fills with 1-3 additional options */}
      {bottomRow.length > 0 && (
        <div className='flex w-full flex-row gap-5 sm:justify-evenly sm:gap-0'>
          {bottomRow.map((variantChar: string, i: number) => (
            <OptionButton
              key={variantChar + i}
              variantChar={variantChar}
              index={3 + i}
              isWrong={wrongSelectedAnswers.includes(variantChar)}
              onClick={handleOptionClick}
              buttonRef={elem => {
                buttonRefs.current[3 + i] = elem;
              }}
            />
          ))}
        </div>
      )}
      <Stars />
    </div>
  );
};

export default KanaMCQ;
