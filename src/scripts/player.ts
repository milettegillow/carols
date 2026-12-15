/**
 * YouTube playback for the two carol cards, via the IFrame API.
 *
 * Same approach as the messiah build (hidden IFrame API player, script injected once),
 * but with two players per card slot: the active one holds the pair on screen and the spare one
 * holds the next pair, cued in advance. Showing the next pair swaps them, so pressing Listen
 * only has to call playVideo() on an already-loaded player.
 * playVideo() is called synchronously inside the tap, which iOS needs to allow audio.
 */

declare global {
  interface Window {
    YT?: any;
    onYouTubeIframeAPIReady?: () => void;
  }
}

export type Slot = 'left' | 'right';

type Player = {
  player: any | null;
  ready: boolean;
  videoId: string;
  /** Seconds into the video where playback starts. */
  start: number;
  /** Set when Listen is pressed before the player is ready. */
  playWhenReady: boolean;
};

type SlotState = {
  /** Index of the player for the pair on screen; the other one is the spare. */
  active: 0 | 1;
  players: [Player, Player];
  playing: boolean;
};

const blank = (): Player => ({ player: null, ready: false, videoId: '', start: 0, playWhenReady: false });

const slots: Record<Slot, SlotState> = {
  left: { active: 0, players: [blank(), blank()], playing: false },
  right: { active: 0, players: [blank(), blank()], playing: false },
};

const activeOf = (slot: Slot) => slots[slot].players[slots[slot].active];
const spareOf = (slot: Slot) => slots[slot].players[slots[slot].active === 0 ? 1 : 0];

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

function createPlayer(slot: Slot, index: 0 | 1): void {
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText =
    'position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:0;pointer-events:none;overflow:hidden;';
  const mount = document.createElement('div');
  mount.id = `yt-player-${slot}-${index}`;
  host.appendChild(mount);
  document.body.appendChild(host);

  const state = slots[slot].players[index];
  const isActive = () => activeOf(slot) === state;
  state.player = new window.YT.Player(mount.id, {
    width: '2',
    height: '2',
    playerVars: { playsinline: 1, controls: 0, disablekb: 1, rel: 0 },
    events: {
      onReady: () => {
        state.ready = true;
        if (!state.videoId) return;
        if (state.playWhenReady && isActive()) {
          state.playWhenReady = false;
          state.player.loadVideoById({ videoId: state.videoId, startSeconds: state.start });
        } else {
          state.player.cueVideoById({ videoId: state.videoId, startSeconds: state.start });
        }
      },
      onStateChange: (event: any) => {
        const S = window.YT.PlayerState;
        if (!isActive()) {
          // The spare only ever holds a cued video.
          if (event.data === S.PLAYING) state.player.pauseVideo();
          return;
        }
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
        if (isActive()) setPlaying(slot, false);
      },
    },
  });
}

/** Load the API and all four players. Call once on page load. */
export function initPlayer(listener: (slot: Slot, playing: boolean) => void): void {
  onChange = listener;
  loadApi(() => {
    for (const slot of ['left', 'right'] as const) {
      createPlayer(slot, 0);
      createPlayer(slot, 1);
    }
  });
}

function load(state: Player, videoId: string, start: number): void {
  state.videoId = videoId;
  state.start = start;
  state.playWhenReady = false;
  if (!state.ready) return;
  if (videoId) state.player.cueVideoById({ videoId, startSeconds: start });
  else state.player.stopVideo();
}

/**
 * Load a slot's recording ready to play, without playing it. Empty id clears the slot.
 * If the spare player already holds this recording (from precue), it becomes the active one.
 */
export function cue(slot: Slot, videoId: string, start = 0): void {
  const s = slots[slot];
  const old = activeOf(slot);
  const spare = spareOf(slot);
  setPlaying(slot, false);
  if (videoId && spare.videoId === videoId && spare.start === start) {
    old.playWhenReady = false;
    if (old.ready && old.videoId) old.player.pauseVideo();
    s.active = s.active === 0 ? 1 : 0;
    return;
  }
  load(old, videoId, start);
}

/** Cue the next pair's recording in the slot's spare player, so showing it needs no loading. */
export function precue(slot: Slot, videoId: string, start = 0): void {
  load(spareOf(slot), videoId, start);
}

/** Stop both slots. Used on every vote and pass. */
export function stopAll(): void {
  for (const slot of ['left', 'right'] as const) {
    const state = activeOf(slot);
    state.playWhenReady = false;
    if (state.ready && slots[slot].playing) state.player.pauseVideo();
    setPlaying(slot, false);
  }
}

/** Play or pause a slot. Starting one slot stops the other. */
export function toggle(slot: Slot): void {
  const state = activeOf(slot);
  if (!state.videoId) return;

  if (slots[slot].playing) {
    if (state.ready) state.player.pauseVideo();
    state.playWhenReady = false;
    setPlaying(slot, false);
    return;
  }

  const otherSlot: Slot = slot === 'left' ? 'right' : 'left';
  const other = activeOf(otherSlot);
  if (slots[otherSlot].playing || other.playWhenReady) {
    other.playWhenReady = false;
    if (other.ready) other.player.pauseVideo();
    setPlaying(otherSlot, false);
  }

  setPlaying(slot, true);
  if (state.ready) state.player.playVideo();
  else state.playWhenReady = true;
}
