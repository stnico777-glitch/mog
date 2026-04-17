/** Short verses for the daily Focus unlock flow. */
export type PrayerVerse = { ref: string; text: string };

export const PRAYER_LOCK_VERSES: PrayerVerse[] = [
  {
    ref: 'Psalm 46:10',
    text: 'Be still, and know that I am God; I will be exalted among the nations, I will be exalted in the earth.',
  },
  {
    ref: 'Philippians 4:6–7',
    text: 'Do not be anxious about anything, but in every situation, by prayer and petition, with thanksgiving, present your requests to God. And the peace of God, which transcends all understanding, will guard your hearts and your minds in Christ Jesus.',
  },
  {
    ref: 'Matthew 6:33',
    text: 'But seek first his kingdom and his righteousness, and all these things will be given to you as well.',
  },
  {
    ref: 'Colossians 3:2',
    text: 'Set your minds on things above, not on earthly things.',
  },
  {
    ref: 'Romans 12:2',
    text: 'Do not conform to the pattern of this world, but be transformed by the renewing of your mind.',
  },
  {
    ref: 'James 4:8',
    text: 'Come near to God and he will come near to you.',
  },
  {
    ref: 'Psalm 119:37',
    text: 'Turn my eyes away from worthless things; preserve my life according to your word.',
  },
  {
    ref: 'Proverbs 3:5–6',
    text: 'Trust in the Lord with all your heart and lean not on your own understanding; in all your ways submit to him, and he will make your paths straight.',
  },
  {
    ref: 'Isaiah 26:3',
    text: 'You will keep in perfect peace those whose minds are steadfast, because they trust in you.',
  },
  {
    ref: '1 Thessalonians 5:17',
    text: 'Pray continually.',
  },
  {
    ref: 'Psalm 141:3',
    text: 'Set a guard over my mouth, Lord; keep watch over the door of my lips.',
  },
  {
    ref: 'Hebrews 4:16',
    text: 'Let us then approach God’s throne of grace with confidence, so that we may receive mercy and find grace to help us in our time of need.',
  },
];

export function getVerseForLocalDay(localDay: string): PrayerVerse {
  let hash = 0;
  for (let i = 0; i < localDay.length; i++) hash = (hash * 31 + localDay.charCodeAt(i)) | 0;
  const idx = Math.abs(hash) % PRAYER_LOCK_VERSES.length;
  return PRAYER_LOCK_VERSES[idx];
}
