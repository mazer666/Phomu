'use client';

import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Icon, PlayerSticker } from '@/components/art';
import {
  CURATED_TEAM_COLORS,
  FUNNY_NAME_KEYS,
  TEAM_MODE_OPTIONS,
} from '@/components/lobby/lobby-options';
import type { Player, Team, TeamMode } from '@/types/player';

interface TeamSetupStepProps {
  players: Player[];
  teams: Team[];
  teamMode: TeamMode;
  onTeamModeChange: (mode: TeamMode) => void;
  onUpdateTeam: (teamId: string, patch: Partial<Team>) => void;
  onRemoveTeam: (teamId: string) => void;
  onCreateTeam: () => void;
  onAssignPlayerToTeam: (playerId: string, teamId: string | undefined) => void;
}

function selectRandomTeamName(
  teams: Team[],
  teamId: string,
  translate: (key: (typeof FUNNY_NAME_KEYS)[number]) => string,
  onUpdateTeam: (teamId: string, patch: Partial<Team>) => void
) {
  const used = teams.map((item) => item.name);
  const funnyNames = FUNNY_NAME_KEYS.map((key) => translate(key));
  const available = funnyNames.filter((n) => !used.includes(n));
  const pool = available.length > 0 ? available : funnyNames;
  const randomName = pool[Math.floor(Math.random() * pool.length)]!;
  onUpdateTeam(teamId, { name: randomName });
}

/**
 * Step 6 of the lobby wizard: configure team mode, team names/colors, and assignments.
 */
