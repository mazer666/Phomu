/**
 * ProjectorScoreboard — spoiler-free team or player scoreboard for /projector.
 */
'use client';

import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { PlayerSticker } from '@/components/art/PlayerSticker';
import type { Player, Team } from '@/types/player';

interface ProjectorScoreboardProps {
  isTeamMode: boolean;
  sortedTeams: Team[];
  sortedPlayers: Player[];
  numberFormat: Intl.NumberFormat;
}

export function ProjectorScoreboard({
  isTeamMode,
  sortedTeams,
  sortedPlayers,
  numberFormat,
}: ProjectorScoreboardProps) {
  const { t } = useTranslation();

  return (
    <section className="flex-1 px-12 py-10 flex flex-col gap-4">
      <p className="text-[11px] font-black uppercase tracking-[0.3em] opacity-30 mb-2">
        {isTeamMode
          ? t('projector.teamScoreboard')
          : t('projector.playerScoreboard')}
      </p>

      {isTeamMode ? (
        <div className="space-y-3">
          {sortedTeams.map((team, rank) => (
            <motion.div
              key={team.id}
              layout
              className="flex items-center gap-6 p-5 rounded-2xl"
              style={{
                background:
                  rank === 0 ? `${team.color}18` : 'rgba(255,255,255,0.03)',
                border: `1.5px solid ${rank === 0 ? `${team.color}50` : 'rgba(255,255,255,0.06)'}`,
              }}
            >
              <span className="text-2xl font-black opacity-20 w-8 text-right tabular-nums">
                {numberFormat.format(rank + 1)}
              </span>
              <div
                className="w-4 h-4 rounded-full shrink-0"
                style={{ backgroundColor: team.color }}
              />
              <span className="flex-1 text-2xl font-black">{team.name}</span>
              <motion.span
                key={team.score}
                initial={{ scale: 1.3 }}
                animate={{ scale: 1 }}
                className="text-4xl font-black tabular-nums"
                style={{ color: rank === 0 ? team.color : 'white' }}
              >
                {numberFormat.format(team.score)}
              </motion.span>
              <span className="text-sm opacity-30 font-black">
                {t('projector.pointsShort')}
              </span>
            </motion.div>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {sortedPlayers.map((player, rank) => (
            <motion.div
              key={player.id}
              layout
              className="flex items-center gap-6 p-5 rounded-2xl"
              style={{
                background:
                  rank === 0 ? `${player.color}18` : 'rgba(255,255,255,0.03)',
                border: `1.5px solid ${rank === 0 ? `${player.color}50` : 'rgba(255,255,255,0.06)'}`,
              }}
            >
              <span className="text-2xl font-black opacity-20 w-8 text-right tabular-nums">
                {numberFormat.format(rank + 1)}
              </span>
              <PlayerSticker
                kind={player.avatar}
                color={player.color}
                size={30}
              />
              <span
                className="flex-1 text-2xl font-black truncate"
                style={{ color: player.color }}
              >
                {player.name}
              </span>
              <motion.span
                key={player.score}
                initial={{ scale: 1.4 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 400, damping: 18 }}
                className="text-4xl font-black tabular-nums"
                style={{ color: rank === 0 ? player.color : 'white' }}
              >
                {numberFormat.format(player.score)}
              </motion.span>
              <span className="text-sm opacity-30 font-black">
                {t('projector.pointsShort')}
              </span>
            </motion.div>
          ))}
        </div>
      )}
    </section>
  );
}
