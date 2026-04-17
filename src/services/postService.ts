import { supabase } from './supabase/client';

export type Post = {
  id: string;
  user_id: string;
  caption: string | null;
  description: string | null;
  image_url: string | null;
  likes: number;
  created_at: string;
};

export async function getFeed(): Promise<Post[]> {
  const { data, error } = await supabase
    .from('posts')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) {
    console.warn('post getFeed error', error);
    return [];
  }
  return (data as Post[]) || [];
}

export async function createPost(
  userId: string,
  data: { caption?: string; description?: string; image_url?: string }
): Promise<Post | null> {
  const { data: row, error } = await supabase
    .from('posts')
    .insert({
      user_id: userId,
      caption: data.caption || null,
      description: data.description || null,
      image_url: data.image_url || null,
    })
    .select()
    .single();
  if (error) {
    console.warn('post createPost error', error);
    return null;
  }
  return row as Post;
}

export async function toggleLike(postId: string, _userId: string): Promise<Post | null> {
  const { data: post, error: fetchError } = await supabase
    .from('posts')
    .select('likes')
    .eq('id', postId)
    .single();
  if (fetchError || !post) return null;
  const newLikes = Math.max(0, (post.likes || 0) + 1);
  const { data: updated, error } = await supabase
    .from('posts')
    .update({ likes: newLikes })
    .eq('id', postId)
    .select()
    .single();
  if (error) return null;
  return updated as Post;
}

export async function uploadPostImage(userId: string, uri: string): Promise<string | null> {
  const filename = `${userId}/${Date.now()}.jpg`;
  const response = await fetch(uri);
  const blob = await response.blob();
  const { data, error } = await supabase.storage.from('post-images').upload(filename, blob, {
    contentType: 'image/jpeg',
    upsert: false,
  });
  if (error) {
    console.warn('uploadPostImage error', error);
    return null;
  }
  const { data: urlData } = supabase.storage.from('post-images').getPublicUrl(data.path);
  return urlData?.publicUrl || null;
}
