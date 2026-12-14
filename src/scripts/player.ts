/**
 * YouTube playback for the two carol cards, via the IFrame API.
 *
 * Same approach as the messiah build (hidden IFrame API player, script injected once),
 * but with one player per card slot. Each slot's video is cued as soon as its pair
 * renders, so pressing Listen only has to call playVideo() on an already-loaded player.
 * playVideo() is called synchronously inside the tap, which iOS needs to allow audio.
 */

declare global {
  interface Window {
    YT?: any;
    onYouTubeIframeAPIReady?: () => void;
  }
}

export type Slot = 'left' | 'right';

type SlotState = {
  player: any | null;
  ready: boolean;
  videoId: string;
  /** Seconds into the video where playback starts. */
  start: number;
  playing: boolean;
  /** Set when Listen is pressed before the player is ready. */
  playWhenReady: boolean;
};

const slots: Record<Slot, SlotState> = {
  left: { player: null, ready: false, videoId: '', start: 0, playing: false, playWhenReady: false },
  right: { player: null, ready: false, videoId: '', start: 0, playing: false, playWhenReady: false },
};

let onChange: (slot: Slot, playing: boolean) => void = () => {};
let apiLoading = false;

function setPlaying(slot: Slot, playing: boolean): void {
  if (slots[slot].playing === playing) return;
  slots[slot].playing = playing;
  onChange(slot, playing);
}

function loadApi(onReady: () => void): void {
  if (window.YT?.Player) {
    onReady();
    return;
  }
  const prev = window.onYouTubeIframeAPIReady;
  window.onYouTubeIframeAPIReady = () => {
    prev?.();
    onReady();
  };
  if (apiLoading) return;
  apiLoading = true;
  const tag = document.createElement('script');
  tag.src = 'https://www.youtube.com/iframe_api';
  document.head.appendChild(tag);
}

function createPlayer(slot: Slot): void {
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText =
    'position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:0;pointer-events:none;overflow:hidden;';
  const mount = document.createElement('div');
  mount.id = `yt-player-${slot}`;
  host.appendChild(mount);
  document.body.appendChild(host);

  const state = slots[slot];
  state.player = new window.YT.Player(mount.id, {
    width: '2',
    height: '2',
    playerVars: { playsinline: 1, controls: 0, disablekb: 1, rel: 0 },
    events: {
      onReady: () => {
        state.ready = true;
        if (!state.videoId) return;
        if (state.playWhenReady) {
          state.playWhenReady = false;
          state.player.loadVideoById({ videoId: state.videoId, startSeconds: state.start });
        } else {
          state.player.cueVideoById({ videoId: state.videoId, startSeconds: state.start });
        }
      },
      onStateChange: (event: any) => {
        const S = window.YT.PlayerState;
        if (event.data === S.PLAYING) setPlaying(slot, true);
        else if (event.data === S.PAUSED) setPlaying(slot, false);
        else if (event.data === S.ENDED) {
          setPlaying(slot, false);
          // Re-cue so the next Listen starts from the top straight away.
          state.player.cueVideoById({ videoId: state.videoId, startSeconds: state.start });
        }
      },
      // The video can't be played here (removed, private, or embedding disabled): don't leave the button on Pause.
      onError: () => {
        state.playWhenReady = false;
        setPlaying(slot, false);
      },
    },
  });
}

/** Load the API and both players. Call once on page load. */
export function initPlayer(listener: (slot: Slot, playing: boolean) => void): void {
  onChange = listener;
  loadApi(() => {
    createPlayer('left');
    createPlayer('right');
  });
}

/** Load a slot's recording ready to play, without playing it. Empty id clears the slot. */
export function cue(slot: Slot, videoId: string, start = 0): void {
  const state = slots[slot];
  state.videoId = videoId;
  state.start = start;
  state.playWhenReady = false;
  setPlaying(slot, false);
  if (!state.ready) return;
  if (videoId) state.player.cueVideoById({ videoId, startSeconds: start });
  else state.player.stopVideo();
}

/** Stop both slots. Used on every vote and pass. */
export function stopAll(): void {
  for (const slot of ['left', 'right'] as const) {
    const state = slots[slot];
    state.playWhenReady = false;
    if (state.ready && state.playing) state.player.pauseVideo();
    setPlaying(slot, false);
  }
}

/** Play or pause a slot. Starting one slot stops the other. */
export function toggle(slot: Slot): void {
  const state = slots[slot];
  if (!state.videoId) return;

  if (state.playing) {
    if (state.ready) state.player.pauseVideo();
    state.playWhenReady = false;
    setPlaying(slot, false);
    return;
  }

  const other = slot === 'left' ? slots.right : slots.left;
  if (other.playing || other.playWhenReady) {
    other.playWhenReady = false;
    if (other.ready) other.player.pauseVideo();
    setPlaying(slot === 'left' ? 'right' : 'left', false);
  }

  setPlaying(slot, true);
  if (state.ready) state.player.playVideo();
  else state.playWhenReady = true;
}
