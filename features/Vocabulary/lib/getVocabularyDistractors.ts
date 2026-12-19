import type { IVocabObj } from '@/entities/vocabulary';
import {
  normalizeAnswerValue,
  normalizeMeaningAnswer,
} from '@/shared/utils/meanings';

/**
 * Picks words that can be shown as wrong options for `answer` in a pick quiz.
 *
 * A candidate is skipped when choosing it would also be correct:
 * - it is the answer word itself;
 * - its primary meaning is one of the answer's meanings (normal mode shows
 *   that meaning as an option);
 * - one of its meanings is the answer's primary meaning (reverse mode uses
 *   that meaning as the prompt). For example, あっち and あそこ both mean
 *   "over there".
 *
 * Candidates with no meaning are skipped, since there is no way to tell
 * whether they would also be correct (and they would show as a blank option).
 * Candidates that repeat an earlier pick's word or primary meaning are
 * skipped too, so no two options look the same. Candidates are taken in the
 * order given, so shuffle them first to get random options.
 */
export const getVocabularyDistractors = (
  answer: IVocabObj,
  candidates: readonly IVocabObj[],
  count: number,
): IVocabObj[] => {
  const answerPrimaryMeaning = normalizeMeaningAnswer(answer.meanings[0] ?? '');
  const usedWords = new Set([normalizeAnswerValue(answer.word)]);
  const usedPrimaryMeanings = new Set(
    answer.meanings.map(normalizeMeaningAnswer),
  );
  const distractors: IVocabObj[] = [];

  for (const candidate of candidates) {
    if (distractors.length >= count) break;

    const word = normalizeAnswerValue(candidate.word);
    const primaryMeaning = normalizeMeaningAnswer(candidate.meanings[0] ?? '');
    const hasAnswerPrimaryMeaning = candidate.meanings.some(
      meaning => normalizeMeaningAnswer(meaning) === answerPrimaryMeaning,
    );

    if (
      !primaryMeaning ||
      usedWords.has(word) ||
      usedPrimaryMeanings.has(primaryMeaning) ||
      hasAnswerPrimaryMeaning
    ) {
      continue;
    }

    usedWords.add(word);
    usedPrimaryMeanings.add(primaryMeaning);
    distractors.push(candidate);
  }

  return distractors;
};
