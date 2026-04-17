import { safeAsyncStorage } from './safeAsyncStorage';

const BRICK_ENABLED_KEY = 'soulpace_brick_mode_enabled_v1';
const BRICK_SNOOZE_END_KEY = 'soulpace_brick_snooze_ends_at_v1';
const INTERVENTION_PRESET_KEY = 'soulpace_brick_intervention_preset_v1';
const FOCUS_SETUP_WIZARD_KEY = 'soulpace_focus_setup_wizard_seen_v1';

export type InterventionPreset = 'playful' | 'minimal';

export async function getBrickModeEnabled(): Promise<boolean> {
  try {
    return (await safeAsyncStorage.getItem(BRICK_ENABLED_KEY)) === '1';
  } catch {
    return false;
  }
}

export async function setBrickModeEnabled(enabled: boolean): Promise<void> {
  if (enabled) await safeAsyncStorage.setItem(BRICK_ENABLED_KEY, '1');
  else await safeAsyncStorage.removeItem(BRICK_ENABLED_KEY);
}

export async function getSnoozeEndsAtMs(): Promise<number | null> {
  try {
    const raw = await safeAsyncStorage.getItem(BRICK_SNOOZE_END_KEY);
    if (!raw) return null;
    const n = parseInt(raw, 10);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

export async function setSnoozeEndsAtMs(ms: number | null): Promise<void> {
  if (ms == null || !Number.isFinite(ms)) {
    await safeAsyncStorage.removeItem(BRICK_SNOOZE_END_KEY);
    return;
  }
  await safeAsyncStorage.setItem(BRICK_SNOOZE_END_KEY, String(ms));
}

export async function getInterventionPreset(): Promise<InterventionPreset> {
  try {
    const v = await safeAsyncStorage.getItem(INTERVENTION_PRESET_KEY);
    return v === 'minimal' ? 'minimal' : 'playful';
  } catch {
    return 'playful';
  }
}

export async function setInterventionPreset(p: InterventionPreset): Promise<void> {
  await safeAsyncStorage.setItem(INTERVENTION_PRESET_KEY, p);
}

export async function getFocusSetupWizardSeen(): Promise<boolean> {
  try {
    return (await safeAsyncStorage.getItem(FOCUS_SETUP_WIZARD_KEY)) === '1';
  } catch {
    return false;
  }
}

export async function setFocusSetupWizardSeen(): Promise<void> {
  await safeAsyncStorage.setItem(FOCUS_SETUP_WIZARD_KEY, '1');
}
