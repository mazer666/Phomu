/**
 * Lobby page (wizard edition)
 *
 * A step-by-step process (1-6) for optimal mobile usage.
 * 1. Players | 2. Modes | 3. Packs | 4. Game ending | 5. Rules & extras | 6. Teams
 */
'use client';

import { useState, useCallback, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useGameStore } from '@/stores/game-store';
import { PlayersStep } from '@/components/lobby/PlayersStep';
import { ModeSelector } from '@/components/lobby/ModeSelector';
import { PackSelector } from '@/components/lobby/PackSelector';
import { EndingConditionStep } from '@/components/lobby/EndingConditionStep';
import { RulesAndExtrasStep } from '@/components/lobby/RulesAndExtrasStep';
import { TeamSetupStep } from '@/components/lobby/TeamSetupStep';
import { LobbyPreview } from '@/components/lobby/LobbyPreview';
import {
  PLAYER_COLORS,
  PLAYER_STICKERS,
} from '@/components/lobby/lobby-options';
import { Icon } from '@/components/art';
import { useOrientation } from '@/hooks/useOrientation';
import { PHOMU_CONFIG } from '@/config/game-config';
import type { Team, TeamMode } from '@/types/player';
import { parseQrIntent } from '@/utils/qr-intent';
import { resolveLobbyLayout } from '@/utils/orientation-layout';

const TOTAL_STEPS = 6;

const QRScannerModal = dynamic(
  () =>
    import('@/components/game/QRScannerModal').then(
      (mod) => mod.QRScannerModal
    ),
  { ssr: false }
);

