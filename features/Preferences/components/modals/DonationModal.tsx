'use client';

import { ActionButton } from '@/shared/ui/components/ActionButton';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Heart, X } from 'lucide-react';
import { useCallback } from 'react';
import { useClick } from '@/shared/hooks/generic/useAudio';
import { cn } from '@/shared/utils/utils';

interface DonationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function DonationModal({
  open,
  onOpenChange,
}: DonationModalProps) {
  const { playClick } = useClick();

  const handleClose = useCallback(() => {
    playClick();
    onOpenChange(false);
  }, [playClick, onOpenChange]);

  if (!open) return null;

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal forceMount>
        <DialogPrimitive.Overlay className='fixed inset-0 z-80 bg-black/80' />
        <DialogPrimitive.Content
          data-donation-modal
          className='fixed top-1/2 left-1/2 z-80 flex max-h-[72vh] w-[95vw] max-w-2xl -translate-x-1/2 -translate-y-1/2 flex-col gap-0 overflow-hidden rounded-2xl border-0 border-(--border-color) bg-(--background-color) p-0 sm:max-h-[82vh]'
        >
          <div className='flex items-center justify-between border-b-2 border-(--border-color) bg-(--background-color) px-3 py-4 sm:px-6 sm:py-5'>
            <div className='flex items-center gap-3'>
              <span className='motion-safe:animate-float inline-flex h-10 w-10 items-center justify-center rounded-xl border-b-4 border-(--secondary-color-accent) bg-(--secondary-color) text-(--background-color) [--float-distance:-3px] [animation-delay:200ms] sm:h-12 sm:w-12 sm:rounded-2xl'>
                <Heart className='size-6 fill-current' />
              </span>
              <DialogPrimitive.Title className='text-xl font-semibold text-(--main-color) sm:text-2xl'>
                Help Keep KanaDojo Free
              </DialogPrimitive.Title>
            </div>
            <button
              aria-label='Close donation dialog'
              onClick={handleClose}
              className='shrink-0 rounded-xl p-2 hover:cursor-pointer hover:bg-(--card-color)'
            >
              <X size={24} className='text-(--secondary-color)' />
            </button>
          </div>

          <div className='flex min-h-0 flex-1 flex-col'>
            <div className='min-h-0 flex-1 overflow-y-auto px-4 py-3 sm:px-6 sm:py-5'>
              <div className='space-y-4 text-(--secondary-color)'>
                <p className='text-base leading-7'>
                  Thank you for learning with KanaDojo. We’re glad to be part
                  of your Japanese-learning journey.
                </p>
                <p className='text-base leading-7'>
                  Keeping KanaDojo available comes with ongoing server costs.
                  We’re asking for support to help cover those costs so we can
                  continue offering the app completely free to everyone.
                </p>
                <p className='text-base leading-7'>
                  If KanaDojo has been useful to you and you’re able to
                  contribute, any amount helps keep it online. There’s no
                  obligation—using the app and sharing it with other learners is
                  support too.
                </p>
                <p className='text-base leading-7'>
                  Thank you for being part of the KanaDojo community and helping
                  us keep learning accessible.
                </p>
              </div>
            </div>

            <div className='border-t-2 border-(--border-color) px-4 py-4 sm:px-6 sm:py-5'>
              <div className='flex flex-col gap-1.5 sm:flex-row sm:gap-3'>
                <ActionButton
                  colorScheme='main'
                  borderColorScheme='main'
                  borderRadius='3xl'
                  borderBottomThickness={16}
                  asChild
                  className={cn(
                    'motion-safe:animate-float px-5 py-4 text-lg font-semibold [--float-distance:-2.5px] [animation-delay:600ms] sm:w-auto',
                  )}
                >
                  <a
                    href='https://ko-fi.com/kanadojo'
                    target='_blank'
                    rel='noopener'
                    onClick={playClick}
                    className='inline-flex items-center gap-2'
                  >
                    <Heart className='size-5 animate-bounce fill-current' />
                    Donate on Ko-fi
                    <svg
                      aria-hidden='true'
                      viewBox='0 0 24 24'
                      className='mt-0.5 size-5'
                      fill='none'
                      stroke='currentColor'
                      strokeWidth='2'
                      strokeLinecap='round'
                      strokeLinejoin='round'
                    >
                      <path d='M7 17L17 7' />
                      <path d='M9 7h8v8' />
                    </svg>
                  </a>
                </ActionButton>
                {/*
                <button
                  type='button'
                  onClick={handleClose}
                  className='inline-flex items-center justify-center rounded-2xl px-5 py-4 text-lg font-medium text-(--secondary-color) transition-colors hover:cursor-pointer hover:bg-(--background-color) hover:text-(--main-color)'
                >
                  Maybe later
                </button>
                */}
              </div>
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
