/**
 * DiceAnimation Component
 *
 * Shows rolling dice and a "Sorry" message
 * when a video is broken or is re-drawn (reroll).
 */
'use client';

import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/art/Icon';

interface DiceAnimationProps {
  isVisible: boolean;
  onComplete?: () => void;
}

const DICE_COUNT = 3;

export function DiceAnimation({ isVisible, onComplete }: DiceAnimationProps) {
  const { t } = useTranslation();
  const prefersReducedMotion = Boolean(useReducedMotion());

  const diceOffsets = useMemo(
    () =>
      Array.from({ length: DICE_COUNT }).map((_, index) => {
        const seed = (index + 1) * 97;
        return {
          yInitial: (seed % 200) - 100,
          yAnimate: ((seed * 1.7) % 200) - 100,
        };
      }),
    []
  );

  useEffect(() => {
    if (!isVisible) return;

    const timer = setTimeout(() => {
      onComplete?.();
    }, 5000);

    return () => clearTimeout(timer);
  }, [isVisible, onComplete]);

  return (
    <AnimatePresence>
      {isVisible && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/40 backdrop-blur-sm pointer-events-none">
          {/* Animated Dice Rolling Across */}
          {Array.from({ length: DICE_COUNT }).map((_, i) => (
            <motion.div
              key={i}
              aria-hidden="true"
              initial={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : {
                      x: -500 - i * 100,
                      y: diceOffsets[i]?.yInitial ?? 0,
                      rotate: 0,
                      opacity: 0,
                    }
              }
              animate={
                prefersReducedMotion
                  ? { opacity: [0, 1, 1, 0] }
                  : {
                      x: 1000,
                      y: diceOffsets[i]?.yAnimate ?? 0,
                      rotate: 1080 + i * 360,
                      opacity: [0, 1, 1, 0],
                    }
              }
              exit={prefersReducedMotion ? { opacity: 0 } : undefined}
              transition={{
                duration: prefersReducedMotion ? 0.3 : 4.4,
                delay: prefersReducedMotion ? 0 : i * 0.25,
                ease: 'easeOut',
              }}
              className="absolute text-8xl drop-shadow-2xl"
            >
              <Icon name="dice" size={44} />
            </motion.div>
          ))}

          {/* Animated "Sorry" Text */}
          <motion.div
            role="status"
            aria-live="polite"
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { scale: 0, opacity: 0, y: 50 }
            }
            animate={
              prefersReducedMotion
                ? { opacity: 1 }
                : { scale: 1.2, opacity: 1, y: 0 }
            }
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { scale: 1.5, opacity: 0, y: -100 }
            }
            transition={
              prefersReducedMotion
                ? { duration: 0.25 }
                : {
                    type: 'spring',
                    stiffness: 200,
                    damping: 12,
                    delay: 0.3,
                  }
            }
            className="flex flex-col items-center gap-4 text-center z-10"
          >
            <div className="bg-red-600 text-white px-6 sm:px-8 py-4 rounded-[2rem] shadow-2xl border-4 border-white">
              <h3 className="text-4xl sm:text-6xl font-black italic uppercase tracking-tighter">
                {t('game.dice.sorryTitle')}
              </h3>
            </div>
            <p className="text-white text-xl font-bold drop-shadow-lg">
              {t('game.dice.rerollHint')}
            </p>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
