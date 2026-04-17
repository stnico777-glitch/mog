/**
 * Curated guided-audio catalog for the Audio tab.
 *
 * Each entry can use:
 * - `bundledAsset` — local file under `assets/audio/tracks/` (replace the MP3; keep filename or update the require).
 * - `audioUri` — remote HTTPS URL (takes effect when `bundledAsset` is omitted).
 * - neither — falls back to `PLACEHOLDER_AUDIO` for dev smoke tests.
 */
export const AUDIO_CATEGORIES = ['Morning', 'Calm', 'Focus', 'Sleep'] as const;

export type AudioCategory = (typeof AUDIO_CATEGORIES)[number];

export type AudioCatalogItem = {
  id: string;
  title: string;
  category: AudioCategory;
  description: string;
  /** Shown before duration loads from the player */
  durationLabel: string;
  /**
   * Album-style gradient for tiles, hero player, and mini bar (hex/rgba strings for expo-linear-gradient).
   */
  coverGradient: readonly [string, string, ...string[]];
  /** Metro asset id from `require('../.../track.mp3')` — preferred when set. */
  bundledAsset?: number;
  /**
   * Optional remote URL. Used when `bundledAsset` is omitted (e.g. CDN after launch).
   */
  audioUri?: string;
};

/** Metro asset id — bundled ~45s sample clip for reliable dev playback. */
// eslint-disable-next-line @typescript-eslint/no-require-imports
export const PLACEHOLDER_AUDIO = require('../../assets/audio/placeholder.mp3') as number;

/** Per-title MP3s: add `require` + `bundledAsset` for each real track. */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const TRACK_MAN_OF_GOD = require('../../assets/audio/tracks/man-of-god.mp3') as number;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const TRACK_I_AM_WISE = require('../../assets/audio/tracks/i-am-wise.mp3') as number;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const TRACK_I_AM_DISCIPLINED = require('../../assets/audio/tracks/i-am-disciplined.mp3') as number;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const TRACK_UNUSUAL_MIRACLES = require('../../assets/audio/tracks/unusual-miracles.mp3') as number;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const TRACK_CAST_OUT_ANXIETY = require('../../assets/audio/tracks/cast-out-anxiety.mp3') as number;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const TRACK_FINANCIAL_BLESSINGS = require('../../assets/audio/tracks/financial-blessings.mp3') as number;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const TRACK_I_AM_HOLY = require('../../assets/audio/tracks/i-am-holy.mp3') as number;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const TRACK_INTENTIONAL_REST = require('../../assets/audio/tracks/intentional-rest.mp3') as number;

export function resolveAudioPlaybackSource(item: AudioCatalogItem): number | { uri: string } {
  if (item.bundledAsset != null) return item.bundledAsset;
  if (item.audioUri && item.audioUri.length > 0) return { uri: item.audioUri };
  return PLACEHOLDER_AUDIO;
}

/** Fallback when track id is unknown (e.g. legacy session). */
export const DEFAULT_AUDIO_COVER_GRADIENT: readonly [string, string] = ['#3d4658', '#2d3548'];

