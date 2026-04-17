import AsyncStorage from '@react-native-async-storage/async-storage';
import type { RouteCoordinate, RunSplit } from '../types/runTracking';

const RECOVERY_KEY = '@soulpace:recovery:current_run';
const RECOVERY_TIMESTAMP_KEY = '@soulpace:recovery:timestamp';

export interface RecoverableRun {
  distance: number;
  time: number;
  routeCoordinates: RouteCoordinate[];
  splits: RunSplit[];
  lastSplitDistance: number;
  lastSplitTime: number;
  currentElevation: number;
  startTime: string;
  lastSavedAt: string;
}

export async function saveRunProgress(run: RecoverableRun): Promise<void> {
  try {
    const dataToSave: RecoverableRun = { ...run, lastSavedAt: new Date().toISOString() };
    await AsyncStorage.setItem(RECOVERY_KEY, JSON.stringify(dataToSave));
    await AsyncStorage.setItem(RECOVERY_TIMESTAMP_KEY, new Date().toISOString());
  } catch {
    // ignore
  }
}

export async function loadRunProgress(): Promise<RecoverableRun | null> {
  try {
    const savedData = await AsyncStorage.getItem(RECOVERY_KEY);
    if (!savedData) return null;
    return JSON.parse(savedData) as RecoverableRun;
  } catch {
    return null;
  }
}

export async function hasRecoverableRun(): Promise<boolean> {
  try {
    const timestamp = await AsyncStorage.getItem(RECOVERY_TIMESTAMP_KEY);
    if (!timestamp) return false;
    const savedTime = new Date(timestamp);
    const now = new Date();
    const hoursSinceSave = (now.getTime() - savedTime.getTime()) / (1000 * 60 * 60);
    return hoursSinceSave < 24;
  } catch {
    return false;
  }
}

export async function clearRunProgress(): Promise<void> {
  try {
    await AsyncStorage.removeItem(RECOVERY_KEY);
    await AsyncStorage.removeItem(RECOVERY_TIMESTAMP_KEY);
  } catch {
    // ignore
  }
}
