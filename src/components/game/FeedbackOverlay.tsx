/**
 * FeedbackOverlay Component
 *
 * Briefly shows a humorous overlay (YDKJ/Känguru style)
 * when the player has submitted an answer.
 */
'use client';

import { useEffect, useMemo, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { PHOMU_CONFIG } from '@/config/game-config';
import { motion, useReducedMotion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/art/Icon';
import { CORRECT_MESSAGES, WRONG_MESSAGES } from '@/utils/feedback-messages';
import {
  FEEDBACK_CORRECT_KEYS,
  FEEDBACK_WRONG_KEYS,
} from '@/i18n/variant-keys';

interface FeedbackOverlayProps {
  isCorrect: boolean | null;
  pointsAwarded?: number;
  triggerKey: string; // Changes with every new answer
  onComplete?: () => void;
}

const COLORS_CORRECT = ['#4ade80', '#22c55e', '#6ee7b7', '#34d399', '#facc15'];
const COLORS_WRONG = ['#f87171', '#ef4444', '#fb923c', '#f43f5e', '#ec4899'];

function hashSeed(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function pickDeterministic<T>(items: T[], seed: string): T {
  const idx = hashSeed(seed) % items.length;
  return items[idx]!;
}

export function FeedbackOverlay({
  isCorrect,
  pointsAwarded,
  triggerKey,
  onComplete,
}: FeedbackOverlayProps) {
  const { t } = useTranslation();
  const prefersReducedMotion = useReducedMotion();
  // UI-015: the feedback belongs to the answer event, not the current phase.
  // Advancing the round clears the store's answers before the banner expires.
  const [answerEvent, setAnswerEvent] = useState<{
    triggerKey: string;
    isCorrect: boolean;
    pointsAwarded?: number;
  } | null>(() =>
    isCorrect !== null ? { triggerKey, isCorrect, pointsAwarded } : null
  );

  const [prevTrigger, setPrevTrigger] = useState<{
    isCorrect: boolean | null;
    triggerKey: string;
    pointsAwarded?: number;
  }>({ isCorrect, triggerKey, pointsAwarded });

  if (
    prevTrigger.isCorrect !== isCorrect ||
    prevTrigger.triggerKey !== triggerKey ||
    prevTrigger.pointsAwarded !== pointsAwarded
  ) {
    setPrevTrigger({ isCorrect, triggerKey, pointsAwarded });
    if (isCorrect !== null) {
      setAnswerEvent({ triggerKey, isCorrect, pointsAwarded });
    }
  }

  const eventKey = answerEvent?.triggerKey ?? triggerKey;
  const eventCorrect = answerEvent?.isCorrect ?? null;
  const eventPointsAwarded = answerEvent?.pointsAwarded ?? 0;
  const [dismissedKeys, setDismissedKeys] = useState<Set<string>>(
    () => new Set()
  );

  const payload = useMemo(() => {
    if (eventCorrect === null) return null;

    const pool = eventCorrect ? CORRECT_MESSAGES : WRONG_MESSAGES;
    const colors = eventCorrect ? COLORS_CORRECT : COLORS_WRONG;
    const seedBase = `${eventCorrect ? '1' : '0'}:${eventKey}`;

    // The quip comes from the translation (the index is deterministic as before).
    // The German original text only serves as a fallback if a key is missing.
    const messageIndex = hashSeed(`msg:${seedBase}`) % pool.length;
    const keys = eventCorrect ? FEEDBACK_CORRECT_KEYS : FEEDBACK_WRONG_KEYS;
    const message = t(keys[messageIndex % keys.length]!, {
      defaultValue: pool[messageIndex]!,
    });
    const color = pickDeterministic(colors, `color:${seedBase}`);
    const rotation = (hashSeed(`rot:${seedBase}`) % 11) - 5; // -5 ... +5

    return { message, color, rotation };
  }, [eventCorrect, eventKey, t]);

  const isVisible = !!payload && !dismissedKeys.has(eventKey);

  const dismiss = useCallback(() => {
    setDismissedKeys((prev) => {
      if (prev.has(eventKey)) return prev;
      const next = new Set(prev);
      next.add(eventKey);
      return next;
    });
    onComplete?.();
  }, [eventKey, onComplete]);

  useEffect(() => {
    if (!isVisible) return;

    const timer = setTimeout(() => {
      dismiss();
    }, PHOMU_CONFIG.FEEDBACK_AUTO_DISMISS_MS);

    return () => clearTimeout(timer);
  }, [isVisible, dismiss]);

  useEffect(() => {
    if (!isVisible) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        dismiss();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isVisible, dismiss]);

  if (typeof document === 'undefined' || !isVisible || !payload) return null;

  const targetRotate = prefersReducedMotion ? 0 : payload.rotation;

  return createPortal(
    <div className="fixed inset-0 z-[100] pointer-events-none flex items-center justify-center px-5">
      <motion.button
        type="button"
        key={`${payload.message}-${eventKey}`}
        onClick={dismiss}
        initial={{
          scale: prefersReducedMotion ? 1 : 0.82,
          opacity: 1,
          rotate: targetRotate,
          y: 0,
        }}
        animate={{ scale: 1, opacity: 1, rotate: targetRotate, y: 0 }}
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : {
                type: 'spring',
                stiffness: 520,
                damping: 16,
                opacity: { duration: 0.15 },
              }
        }
        className="pointer-events-auto px-8 py-6 rounded-3xl shadow-2xl backdrop-blur-xl border-4 w-full cursor-pointer"
        style={{
          backgroundColor: 'rgba(0,0,0,0.88)',
          borderColor: payload.color,
          boxShadow: `0 0 50px ${payload.color}44`,
          maxWidth: '520px',
        }}
        aria-label={t('game.feedback.closeAriaLabel')}
        title={t('game.feedback.closeTitle')}
      >
        <div className="mb-2 flex items-center justify-center gap-2">
          <span
            className="inline-flex items-center justify-center w-7 h-7 rounded-full border-2"
            style={{
              borderColor: payload.color,
              color: payload.color,
              backgroundColor: `${payload.color}22`,
            }}
            aria-hidden="true"
          >
            <Icon name={eventCorrect ? 'check' : 'close'} size={16} />
          </span>
          <p
            role="status"
            className="text-sm font-black uppercase tracking-widest"
            style={{ color: payload.color }}
          >
            {eventCorrect
              ? t('game.feedback.correctLabel')
              : t('game.feedback.wrongLabel')}
          </p>
          {eventPointsAwarded > 0 && (
            <span
              data-testid="feedback-points-badge"
              className="px-2.5 py-0.5 rounded-full text-xs font-black tabular-nums"
              style={{
                backgroundColor: payload.color,
                color: '#000000',
              }}
            >
              +{eventPointsAwarded}
            </span>
          )}
        </div>
        <p
          className="font-black italic uppercase tracking-tighter text-center break-words hyphens-auto"
          style={{
            color: payload.color,
            fontSize:
              payload.message.length > 30
                ? 'clamp(1.4rem, 5vw, 2.5rem)'
                : 'clamp(1.8rem, 7vw, 3.5rem)',
          }}
        >
          {payload.message}
        </p>
        <p
          className="mt-3 text-[10px] uppercase tracking-wider text-center font-bold"
          style={{ color: '#c7c7d1' }}
        >
          {t('game.feedback.hint')}
        </p>
      </motion.button>
    </div>,
    document.body
  );
}
