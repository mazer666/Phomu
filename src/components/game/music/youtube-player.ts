/**
 * The bootstrap of the YouTube player.
 *
 * WHY this module exists: the API of YouTube **replaces** the element it is
 * given with an iframe. A node that React owns must therefore never be the
 * node that is handed to the API — otherwise React owns a child that is no
 * longer in the document, and the next removal throws
 * "Failed to execute 'removeChild' on 'Node'". That error tears down the
 * whole page of the game, and the player is not the only thing that dies
 * with it.
 *
 * The rule this module follows: **React owns the host, the API owns the
 * target.** The host is a div without children in the markup; the target is
 * created here and handed to the API, which replaces it with the iframe.
 * React never knows the target, so React never has to remove it.
 */

export interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  setVolume: (volume: number) => void;
  mute: () => void;
  unMute: () => void;
  getCurrentTime: () => number;
  getPlayerState: () => number;
  getIframe?: () => HTMLIFrameElement | null;
  destroy: () => void;
}

export interface YTPlayerEvent {
  target: YTPlayerInstance;
  data: number;
}

declare global {
  interface Window {
    onYouTubeIframeAPIReady: () => void;
    YT: {
      Player: new (
        element: HTMLElement | string,
        options: Record<string, unknown>
      ) => YTPlayerInstance;
      PlayerState: {
        UNSTARTED: number;
        PLAYING: number;
        PAUSED: number;
        BUFFERING: number;
        CUED: number;
        ENDED: number;
      };
    };
  }
}

/**
 * Creates the element that the API of YouTube may replace.
 *
 * The host keeps the ownership: every call empties the host first, so a
 * player that is restarted never leaves the iframe of the old one behind.
 *
 * @param host The element that React owns and that stays in the document.
 * @returns The element that is handed to the API.
 */
export function createPlayerTarget(host: HTMLElement): HTMLElement {
  const target = document.createElement('div');
  target.className = 'w-full h-full';
  host.replaceChildren(target);
  return target;
}

/**
 * Makes sure that the API of YouTube is there, and calls back when it is.
 *
 * WHY the script is only added once: the API sets the global callback when
 * it arrives. A second copy of the script would arrive with a second player
 * that fights the first one.
 *
 * @param onReady The callback that builds the player.
 */
export function loadYouTubeApi(onReady: () => void): void {
  if (window.YT && window.YT.Player) {
    onReady();
    return;
  }

  window.onYouTubeIframeAPIReady = onReady;

  // WHY the script is only added when it is not in the page yet: the
  // callback above is called by the script when it arrives. A second copy
  // would arrive with a second player that fights the first one.
  const already = document.querySelector(
    'script[src="https://www.youtube.com/iframe_api"]'
  );
  if (!already) {
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    const firstScriptTag = document.getElementsByTagName('script')[0];
    firstScriptTag.parentNode?.insertBefore(tag, firstScriptTag);
  }
}

export interface YouTubePlayerVarsOptions {
  startSeconds: number;
  origin: string;
  activeDomain: 'music.youtube.com' | 'www.youtube.com';
}

/**
 * Builds the `playerVars` passed to `new YT.Player(...)`.
 *
 * Includes `playsinline: 1` so iOS/iPadOS Safari allows inline programmatic
 * playback instead of forcing fullscreen or blocking start.
 */
export function buildYouTubePlayerVars({
  startSeconds,
  origin,
  activeDomain,
}: YouTubePlayerVarsOptions): Record<string, unknown> {
  return {
    autoplay: 1,
    playsinline: 1,
    controls: 0,
    rel: 0,
    modestbranding: 1,
    start: startSeconds,
    mute: 0,
    origin,
    host: `https://${activeDomain}`,
  };
}

/**
 * Ensures the underlying YouTube iframe advertises autoplay permission.
 */
export function ensureIframeAutoplayAllow(
  player: YTPlayerInstance | null | undefined
): void {
  try {
    const iframe = player?.getIframe?.();
    if (iframe && typeof iframe.setAttribute === 'function') {
      iframe.setAttribute(
        'allow',
        'autoplay; encrypted-media; picture-in-picture'
      );
    }
  } catch {
    // Ignore if the player instance or iframe is not accessible
  }
}
