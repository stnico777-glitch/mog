import type { LegacyPlaybackStatus, LegacySoundHandle } from '../services/guidedAudioPlayback';

/**
 * Toggles play/pause for expo-audio–backed legacy handles. Works when `isLoaded` is still false
 * (native may not report loaded until after play is requested).
 */
export async function toggleLegacyPlayback(handle: LegacySoundHandle): Promise<LegacyPlaybackStatus | null> {
  try {
    const st = (await handle.getStatusAsync()) as LegacyPlaybackStatus;
    if (typeof st.isPlaying !== 'boolean') return null;

    if (st.isLoaded && st.isPlaying) {
      await handle.pauseAsync();
    } else {
      await handle.playAsync();
    }

    const after = (await handle.getStatusAsync()) as LegacyPlaybackStatus;
    return typeof after.isPlaying === 'boolean' ? after : null;
  } catch {
    return null;
  }
}

export function statusToReport(status: LegacyPlaybackStatus): { playing: boolean; positionMs: number; durationMs: number } {
  return {
    playing: status.isPlaying,
    positionMs: status.positionMillis ?? 0,
    durationMs: status.durationMillis ?? 0,
  };
}
