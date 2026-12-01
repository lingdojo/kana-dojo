'use client';

import { useCallback, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@/shared/utils/utils';
import {
  advancePhraseHunt,
  HIDDEN_PHRASES,
  MAX_HIDDEN_PHRASE_LENGTH,
} from '../data/phraseHunt';

export const usePhraseHunt = () => {
  const [progress, setProgress] = useState('');
  const [discoveredIds, setDiscoveredIds] = useState<string[]>([]);
  const [lastDiscoveredId, setLastDiscoveredId] = useState<
    (typeof HIDDEN_PHRASES)[number]['id'] | null
  >(null);
  const progressRef = useRef('');
  const discoveredIdsRef = useRef<string[]>([]);

  const handleCharacterSelect = useCallback((char: string) => {
    const undiscoveredPhrases = HIDDEN_PHRASES.filter(
      phrase => !discoveredIdsRef.current.includes(phrase.id),
    );
    const next = advancePhraseHunt(
      progressRef.current,
      char,
      undiscoveredPhrases,
    );
    progressRef.current = next.progress;
    setProgress(next.progress);

    if (next.discoveredPhrase) {
      discoveredIdsRef.current = [
        ...discoveredIdsRef.current,
        next.discoveredPhrase.id,
      ];
      setDiscoveredIds(discoveredIdsRef.current);
      setLastDiscoveredId(next.discoveredPhrase.id);
    }
  }, []);

  return {
    handleCharacterSelect,
    progress,
    discoveredCount: discoveredIds.length,
    lastDiscoveredId,
  };
};

interface PhraseHuntPanelProps {
  progress: string;
  discoveredCount: number;
  phraseId: (typeof HIDDEN_PHRASES)[number]['id'] | null;
}

export const PhraseHuntPanel = ({
  progress,
  discoveredCount,
  phraseId,
}: PhraseHuntPanelProps) => {
  const t = useTranslations('menuInfo.phraseHunt');
  const phrase = HIDDEN_PHRASES.find(item => item.id === phraseId);

  return (
    <div
      className={cn(
        'pointer-events-none fixed top-4 left-4 z-[60] max-w-[min(20rem,calc(100vw-2rem))]',
        'rounded-xl border border-(--border-color) bg-(--card-color)/95 px-3 py-2',
        'text-(--secondary-color) shadow-lg backdrop-blur-sm',
      )}
      aria-live='polite'
      aria-atomic='true'
    >
      <div className='flex items-center gap-2 text-sm font-semibold text-(--main-color)'>
        <Sparkles aria-hidden='true' className='size-4 shrink-0' />
        {t('title')}
      </div>
      {phrase ? (
        <div className='mt-1 text-xs leading-relaxed'>
          <p className='font-semibold text-(--main-color)' lang='ja'>
            {phrase.text} · {t(`phrases.${phrase.id}.reading`)}
          </p>
          <p>{t(`phrases.${phrase.id}.meaning`)}</p>
          <p className='mt-1 opacity-75'>{t(`phrases.${phrase.id}.note`)}</p>
        </div>
      ) : (
        <p className='mt-1 text-xs leading-relaxed'>{t('instructions')}</p>
      )}
      <div className='mt-1 flex items-center justify-between gap-3 text-[11px]'>
        <span aria-label={t('progressLabel')}>
          {progress || '·'.repeat(MAX_HIDDEN_PHRASE_LENGTH)}{' '}
          {t('progress', {
            count: progress.length,
            total: MAX_HIDDEN_PHRASE_LENGTH,
          })}
        </span>
        <span>{t('discovered', { count: discoveredCount })}</span>
      </div>
      <span className='sr-only'>
        {t('discovered', { count: discoveredCount })}
      </span>
    </div>
  );
};
