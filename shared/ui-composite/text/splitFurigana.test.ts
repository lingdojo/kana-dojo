import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { splitFurigana } from './splitFurigana';

describe('splitFurigana', () => {
  it('puts the reading above the kanji only (trailing kana)', () => {
    expect(splitFurigana('青い', 'あおい')).toEqual([
      { text: '青', reading: 'あお' },
      { text: 'い' },
    ]);
  });

  it('handles leading kana', () => {
    expect(splitFurigana('お茶', 'おちゃ')).toEqual([
      { text: 'お' },
      { text: '茶', reading: 'ちゃ' },
    ]);
  });

  it('handles several kanji parts', () => {
    expect(splitFurigana('食べ物', 'たべもの')).toEqual([
      { text: '食', reading: 'た' },
      { text: 'べ' },
      { text: '物', reading: 'もの' },
    ]);
  });

  it('picks the right split when the kana also appears in a later reading', () => {
    // き also appears in 嫌 (きら), so 好(すき)き嫌(ら)い would match too.
    expect(splitFurigana('好き嫌い', 'すききらい')).toEqual([
      { text: '好', reading: 'す' },
      { text: 'き' },
      { text: '嫌', reading: 'きら' },
      { text: 'い' },
    ]);
  });

  it('keeps a run of kanji together', () => {
    expect(splitFurigana('勉強する', 'べんきょうする')).toEqual([
      { text: '勉強', reading: 'べんきょう' },
      { text: 'する' },
    ]);
  });

  it('treats 々 and ヶ as part of the kanji', () => {
    expect(splitFurigana('時々', 'ときどき')).toBeNull();
    expect(splitFurigana('一ヶ月だけ', 'いっかげつだけ')).toEqual([
      { text: '一ヶ月', reading: 'いっかげつ' },
      { text: 'だけ' },
    ]);
  });

  it('matches katakana in the word against a hiragana reading', () => {
    expect(splitFurigana('ガス代', 'がすだい')).toEqual([
      { text: 'ガス' },
      { text: '代', reading: 'だい' },
    ]);
  });

  it('keeps katakana readings as katakana', () => {
    expect(splitFurigana('ガス代', 'ガスダイ')).toEqual([
      { text: 'ガス' },
      { text: '代', reading: 'ダイ' },
    ]);
  });

  it.each([
    ['足', 'あし'],
    ['今日', 'きょう'],
    ['大人', 'おとな'],
  ])('returns null for kanji-only words: %s', (text, reading) => {
    expect(splitFurigana(text, reading)).toBeNull();
  });

  it('returns null for kana-only words', () => {
    expect(splitFurigana('ありがとう', 'ありがとう')).toBeNull();
  });

  it('returns null when the kana does not line up with the reading', () => {
    expect(splitFurigana('青い', 'あおく')).toBeNull();
  });

  it('returns null for empty input', () => {
    expect(splitFurigana('', 'あ')).toBeNull();
    expect(splitFurigana('青い', '')).toBeNull();
  });

  it('splits every mixed kanji/kana word in the vocabulary data', () => {
    const failures: string[] = [];
    let checked = 0;

    for (const level of ['n5', 'n4', 'n3', 'n2', 'n1']) {
      const file = path.join(
        process.cwd(),
        'public/data-vocab',
        `${level}.json`,
      );
      const entries = JSON.parse(readFileSync(file, 'utf8')) as Array<{
        kanji: string;
        kana: string;
      }>;

      for (const { kanji, kana } of entries) {
        // Only words that mix kanji and kana need splitting.
        if (!kanji || !/[\u4E00-\u9FFF]/.test(kanji)) continue;
        if (!/[\u3041-\u3096\u30A1-\u30F4\u30FC]/.test(kanji)) continue;
        checked++;

        const segments = splitFurigana(kanji, kana);
        const joinedText = segments?.map(s => s.text).join('');
        if (!segments || joinedText !== kanji)
          failures.push(`${kanji} ${kana}`);
      }
    }

    expect(checked).toBeGreaterThan(1000);
    expect(failures).toEqual([]);
  });
});
