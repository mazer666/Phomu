# The input model of the webOS shell

The declaration of the input model of the LG webOS shell — the keys of the
Magic Remote, the focus behaviour and the way the application leaves the
foreground (`docs/spec/REQUIREMENTS-PLATFORM.md`, `PLAT-124`).

**The platform generation it applies to:** LG webOS **6.0** and newer (the
browser of webOS 6.0 is a Chromium of 2020). The package declares
`minWebOSVersion: 6.0.0` in its manifest.

## 1. The keys

| Key of the Magic Remote   | Key code of the DOM | What the shell does                                                     |
| ------------------------- | ------------------- | ----------------------------------------------------------------------- |
| Directional pad, up       | 38                  | moves the focus one element up                                          |
| Directional pad, down     | 40                  | moves the focus one element down                                        |
| Directional pad, left     | 37                  | moves the focus one element up                                          |
| Directional pad, right    | 39                  | moves the focus one element down                                        |
| Confirmation (OK / enter) | 13                  | activates the focused element                                           |
| Back                      | — (see § 3)         | closes the round without an answer                                      |
| Wheel / volume            | —                   | the browser of the television handles them; the shell does not see them |
| Voice (LG Voice)          | —                   | not part of the shell                                                   |
| Home / exit               | —                   | the platform leaves the application; the shell does not see it          |

The key codes are the ones of `apps/tenfoot/src/keys.ts` — the input model
that the shared shell declares. The package maps the events of the platform
onto them (`apps/webos/webos/index.html`); the shell itself knows nothing of
the platform.

## 2. The focus behaviour

- The focus order is **linear**: one list per screen, from the top to the
  bottom. The shell moves the focus itself, so that the ring is the same on
  every television.
- The focus is **visible**: a ring of 6 px in the accent colour around the
  focused element (`apps/tenfoot/src/tenfoot-styles.ts`).
- The focus **stays inside the screen**: the arrow key at the first or at the
  last element does not leave the list.
- Every screen has a **reachable default action**: the lobby offers
  _Start_, the question offers the choices, the reveal offers _Next_, the
  standings offer _Continue_, the end of the game offers _Play again_.
- There is **no pointer**. The shell carries no pointer handler: a television
  has no pointer, and the journey test proves that a journey with pointer
  events alone does not move (`PLAT-103`).

## 3. The back key

The back button of the Magic Remote is delivered by the browser of webOS as a
**navigation of the history** and not as a key event. The package therefore

1. pushes a state of the history when the application starts, and
2. turns every `popstate` into the back key of the shell (`KEY_BACK`, 8),
   and pushes the state again.

In the shell the back key closes the running round without an answer — with
the command of the base for a round that nobody answered — and does nothing
on the other screens.

## 4. Text input

The shell has **no text input**. Every screen offers a fixed list of
elements; there is no field, no keyboard and no soft keyboard. The language
of the interface follows the television (`navigator.language`) and is not
changed inside the application.

## 5. Leaving the foreground

- webOS **suspends** the application when another application takes the focus
  (the user starts the video player of the television). The shell keeps no
  timer and no interval: the state of the game lives in the base, so a
  suspended application resumes on the same round.
- The **home button** leaves the application. The platform does it; the shell
  does not see the key.
- The application holds **no account, no tracking and no network** beyond the
  artefacts of the package.

## 6. What is not proven here

| Claim                                                    | State                                                                                                          |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| The keys of the table above move the focus               | **proven** in jsdom — `apps/webos/tests/remote_journey.spec.ts` and `apps/tenfoot/tests/tenfoot-shell.spec.ts` |
| The back key of the Magic Remote arrives as a `popstate` | **NOT RUN** — no webOS browser is available in this environment                                                |
| The wheel, the voice and the home key of the remote      | **NOT RUN** — no television is available in this environment                                                   |