export function TeamSetupStep({
  players,
  teams,
  teamMode,
  onTeamModeChange,
  onUpdateTeam,
  onRemoveTeam,
  onCreateTeam,
  onAssignPlayerToTeam,
}: TeamSetupStepProps) {
  const { t } = useTranslation();

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-bold mb-2">{t('lobby.step6.title')}</h2>
        <p className="text-sm opacity-60">{t('lobby.step6.description')}</p>
      </div>

      <div className="space-y-6">
        {/* Team mode picker */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {TEAM_MODE_OPTIONS.map((o) => (
            <button
              key={o.value}
              type="button"
              onClick={() => onTeamModeChange(o.value)}
              className={`min-h-[44px] p-5 rounded-2xl border-2 text-left flex flex-col gap-1.5 transition-all ${
                teamMode === o.value
                  ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/10 text-[var(--color-accent)]'
                  : 'border-white/5 bg-white/5 opacity-60 hover:opacity-100'
              }`}
            >
              <span className="text-base font-black">{t(o.labelKey)}</span>
              <span className="text-[9px] uppercase tracking-widest opacity-60">
                {t(o.descriptionKey)}
              </span>
            </button>
          ))}
        </div>

        {/* Team configuration */}
        {(teamMode === 'fixed' || teamMode === 'shifting') &&
          teams.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {teams.map((team) => (
                  <div
                    key={team.id}
                    className="p-4 rounded-3xl border-2 space-y-3"
                    style={{
                      borderColor: team.color + '44',
                      background: team.color + '10',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex bg-white/5 rounded-lg flex-1 min-w-0">
                        <input
                          value={team.name}
                          onChange={(e) =>
                            onUpdateTeam(team.id, { name: e.target.value })
                          }
                          aria-label={t('common.team')}
                          className="bg-transparent font-black px-2 py-1 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] rounded-lg min-h-[44px] w-full min-w-0"
                          style={{ color: team.color }}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            selectRandomTeamName(
                              teams,
                              team.id,
                              t,
                              onUpdateTeam
                            )
                          }
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center opacity-40 hover:opacity-100 transition-opacity shrink-0"
                          title={t('lobby.team.randomNameTitle')}
                          aria-label={t('lobby.team.randomNameTitle')}
                        >
                          <Icon name="dice" size={22} />
                        </button>
                      </div>
                      {teams.length > 2 && (
                        <button
                          type="button"
                          onClick={() => onRemoveTeam(team.id)}
                          className="w-11 h-11 min-w-[44px] min-h-[44px] shrink-0 rounded-full bg-red-500/10 text-red-500 flex items-center justify-center text-xs opacity-60 hover:opacity-100 hover:bg-red-500/20 transition-all font-black"
                          title={t('lobby.team.deleteTitle')}
                          aria-label={t('lobby.team.deleteTitle')}
                        >
                          <Icon name="close" size={20} />
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {CURATED_TEAM_COLORS.map((c) => (
                        <button
                          key={c.value}
                          type="button"
                          onClick={() =>
                            onUpdateTeam(team.id, { color: c.value })
                          }
                          aria-label={c.name}
                          aria-pressed={team.color === c.value}
                          className="min-w-[44px] min-h-[44px] w-11 h-11 flex items-center justify-center rounded-full"
                        >
                          <span
                            className={`w-5 h-5 rounded-full block transition-all ${
                              team.color === c.value
                                ? 'scale-125 ring-2 ring-white border-2 border-black'
                                : 'opacity-40 hover:opacity-100'
                            }`}
                            style={{ backgroundColor: c.value }}
                          />
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/5">
                      {players
                        .filter((p) => p.teamId === team.id)
                        .map((p) => (
                          <span
                            key={p.id}
                            className="text-[10px] font-bold px-2 py-1 rounded-lg bg-white/5"
                          >
                            <PlayerSticker
                              kind={p.avatar}
                              color={p.color}
                              size={22}
                            />{' '}
                            {p.name}
                          </span>
                        ))}
                    </div>
                  </div>
                ))}
              </div>

              {teamMode === 'fixed' && (
                <div className="space-y-4">
                  <h4 className="text-[10px] font-black uppercase opacity-30 tracking-widest ml-1">
                    {t('lobby.team.assignmentLabel')}
                  </h4>
                  <div className="grid gap-2">
                    {players.map((player) => (
                      <div
                        key={player.id}
                        className="flex items-center gap-3 p-2 bg-white/5 rounded-2xl"
                      >
                        <span className="text-xl">
                          <PlayerSticker
                            kind={player.avatar}
                            color={player.color}
                            size={26}
                          />
                        </span>
                        <span className="flex-1 text-xs font-bold">
                          {player.name}
                        </span>
                        <div className="flex gap-1">
                          {teams.map((team) => (
                            <button
                              key={team.id}
                              type="button"
                              onClick={() =>
                                onAssignPlayerToTeam(
                                  player.id,
                                  player.teamId === team.id
                                    ? undefined
                                    : team.id
                                )
                              }
                              className="px-3 py-1.5 rounded-xl text-[9px] font-black uppercase transition-all min-h-[44px]"
                              style={{
                                backgroundColor:
                                  player.teamId === team.id
                                    ? team.color
                                    : 'transparent',
                                color:
                                  player.teamId === team.id
                                    ? '#fff'
                                    : team.color,
                                border: `1px solid ${team.color}44`,
                              }}
                            >
                              {team.name.split(' ')[0]}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {teams.length < Math.max(2, Math.floor(players.length / 2)) &&
                teams.length < 8 && (
                  <button
                    type="button"
                    onClick={onCreateTeam}
                    className="w-full min-h-[44px] py-3 rounded-2xl border-2 border-dashed border-white/10 text-xs font-bold opacity-40 hover:opacity-100 hover:border-white/30 transition-all"
                  >
                    {t('lobby.team.addMore')}
                  </button>
                )}

              {players.length < 4 && (
                <div className="text-center p-3 bg-red-500/10 border border-red-500/20 rounded-2xl">
                  <p className="text-[10px] font-black uppercase tracking-widest text-red-400">
                    {t('lobby.team.hintLabel')}
                  </p>
                  <p className="text-xs text-red-400/80 mt-1">
                    {t('lobby.team.minPlayersHint', { count: 4 })}
                  </p>
                </div>
              )}
            </motion.div>
          )}
      </div>
    </div>
  );
}
