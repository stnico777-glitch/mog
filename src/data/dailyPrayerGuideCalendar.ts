/**
 * Curated verse + prayer guide keyed by calendar day (Apr 15 – Jul 15, 2026).
 * Outside this range, daily-start falls back to hash verse + routine prayer copy.
 */

import type { DayBlock } from '../types/routine';
import { getVerseForLocalDay, type PrayerVerse } from './prayerLockVerses';

export type CuratedDailyPrayer = {
  verseRef: string;
  verseText: string;
  /** Opens by naming the verse and ties prayer to its theme. */
  prayerIntro: string;
  steps: [string, string, string];
};

export const CURATED_DAILY_START = '2026-04-15';
export const CURATED_DAILY_END = '2026-07-15';

/** Inclusive calendar-day index from CURATED_DAILY_START; 0 on first day. */
export function curatedDayIndex(isoDate: string): number | null {
  if (isoDate < CURATED_DAILY_START || isoDate > CURATED_DAILY_END) return null;
  const a = new Date(`${CURATED_DAILY_START}T12:00:00`);
  const b = new Date(`${isoDate}T12:00:00`);
  const ms = b.getTime() - a.getTime();
  if (ms < 0) return null;
  return Math.floor(ms / 86_400_000);
}

const T: CuratedDailyPrayer[] = [
  {
    verseRef: 'Philippians 4:6–7',
    verseText:
      'Do not be anxious about anything, but in every situation, by prayer and petition, with thanksgiving, present your requests to God. And the peace of God, which transcends all understanding, will guard your hearts and your minds in Christ Jesus.',
    prayerIntro:
      'Today’s verse invites you to trade anxiety for prayer. Before you move your body, hand God what you are carrying—then ask him for the peace he promises.',
    steps: [
      'Tell God one worry out loud. Then thank him for one concrete good you can name right now (a person, a need met, breath, daylight—anything real).',
      'Ask his peace to settle your mind before you train.',
      'Commit today’s effort to him in one short sentence.',
    ],
  },
  {
    verseRef: 'Matthew 6:33',
    verseText: 'But seek first his kingdom and his righteousness, and all these things will be given to you as well.',
    prayerIntro:
      'Jesus calls you to seek God first—not last after plans and metrics. Let this morning’s movement be offered from that priority, not from panic.',
    steps: [
      'Tell God one way you want his kingdom to come in your life today.',
      'Confess where you have chased “all these things” before him.',
      'Ask him to align your training with faithfulness, not fear.',
    ],
  },
  {
    verseRef: 'Psalm 46:10',
    verseText: 'He says, “Be still, and know that I am God; I will be exalted among the nations, I will be exalted in the earth.”',
    prayerIntro:
      'Stillness is not weakness; it is where you remember who God is. Carry this verse into motion: calm soul, steady effort.',
    steps: [
      'Be still for thirty seconds; breathe slowly and acknowledge God.',
      'Finish this sentence to God: “When I am still, I remember that you are…”',
      'Ask him to be exalted in how you treat your body and your time today.',
    ],
  },
  {
    verseRef: 'John 15:5',
    verseText: '“I am the vine; you are the branches. If you remain in me and I in you, you will bear much fruit; apart from me you can do nothing.”',
    prayerIntro:
      'Your workout is not your savior—Jesus is the vine. Ask to remain in him so today’s effort bears fruit that lasts.',
    steps: [
      'Thank Jesus for one way he has sustained you lately.',
      'Ask where you have tried to “bear fruit” in your own strength.',
      'Invite him into the session ahead as the one who supplies power.',
    ],
  },
  {
    verseRef: 'Romans 8:28',
    verseText: 'And we know that in all things God works for the good of those who love him, who have been called according to his purpose.',
    prayerIntro:
      'Not every set feels good, but God is working. Let this verse reframe soreness, setbacks, and schedule as material for his purpose.',
    steps: [
      'Thank God for one hard thing he has already redeemed in your story.',
      'Hand him one “all things” you do not understand today.',
      'Ask for faith to love him in the middle of the process.',
    ],
  },
  {
    verseRef: 'Isaiah 40:31',
    verseText:
      'But those who hope in the Lord will renew their strength. They will soar on wings like eagles; they will run and not grow weary, they will walk and not be faint.',
    prayerIntro:
      'Hope in the Lord is fuel. Before you run or lift, ask him to renew strength that outlasts your playlist.',
    steps: [
      'Tell God where you feel faint—body, mind, or spirit.',
      'Ask him to renew strength you cannot manufacture.',
      'Commit your workout as an act of hope, not performance.',
    ],
  },
  {
    verseRef: '2 Corinthians 12:9',
    verseText:
      'But he said to me, “My grace is sufficient for you, for my power is made perfect in weakness.” Therefore I will boast all the more gladly about my weaknesses, so that Christ’s power may rest on me.',
    prayerIntro:
      'God’s strength shows up in weakness you stop hiding. Let prayer name a limit so his grace can meet you there.',
    steps: [
      'Name one weakness you tend to mask in training or life.',
      'Thank Jesus that his grace is sufficient for that place.',
      'Ask his power to rest on you in the next hour.',
    ],
  },
  {
    verseRef: 'Joshua 1:9',
    verseText:
      'Have I not commanded you? Be strong and courageous. Do not be afraid; do not be discouraged, for the Lord your God will be with you wherever you go.',
    prayerIntro:
      'Courage is not the absence of fear; it is God with you wherever you go—including the track, gym, or sidewalk.',
    steps: [
      'Name one place you feel afraid or small today.',
      'Receive his presence there in one sentence of trust.',
      'Ask for courage that looks like obedience, not swagger.',
    ],
  },
  {
    verseRef: 'Psalm 23:1',
    verseText: 'The Lord is my shepherd, I lack nothing.',
    prayerIntro:
      'A shepherd leads, feeds, and guards. Let “I lack nothing” shape what you demand from a workout before you demand it from yourself.',
    steps: [
      'Thank the Shepherd for one specific provision this week.',
      'Confess one “lack” you have tried to fill apart from him.',
      'Ask him to lead your pace and your priorities today.',
    ],
  },
  {
    verseRef: 'Proverbs 3:5–6',
    verseText: 'Trust in the Lord with all your heart and lean not on your own understanding; in all your ways submit to him, and he will make your paths straight.',
    prayerIntro:
      'Your training plan is not God. Submit today’s ways—sets, meals, conversations—to him so your path stays straighter than your ego.',
    steps: [
      'Admit one area where you lean on your own understanding.',
      'Practically submit today’s workout to him out loud.',
      'Ask him to direct what you cannot see coming.',
    ],
  },
  {
    verseRef: 'James 1:5',
    verseText: 'If any of you lacks wisdom, you should ask God, who gives generously to all without finding fault, and it will be given to you.',
    prayerIntro:
      'God gives wisdom without shaming you for needing it. Ask before you rush—about recovery, relationships, or the next rep.',
    steps: [
      'Ask God for wisdom in one decision you face this week.',
      'Thank him that he does not find fault when you ask.',
      'Invite his wisdom into how you steward your body today.',
    ],
  },
  {
    verseRef: '1 Peter 5:7',
    verseText: 'Cast all your anxiety on him because he cares for you.',
    prayerIntro:
      'Care is not vague kindness; it is God carrying weight you were not built to haul alone. Cast before you go.',
    steps: [
      'Name one anxiety you will literally cast on him right now.',
      'Thank him that his care is personal, not distant.',
      'Ask him to help you refuse to pick that anxiety back up after “amen.”',
    ],
  },
  {
    verseRef: 'Colossians 3:23',
    verseText: 'Whatever you do, work at it with all your heart, as working for the Lord, not for human masters.',
    prayerIntro:
      'Your sets are not for applause only—they can be worship. Offer today’s effort as for the Lord, not the scoreboard.',
    steps: [
      'Confess one way you perform for people instead of for God.',
      'Reframe today’s movement as service to Jesus.',
      'Ask for wholehearted focus in the next session.',
    ],
  },
  {
    verseRef: 'Hebrews 12:1–2',
    verseText:
      'Let us run with perseverance the race marked out for us, fixing our eyes on Jesus, the pioneer and perfecter of faith.',
    prayerIntro:
      'Endurance follows focus. Fix your eyes on Jesus before you fix them on splits, mirrors, or metrics.',
    steps: [
      'Lay aside one “weight” that slows you spiritually.',
      'Picture fixing your eyes on Jesus for the next hour.',
      'Ask him to steady you when the race feels long.',
    ],
  },
  {
    verseRef: 'Galatians 5:22–23',
    verseText:
      'But the fruit of the Spirit is love, joy, peace, forbearance, kindness, goodness, faithfulness, gentleness and self-control.',
    prayerIntro:
      'Training tests fruit you cannot fake forever. Ask the Spirit to grow one piece of fruit in how you train and relate today.',
    steps: [
      'Pick one fruit of the Spirit you want God to grow today.',
      'Confess where your training has lacked that fruit lately.',
      'Ask the Spirit to produce it when your willpower runs out.',
    ],
  },
  {
    verseRef: 'Ephesians 6:10',
    verseText: 'Finally, be strong in the Lord and in his mighty power.',
    prayerIntro:
      'Strength is sourced, not self-made. Be strong in the Lord before you chase numbers—his might, not your mask.',
    steps: [
      'Thank God for one way his power has met you before.',
      'Admit one place you have relied on your own might.',
      'Ask to be strengthened in him for what is ahead today.',
    ],
  },
  {
    verseRef: 'Psalm 119:105',
    verseText: 'Your word is a lamp for my feet, a light on my path.',
    prayerIntro:
      'You do not need the whole map—just light for the next step. Let Scripture guide today’s choices in training and rest.',
    steps: [
      'Ask God to illuminate one blind spot with his Word.',
      'Thank him for a verse you already know that has guided you.',
      'Commit to obey the next “step” he shows, however small.',
    ],
  },
  {
    verseRef: 'Matthew 11:28–30',
    verseText:
      'Come to me, all you who are weary and burdened, and I will give you rest… For my yoke is easy and my burden is light.',
    prayerIntro:
      'Jesus invites the weary—not the polished. Come before you grind, and receive rest that does not shame your limits.',
    steps: [
      'Tell Jesus what has made you weary lately.',
      'Receive his rest in a simple sentence of trust.',
      'Ask him to teach you his “easy yoke” in today’s rhythm.',
    ],
  },
  {
    verseRef: 'Romans 12:1',
    verseText: 'Therefore, I urge you, brothers and sisters, in view of God’s mercy, to offer your bodies as a living sacrifice, holy and pleasing to God—this is your true and proper worship.',
    prayerIntro:
      'Your body can be worship—not obsession, not neglect, but a living sacrifice in view of mercy you did not earn.',
    steps: [
      'Thank God for one mercy you have tasted this year.',
      'Offer your body to him for today—sleep, food, training included.',
      'Ask him to make your habits holy and pleasing, not driven by fear.',
    ],
  },
  {
    verseRef: 'Micah 6:8',
    verseText: 'He has shown you, O mortal, what is good. And what does the Lord require of you? To act justly and to love mercy and to walk humbly with your God.',
    prayerIntro:
      'Justice, mercy, humility—none are optional for Jesus’ people. Let prayer shape how you show up in the gym and at home.',
    steps: [
      'Ask God where you need to act justly today.',
      'Ask where you need to love mercy in word or deed.',
      'Commit to walk humbly with him in one practical way.',
    ],
  },
  {
    verseRef: 'Psalm 37:7',
    verseText: 'Be still before the Lord and wait patiently for him;',
    prayerIntro:
      'Patience is active trust. Before you chase outcomes, be still and wait for God’s timing in strength and recovery.',
    steps: [
      'Name one outcome you are tempted to force.',
      'Choose stillness: release that outcome to God in prayer.',
      'Ask for patience that feels like trust, not passivity.',
    ],
  },
  {
    verseRef: '1 Corinthians 6:19–20',
    verseText:
      'Do you not know that your bodies are temples of the Holy Spirit, who is in you, whom you have received from God? You are not your own; you were bought at a price. Therefore honor God with your bodies.',
    prayerIntro:
      'Training is stewardship, not ownership. Honor God with your body—not as idol, but as temple where his Spirit lives.',
    steps: [
      'Thank God that his Spirit dwells in you.',
      'Confess one way you have dishonored your body or others’ bodies.',
      'Ask for discipline that honors the price Jesus paid.',
    ],
  },
  {
    verseRef: '2 Timothy 1:7',
    verseText: 'For the Spirit God gave us does not make us timid, but gives us power, love and self-discipline.',
    prayerIntro:
      'Power without love becomes harsh; love without self-discipline becomes chaos. Ask the Spirit to balance all three today.',
    steps: [
      'Thank God for the Spirit’s power, love, and self-discipline.',
      'Ask which of the three you most need right now.',
      'Invite the Spirit into how you speak to yourself during training.',
    ],
  },
  {
    verseRef: 'Psalm 18:32',
    verseText: 'It is God who arms me with strength and keeps my way secure.',
    prayerIntro:
      'Security is not your schedule—it is God keeping your way. Arm yourself in prayer before you arm yourself with plates or miles.',
    steps: [
      'Thank God for one way he has made your way secure.',
      'Ask him to arm you with strength for what is on the calendar.',
      'Release the illusion that you alone keep your way safe.',
    ],
  },
  {
    verseRef: 'Isaiah 26:3',
    verseText: 'You will keep in perfect peace those whose minds are steadfast, because they trust in you.',
    prayerIntro:
      'Steadfast minds are trained, not accidental. Trust God with the thought loops that spike before hard sessions.',
    steps: [
      'Name one thought pattern that steals your peace.',
      'Ask God to steady your mind on him today.',
      'Receive his peace in a slow breath and a short sentence of trust.',
    ],
  },
  {
    verseRef: 'Luke 9:23',
    verseText: 'Whoever wants to be my disciple must deny themselves and take up their cross daily and follow me.',
    prayerIntro:
      'Discipleship is daily, not dramatic once. Denying self is not hating your body—it is loving Jesus more than comfort.',
    steps: [
      'Ask Jesus what “daily cross” looks like for you today.',
      'Confess one comfort you choose over following him.',
      'Tell him you will follow him in one concrete choice today.',
    ],
  },
  {
    verseRef: 'Psalm 9:1',
    verseText: 'I will give thanks to you, Lord, with all my heart; I will tell of all your wonderful deeds.',
    prayerIntro:
      'Thanksgiving resets appetite. Before you chase the next goal, tell God one wonderful deed—then carry gratitude into movement.',
    steps: [
      'Thank God with all your heart for one specific deed of his.',
      'Tell him a second story of his faithfulness you rarely rehearse.',
      'Ask gratitude to guard you from comparison today.',
    ],
  },
  {
    verseRef: 'James 4:8',
    verseText: 'Come near to God and he will come near to you.',
    prayerIntro:
      'Proximity is promise. Draw near in honesty—not performance—and let nearness reshape how you train and rest.',
    steps: [
      'Move “nearer” with one honest sentence to God.',
      'Confess one distance you have kept from him.',
      'Welcome his nearness over the next hour of your day.',
    ],
  },
  {
    verseRef: 'Romans 5:3–4',
    verseText: 'We glory in our sufferings, because we know that suffering produces perseverance; perseverance, character; and character, hope.',
    prayerIntro:
      'Hard training is a small echo of endurance God uses for hope. Offer today’s discomfort in that chain.',
    steps: [
      'Thank God for perseverance he has already grown in you.',
      'Offer today’s hardest moment to him as training ground for character.',
      'Ask him to anchor your hope in him, not outcomes.',
    ],
  },
  {
    verseRef: 'Deuteronomy 31:6',
    verseText: 'Be strong and courageous. Do not be afraid or terrified because of them, for the Lord your God goes with you; he will never leave you nor forsake you.',
    prayerIntro:
      'Loneliness lies; God goes with you. Carry that into lonely miles, heavy sets, or quiet mornings.',
    steps: [
      'Thank God that he will not leave or forsake you.',
      'Name one place you feel “them”—pressure, comparison, fear.',
      'Ask for courage rooted in his companionship.',
    ],
  },
  {
    verseRef: 'Psalm 16:8',
    verseText: 'I keep my eyes always on the Lord. With him at my right hand, I will not be shaken.',
    prayerIntro:
      'Shaken is what happens when eyes drift. Set the Lord before you, then step into the day steadier than circumstance.',
    steps: [
      'Tell God one thing that has shaken you lately.',
      'Pray: “I set you before me today” for the next hours.',
      'Ask him to steady you when notifications and noise return.',
    ],
  },
  {
    verseRef: '1 Thessalonians 5:17',
    verseText: 'Pray continually.',
    prayerIntro:
      'Continual prayer is not nonstop words—it is a kept line open. Let this short day start with a long obedience in the same direction.',
    steps: [
      'Ask God to remind you to pray in one routine moment today.',
      'Thank him that you are never outside his hearing.',
      'Commit one hour of work or training as “open line” time with him.',
    ],
  },
];

