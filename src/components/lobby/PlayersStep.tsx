'use client';

import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/art';
import { PlayerCard } from '@/components/lobby/PlayerCard';
import { Tooltip } from '@/components/ui/Tooltip';
import { PHOMU_CONFIG } from '@/config/game-config';
import type { Player } from '@/types/player';

interface PlayersStepProps {
  players: Player[];
  nameInput: string;
  onNameInputChange: (value: string) => void;
  onAddPlayer: () => void;
  onRemovePlayer: (id: string) => void;
  onOpenScanner: () => void;
}

/**
 * Step 1 of the lobby wizard: add/remove players or scan a player QR card.
 */
export function PlayersStep({
  players,
  nameInput,
  onNameInputChange,
  onAddPlayer,
  onRemovePlayer,
  onOpenScanner,
}: PlayersStepProps) {
  const { t } = useTranslation();
  const isAtMaxPlayers = players.length >= PHOMU_CONFIG.MAX_PLAYERS;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold mb-2">{t('lobby.step1.title')}</h2>
          <p className="text-sm opacity-75">{t('lobby.step1.description')}</p>
        </div>
        <span
          aria-live="polite"
          className={`shrink-0 text-xs font-black tabular-nums px-2.5 py-1 rounded-full border ${
            isAtMaxPlayers
              ? 'border-amber-500/40 bg-amber-500/10 text-amber-400'
              : 'border-white/10 bg-white/5 opacity-75'
          }`}
        >
          {players.length}/{PHOMU_CONFIG.MAX_PLAYERS}
        </span>
      </div>

      <div className="flex gap-2">
        <input
          value={nameInput}
          onChange={(e) => onNameInputChange(e.target.value)}
          onKeyDown={(e) =>
            e.key === 'Enter' && !isAtMaxPlayers && onAddPlayer()
          }
          onFocus={(e) => e.target.select()}
          aria-label={t('lobby.step1.namePlaceholder')}
          placeholder={t('lobby.step1.namePlaceholder')}
          disabled={isAtMaxPlayers}
          className="lobby-name-input flex-1 min-w-0 bg-white/10 border border-white/5 rounded-2xl px-4 py-4 focus:border-[var(--color-accent)] font-bold text-sm transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        />
        <Tooltip content={t('lobby.step1.addPlayerTooltip')} position="top">
          <button
            type="button"
            aria-label={t('lobby.step1.addPlayerTooltip')}
            onClick={onAddPlayer}
            disabled={isAtMaxPlayers}
            aria-disabled={isAtMaxPlayers}
            style={{ color: 'var(--color-on-primary)' }}
            className={`min-w-[44px] min-h-[44px] px-6 py-4 rounded-2xl bg-[var(--color-accent)] font-black transition-all ${
              isAtMaxPlayers
                ? 'opacity-40 cursor-not-allowed'
                : 'shadow-lg hover:scale-105 active:scale-95'
            }`}
          >
            +
          </button>
        </Tooltip>
        <Tooltip content={t('lobby.step1.scanCardTooltip')} position="top">
          <button
            type="button"
            aria-label={t('lobby.step1.scanCardTooltip')}
            onClick={onOpenScanner}
            className="min-w-[44px] min-h-[44px] px-5 py-4 rounded-2xl bg-white/10 border border-white/10 flex items-center justify-center text-xl hover:bg-white/20 transition-all active:scale-95"
          >
            <Icon name="qr" size={26} />
          </button>
        </Tooltip>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {players.map((p) => (
          <PlayerCard
            key={p.id}
            name={p.name}
            avatar={p.avatar}
            color={p.color}
            isPilot={p.isPilot}
            onRemove={() => onRemovePlayer(p.id)}
          />
        ))}
      </div>
    </div>
  );
}
