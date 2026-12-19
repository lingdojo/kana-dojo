'use client';

import { CheckCircle2, XCircle } from 'lucide-react';
import type { SessionRecord } from '@/shared/utils/sessionHistory';
import {
  accuracyPercent,
  formatDuration,
  groupAttemptsByQuestion,
} from '../../lib/sessionHistoryView';

/**
 * Per-question breakdown of a single session's attempts.
 * Rendered inside a collapsed accordion row, so it stays cheap for
 * large histories.
 */
export default function SessionDetail({ session }: { session: SessionRecord }) {
  if (session.attempts.length === 0) {
    return (
      <p className='text-sm text-(--secondary-color)'>
        No attempts recorded for this session.
      </p>
    );
  }

  const groups = groupAttemptsByQuestion(session.attempts);

  return (
    <div className='space-y-4'>
      <h4 className='text-sm font-semibold text-(--main-color)'>
        Questions ({groups.length})
      </h4>
      {groups.map(group => (
        <div key={group.questionId} className='space-y-2'>
          <div className='flex items-center justify-between gap-2'>
            <span className='break-words text-sm font-medium text-(--main-color)'>
              {group.prompt}
            </span>
            <span className='flex shrink-0 items-center gap-2 text-xs text-(--secondary-color)'>
              <span>
                {group.correct}/{group.correct + group.wrong}
              </span>
              <span>{accuracyPercent(group.correct, group.wrong)}%</span>
            </span>
          </div>
          <ul className='space-y-1'>
            {group.attempts.map(attempt => (
              <li
                key={attempt.idx}
                className='flex items-start gap-2 text-sm'
              >
                {attempt.isCorrect ? (
                  <CheckCircle2 className='mt-0.5 h-4 w-4 shrink-0 text-(--main-color)' />
                ) : (
                  <XCircle className='mt-0.5 h-4 w-4 shrink-0 text-(--secondary-color)' />
                )}
                <div className='min-w-0 space-y-0.5'>
                  <div className='break-words'>
                    <span className='text-(--main-color)'>
                      {attempt.userAnswer}
                    </span>
                    {!attempt.isCorrect && (
                      <span className='text-(--secondary-color)'>
                        {' '}
                        - expected {attempt.expectedAnswers.join(' / ')}
                      </span>
                    )}
                  </div>
                  {typeof attempt.timeTakenMs === 'number' && (
                    <span className='text-xs text-(--secondary-color)'>
                      {formatDuration(attempt.timeTakenMs)}
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
