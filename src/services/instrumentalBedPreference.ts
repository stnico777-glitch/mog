import type { InstrumentalTrackId } from '../config/instrumentalTracks';
import { DEFAULT_INSTRUMENTAL_TRACK_ID, isInstrumentalTrackId } from '../config/instrumentalTracks';
import { safeAsyncStorage } from './safeAsyncStorage';

const KEY = 'soulpace:instrumentalBedEnabled';
const KEY_TRACK = 'soulpace:instrumentalTrackId';
const KEY_VOLUME = 'soulpace:instrumentalBedVolume';
/** Default matches prior hard-coded bed level */
export const DEFAULT_INSTRUMENTAL_BED_VOLUME = 0.3;
/** Superseded multi-select key — any non-off value counts as on */
const KEY_LEGACY_OPTION = 'soulpace:instrumentalBedOption';
const KEY_LEGACY_OPTION_PRE_RENAME = 'mog:instrumentalBedOption';

export async function getInstrumentalBedEnabled(): Promise<boolean> {
  const v = await safeAsyncStorage.getItem(KEY);
  if (v === '1' || v === 'true') return true;
  if (v === '0' || v === 'false') return false;

  const legacyOpt =
    (await safeAsyncStorage.getItem(KEY_LEGACY_OPTION)) ??
    (await safeAsyncStorage.getItem(KEY_LEGACY_OPTION_PRE_RENAME));
  if (legacyOpt && legacyOpt !== 'off') return true;

  return false;
}

export async function setInstrumentalBedEnabledPersist(value: boolean): Promise<void> {
  await safeAsyncStorage.setItem(KEY, value ? '1' : '0');
}

export async function getInstrumentalBedVolume(): Promise<number> {
  const raw = await safeAsyncStorage.getItem(KEY_VOLUME);
  if (raw == null || raw === '') return DEFAULT_INSTRUMENTAL_BED_VOLUME;
  const n = Number.parseFloat(raw);
  if (!Number.isFinite(n)) return DEFAULT_INSTRUMENTAL_BED_VOLUME;
  return Math.min(1, Math.max(0, n));
}

export async function setInstrumentalBedVolumePersist(value: number): Promise<void> {
  const c = Math.min(1, Math.max(0, value));
  await safeAsyncStorage.setItem(KEY_VOLUME, String(c));
}

export async function getInstrumentalTrackId(): Promise<InstrumentalTrackId> {
  const raw = await safeAsyncStorage.getItem(KEY_TRACK);
  if (raw && isInstrumentalTrackId(raw)) {
    return raw;
  }
  return DEFAULT_INSTRUMENTAL_TRACK_ID;
}

export async function setInstrumentalTrackIdPersist(id: InstrumentalTrackId): Promise<void> {
  await safeAsyncStorage.setItem(KEY_TRACK, id);
}