export default function LobbyPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const {
    players,
    teams,
    config,
    addPlayer,
    removePlayer,
    setConfig,
    initSession,
    startGame,
    initTeams,
    createTeam,
    removeTeam,
    assignPlayerToTeam,
  } = useGameStore();

  const [step, setStep] = useState(1);
  const [direction, setDirection] = useState(1);
  const [nameInput, setNameInput] = useState(() =>
    t('lobby.defaultPlayerName', { count: players.length + 1 })
  );
  const [isScannerOpen, setIsScannerOpen] = useState(false);

  const goTo = useCallback(
    (next: number) => {
      setDirection(next > step ? 1 : -1);
      setStep(next);
    },
    [step]
  );

  const canGoNext = useMemo(() => {
    if (step === 1) return players.length >= PHOMU_CONFIG.MIN_PLAYERS;
    if (step === 2) return config.selectedModes.length > 0;
    if (step === 3) return config.selectedPacks.length > 0;
    return true;
  }, [step, players.length, config.selectedModes, config.selectedPacks]);

  const { orientation, width } = useOrientation();
  const layout = resolveLobbyLayout(orientation, width);

  const handleAddPlayer = useCallback(() => {
    if (!nameInput.trim()) return;
    if (players.length >= PHOMU_CONFIG.MAX_PLAYERS) return;

    const avatar = PLAYER_STICKERS[players.length % PLAYER_STICKERS.length];
    const color = PLAYER_COLORS[players.length % PLAYER_COLORS.length];

    addPlayer(nameInput.trim(), avatar, color);

    const nextCount = players.length + 1;
    setNameInput(t('lobby.defaultPlayerName', { count: nextCount + 1 }));
  }, [nameInput, players.length, addPlayer, t]);

  const handleTeamModeChange = useCallback(
    (mode: TeamMode) => {
      setConfig({ teamMode: mode });
      if ((mode === 'fixed' || mode === 'shifting') && teams.length === 0) {
        initTeams(2);
      }
    },
    [setConfig, initTeams, teams.length]
  );

  const handleUpdateTeam = useCallback(
    (teamId: string, patch: Partial<Team>) => {
      const next = teams.map((item) =>
        item.id === teamId ? { ...item, ...patch } : item
      );
      useGameStore.setState({ teams: next });
    },
    [teams]
  );

  const handleStart = useCallback(() => {
    startGame();
    router.push('/game');
  }, [startGame, router]);

  const variants = {
    enter: (d: number) => ({ x: d > 0 ? '100%' : '-100%', opacity: 0 }),
    center: { x: 0, opacity: 1 },
    exit: (d: number) => ({ x: d < 0 ? '100%' : '-100%', opacity: 0 }),
  };

  const stepMotionProps = {
    custom: direction,
    initial: 'enter' as const,
    animate: 'center' as const,
    exit: 'exit' as const,
    variants,
    transition: { type: 'spring' as const, damping: 25, stiffness: 200 },
  };

  return (
    <main
      className={`lobby-wizard flex-1 min-h-0 flex flex-col overflow-hidden ${
        layout.columns === 2
          ? 'w-full max-w-6xl mx-auto px-4 md:px-8'
          : 'max-w-2xl mx-auto px-4 md:px-8'
      }`}
      data-layout={layout.variant}
      data-columns={layout.columns}
    >
      {/* Header with progress — sticky so only the content scrolls */}
      <div className="lobby-wizard-header sticky top-0 z-20 bg-[var(--color-bg)] pt-safe pt-4 md:pt-6 pb-4 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-black flex items-center gap-2">
            <Icon
              name="controller"
              size={26}
              className="text-[var(--color-accent)]"
            />
            {t('lobby.title')}
          </h1>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => router.push('/settings/audio?from=lobby')}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-black opacity-50 hover:opacity-100 transition-all"
              title={t('lobby.audioButtonTitle')}
            >
              <Icon name="speaker" size={15} /> {t('lobby.audioButtonLabel')}
            </button>
            <span className="text-sm font-bold opacity-30">
              {t('lobby.step', { count: step, total: TOTAL_STEPS })}
            </span>
          </div>
        </div>
        <div className="h-2 bg-white/10 rounded-full overflow-hidden">
          <motion.div
            className="h-full bg-[var(--color-accent)]"
            animate={{ width: `${(step / TOTAL_STEPS) * 100}%` }}
          />
        </div>
      </div>

      {/* Wizard content area */}
      <div
        className={`flex-1 min-h-0 flex overflow-x-hidden ${
          layout.columns === 2 ? 'gap-6 items-start' : 'flex-col'
        }`}
        data-columns={layout.columns}
      >
        <div className="lobby-wizard-content flex-1 min-w-0 min-h-0 overflow-y-auto overflow-x-hidden pb-[max(12rem,env(safe-area-inset-bottom,0px)+10rem)]">
          <AnimatePresence mode="wait" initial={false} custom={direction}>
            {step === 1 && (
              <motion.div key="step-1" {...stepMotionProps}>
                <PlayersStep
                  players={players}
                  nameInput={nameInput}
                  onNameInputChange={setNameInput}
                  onAddPlayer={handleAddPlayer}
                  onRemovePlayer={removePlayer}
                  onOpenScanner={() => setIsScannerOpen(true)}
                />
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="step-2"
                {...stepMotionProps}
                className="space-y-6"
              >
                <div>
                  <h2 className="text-xl font-bold mb-2">
                    {t('lobby.step2.title')}
                  </h2>
                  <p className="text-sm opacity-60">
                    {t('lobby.step2.description')}
                  </p>
                </div>
                <ModeSelector
                  selectedModes={config.selectedModes}
                  onChange={(modes) => setConfig({ selectedModes: modes })}
                />
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                key="step-3"
                {...stepMotionProps}
                className="space-y-6"
              >
                <div>
                  <h2 className="text-xl font-bold mb-2">
                    {t('lobby.step3.title')}
                  </h2>
                  <p className="text-sm opacity-60">
                    {t('lobby.step3.description')}
                  </p>
                </div>
                <PackSelector
                  selectedPacks={config.selectedPacks}
                  onChange={(packs) => setConfig({ selectedPacks: packs })}
                />
              </motion.div>
            )}

            {step === 4 && (
              <motion.div key="step-4" {...stepMotionProps}>
                <EndingConditionStep
                  config={config}
                  onUpdateConfig={setConfig}
                />
              </motion.div>
            )}

            {step === 5 && (
              <motion.div key="step-5" {...stepMotionProps}>
                <RulesAndExtrasStep
                  config={config}
                  onUpdateConfig={setConfig}
                />
              </motion.div>
            )}

            {step === 6 && (
              <motion.div key="step-6" {...stepMotionProps}>
                <TeamSetupStep
                  players={players}
                  teams={teams}
                  teamMode={config.teamMode}
                  onTeamModeChange={handleTeamModeChange}
                  onUpdateTeam={handleUpdateTeam}
                  onRemoveTeam={removeTeam}
                  onCreateTeam={() => createTeam()}
                  onAssignPlayerToTeam={assignPlayerToTeam}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* The preview of the session — landscape only */}
        {layout.showPreview && (
          <aside
            className="lobby-wizard-preview w-80 shrink-0 self-start sticky top-28 pb-[max(12rem,env(safe-area-inset-bottom,0px)+10rem)]"
            aria-label={t('lobby.preview.title')}
          >
            <LobbyPreview
              playerCount={players.length}
              selectedModes={config.selectedModes}
              selectedPacks={config.selectedPacks}
              endingCondition={config.endingCondition}
              targetPoints={config.targetPoints}
              targetRounds={config.targetRounds}
              targetTimeMinutes={config.targetTimeMinutes}
            />
          </aside>
        )}
      </div>

      {isScannerOpen && (
        <QRScannerModal
          isOpen={isScannerOpen}
          onClose={() => setIsScannerOpen(false)}
          onScan={(text) => {
            const intent = parseQrIntent(text);
            // WHY the null: the parser refuses what carries no usable
            // intent (an empty name, an unknown scheme, an oversized
            // payload). A refused input changes nothing in the lobby.
            if (!intent) {
              return;
            }
            if (intent.kind === 'player') {
              setNameInput(intent.name);
              handleAddPlayer();
              return;
            }
            if (intent.kind === 'pack') {
              const aliases = PHOMU_CONFIG.PACK_ALIASES as Record<
                string,
                string
              >;
              const packId = aliases[intent.packId] ?? intent.packId;
              const exists = PHOMU_CONFIG.SONG_PACKS.some(
                (pack) => pack.id === packId
              );
              if (!exists)
                return alert(t('lobby.packNotFound', { pack: intent.packId }));
              if (!config.selectedPacks.includes(packId)) {
                setConfig({ selectedPacks: [...config.selectedPacks, packId] });
              }
            }
          }}
        />
      )}

      {/* Navigation footer — fixed at the viewport bottom */}
      <footer className="lobby-wizard-footer fixed bottom-0 left-0 right-0 z-50 bg-[var(--color-bg)]/80 backdrop-blur-xl border-t border-white/5 pb-safe">
        <div className="max-w-2xl mx-auto px-4 md:px-8 pt-4 pb-8 flex flex-col gap-3">
          {step === TOTAL_STEPS && players.length > 0 && (
            <button
              type="button"
              onClick={handleStart}
              className="w-full inline-flex items-center justify-center gap-2.5 py-5 rounded-3xl bg-gradient-to-r from-[var(--color-accent)] to-[var(--color-primary)] text-white text-xl font-black shadow-2xl shadow-[var(--color-accent)]/20 active:scale-95 transition-all"
            >
              <Icon name="flag" size={24} /> {t('lobby.startNow')}
            </button>
          )}

          <div className="flex gap-3">
            {step > 1 && (
              <button
                type="button"
                onClick={() => goTo(step - 1)}
                className="flex-1 min-h-[44px] py-4 rounded-2xl border-2 border-white/5 font-bold opacity-40 hover:opacity-100 hover:bg-white/5 transition-all"
              >
                {t('common.back')}
              </button>
            )}
            {step < TOTAL_STEPS && (
              <button
                type="button"
                onClick={() => goTo(step + 1)}
                disabled={!canGoNext}
                className="flex-[2] min-h-[44px] py-4 rounded-2xl bg-white/10 border border-white/10 font-black disabled:opacity-30 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
              >
                {canGoNext ? t('lobby.next') : t('lobby.pleaseSelect')}
              </button>
            )}
          </div>

          <div className="flex justify-between items-center px-1">
            {players.length > 0 && step === 1 && (
              <button
                type="button"
                onClick={() => goTo(TOTAL_STEPS)}
                className="py-2 px-3 text-[10px] font-black uppercase tracking-widest opacity-50 hover:opacity-100 hover:text-[var(--color-accent)] transition-all rounded-xl min-h-[44px]"
              >
                {t('lobby.quickSetup')}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                initSession();
                goTo(1);
              }}
              className="py-2 px-3 text-[10px] font-black uppercase tracking-widest opacity-30 hover:opacity-100 hover:text-red-500 transition-all ml-auto rounded-xl min-h-[44px]"
            >
              {t('lobby.reset')}
            </button>
          </div>
        </div>
      </footer>
    </main>
  );
}
