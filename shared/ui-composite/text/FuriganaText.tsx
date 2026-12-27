'use client';
import { Fragment, ReactNode, memo } from 'react';
import { useThemePreferences } from '@/features/Preferences';
import { splitFurigana } from './splitFurigana';

interface FuriganaTextProps {
  text: string;
  reading?: string;
  className?: string;
  furiganaClassName?: string;
  lang?: string;
  children?: ReactNode;
}

/**
 * Extracts the kana (hiragana/katakana) part from a reading string.
 *
 * Reading strings in the kanji data follow the format "romaji kana"
 * (e.g. "otoko おとこ", "dan ダン"). This helper reliably extracts only
 * the kana portion so furigana is never shown with the romaji prefix.
 *
 * Examples:
 *   "otoko おとこ" → "おとこ"
 *   "dan ダン"     → "ダン"
 *   "おとこ"       → "おとこ"  (kana-only, returned as-is)
 */
const extractKanaFromReading = (reading: string): string => {
  if (!reading) return reading;
  const spaceIndex = reading.indexOf(' ');
  if (spaceIndex !== -1) {
    return reading.slice(spaceIndex + 1).trim();
  }
  return reading;
};

/**
 * Component for displaying Japanese text with optional furigana (reading annotations)
 * When furigana is enabled in settings, displays reading above the main text
 * When disabled, displays only the main text
 */
const FuriganaText = ({
  text,
  reading,
  className = '',
  furiganaClassName = '',
  lang = 'ja',
  children,
}: FuriganaTextProps) => {
  const { furiganaEnabled } = useThemePreferences();

  // If children are provided, render them with optional furigana
  if (children) {
    if (furiganaEnabled && reading) {
      return (
        <ruby className={className} lang={lang}>
          {children}
          <rt
            className={`text-xs ${furiganaClassName} text-(--secondary-color)`}
          >
            {extractKanaFromReading(reading)}
          </rt>
        </ruby>
      );
    }
    return (
      <span className={className} lang={lang}>
        {children}
      </span>
    );
  }

  if (furiganaEnabled && reading) {
    const kanaReading = extractKanaFromReading(reading);
    const rtClassName = `text-xs ${furiganaClassName} text-(--secondary-color)`;

    // Words that mix kanji and kana (青い, お茶, 食べ物): show the reading
    // above the kanji only, instead of repeating the kana that is already
    // visible in the word.
    const segments = splitFurigana(text, kanaReading);
    if (segments) {
      return (
        <span className={className} lang={lang}>
          {segments.map((segment, index) =>
            segment.reading ? (
              <ruby key={index}>
                {segment.text}
                <rt className={rtClassName}>{segment.reading}</rt>
              </ruby>
            ) : (
              <Fragment key={index}>{segment.text}</Fragment>
            ),
          )}
        </span>
      );
    }

    return (
      <ruby className={className} lang={lang}>
        {text}
        <rt className={rtClassName}>{kanaReading}</rt>
      </ruby>
    );
  }
  return (
    <span className={className} lang={lang}>
      {text}
    </span>
  );
};

export default memo(FuriganaText);
