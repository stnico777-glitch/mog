import { supabase } from './supabase/client';
import { markActionCompleted } from './engagementService';
import { trackEvent } from './analyticsService';
import type { RouteCoordinate, RunSplit } from '../types/runTracking';

export type Workout = {
  id: string;
  user_id: string;
  workout_date: string;
  title: string | null;
  duration: number | null;
  type: string | null;
  notes: string | null;
  created_at: string;
};

export type Achievement = {
  id: string;
  user_id: string;
  title: string | null;
  description: string | null;
  icon: string | null;
  count: number;
  last_achieved: string | null;
  created_at: string;
};

export async function saveWorkout(
  userId: string,
  data: {
    workout_date: string;
    title?: string;
    duration?: number;
    type?: string;
    notes?: string;
  }
): Promise<Workout | null> {
  const { data: row, error } = await supabase
    .from('workouts')
    .insert({
      user_id: userId,
      workout_date: data.workout_date,
      title: data.title || null,
      duration: data.duration ?? null,
      type: data.type || null,
      notes: data.notes || null,
    })
    .select()
    .single();
  if (error) {
    console.warn('workout saveWorkout error', error);
    return null;
  }
  await markActionCompleted(userId, 'workout');
  await trackEvent(userId, 'workout_logged', {
    type: data.type || null,
    duration: data.duration ?? null,
  });
  return row as Workout;
}

export type GpsWorkoutPayload = {
  durationSeconds: number;
  distanceMiles: number;
  avgPace: string;
  routeCoordinates?: RouteCoordinate[];
  splits?: RunSplit[];
  title?: string;
};

/** Persists a GPS-tracked run; stores rich metadata in `notes` as JSON. */
export async function saveGpsWorkout(userId: string, data: GpsWorkoutPayload): Promise<Workout | null> {
  const workout_date = new Date().toISOString().slice(0, 10);
  const durationMinutes = Math.max(1, Math.round(data.durationSeconds / 60));
  const route = data.routeCoordinates?.slice(0, 800);
  const notes = JSON.stringify({
    v: 1,
    source: 'gps_run',
    durationSeconds: data.durationSeconds,
    distanceMiles: data.distanceMiles,
    avgPace: data.avgPace,
    route,
    splits: data.splits,
  });
  const { data: row, error } = await supabase
    .from('workouts')
    .insert({
      user_id: userId,
      workout_date,
      title: data.title || `Run ${data.distanceMiles.toFixed(2)} mi`,
      duration: durationMinutes,
      type: 'gps_run',
      notes,
    })
    .select()
    .single();
  if (error) {
    console.warn('workout saveGpsWorkout error', error);
    return null;
  }
  await markActionCompleted(userId, 'workout');
  await trackEvent(userId, 'workout_logged', {
    type: 'gps_run',
    duration: durationMinutes,
    distance_miles: data.distanceMiles,
  });
  return row as Workout;
}

export async function getRecentWorkouts(userId: string, limit = 20): Promise<Workout[]> {
  const { data, error } = await supabase
    .from('workouts')
    .select('*')
    .eq('user_id', userId)
    .order('workout_date', { ascending: false })
    .limit(limit);
  if (error) {
    console.warn('workout getRecentWorkouts error', error);
    return [];
  }
  return (data as Workout[]) || [];
}

/** Parsed from `saveGpsWorkout` JSON in `notes`. */
export type GpsWorkoutNotes = {
  v?: number;
  source?: string;
  durationSeconds?: number;
  distanceMiles?: number;
  avgPace?: string;
};

export function parseGpsWorkoutNotes(notes: string | null): GpsWorkoutNotes | null {
  if (!notes?.trim().startsWith('{')) return null;
  try {
    const j = JSON.parse(notes) as GpsWorkoutNotes;
    if (j.source === 'gps_run' || (j.distanceMiles != null && j.distanceMiles > 0)) return j;
  } catch {
    /* ignore */
  }
  return null;
}

export async function getAchievements(userId: string): Promise<Achievement[]> {
  const { data, error } = await supabase
    .from('achievements')
    .select('*')
    .eq('user_id', userId)
    .order('last_achieved', { ascending: false, nullsFirst: false });
  if (error) {
    console.warn('workout getAchievements error', error);
    return [];
  }
  return (data as Achievement[]) || [];
}
