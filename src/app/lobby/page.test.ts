/**
 * @vitest-environment jsdom
 *
 * LobbyPage unit tests.
 *
 * Verifies wizard step navigation & validation, adding players, quick-setup
 * jump to step 6, team mode setup, reset, audio settings route, and startGame.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import { PHOMU_CONFIG } from '@/config/game-config';

const mockState = vi.hoisted(() => ({
  router: {
    push: vi.fn(),
    replace: vi.fn(),
  },
  orientation: {
    orientation: 'portrait' as 'portrait' | 'landscape',
    width: 390,
    height: 844,
  },
  setState: vi.fn(),
  store: {
    players: [] as Array<{
      id: string;
      name: string;
      score: number;
      color: string;
      avatar: string;
    }>,
    teams: [] as Array<{
      id: string;
      name: string;
      score: number;
      color: string;
    }>,
    config: {
      selectedModes: ['guess-title'],
      selectedPacks: ['all'],
      endingCondition: 'rounds',
      targetPoints: 50,
      targetRounds: 5,
      targetTimeMinutes: 10,
      teamMode: 'individual' as 'individual' | 'fixed' | 'shifting',
    },
    addPlayer: vi.fn(),
    removePlayer: vi.fn(),
    setConfig: vi.fn(),
    initSession: vi.fn(),
    startGame: vi.fn(),
    initTeams: vi.fn(),
    createTeam: vi.fn(),
    removeTeam: vi.fn(),
    assignPlayerToTeam: vi.fn(),
  },
  playersStepProps: null as null | {
    nameInput: string;
    onNameInputChange: (v: string) => void;
    onAddPlayer: () => void;
    onRemovePlayer: (id: string) => void;
    onOpenScanner: () => void;
  },
  teamStepProps: null as null | {
    onTeamModeChange: (mode: 'individual' | 'fixed' | 'shifting') => void;
    onUpdateTeam: (id: string, patch: { name?: string }) => void;
  },
}));

vi.mock('next/navigation', () => ({
  useRouter: () => mockState.router,
}));

vi.mock('framer-motion', () => ({
  motion: {
    div: ({
      children,
      ...rest
    }: {
      children?: ReactNode;
      [k: string]: unknown;
    }) =>
      createElement(
        'div',
        { className: rest.className as string | undefined },
        children
      ),
  },
  AnimatePresence: ({ children }: { children?: ReactNode }) =>
    createElement('div', null, children),
}));

vi.mock('@/stores/game-store', () => {
  const hook = () => mockState.store;
  hook.setState = mockState.setState;
  return { useGameStore: hook };
});

vi.mock('@/hooks/useOrientation', () => ({
  useOrientation: () => mockState.orientation,
}));

vi.mock('@/components/art', () => ({
  Icon: ({ name }: { name: string }) =>
    createElement('span', { 'data-icon': name }),
}));

vi.mock('@/components/lobby/PlayersStep', () => ({
  PlayersStep: (props: NonNullable<typeof mockState.playersStepProps>) => {
    mockState.playersStepProps = props;
    return createElement('div', { 'data-testid': 'step-1-players' });
  },
}));

vi.mock('@/components/lobby/ModeSelector', () => ({
  ModeSelector: () => createElement('div', { 'data-testid': 'step-2-modes' }),
}));

vi.mock('@/components/lobby/PackSelector', () => ({
  PackSelector: () => createElement('div', { 'data-testid': 'step-3-packs' }),
}));

vi.mock('@/components/lobby/EndingConditionStep', () => ({
  EndingConditionStep: () =>
    createElement('div', { 'data-testid': 'step-4-ending' }),
}));

vi.mock('@/components/lobby/RulesAndExtrasStep', () => ({
  RulesAndExtrasStep: () =>
    createElement('div', { 'data-testid': 'step-5-rules' }),
}));

vi.mock('@/components/lobby/TeamSetupStep', () => ({
  TeamSetupStep: (props: NonNullable<typeof mockState.teamStepProps>) => {
    mockState.teamStepProps = props;
    return createElement('div', { 'data-testid': 'step-6-teams' });
  },
}));

vi.mock('@/components/lobby/LobbyPreview', () => ({
  LobbyPreview: () => createElement('div', { 'data-testid': 'lobby-preview' }),
}));

vi.mock('@/components/game/QRScannerModal', () => ({
  QRScannerModal: () => createElement('div', { 'data-testid': 'qr-scanner' }),
}));

import LobbyPage from './page';

function makePlayers(count: number) {
  return Array.from({ length: count }, (_, idx) => ({
    id: `p${idx + 1}`,
    name: `Player ${idx + 1}`,
    score: 0,
    color: '#fff',
    avatar: '🎸',
  }));
}

describe('LobbyPage', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    await i18n.changeLanguage('en');

    mockState.router.push.mockClear();
    mockState.setState.mockClear();
    mockState.store.addPlayer.mockClear();
    mockState.store.setConfig.mockClear();
    mockState.store.initSession.mockClear();
    mockState.store.startGame.mockClear();
    mockState.store.initTeams.mockClear();

    mockState.orientation = {
      orientation: 'portrait',
      width: 390,
      height: 844,
    };
    mockState.store.players = makePlayers(PHOMU_CONFIG.MIN_PLAYERS);
    mockState.store.teams = [];
    mockState.store.config = {
      selectedModes: ['guess-title'],
      selectedPacks: ['all'],
      endingCondition: 'rounds',
      targetPoints: 50,
      targetRounds: 5,
      targetTimeMinutes: 10,
      teamMode: 'individual',
    };

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  function findButton(label: string) {
    return Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes(label)
    );
  }

  it('disables Next on step 1 when fewer than MIN_PLAYERS exist', async () => {
    mockState.store.players = makePlayers(
      Math.max(0, PHOMU_CONFIG.MIN_PLAYERS - 1)
    );

    await act(async () => {
      root.render(createElement(LobbyPage));
    });

    const pleaseSelectBtn = findButton(i18n.t('lobby.pleaseSelect'));
    expect(pleaseSelectBtn).toBeDefined();
    expect(pleaseSelectBtn?.disabled).toBe(true);
  });

  it('navigates forward and backward across wizard steps and starts game on step 6', async () => {
    await act(async () => {
      root.render(createElement(LobbyPage));
    });

    expect(
      container.querySelector('[data-testid="step-1-players"]')
    ).not.toBeNull();

    for (let s = 1; s < 6; s++) {
      const nextBtn = findButton(i18n.t('lobby.next'));
      expect(nextBtn?.disabled).toBe(false);
      await act(async () => {
        nextBtn?.click();
      });
    }

    expect(
      container.querySelector('[data-testid="step-6-teams"]')
    ).not.toBeNull();

    const startBtn = findButton(i18n.t('lobby.startNow'));
    expect(startBtn).toBeDefined();
    await act(async () => {
      startBtn?.click();
    });

    expect(mockState.store.startGame).toHaveBeenCalledTimes(1);
    expect(mockState.router.push).toHaveBeenCalledWith('/game');
  });

  it('jumps directly to step 6 via quick-setup and supports reset', async () => {
    await act(async () => {
      root.render(createElement(LobbyPage));
    });

    const quickSetupBtn = findButton(i18n.t('lobby.quickSetup'));
    expect(quickSetupBtn).toBeDefined();
    await act(async () => {
      quickSetupBtn?.click();
    });

    expect(
      container.querySelector('[data-testid="step-6-teams"]')
    ).not.toBeNull();

    const resetBtn = findButton(i18n.t('lobby.reset'));
    await act(async () => {
      resetBtn?.click();
    });

    expect(mockState.store.initSession).toHaveBeenCalledTimes(1);
    expect(
      container.querySelector('[data-testid="step-1-players"]')
    ).not.toBeNull();
  });

  it('adds a trimmed player and updates team mode on step 6', async () => {
    await act(async () => {
      root.render(createElement(LobbyPage));
    });

    await act(async () => {
      mockState.playersStepProps?.onNameInputChange('  Charlie  ');
    });
    await act(async () => {
      mockState.playersStepProps?.onAddPlayer();
    });

    expect(mockState.store.addPlayer).toHaveBeenCalledWith(
      'Charlie',
      expect.any(String),
      expect.any(String)
    );

    const quickSetupBtn = findButton(i18n.t('lobby.quickSetup'));
    await act(async () => {
      quickSetupBtn?.click();
    });

    await act(async () => {
      mockState.teamStepProps?.onTeamModeChange('fixed');
    });
    expect(mockState.store.setConfig).toHaveBeenCalledWith({
      teamMode: 'fixed',
    });
    expect(mockState.store.initTeams).toHaveBeenCalledWith(2);

    mockState.store.teams = [
      { id: 't1', name: 'Alpha', score: 0, color: '#00f' },
    ];
    await act(async () => {
      root.render(createElement(LobbyPage));
    });
    await act(async () => {
      mockState.teamStepProps?.onUpdateTeam('t1', { name: 'Omega' });
    });
    expect(mockState.setState).toHaveBeenCalledWith({
      teams: [{ id: 't1', name: 'Omega', score: 0, color: '#00f' }],
    });
  });

  it('navigates to audio settings and renders LobbyPreview in wide landscape', async () => {
    mockState.orientation = {
      orientation: 'landscape',
      width: 1280,
      height: 800,
    };

    await act(async () => {
      root.render(createElement(LobbyPage));
    });

    expect(
      container.querySelector('[data-testid="lobby-preview"]')
    ).not.toBeNull();

    const audioBtn = findButton(i18n.t('lobby.audioButtonLabel'));
    await act(async () => {
      audioBtn?.click();
    });
    expect(mockState.router.push).toHaveBeenCalledWith(
      '/settings/audio?from=lobby'
    );
  });

  it('lazy-renders QRScannerModal only when scanner is opened', async () => {
    await act(async () => {
      root.render(createElement(LobbyPage));
    });

    expect(container.querySelector('[data-testid="qr-scanner"]')).toBeNull();

    await act(async () => {
      mockState.playersStepProps?.onOpenScanner();
    });

    expect(
      container.querySelector('[data-testid="qr-scanner"]')
    ).not.toBeNull();
  });
});
