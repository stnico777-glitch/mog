/**
 * Instrumental loops under guided voice — add MP3s under assets/audio/ and register here.
 */

// eslint-disable-next-line @typescript-eslint/no-require-imports
const TRACK_SOAKING = require('../../assets/audio/instrumental-bed.mp3') as number;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const TRACK_HOLY_SPIRIT = require('../../assets/audio/instrumental-holy-spirit-prayer.mp3') as number;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const TRACK_YESHUA = require('../../assets/audio/instrumental-yeshua-soaking-prayer.mp3') as number;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const TRACK_LIVE_IN_SPIRIT = require('../../assets/audio/instrumental-live-in-the-spirit.mp3') as number;

export const INSTRUMENTAL_TRACK_IDS = [
  'soaking-worship',
  'holy-spirit-prayer',
  'yeshua-soaking-prayer',
  'live-in-the-spirit',
] as const;
export type InstrumentalTrackId = (typeof INSTRUMENTAL_TRACK_IDS)[number];

export type InstrumentalTrackOption = {
  id: InstrumentalTrackId;
  label: string;
  description: string;
};

export const DEFAULT_INSTRUMENTAL_TRACK_ID: InstrumentalTrackId = 'soaking-worship';

export const INSTRUMENTAL_TRACKS: InstrumentalTrackOption[] = [
  {
    id: 'soaking-worship',
    label: 'Soaking worship',
    description: 'Ambient bed (Bethel-style)',
  },
  {
    id: 'holy-spirit-prayer',
    label: 'Holy Spirit & I',
    description: '10 min praying / meditation music',
  },
  {
    id: 'yeshua-soaking-prayer',
    label: 'Yeshua',
    description: '10 min instrumental soaking worship / prayer',
  },
  {
    id: 'live-in-the-spirit',
    label: 'Live in the Spirit',
    description: 'Instrumental loop for prayer and meditation',
  },
];

export function isInstrumentalTrackId(s: string): s is InstrumentalTrackId {
  return (INSTRUMENTAL_TRACK_IDS as readonly string[]).includes(s);
}

const assetById: Record<InstrumentalTrackId, number> = {
  'soaking-worship': TRACK_SOAKING,
  'holy-spirit-prayer': TRACK_HOLY_SPIRIT,
  'yeshua-soaking-prayer': TRACK_YESHUA,
  'live-in-the-spirit': TRACK_LIVE_IN_SPIRIT,
};

export function resolveInstrumentalAsset(id: InstrumentalTrackId): number {
  return assetById[id] ?? TRACK_SOAKING;
}

/** Random pick for each guided session (instrumental bed shuffles automatically). */
export function pickRandomInstrumentalTrackId(): InstrumentalTrackId {
  const i = Math.floor(Math.random() * INSTRUMENTAL_TRACK_IDS.length);
  return INSTRUMENTAL_TRACK_IDS[i] ?? DEFAULT_INSTRUMENTAL_TRACK_ID;
}
