import { flattenKanaGroups, type KanaCharacter } from './flattenKanaGroup';
import { getKanaTilesQuestionShape } from './getKanaTilesQuestionShape';
import { getUniqueIncorrectOptions } from './getUniqueIncorrectOptions';
import { shuffle } from '@/shared/utils/shuffle';

export interface KanaCharacterSelector {
  selectWeightedCharacter: (
    candidates: string[],
    excludeChar?: string,
  ) => string;
  markCharacterSeen: (char: string) => void;
}

export type ShuffleFn = <T>(items: readonly T[]) => T[];

export interface KanaTilesQuestion {
  wordChars: string[];
  answerChars: string[];
  allTiles: Map<number, string>;
}

/**
 * Deduplicates KanaCharacter entries by their kana glyph while discarding
 * malformed entries with missing kana or romaji values.
 */
export const deduplicateKanaItems = (
  items: readonly KanaCharacter[],
): KanaCharacter[] => {
  const seen = new Set<string>();
  const unique: KanaCharacter[] = [];

  for (const item of items) {
    if (!item.kana || !item.romaji || seen.has(item.kana)) continue;
    seen.add(item.kana);
    unique.push(item);
  }

  return unique;
};

/**
 * Flattens the selected Kana group indices and deduplicates by kana glyph.
 */
export const getUniqueKanaItems = (
  indices: readonly number[],
): KanaCharacter[] => deduplicateKanaItems(flattenKanaGroups([...indices]));

/**
 * Returns the number of distinct prompt values available for the active mode.
 */
export const getKanaTilesPromptCount = (
  items: readonly KanaCharacter[],
  isReverse: boolean,
): number => {
  const uniqueItems = deduplicateKanaItems(items);
  if (!isReverse) return uniqueItems.length;
  return new Set(uniqueItems.map(item => item.romaji)).size;
};

const getDistinctRomajiKanaCandidates = (
  uniqueItems: readonly KanaCharacter[],
  excludedRomaji: ReadonlySet<string>,
  shuffleItems: ShuffleFn,
): string[] => {
  const seenRomaji = new Set(excludedRomaji);
  const candidates: string[] = [];

  for (const item of shuffleItems(uniqueItems)) {
    if (seenRomaji.has(item.romaji)) continue;
    seenRomaji.add(item.romaji);
    candidates.push(item.kana);
  }

  return candidates;
};

const selectDistinctDistractors = (
  excluded: ReadonlySet<string>,
  candidates: readonly string[],
  count: number,
): string[] => {
  if (count <= 0) return [];

  const seen = new Set(excluded);
  const distractors: string[] = [];

  for (const candidate of candidates) {
    if (distractors.length >= count) break;
    if (!candidate || seen.has(candidate)) continue;
    seen.add(candidate);
    distractors.push(candidate);
  }

  return distractors;
};

/**
 * Generates a Kana TilesMode question and tile pool where every expected
 * answer tile is guaranteed to appear in `allTiles` and reverse-mode
 * distractors never conflict with the prompt's romaji.
 */
