/**
 * The styles of the ten-foot shell.
 *
 * WHAT: the CSS of the shell — the type size, the colours and the ring that
 * marks the focused element.
 *
 * WHY the CSS travels with the bundle: the package carries one JavaScript
 * file, the module of the base, the catalogue and the two translations. A
 * separate style sheet would be a fifth artefact that every package has to
 * name and every television has to load.
 *
 * WHY the type is large: the shell is read from a couch. The base size of
 * the text is 28 px — the ten-foot baseline of the shell — so that the type
 * is legible at three metres (the webOS track of
 * `docs/spec/REQUIREMENTS-PLATFORM.md`).
 *
 * WHY the ring is thick and yellow: the focus has to be visible on a
 * television at three metres, in a dark room and with the eyes of a player
 * who does not look at the screen all the time (`PLAT-103`).
 *
 * EXAMPLE: the shell writes this text into a `<style>` element of the page.
 */
export const TENFOOT_STYLES = `
.tenfoot {
  --tenfoot-background: #000000;
  --tenfoot-foreground: #ffffff;
  --tenfoot-muted: #b8b8b8;
  --tenfoot-accent: #ffd400;
  --tenfoot-surface: #141414;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  min-height: 100%;
  padding: 3rem 4rem;
  background: var(--tenfoot-background);
  color: var(--tenfoot-foreground);
  font-size: 28px;
  line-height: 1.35;
}

.tenfoot *,
.tenfoot *::before,
.tenfoot *::after {
  box-sizing: inherit;
}

.tenfoot__header {
  display: flex;
  flex-wrap: wrap;
  gap: 2rem;
  align-items: baseline;
  border-bottom: 4px solid var(--tenfoot-accent);
  padding-bottom: 1rem;
}

.tenfoot__app {
  font-size: 40px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.tenfoot__meta {
  color: var(--tenfoot-muted);
  font-size: 28px;
}

.tenfoot__mode {
  color: var(--tenfoot-accent);
  font-weight: 700;
}

.tenfoot__main {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 1.5rem;
}

.tenfoot__headline {
  font-size: 38px;
  font-weight: 700;
}

.tenfoot__hints {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.tenfoot__hint {
  color: var(--tenfoot-foreground);
}

.tenfoot__choices {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.tenfoot__scale {
  display: flex;
  justify-content: space-between;
  color: var(--tenfoot-muted);
  font-size: 26px;
}

.tenfoot__focusable {
  display: block;
  width: 100%;
  border: 3px solid var(--tenfoot-muted);
  border-radius: 12px;
  padding: 1rem 1.5rem;
  background: var(--tenfoot-surface);
  color: var(--tenfoot-foreground);
  font: inherit;
  text-align: left;
}

.tenfoot__focusable[data-focused='true'] {
  border-color: var(--tenfoot-accent);
  outline: 6px solid var(--tenfoot-accent);
  outline-offset: 4px;
  color: var(--tenfoot-accent);
}

.tenfoot__solution {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.tenfoot__title {
  font-size: 46px;
  font-weight: 700;
}

.tenfoot__artist {
  font-size: 34px;
}

.tenfoot__points {
  color: var(--tenfoot-accent);
  font-weight: 700;
}

.tenfoot__standings {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.tenfoot__standing {
  display: flex;
  justify-content: space-between;
  gap: 2rem;
  border-bottom: 2px solid var(--tenfoot-muted);
  padding-bottom: 0.5rem;
}
`;