export function getCuratedDailyPrayer(isoDate: string): CuratedDailyPrayer | null {
  const idx = curatedDayIndex(isoDate);
  if (idx === null) return null;
  return T[idx % T.length];
}

/** Same verse as Daily Start: curated rotation in-window, else hash-of-day verses. */
export function getDailyVerseForCalendarDay(isoDate: string): PrayerVerse {
  const curated = getCuratedDailyPrayer(isoDate);
  if (curated) return { ref: curated.verseRef, text: curated.verseText };
  return getVerseForLocalDay(isoDate);
}

/** Intro + three prompts for Daily Start; curated in-window, else verse + routine reflection + generic steps. */
export function getPrayerGuideForDay(isoDate: string, day: DayBlock | null): { intro: string; steps: [string, string, string] } {
  const curated = getCuratedDailyPrayer(isoDate);
  if (curated) {
    return { intro: curated.prayerIntro, steps: curated.steps };
  }
  const verse = getDailyVerseForCalendarDay(isoDate);
  const reflection = day?.scripture?.reflection?.trim();
  const intro =
    reflection ||
    `Pause with ${verse.ref}. Before you move, bring your heart before God—one honest minute, not a performance.`;
  const steps: [string, string, string] = [
    'Read the verse slowly again. What stands out? Tell God in one sentence.',
    'Name one thing you need from him today before you train.',
    'Commit this session to him out loud.',
  ];
  return { intro, steps };
}
