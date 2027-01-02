/**
 * The ten-foot shell.
 *
 * WHAT: the state machine of the shell — the lobby, the question of a round,
 * the reveal, the standings and the end of the game — and the mapping of the
 * keys of the remote onto it.
 *
 * WHY the shell moves through the bridge and nowhere else: every phase of
 * the game is the phase of the base. The shell asks the base what to draw
 * and hands the answer of the player back to it
 * (`docs/spec/REQUIREMENTS-PLATFORM.md`, `SHELL-114`).
 *
 * WHY the remote is enough: every action of the shell is a key —
 * `KEY_UP`, `KEY_DOWN`, `KEY_LEFT` and `KEY_RIGHT` move the focus, `KEY_OK`
 * activates and `KEY_BACK` goes back (`PLAT-103`).
 *
 * WHY a round may be closed without an answer: the base owns the command
 * that closes a round nobody answered. The shell uses it when the mode of
 * the round needs an answer that the shell cannot offer, and when the
 * player leaves the round with the back key.
 *
 * EXAMPLE: `mountTenFoot(options).press(KEY_OK)` starts the game.
 */

import {
  drawRound,
  nextRound,
  revealRound,
  submitChoice,
  timeoutRound,
  endGame,
} from '../../../src/core/phomu-core';
import { isAnswersNotLocked } from '../../../src/core/errors';
import type { RoundReveal } from '../../../src/core/types';
import { choicesFor } from './choices';
import { hintsFor } from './hints';
import {
  loadTenFootBase,
  openTenFootRound,
  openTenFootSession,
} from './core-loader';
import { createTranslator, type Translator } from './strings';
import {
  messageFor,
  phaseOf,
  type TenFootScreen,
  type TenFootStanding,
} from './screen';
import { TenFootView } from './tenfoot-view';
import { KEY_BACK, KEY_LEFT, KEY_OK, KEY_UP, isNavigationKey } from './keys';
import type { TenFootApp, TenFootOptions, TenFootPhase } from './types';

/**
 * The shell.
 */
export class TenFootShell implements TenFootApp {
  /** The lookup of the texts. */
  private readonly t: Translator;
  /** The view of the shell. */
  private readonly view: TenFootView;
  /** The handle of the session — `null` before the start-up. */
  private session: bigint | null = null;
  /** The handle of the catalogue. */
  private catalogue: bigint | null = null;
  /** The years of the catalogue — the scale of the Timeline mode. */
  private yearScale: number[] = [];
  /** The screen that is drawn. */
  private screen: TenFootScreen = { kind: 'loading' };
  /** The phase the shell is in. */
  private phase: TenFootPhase = { phase: 'loading' };

  /**
   * Creates the shell.
   *
   * @param options - The options of the shell.
   */
  constructor(private readonly options: TenFootOptions) {
    this.t = createTranslator(options.strings);
    this.view = new TenFootView(options.container, this.t);
  }

  /**
   * Loads the base, opens the catalogue and starts the game.
   */
  async start(): Promise<void> {
    this.setScreen({ kind: 'loading' });
    try {
      await loadTenFootBase(this.options.wasmUrl);
      const opened = openTenFootSession(
        this.options.catalogueBytes,
        this.t.t('common.player')
      );
      this.session = opened.session;
      this.catalogue = opened.catalogue;
      this.yearScale = opened.yearScale;
      this.setScreen({
        kind: 'lobby',
        mode: opened.drawing.mode,
        round: opened.drawing.roundNumber,
      });
    } catch (failure) {
      console.error('the ten-foot shell could not start', failure);
      this.setScreen({ kind: 'error', message: messageFor(failure, this.t) });
    }
  }

  /**
   * Removes the shell from the page.
   */
  destroy(): void {
    this.view.destroy();
  }

  /**
   * The ids of the focusable elements, in focus order.
   *
   * @returns The ids of the focusable elements.
   */
  focusPath(): string[] {
    return this.view.focusPath();
  }

  /**
   * Handles a key of the remote.
   *
   * @param key - The key code of the press.
   */
  press(key: number): void {
    if (this.screen.kind === 'loading' || this.screen.kind === 'error') {
      return;
    }
    if (isNavigationKey(key)) {
      this.view.moveFocus(key === KEY_UP || key === KEY_LEFT ? -1 : 1);
      return;
    }
    if (key === KEY_OK) {
      this.activate();
      return;
    }
    if (key === KEY_BACK) {
      this.goBack();
    }
  }

  /**
   * The current phase of the shell.
   *
   * @returns The phase of the shell.
   */
  state(): TenFootPhase {
    return this.phase;
  }

  /**
   * The action of the key that activates the focused element.
   */
  private activate(): void {
    switch (this.screen.kind) {
      case 'lobby':
        this.drawRound();
        return;
      case 'question':
        this.submitChoice();
        return;
      case 'reveal':
        this.nextRound();
        return;
      case 'scores':
        this.setScreen({
          kind: 'finished',
          winner: this.winnerOf(this.screen),
        });
        return;
      case 'finished':
        this.restart();
        return;
      default:
        return;
    }
  }

