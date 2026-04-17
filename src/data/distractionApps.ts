export type DistractionApp = {
  id: string;
  label: string;
  icon: string;
  tint: string;
};

/** Common apps users put behind Focus shields (labels only; no bundle IDs in JS). */
export const DISTRACTION_APPS: DistractionApp[] = [
  { id: 'instagram', label: 'Instagram', icon: 'instagram', tint: '#E1306C' },
  { id: 'tiktok', label: 'TikTok', icon: 'music-note', tint: '#69C9D0' },
  { id: 'youtube', label: 'YouTube', icon: 'youtube', tint: '#FF0000' },
  { id: 'x', label: 'X / Twitter', icon: 'twitter', tint: '#FFFFFF' },
  { id: 'snapchat', label: 'Snapchat', icon: 'ghost-outline', tint: '#FFFC00' },
  { id: 'facebook', label: 'Facebook', icon: 'facebook', tint: '#1877F2' },
  { id: 'reddit', label: 'Reddit', icon: 'reddit', tint: '#FF4500' },
  { id: 'games', label: 'Games', icon: 'google-controller', tint: '#9C6CFF' },
  { id: 'safari', label: 'Safari / web', icon: 'web', tint: '#78ABCF' },
  { id: 'messages', label: 'Texts', icon: 'message-text-outline', tint: '#62D47F' },
];

export function labelsForIds(ids: string[]): string[] {
  const set = new Set(ids);
  return DISTRACTION_APPS.filter((a) => set.has(a.id)).map((a) => a.label);
}
