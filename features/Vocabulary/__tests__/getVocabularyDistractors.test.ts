import { describe, expect, it } from 'vitest';
import type { IVocabObj } from '@/entities/vocabulary';
import { getVocabularyDistractors } from '@/features/Vocabulary/lib/getVocabularyDistractors';

const word = (text: string, ...meanings: string[]): IVocabObj => ({
  word: text,
  reading: text,
  meanings,
});

const atchi = word('あっち', 'over there');
const asoko = word('あそこ', 'over there');
const sotchi = word('そっち', 'Over there');
const kore = word('これ', 'this');
const sore = word('それ', 'that');
const are = word('あれ', 'that thing');

const words = (distractors: IVocabObj[]) => distractors.map(d => d.word);

describe('getVocabularyDistractors', () => {
  it('skips the answer word itself', () => {
    expect(words(getVocabularyDistractors(kore, [kore, sore], 3))).toEqual([
      'それ',
    ]);
  });

  it('skips words whose meaning matches the answer, ignoring case', () => {
    const distractors = getVocabularyDistractors(
      atchi,
      [asoko, kore, sotchi, sore],
      3,
    );

    expect(words(distractors)).toEqual(['これ', 'それ']);
  });

  it('skips words whose primary meaning is any of the answer meanings', () => {
    const answer = word('会う', 'to meet', 'to see');
    const miru = word('見る', 'to see');

    expect(words(getVocabularyDistractors(answer, [miru, kore], 3))).toEqual([
      'これ',
    ]);
  });

  it("skips words that list the answer's primary meaning as a secondary meaning", () => {
    const answer = word('見る', 'to see');
    const au = word('会う', 'to meet', 'to see');

    expect(words(getVocabularyDistractors(answer, [au, kore], 3))).toEqual([
      'これ',
    ]);
  });

  it('treats optional articles and infinitives as the same meaning', () => {
    const answer = word('話す', 'to speak');
    const speak = word('しゃべる', 'speak');

    expect(words(getVocabularyDistractors(answer, [speak, kore], 3))).toEqual([
      'これ',
    ]);
  });

  it('skips words that have no meaning', () => {
    const noMeaning = word('いる');

    expect(words(getVocabularyDistractors(kore, [noMeaning, sore], 3))).toEqual(
      ['それ'],
    );
  });

  it('never returns two options with the same primary meaning', () => {
    const otherThat = word('あの', 'That');

    expect(
      words(getVocabularyDistractors(kore, [sore, otherThat, are], 3)),
    ).toEqual(['それ', 'あれ']);
  });

  it('returns at most count words, in candidate order', () => {
    expect(
      words(getVocabularyDistractors(atchi, [kore, sore, are], 2)),
    ).toEqual(['これ', 'それ']);
  });

  it('returns fewer words when not enough candidates qualify', () => {
    expect(getVocabularyDistractors(atchi, [asoko, sotchi], 2)).toEqual([]);
  });
});
