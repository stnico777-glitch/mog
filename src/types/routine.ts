export type ScriptureBlock = {
  passage?: string;
  reflection?: string;
};

export type MovementBlock = {
  type?: string;
  title?: string;
  description?: string;
  rest?: boolean;
};

export type ReflectionBlock = {
  question?: string;
};

export type DayBlock = {
  date: string;
  scripture?: ScriptureBlock;
  movement?: MovementBlock;
  reflection?: ReflectionBlock;
};

export type RoutineContent = {
  weekStart?: string;
  days: DayBlock[];
  /** Set when saving: AI plan vs offline template (UI hides template strip). */
  planSource?: 'ai' | 'fallback';
};

export type DayCompletionState = {
  scriptureCompleted: boolean;
  journalCompleted: boolean;
  workoutCompleted: boolean;
};

export type Routine = {
  id: string;
  user_id: string;
  content: RoutineContent | null;
  preferences: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
};
