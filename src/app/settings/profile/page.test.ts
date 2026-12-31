/**
 * @vitest-environment jsdom
 *
 * SettingsProfilePage unit tests.
 *
 * Verifies empty state, player name editing, avatar sticker and color selection
 * inside the inline editor, and header navigation controls.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';

interface MockPlayer {
  id: string;
  name: string;
  avatar: string;
  color: string;
}

const mockState = vi.hoisted(() => ({
  router: {
    push: vi.fn(),
  },
  players: [] as MockPlayer[],
  updatePlayer: vi.fn(),
  currentRound: 0,
}));

vi.mock('next/navigation', () => ({
  useRouter: () => mockState.router,
}));

vi.mock('@/stores/game-store', () => ({
  useGameStore: () => ({
    players: mockState.players,
    updatePlayer: mockState.updatePlayer,
    currentRound: mockState.currentRound,
  }),
}));

vi.mock('@/components/art/Icon', () => ({
  Icon: ({ name }: { name: string }) =>
    createElement('span', { 'data-icon': name }),
}));

vi.mock('@/components/art/PlayerSticker', () => ({
  PLAYER_STICKER_KINDS: ['note', 'guitar', 'drum', 'mic'],
  PlayerSticker: ({ kind, color }: { kind?: string; color?: string }) =>
    createElement('span', {
      'data-testid': 'player-sticker',
      'data-kind': kind,
      'data-color': color,
    }),
}));

import SettingsProfilePage from './page';

describe('SettingsProfilePage', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    await i18n.changeLanguage('en');

    mockState.router.push.mockReset();
    mockState.updatePlayer.mockReset();
    mockState.players = [];
    mockState.currentRound = 0;

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  function renderPage() {
    act(() => {
      root.render(createElement(SettingsProfilePage));
    });
  }

  function findButton(label: string): HTMLButtonElement | undefined {
    return Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent?.trim() === label
    );
  }

  function setInputValue(input: HTMLInputElement, value: string) {
    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value'
    )?.set;
    act(() => {
      setter?.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }

  it('renders empty state when there are no players', () => {
    renderPage();

    expect(container.querySelector('h1')?.textContent).toBe(
      i18n.t('settings.profile.title')
    );
    expect(container.textContent).toContain(i18n.t('settings.profile.empty'));
  });

  it('updates player name, opens editor, and updates avatar and color', () => {
    mockState.players = [
      { id: 'p1', name: 'Alice', avatar: 'note', color: '#FF6B35' },
      { id: 'p2', name: 'Bob', avatar: 'drum', color: '#FFD166' },
    ];
    renderPage();

    const nameInputs = Array.from(
      container.querySelectorAll('input[type="text"]')
    ) as HTMLInputElement[];
    expect(nameInputs).toHaveLength(2);
    setInputValue(nameInputs[0], 'Alicia');
    expect(mockState.updatePlayer).toHaveBeenCalledWith('p1', {
      name: 'Alicia',
    });

    const editButtons = Array.from(container.querySelectorAll('button')).filter(
      (btn) => btn.textContent?.trim() === i18n.t('settings.profile.edit')
    );
    expect(editButtons).toHaveLength(2);

    act(() => {
      editButtons[0].click();
    });

    expect(container.textContent).toContain(
      i18n.t('settings.profile.avatarLabel')
    );
    expect(container.textContent).toContain(
      i18n.t('settings.profile.colorLabel')
    );

    const guitarButton = container.querySelector(
      'button[aria-label="guitar"]'
    ) as HTMLButtonElement | null;
    expect(guitarButton).not.toBeNull();
    act(() => {
      guitarButton?.click();
    });
    expect(mockState.updatePlayer).toHaveBeenCalledWith('p1', {
      avatar: 'guitar',
    });

    const colorButtons = Array.from(
      container.querySelectorAll('button')
    ).filter((btn) => Boolean(btn.style.backgroundColor));
    expect(colorButtons.length).toBeGreaterThan(1);
    act(() => {
      colorButtons[1].click();
    });
    expect(mockState.updatePlayer).toHaveBeenCalledWith('p1', {
      color: '#FFD166',
    });

    const doneBtn = findButton(i18n.t('settings.profile.done'));
    expect(doneBtn).toBeDefined();
    act(() => {
      doneBtn?.click();
    });
    expect(container.textContent).not.toContain(
      i18n.t('settings.profile.avatarLabel')
    );
  });

  it('navigates to /settings and shows /game button only when currentRound > 0', () => {
    renderPage();

    expect(findButton(i18n.t('settings.toGame'))).toBeUndefined();
    const backBtn = findButton(i18n.t('settings.backToOverview'));
    act(() => {
      backBtn?.click();
    });
    expect(mockState.router.push).toHaveBeenCalledWith('/settings');

    mockState.currentRound = 1;
    renderPage();

    const toGameBtn = findButton(i18n.t('settings.toGame'));
    expect(toGameBtn).toBeDefined();
    act(() => {
      toGameBtn?.click();
    });
    expect(mockState.router.push).toHaveBeenCalledWith('/game');
  });
});
