/**
 * The view of the ten-foot shell.
 *
 * WHAT: it draws the screen of the phase the shell is in and keeps the focus
 * on the element the player is on.
 *
 * WHY the shell builds its own DOM: a television package carries one
 * JavaScript file and no framework. The DOM is therefore small, explicit and
 * without a dependency.
 *
 * WHY the elements carry no pointer handler: a television has no pointer.
 * Every action is a key of the remote (`docs/spec/REQUIREMENTS-PLATFORM.md`,
 * `PLAT-103`).
 *
 * WHY the focus is a class and not the focus of the browser: the shell
 * moves the focus itself, so that the ring is the same on every platform —
 * the webOS Magic Remote, the Samsung remote and the browser of a
 * television.
 *
 * EXAMPLE: `view.show({ kind: 'lobby', mode: 'timeline' })` draws the lobby.
 */

import type { RoundQuestion, RoundReveal } from '../../../src/core/types';
import type { TenFootChoice } from './choices';
import type { TenFootScreen } from './screen';
import { modeKey, type Translator } from './strings';
import { TENFOOT_STYLES } from './tenfoot-styles';

/**
 * The view of the shell.
 */
export class TenFootView {
  /** The style element of the shell — removed when the shell is destroyed. */
  private style: HTMLStyleElement | null = null;
  /** The focusable elements of the screen, in focus order. */
  private focusables: HTMLElement[] = [];
  /** The index of the focused element. */
  private focusIndex = 0;

  /**
   * Creates the view and writes the styles into the page.
   *
   * @param container - The element the shell renders into.
   * @param t - The lookup of the texts.
   */
  constructor(
    private readonly container: HTMLElement,
    private readonly t: Translator
  ) {
    this.style = document.createElement('style');
    this.style.dataset.tenfootStyles = 'true';
    this.style.textContent = TENFOOT_STYLES;
    document.head.appendChild(this.style);
  }

  /**
   * Draws the screen and puts the focus on the first element.
   *
   * @param screen - The screen of the phase.
   */
  show(screen: TenFootScreen): void {
    this.container.replaceChildren();
    this.focusables = [];
    this.focusIndex = 0;

    const root = element('div', 'tenfoot');
    root.dataset.phase = screen.kind;
    this.container.appendChild(root);

    const header = element('header', 'tenfoot__header');
    header.appendChild(
      element('span', 'tenfoot__app', this.t.t('common.appName'))
    );
    root.appendChild(header);

    const main = element('main', 'tenfoot__main');
    root.appendChild(main);

    switch (screen.kind) {
      case 'loading':
        main.appendChild(
          element('p', 'tenfoot__headline', this.t.t('common.loading'))
        );
        break;
      case 'lobby':
        this.drawLobby(main, screen.mode);
        break;
      case 'question':
        this.drawQuestion(main, screen);
        break;
      case 'reveal':
        this.drawReveal(main, screen);
        break;
      case 'scores':
        this.drawScores(main, screen);
        break;
      case 'finished':
        this.drawFinished(main, screen);
        break;
      case 'error':
        main.appendChild(element('p', 'tenfoot__headline', screen.message));
        break;
    }

    this.applyFocus();
  }

  /**
   * The ids of the focusable elements, in focus order.
   *
   * @returns The ids of the focusable elements.
   */
  focusPath(): string[] {
    return this.focusables.map((item) => item.dataset.tenfootId ?? '');
  }

  /**
   * Moves the focus.
   *
   * WHY the focus stays inside the list: the focus order is linear, and a
   * focus that leaves the screen would strand the player.
   *
   * @param direction - The direction of the movement: -1 or 1.
   */
  moveFocus(direction: number): void {
    if (this.focusables.length === 0) {
      return;
    }
    const next = this.focusIndex + direction;
    if (next < 0 || next >= this.focusables.length) {
      return;
    }
    this.focusIndex = next;
    this.applyFocus();
  }

  /**
   * The id of the focused element.
   *
   * @returns The id of the focused element, or `null` when nothing is focused.
   */
  focusedId(): string | null {
    const focused = this.focusables[this.focusIndex];
    return focused?.dataset.tenfootId ?? null;
  }

  /**
   * Removes the shell from the page.
   */
  destroy(): void {
    this.container.replaceChildren();
    this.style?.remove();
    this.style = null;
    this.focusables = [];
  }

  /**
   * Draws the lobby — the mode the base will play and the start of the game.
   *
   * @param main - The main area of the screen.
   * @param mode - The mode of the round, as the base reports it.
   */
  private drawLobby(main: HTMLElement, mode: string): void {
    const key = modeKey(mode);
    main.appendChild(
      element(
        'h1',
        'tenfoot__headline',
        this.t.t(`game.header.modeLabel.${key}`)
      )
    );
    main.appendChild(
      element(
        'p',
        'tenfoot__hint',
        this.t.t(`game.drawing.modeInstruction.${key}`)
      )
    );
    this.addFocusable(main, 'start', this.t.t('common.start'));
  }