  /**
   * The action of the key that goes back.
   */
  private goBack(): void {
    if (this.screen.kind === 'question') {
      this.closeRoundWithoutAnswer();
    }
  }

  /**
   * Draws the next card of the base.
   */
  private drawRound(): void {
    const session = this.requireSession();
    try {
      const question = drawRound(session, 'random');
      const choices = choicesFor(question, this.t);
      if (choices.length === 0) {
        // WHY the round is closed: the mode of the round needs an answer
        // that the shell cannot offer. The base owns the command that closes
        // a round nobody answered.
        this.closeRoundWithoutAnswer();
        return;
      }
      this.setScreen({
        kind: 'question',
        question,
        choices,
        hints: hintsFor(question),
        yearScale: this.yearScale,
      });
    } catch (failure) {
      this.fail(failure);
    }
  }

  /**
   * Hands the answer of the player to the base and shows the reveal.
   */
  private submitChoice(): void {
    const session = this.requireSession();
    if (this.screen.kind !== 'question') {
      return;
    }
    const focused = this.view.focusedId();
    const choice = this.screen.choices.find((item) => item.id === focused);
    if (choice === undefined) {
      return;
    }
    try {
      const result = submitChoice(session, choice.answer);
      const reveal = this.reveal(session);
      this.setScreen({
        kind: 'reveal',
        reveal,
        points: result.score.pointsAwarded,
        isCorrect: result.score.isCorrect,
      });
    } catch (failure) {
      this.fail(failure);
    }
  }

  /**
   * Closes the round without an answer and shows the reveal.
   */
  private closeRoundWithoutAnswer(): void {
    const session = this.requireSession();
    try {
      const reveal = timeoutRound(session);
      this.setScreen({ kind: 'reveal', reveal, points: 0, isCorrect: false });
    } catch (failure) {
      this.fail(failure);
    }
  }

  /**
   * Releases the solution of the round.
   *
   * WHY the fallback: the base releases the solution only after the answers
   * are locked in. A round that nobody answered is closed with the command of
   * the base.
   *
   * @param session - The handle of the session.
   * @returns The reveal of the round.
   */
  private reveal(session: bigint): RoundReveal {
    try {
      return revealRound(session);
    } catch (failure) {
      if (isAnswersNotLocked(failure)) {
        return timeoutRound(session);
      }
      throw failure;
    }
  }

  /**
   * Closes the round and prepares the next one.
   */
  private nextRound(): void {
    const session = this.requireSession();
    try {
      const view = nextRound(session, Date.now());
      if (view.phase === 'scoring') {
        this.showStandings(view.winnerId);
        return;
      }
      this.drawRound();
    } catch (failure) {
      this.fail(failure);
    }
  }

  /**
   * Shows the standings of the finished game.
   *
   * @param winnerId - The identifier of the winner, as the base reports it.
   */
  private showStandings(winnerId: string | null): void {
    const session = this.requireSession();
    try {
      const snapshot = JSON.parse(endGame(session)) as {
        players?: { id?: string; name?: string; score?: number }[];
      };
      const standings: TenFootStanding[] = (snapshot.players ?? []).map(
        (player) => ({
          id: player.id ?? '',
          name: player.name ?? '',
          score: player.score ?? 0,
        })
      );
      this.setScreen({ kind: 'scores', standings, winner: winnerId });
    } catch (failure) {
      this.fail(failure);
    }
  }

  /**
   * The name of the winner of the game.
   *
   * @param screen - The screen of the standings.
   * @returns The name of the winner.
   */
  private winnerOf(
    screen: Extract<TenFootScreen, { kind: 'scores' }>
  ): string | null {
    if (screen.winner === null) {
      return null;
    }
    return (
      screen.standings.find((standing) => standing.id === screen.winner)
        ?.name ?? null
    );
  }

  /**
   * Starts a new game on the catalogue that is already open.
   */
  private restart(): void {
    if (this.catalogue === null) {
      return;
    }
    try {
      const opened = openTenFootRound(
        this.catalogue,
        this.t.t('common.player')
      );
      this.session = opened.session;
      this.setScreen({
        kind: 'lobby',
        mode: opened.drawing.mode,
        round: opened.drawing.roundNumber,
      });
    } catch (failure) {
      this.fail(failure);
    }
  }

  /**
   * The handle of the session.
   *
   * @returns The handle of the session.
   */
  private requireSession(): bigint {
    if (this.session === null) {
      throw new Error('no game is running');
    }
    return this.session;
  }

  /**
   * Draws the screen and remembers the phase.
   *
   * @param screen - The screen of the phase.
   */
  private setScreen(screen: TenFootScreen): void {
    this.screen = screen;
    this.phase = phaseOf(screen);
    this.view.show(screen);
  }

  /**
   * Shows the failure of the base.
   *
   * @param failure - The failure of the bridge.
   */
  private fail(failure: unknown): void {
    console.error('the ten-foot shell failed', failure);
    this.setScreen({ kind: 'error', message: messageFor(failure, this.t) });
  }
}
