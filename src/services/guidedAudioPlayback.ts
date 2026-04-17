import { Platform } from 'react-native';
import { APP_NAME } from '../config/env';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import type { AudioStatus } from 'expo-audio';
import { requireOptionalNativeModule } from 'expo-modules-core';

const EXPO_AUDIO_NATIVE = 'ExpoAudio';

/** Same shape as expo-av playback status used by Start + Audio tab. */
export type LegacyPlaybackStatus = {
  isLoaded: boolean;
  isPlaying: boolean;
  positionMillis?: number;
  durationMillis?: number;
  didJustFinish?: boolean;
};

/** Imperative handle matching the subset of expo-av `Sound` we use. */
export type LegacySoundHandle = {
  unloadAsync: () => Promise<void>;
  getStatusAsync: () => Promise<unknown>;
  pauseAsync: () => Promise<void>;
  playAsync: () => Promise<void>;
};

function mapAudioStatus(s: AudioStatus): LegacyPlaybackStatus {
  return {
    isLoaded: s.isLoaded,
    isPlaying: Boolean(s.playing),
    positionMillis: Math.round(s.currentTime * 1000),
    durationMillis: Math.round(s.duration * 1000),
    didJustFinish: s.didJustFinish,
  };
}

/**
 * Before the track is loaded, native often sends `isLoaded: false` + `playing: false` even though we
 * already called `play()`. Applying that to React state overwrites optimistic "playing" and keeps
 * the UI on the play icon — only sync play/pause once loaded or if native reports `playing: true`.
 */
export function shouldSyncPlayingFromStatus(s: LegacyPlaybackStatus): boolean {
  if (s.isLoaded) return true;
  return s.isPlaying === true;
}

/**
 * True when `expo-audio` native code is in the current binary (Expo Go SDK 55+ and dev/release builds).
 * `expo-av` / `ExponentAV` is not shipped in Expo Go anymore; use this for guided tracks.
 */
export function isGuidedAudioNativeAvailable(): boolean {
  try {
    return requireOptionalNativeModule(EXPO_AUDIO_NATIVE) != null;
  } catch {
    return false;
  }
}

export async function createGuidedLegacySound(
  source: number | { uri: string },
  opts: { shouldPlay: boolean; progressUpdateIntervalMillis: number },
  onPlaybackStatus: (status: unknown) => void,
  lockScreen?: { title: string; artist?: string }
): Promise<LegacySoundHandle> {
  await setAudioModeAsync({
    playsInSilentMode: true,
    allowsRecording: false,
    shouldPlayInBackground: true,
    /** Android sustained background + lock screen expects doNotMix when using setActiveForLockScreen. */
    interruptionMode: Platform.OS === 'android' ? 'doNotMix' : 'duckOthers',
    shouldRouteThroughEarpiece: false,
  });

  const player = createAudioPlayer(source, {
    updateInterval: opts.progressUpdateIntervalMillis,
  });

  const sub = player.addListener('playbackStatusUpdate', (status) => {
    onPlaybackStatus(mapAudioStatus(status));
  });

  const activateLockScreenIfNeeded = () => {
    if (!lockScreen) return;
    try {
      player.setActiveForLockScreen(true, {
        title: lockScreen.title,
        artist: lockScreen.artist ?? APP_NAME,
      });
    } catch {
      /* Lock screen metadata is optional on some sessions */
    }
  };

  const sound: LegacySoundHandle = {
    async unloadAsync() {
      sub.remove();
      try {
        player.setActiveForLockScreen(false);
      } catch {
        /* ignore */
      }
      player.remove();
    },
    getStatusAsync() {
      return Promise.resolve(mapAudioStatus(player.currentStatus));
    },
    async pauseAsync() {
      player.pause();
    },
    async playAsync() {
      activateLockScreenIfNeeded();
      player.play();
    },
  };

  if (opts.shouldPlay) {
    activateLockScreenIfNeeded();
    player.play();
  }

  return sound;
}

/** Skip this many seconds into the bed file on each start (before looping). */
export const INSTRUMENTAL_BED_START_SECONDS = 3;

export type InstrumentalBedHandle = LegacySoundHandle & {
  /** Live-update volume without recreating the player (0–1). */
  setInstrumentalVolume: (v: number) => void;
};

export type CreateInstrumentalBedPlayerOpts = {
  shouldPlay: boolean;
  progressUpdateIntervalMillis: number;
  /** 0–1 */
  volume: number;
  /** Seconds to seek before first play (e.g. skip intro). */
  startPositionSeconds?: number;
};

/**
 * Looped bed behind the main guided track. Does not attach lock-screen metadata.
 */
export async function createInstrumentalBedPlayer(
  source: number | { uri: string },
  opts: CreateInstrumentalBedPlayerOpts
): Promise<InstrumentalBedHandle> {
  await setAudioModeAsync({
    playsInSilentMode: true,
    allowsRecording: false,
    shouldPlayInBackground: true,
    interruptionMode: Platform.OS === 'android' ? 'doNotMix' : 'duckOthers',
    shouldRouteThroughEarpiece: false,
  });

  const player = createAudioPlayer(source, {
    updateInterval: opts.progressUpdateIntervalMillis,
  });

  player.loop = true;
  player.volume = Math.min(1, Math.max(0, opts.volume));

  const sub = player.addListener('playbackStatusUpdate', () => {
    /* no-op: UI follows the main voice track */
  });

  const startSec = opts.startPositionSeconds ?? 0;
  if (startSec > 0) {
    try {
      await player.seekTo(startSec);
    } catch {
      /* seek can fail before load; still try playback */
    }
  }

  const setInstrumentalVolume = (v: number) => {
    player.volume = Math.min(1, Math.max(0, v));
  };

  const sound: InstrumentalBedHandle = {
    setInstrumentalVolume,
    async unloadAsync() {
      sub.remove();
      player.remove();
    },
    getStatusAsync() {
      return Promise.resolve(mapAudioStatus(player.currentStatus));
    },
    async pauseAsync() {
      player.pause();
    },
    async playAsync() {
      player.play();
    },
  };

  if (opts.shouldPlay) {
    player.play();
  }

  return sound;
}