export const generateKanaTilesQuestion = ({
  items,
  isReverse,
  wordLength,
  selector,
  shuffleItems = shuffle,
}: {
  items: readonly KanaCharacter[];
  isReverse: boolean;
  wordLength: number;
  selector: KanaCharacterSelector;
  shuffleItems?: ShuffleFn;
}): KanaTilesQuestion => {
  const uniqueItems = deduplicateKanaItems(items);
  const availablePromptCount = getKanaTilesPromptCount(uniqueItems, isReverse);
  const questionShape = getKanaTilesQuestionShape({
    wordLength,
    availableCharacterCount: availablePromptCount,
  });

  if (!questionShape.canGenerate || uniqueItems.length === 0) {
    return { wordChars: [], answerChars: [], allTiles: new Map() };
  }

  const chosenItems: KanaCharacter[] = [];
  const usedPrompts = new Set<string>();

  for (let i = 0; i < wordLength; i += 1) {
    const available = uniqueItems.filter(
      item => !usedPrompts.has(isReverse ? item.romaji : item.kana),
    );
    if (available.length === 0) break;

    const promptCandidates = isReverse
      ? Array.from(new Set(available.map(item => item.romaji)))
      : available.map(item => item.kana);

    const selectedPrompt = selector.selectWeightedCharacter(promptCandidates);
    const matchingItems = available.filter(
      item => (isReverse ? item.romaji : item.kana) === selectedPrompt,
    );
    const chosenItem =
      (matchingItems.length > 0 ? shuffleItems(matchingItems)[0] : undefined) ??
      available[0];

    chosenItems.push(chosenItem);
    const promptKey = isReverse ? chosenItem.romaji : chosenItem.kana;
    usedPrompts.add(promptKey);
    selector.markCharacterSeen(promptKey);
  }

  if (chosenItems.length === 0) {
    return { wordChars: [], answerChars: [], allTiles: new Map() };
  }

  const wordChars = chosenItems.map(item =>
    isReverse ? item.romaji : item.kana,
  );
  const answerChars = chosenItems.map(item =>
    isReverse ? item.kana : item.romaji,
  );

  const distractorCount = Math.max(
    0,
    questionShape.tileCount - answerChars.length,
  );
  const candidatePool = isReverse
    ? getDistinctRomajiKanaCandidates(uniqueItems, usedPrompts, shuffleItems)
    : shuffleItems(uniqueItems).map(item => item.romaji);

  const distractors = selectDistinctDistractors(
    new Set(answerChars),
    candidatePool,
    distractorCount,
  );

  const sortedTiles = shuffleItems([...answerChars, ...distractors]);
  const allTiles = new Map<number, string>();
  sortedTiles.forEach((char, index) => {
    allTiles.set(index, char);
  });

  return { wordChars, answerChars, allTiles };
};

/**
 * Selects a structured KanaCharacter question item for MCQ mode without
 * overwriting mappings across Hiragana, Katakana, or homophone groups.
 */
export const selectKanaMcqQuestion = ({
  items,
  isReverse,
  previousPrompt,
  selector,
  shuffleItems = shuffle,
}: {
  items: readonly KanaCharacter[];
  isReverse: boolean;
  previousPrompt?: string;
  selector: KanaCharacterSelector;
  shuffleItems?: ShuffleFn;
}): KanaCharacter | null => {
  const uniqueItems = deduplicateKanaItems(items);
  if (uniqueItems.length === 0) return null;

  if (!isReverse) {
    const selectedKana = selector.selectWeightedCharacter(
      uniqueItems.map(item => item.kana),
      previousPrompt,
    );
    selector.markCharacterSeen(selectedKana);
    return (
      uniqueItems.find(item => item.kana === selectedKana) ?? uniqueItems[0]
    );
  }

  const uniqueRomaji = Array.from(
    new Set(uniqueItems.map(item => item.romaji)),
  );
  const selectedRomaji = selector.selectWeightedCharacter(
    uniqueRomaji,
    previousPrompt,
  );
  selector.markCharacterSeen(selectedRomaji);

  const matching = uniqueItems.filter(item => item.romaji === selectedRomaji);
  return (
    (matching.length > 0 ? shuffleItems(matching)[0] : undefined) ??
    uniqueItems[0]
  );
};

/**
 * Builds shuffled, unique MCQ answer options that always include the exact
 * expected answer and exclude ambiguous same-romaji distractors.
 */
export const buildKanaMcqOptions = ({
  question,
  items,
  isReverse,
  optionCount,
  shuffleItems = shuffle,
}: {
  question: KanaCharacter | null;
  items: readonly KanaCharacter[];
  isReverse: boolean;
  optionCount: number;
  shuffleItems?: ShuffleFn;
}): string[] => {
  if (!question) return [];

  const uniqueItems = deduplicateKanaItems(items);
  const correctAnswer = isReverse ? question.kana : question.romaji;
  if (!correctAnswer) return [];

  const candidateLabels = isReverse
    ? getDistinctRomajiKanaCandidates(
        uniqueItems,
        new Set([question.romaji]),
        shuffleItems,
      )
    : shuffleItems(uniqueItems)
        .filter(item => item.romaji !== question.romaji)
        .map(item => item.romaji);

  const incorrectOptions = getUniqueIncorrectOptions(
    correctAnswer,
    candidateLabels,
    Math.max(0, optionCount - 1),
  );

  return shuffleItems([correctAnswer, ...incorrectOptions]);
};
