import { toHiragana } from 'wanakana';
import { normalizeAnswerValue } from '@/shared/utils/meanings';

/**
 * Checks whether a vocabulary reading answer matches the target reading after
 * normalizing invisible copy-paste characters, whitespace, Unicode form, and
 * letter case before comparing with wanakana's `toHiragana`.
 */
export const isVocabularyReadingAnswerCorrect = (
  targetReading: string,
  input: string,
): boolean => {
  const normalizedInput = normalizeAnswerValue(input);
  const normalizedTarget = normalizeAnswerValue(targetReading);
  if (!normalizedInput || !normalizedTarget) return false;

  return (
    normalizedInput === normalizedTarget ||
    toHiragana(normalizedInput) === toHiragana(normalizedTarget)
  );
};
