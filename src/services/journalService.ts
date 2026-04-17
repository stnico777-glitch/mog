import { supabase } from './supabase/client';
import { markActionCompleted } from './engagementService';
import { trackEvent } from './analyticsService';

export type JournalEntry = {
  id: string;
  user_id: string;
  content: string;
  mood: string | null;
  prompt_id: string | null;
  prompt_text: string | null;
  created_at: string;
  updated_at: string;
};

export async function getEntries(userId: string): Promise<JournalEntry[]> {
  const { data, error } = await supabase
    .from('journal_entries')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) {
    console.warn('journal getEntries error', error);
    return [];
  }
  return (data as JournalEntry[]) || [];
}

export async function createEntry(
  userId: string,
  content: string,
  options?: { mood?: string; prompt_text?: string }
): Promise<JournalEntry | null> {
  const { data, error } = await supabase
    .from('journal_entries')
    .insert({
      user_id: userId,
      content,
      mood: options?.mood || null,
      prompt_text: options?.prompt_text || null,
    })
    .select()
    .single();
  if (error) {
    console.warn('journal createEntry error', error);
    return null;
  }
  await markActionCompleted(userId, 'journal');
  await trackEvent(userId, 'journal_saved', { hasMood: !!options?.mood });
  return data as JournalEntry;
}

export async function updateEntry(
  id: string,
  userId: string,
  updates: { content?: string; mood?: string }
): Promise<JournalEntry | null> {
  const { data, error } = await supabase
    .from('journal_entries')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', userId)
    .select()
    .single();
  if (error) {
    console.warn('journal updateEntry error', error);
    return null;
  }
  return data as JournalEntry;
}

export async function deleteEntry(id: string, userId: string): Promise<boolean> {
  const { error } = await supabase.from('journal_entries').delete().eq('id', id).eq('user_id', userId);
  if (error) {
    console.warn('journal deleteEntry error', error);
    return false;
  }
  return true;
}