export const AUDIO_CATALOG: AudioCatalogItem[] = [
  {
    id: 'audio-man-of-god',
    title: 'Man of God',
    category: 'Morning',
    durationLabel: '06:03',
    description: 'Ground yourself in who you are in Christ — strength with stillness.',
    coverGradient: ['#3a2618', '#5c3d2e', '#c9a227'],
    bundledAsset: TRACK_MAN_OF_GOD,
  },
  {
    id: 'audio-i-am-wise',
    title: 'I Am Wise',
    category: 'Calm',
    durationLabel: '06:23',
    description: "Receive God's wisdom — clarity over noise, peace over rush.",
    coverGradient: ['#1f3d48', '#2d5a6e', '#8ec9d9'],
    bundledAsset: TRACK_I_AM_WISE,
  },
  {
    id: 'audio-i-am-disciplined',
    title: 'I Am Disciplined',
    category: 'Focus',
    durationLabel: '04:55',
    description: 'Train your spirit and your habits — purpose over impulse, faithfulness over mood.',
    coverGradient: ['#2a303f', '#3a4556', '#b8a078'],
    bundledAsset: TRACK_I_AM_DISCIPLINED,
  },
  {
    id: 'audio-unusual-miracles',
    title: 'Unusual Miracles',
    category: 'Morning',
    durationLabel: '05:08',
    description: 'Open your heart to God\'s power—hope for the impossible, grace for the unexpected.',
    coverGradient: ['#3a2860', '#5c3d7a', '#e8c87a'],
    bundledAsset: TRACK_UNUSUAL_MIRACLES,
  },
  {
    id: 'audio-cast-out-anxiety',
    title: 'Cast Out Anxiety',
    category: 'Calm',
    durationLabel: '05:48',
    description: 'Breathe, release worry, and let God\'s peace take the weight.',
    coverGradient: ['#284852', '#3d6b6e', '#a8d4ce'],
    bundledAsset: TRACK_CAST_OUT_ANXIETY,
  },
  {
    id: 'audio-financial-blessings',
    title: 'Financial Blessings',
    category: 'Morning',
    durationLabel: '06:07',
    description: 'Affirm God\'s provision and overflow — steward blessing with gratitude and open hands.',
    coverGradient: ['#2d3d28', '#3d5c4a', '#c9a84c'],
    bundledAsset: TRACK_FINANCIAL_BLESSINGS,
  },
  {
    id: 'audio-i-am-holy',
    title: 'I Am Holy',
    category: 'Morning',
    durationLabel: '06:11',
    description: 'Set apart in Christ — Spirit-shaped life, grace, and reverence in the everyday.',
    coverGradient: ['#2e2945', '#4a3f6b', '#e8e0f4'],
    bundledAsset: TRACK_I_AM_HOLY,
  },
  {
    id: 'audio-intentional-rest',
    title: 'Intentional Rest',
    category: 'Sleep',
    durationLabel: '05:52',
    description: 'Choose rest on purpose — hand tomorrow to God and let your body and soul recover.',
    coverGradient: ['#1f2438', '#2d3558', '#9aacd9'],
    bundledAsset: TRACK_INTENTIONAL_REST,
  },
];

const catalogById = new Map(AUDIO_CATALOG.map((t) => [t.id, t]));

/** Awake-style home sections: each row is a horizontal strip of cards. */
export type AudioSectionDef = {
  id: string;
  title: string;
  subtitle?: string;
  trackIds: string[];
};

export const AUDIO_SECTIONS: AudioSectionDef[] = [
  {
    id: 'spotlight',
    title: 'Spotlight',
    subtitle: 'Hand-picked to start your habit',
    trackIds: ['audio-intentional-rest', 'audio-i-am-holy', 'audio-man-of-god'],
  },
  {
    id: 'morning',
    title: 'Morning',
    subtitle: 'Identity, breath, and first light',
    trackIds: ['audio-man-of-god', 'audio-i-am-holy', 'audio-unusual-miracles', 'audio-financial-blessings'],
  },
  {
    id: 'calm',
    title: 'Calm & reset',
    subtitle: 'When anxiety or noise gets loud',
    trackIds: ['audio-cast-out-anxiety', 'audio-i-am-wise'],
  },
  {
    id: 'focus-rest',
    title: 'Focus & wind-down',
    subtitle: 'Lock in — then let go',
    trackIds: ['audio-intentional-rest', 'audio-i-am-disciplined'],
  },
];

export function resolveSectionTracks(section: AudioSectionDef): AudioCatalogItem[] {
  return section.trackIds.map((id) => catalogById.get(id)).filter((t): t is AudioCatalogItem => t != null);
}

export function getCoverGradientForTrackId(trackId: string | undefined): readonly [string, string, ...string[]] {
  if (!trackId) return DEFAULT_AUDIO_COVER_GRADIENT;
  const item = catalogById.get(trackId);
  return item?.coverGradient ?? DEFAULT_AUDIO_COVER_GRADIENT;
}
