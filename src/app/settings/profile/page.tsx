'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { useGameStore } from '@/stores/game-store';
import {
  PlayerSticker,
  PLAYER_STICKER_KINDS,
} from '@/components/art/PlayerSticker';
import { Icon } from '@/components/art/Icon';

/**
 * The stickers the players choose from.
 *
 * WHY the kinds: the kind is stored with the player, and the picture is
 * drawn from the kind and the colour of the player.
 */
const EMOJI_AVATARS = PLAYER_STICKER_KINDS;
const PLAYER_COLORS = [
  '#FF6B35',
  '#FFD166',
  '#06D6A0',
  '#118AB2',
  '#EF476F',
  '#9B5DE5',
  '#00BBF9',
  '#FF9F1C',
  '#2EC4B6',
];

export default function SettingsProfilePage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { players, updatePlayer, currentRound } = useGameStore();
  const [editingPlayerId, setEditingPlayerId] = useState<string | null>(null);
  const gameIsActive = currentRound > 0;

  return (
    <main className="flex-1 min-h-0 overflow-y-auto w-full max-w-4xl mx-auto p-4 md:p-8 space-y-6">
      <Header
        title={`${t('settings.profile.title')}`}
        onBack={() => router.push('/settings')}
        gameIsActive={gameIsActive}
        onBackToGame={() => router.push('/game')}
      />

      {players.length === 0 ? (
        <div className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-bg-card)] p-8 text-center">
          <p className="text-[var(--color-text-secondary)]">
            {t('settings.profile.empty')}
          </p>
        </div>
      ) : (
        <div className="grid gap-4">
          {players.map((player) => (
            <div
              key={player.id}
              className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg-card)] p-4"
            >
              <div className="flex items-center gap-4">
                <div
                  className="w-14 h-14 shrink-0 rounded-2xl flex items-center justify-center text-3xl border-4 border-[var(--color-border)]"
                  style={{ backgroundColor: player.color }}
                >
                  <PlayerSticker
                    kind={player.avatar}
                    color={player.color}
                    size={28}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <input
                    type="text"
                    value={player.name}
                    aria-label={t('common.player')}
                    onChange={(e) =>
                      updatePlayer(player.id, { name: e.target.value })
                    }
                    className="bg-transparent border-none p-0 text-xl font-black w-full min-h-[44px] rounded-lg focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
                  />
                </div>
                <button
                  onClick={() =>
                    setEditingPlayerId((prev) =>
                      prev === player.id ? null : player.id
                    )
                  }
                  className="shrink-0 px-3 py-2 min-h-[44px] min-w-[44px] rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-text)] text-xs font-black"
                >
                  {editingPlayerId === player.id
                    ? t('settings.profile.done')
                    : t('settings.profile.edit')}
                </button>
              </div>

              {editingPlayerId === player.id && (
                <div className="mt-4 space-y-4">
                  <div>
                    <p className="text-xs uppercase font-black tracking-widest text-[var(--color-text-secondary)] mb-2">
                      {t('settings.profile.avatarLabel')}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {EMOJI_AVATARS.map((kind) => (
                        <button
                          key={kind}
                          onClick={() =>
                            updatePlayer(player.id, { avatar: kind })
                          }
                          className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-lg flex items-center justify-center bg-[var(--color-bg)] border border-[var(--color-border)] hover:border-[var(--color-accent)]/50 transition-colors"
                          aria-label={kind}
                        >
                          <PlayerSticker
                            kind={kind}
                            color={player.color}
                            size={28}
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs uppercase font-black tracking-widest text-[var(--color-text-secondary)] mb-2">
                      {t('settings.profile.colorLabel')}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {PLAYER_COLORS.map((color) => (
                        <button
                          key={color}
                          onClick={() => updatePlayer(player.id, { color })}
                          aria-label={`${t('settings.profile.colorLabel')} ${color}`}
                          aria-pressed={player.color === color}
                          className={`w-11 h-11 min-w-[44px] min-h-[44px] rounded-lg border-2 border-[var(--color-border)] ${player.color === color ? 'ring-2 ring-[var(--color-accent)] ring-offset-2 ring-offset-[var(--color-bg-card)]' : ''}`}
                          style={{ backgroundColor: color }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </main>
  );
}

function Header({
  title,
  onBack,
  gameIsActive,
  onBackToGame,
}: {
  title: string;
  onBack: () => void;
  gameIsActive?: boolean;
  onBackToGame?: () => void;
}) {
  const { t } = useTranslation();

  return (
    <header className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-bg-card)] p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <h1 className="text-2xl font-black">{title}</h1>
      <div className="flex flex-wrap gap-2">
        {gameIsActive && onBackToGame && (
          <button
            onClick={onBackToGame}
            className="px-4 py-2 min-h-[44px] rounded-xl bg-[var(--color-accent)] text-white text-sm font-black"
          >
            {t('settings.toGame')}
          </button>
        )}
        <button
          onClick={onBack}
          className="px-4 py-2 min-h-[44px] rounded-xl border border-[var(--color-border)] text-[var(--color-text)] text-sm font-black hover:bg-[var(--color-bg-secondary)]"
        >
          {t('settings.backToOverview')}
        </button>
      </div>
    </header>
  );
}
