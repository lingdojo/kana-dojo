import { describe, expect, it } from 'vitest';
import {
  generateBreadcrumbLinks,
  getAbsoluteUrl,
  getContextualLink,
} from '@/shared/utils/internal-links';

describe('generateBreadcrumbLinks', () => {
  it('strips supported two-letter locale prefixes at a segment boundary', () => {
    expect(generateBreadcrumbLinks('/en/academy/learn-hiragana', 'en')).toEqual(
      [
        { name: 'Home', url: '/en' },
        { name: 'Academy', url: '/en/academy' },
        { name: 'Learn Hiragana', url: '/en/academy/learn-hiragana' },
      ],
    );

    expect(generateBreadcrumbLinks('/zh/kanji/jlpt-n5', 'zh')).toEqual([
      { name: 'Home', url: '/zh' },
      { name: 'Kanji', url: '/zh/kanji' },
      { name: 'Jlpt N5', url: '/zh/kanji/jlpt-n5' },
    ]);

    expect(generateBreadcrumbLinks('/fr/', 'fr')).toEqual([
      { name: 'Home', url: '/fr' },
    ]);
    expect(generateBreadcrumbLinks('/de', 'de')).toEqual([
      { name: 'Home', url: '/de' },
    ]);
  });

  it('does not strip segments that only start with a locale code', () => {
    expect(generateBreadcrumbLinks('/english/kana', 'en')).toEqual([
      { name: 'Home', url: '/en' },
      { name: 'English', url: '/en/english' },
      { name: 'Kana', url: '/en/english/kana' },
    ]);

    expect(generateBreadcrumbLinks('/esp/kanji', 'es')).toEqual([
      { name: 'Home', url: '/es' },
      { name: 'Esp', url: '/es/esp' },
      { name: 'Kanji', url: '/es/esp/kanji' },
    ]);
  });
});

describe('getAbsoluteUrl', () => {
  it('prefixes paths with site URL and locale', () => {
    expect(getAbsoluteUrl('kana', 'en')).toBe('https://kanadojo.com/en/kana');
    expect(getAbsoluteUrl('/kanji', 'zh')).toBe(
      'https://kanadojo.com/zh/kanji',
    );
  });
});

describe('getContextualLink', () => {
  it('returns matching links case-insensitively and null otherwise', () => {
    expect(getContextualLink('Hiragana')?.href).toBe('/hiragana-practice');
    expect(getContextualLink('JLPT N5')?.href).toBe('/jlpt/n5');
    expect(getContextualLink('unknown-topic')).toBeNull();
  });
});