  /**
   * Draws the question of the round — the hints and the choices.
   *
   * WHY there is no solution in the screen: the question of the base carries
   * no title, no artist and no year (`docs/qa/QA-02-SPOILER-FREENESS.md`,
   * `CORE-106`).
   *
   * @param main - The main area of the screen.
   * @param screen - The screen of the phase.
   */
  private drawQuestion(
    main: HTMLElement,
    screen: Extract<TenFootScreen, { kind: 'question' }>
  ): void {
    const key = modeKey(screen.question.mode);
    main.appendChild(
      element(
        'h1',
        'tenfoot__headline',
        this.t.t(`game.header.modeLabel.${key}`)
      )
    );

    const hints = element('ul', 'tenfoot__hints');
    for (const hint of screen.hints) {
      hints.appendChild(element('li', 'tenfoot__hint', hint));
    }
    main.appendChild(hints);

    const choices = element('ul', 'tenfoot__choices');
    for (const choice of screen.choices) {
      const item = element('li', 'tenfoot__choice');
      const button = focusable(choice.label);
      button.dataset.tenfootId = choice.id;
      item.appendChild(button);
      choices.appendChild(item);
      this.focusables.push(button);
    }
    main.appendChild(choices);

    if (screen.yearScale.length > 0) {
      const scale = element('div', 'tenfoot__scale');
      scale.appendChild(
        element('span', 'tenfoot__scale-start', String(screen.yearScale[0]))
      );
      scale.appendChild(
        element(
          'span',
          'tenfoot__scale-end',
          String(screen.yearScale[screen.yearScale.length - 1])
        )
      );
      main.appendChild(scale);
    }
  }

  /**
   * Draws the reveal — the solution of the round.
   *
   * @param main - The main area of the screen.
   * @param screen - The screen of the phase.
   */
  private drawReveal(
    main: HTMLElement,
    screen: Extract<TenFootScreen, { kind: 'reveal' }>
  ): void {
    const solution = element('div', 'tenfoot__solution');
    solution.appendChild(element('h1', 'tenfoot__title', screen.reveal.title));
    solution.appendChild(element('p', 'tenfoot__artist', screen.reveal.artist));
    solution.appendChild(
      element('p', 'tenfoot__meta', String(screen.reveal.year))
    );
    solution.appendChild(
      element(
        'p',
        'tenfoot__points',
        `${screen.points} ${this.t.t('common.points')} · ${
          screen.isCorrect
            ? this.t.t('game.feedback.correctLabel')
            : this.t.t('game.feedback.wrongLabel')
        }`
      )
    );
    main.appendChild(solution);
    this.addFocusable(main, 'next', this.t.t('common.next'));
  }

  /**
   * Draws the standings of the finished game.
   *
   * @param main - The main area of the screen.
   * @param screen - The screen of the phase.
   */
  private drawScores(
    main: HTMLElement,
    screen: Extract<TenFootScreen, { kind: 'scores' }>
  ): void {
    main.appendChild(
      element('h1', 'tenfoot__headline', this.t.t('gameover.standings'))
    );
    const standings = element('ul', 'tenfoot__standings');
    for (const standing of screen.standings) {
      const item = element('li', 'tenfoot__standing');
      item.appendChild(
        element('span', 'tenfoot__standing-name', standing.name)
      );
      item.appendChild(
        element(
          'span',
          'tenfoot__standing-score',
          `${standing.score} ${this.t.t('common.points')}`
        )
      );
      standings.appendChild(item);
    }
    main.appendChild(standings);
    this.addFocusable(main, 'continue', this.t.t('common.continue'));
  }

  /**
   * Draws the end of the game.
   *
   * @param main - The main area of the screen.
   * @param screen - The screen of the phase.
   */
  private drawFinished(
    main: HTMLElement,
    screen: Extract<TenFootScreen, { kind: 'finished' }>
  ): void {
    if (screen.winner !== null) {
      main.appendChild(
        element(
          'h1',
          'tenfoot__headline',
          this.t.t('gameover.winner', { winner: screen.winner })
        )
      );
    } else {
      main.appendChild(
        element('h1', 'tenfoot__headline', this.t.t('gameover.standings'))
      );
    }
    this.addFocusable(main, 'play-again', this.t.t('gameover.playAgain'));
  }

  /**
   * Adds a focusable element to the screen.
   *
   * @param main - The main area of the screen.
   * @param id - The id of the element.
   * @param label - The text of the element.
   */
  private addFocusable(main: HTMLElement, id: string, label: string): void {
    const button = focusable(label);
    button.dataset.tenfootId = id;
    main.appendChild(button);
    this.focusables.push(button);
  }

  /**
   * Marks the focused element.
   */
  private applyFocus(): void {
    this.focusables.forEach((item, index) => {
      item.dataset.focused = index === this.focusIndex ? 'true' : 'false';
    });
  }
}

/**
 * Creates a focusable button with a class and a text.
 *
 * WHY a button: the element of the focus order is a button, so that the
 * television reads it as an action and not as a text.
 *
 * @param label The text of the button.
 * @returns The button.
 */
function focusable(label: string): HTMLButtonElement {
  const node = document.createElement('button');
  node.className = 'tenfoot__focusable';
  node.type = 'button';
  node.textContent = label;
  return node;
}

/**
 * Creates an element with a class and a text.
 *
 * @param tag - The name of the element.
 * @param className - The class of the element.
 * @param text - The text of the element.
 * @returns The element.
 */
function element(tag: string, className: string, text?: string): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) {
    node.textContent = text;
  }
  return node;
}
