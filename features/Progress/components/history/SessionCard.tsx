'use client';

import {
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/shared/ui/components/accordion';
import type { SessionRecord } from '@/shared/utils/sessionHistory';
import { formatDuration, formatPercent } from '../../lib/sessionHistoryView';
import SessionDetail from './SessionDetail';

const DOJO_LABEL: Record<SessionRecord['dojoType'], string> = {
  kana: 'Kana',
  kanji: 'Kanji',
  vocabulary: 'Vocabulary',
};

const ENDED_REASON_LABEL: Record<SessionRecord['endedReason'], string> = {
  completed: 'Completed',
  failed: 'Failed',
  manual_quit: 'Quit',
  navigation_exit: 'Navigation exit',
  unload_exit: 'Unload',
};

/**
 * One collapsible row in the session history list. The attempt detail is
 * unmounted while collapsed, which keeps very large histories cheap.
 */
export default function SessionCard({ session }: { session: SessionRecord }) {
  const ended = new Date(session.endedAt);

  return (
    <AccordionItem value={session.id} className='px-1'>
      <AccordionTrigger className='gap-3'>
        <span className='flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3 gap-y-1 text-sm'>
          <span className='font-medium text-(--main-color)'>
            {DOJO_LABEL[session.dojoType]}
          </span>
          <span className='capitalize text-(--secondary-color)'>
            {session.gameMode}
          </span>
          <span className='text-(--secondary-color)'>
            {ENDED_REASON_LABEL[session.endedReason]}
          </span>
          <span className='text-(--secondary-color)'>
            {ended.toLocaleDateString()}{' '}
            {ended.toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </span>
        </span>
        <span className='flex shrink-0 items-center gap-3 text-xs text-(--secondary-color)'>
          <span>{formatDuration(session.durationMs)}</span>
          <span>{formatPercent(session.summary.accuracy)}</span>
        </span>
      </AccordionTrigger>
      <AccordionContent className='pb-4'>
        <SessionDetail session={session} />
      </AccordionContent>
    </AccordionItem>
  );
}
