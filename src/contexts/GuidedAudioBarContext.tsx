import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, Pressable, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePathname, useRouter, useSegments } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import type { LegacyPlaybackStatus, LegacySoundHandle, InstrumentalBedHandle } from '../services/guidedAudioPlayback';
import {
  createGuidedLegacySound,
  createInstrumentalBedPlayer,
  INSTRUMENTAL_BED_START_SECONDS,
  shouldSyncPlayingFromStatus,
} from '../services/guidedAudioPlayback';
import { statusToReport, toggleLegacyPlayback } from '../audio/guidedSession';
import { useAppTheme } from '../theme';
import { APP_NAME } from '../config/env';
import { AudioCoverArt } from '../components/audio/AudioCoverArt';
import type { InstrumentalTrackId } from '../config/instrumentalTracks';
import { DEFAULT_INSTRUMENTAL_TRACK_ID, pickRandomInstrumentalTrackId, resolveInstrumentalAsset } from '../config/instrumentalTracks';
import { getCoverGradientForTrackId } from '../services/audioCatalog';
import {
  getInstrumentalBedEnabled,
  getInstrumentalBedVolume,
  getInstrumentalTrackId,
  setInstrumentalBedEnabledPersist,
  setInstrumentalBedVolumePersist,
  setInstrumentalTrackIdPersist,
} from '../services/instrumentalBedPreference';
import { useAuth } from './AuthContext';

function isSettingsScreenPath(pathname: string): boolean {
  const parts = pathname.split('/').filter(Boolean);
  const first = parts[0] ?? '';
  return first === 'settings';
}

export type GuidedAudioOrigin = 'audio' | 'daily-start';

export type GuidedAudioSessionMeta = {
  title: string;
  subtitle?: string;
  origin: GuidedAudioOrigin;
  trackId?: string;
  dateKey?: string;
  /** Album art gradient colors (from catalog). */
  coverGradient?: readonly string[];
};

type Session = GuidedAudioSessionMeta & { handle: LegacySoundHandle };

export type StartGuidedSessionArgs = {
  meta: GuidedAudioSessionMeta;
  source: number | { uri: string };
  lockScreen?: { title: string; artist?: string };
  /** After unload on natural end (not user dismiss). */
  onDidJustFinish?: () => void | Promise<void>;
};

type GuidedAudioBarContextValue = {
  session: Session | null;
  /** Shown while native player is loading (mini bar can show title). */
  pendingMeta: GuidedAudioSessionMeta | null;
  /**
   * Track finished naturally; native player unloaded. Bar stays with restart instead of play/pause.
   */
  idleAtEndMeta: GuidedAudioSessionMeta | null;
  isStartingSession: boolean;
  isPlaying: boolean;
  positionMs: number;
  durationMs: number;
  /** Soaking / prayer instrumental under guided voice (applies on next playback). */
  instrumentalBedEnabled: boolean;
  setInstrumentalBedEnabled: (value: boolean) => Promise<void>;
  instrumentalTrackId: InstrumentalTrackId;
  setInstrumentalTrackId: (id: InstrumentalTrackId) => Promise<void>;
  /** 0–1; live-updates active bed when possible. */
  instrumentalBedVolume: number;
  /** During slider drag — updates live bed + UI without writing storage. */
  previewInstrumentalBedVolume: (value: number) => void;
  /** Save volume (e.g. on slide end) and apply live. */
  setInstrumentalBedVolume: (value: number) => Promise<void>;
  startSession: (args: StartGuidedSessionArgs) => Promise<void>;
  toggle: () => Promise<void>;
  /** Replay the last track after natural completion (same args as prior startSession). */
  restart: () => Promise<void>;
  dismiss: () => Promise<void>;
  setPlayNextHandler: (fn: (() => void | Promise<void>) | null) => void;
  playNextTrack: () => void;
};

const GuidedAudioBarContext = createContext<GuidedAudioBarContextValue | null>(null);

const TAB_ROUTE_NAMES = new Set(['schedule', 'runs', 'audio', 'community', 'screen-time', 'index']);

/**
 * Must match `tabBarStyle.height` in app/(tabs)/_layout.tsx.
 * Use this alone for main tabs — the tab bar already spans from the screen bottom (safe area
 * is inside that height). Adding `insets.bottom` again was lifting the mini bar and leaving a gap.
 */
const TAB_BAR_TOTAL = 82;

export function computeGuidedMiniBarBottomPad(
  pathname: string,
  segments: string[],
  insetsBottom: number
): number {
  const segment0 = segments[0] ?? '';
  const pathFirst = pathname.split('/').filter(Boolean)[0] ?? '';
  const onMainTabs =
    segment0 === '(tabs)' ||
    TAB_ROUTE_NAMES.has(segment0) ||
    pathname.includes('(tabs)') ||
    TAB_ROUTE_NAMES.has(pathFirst);

  const isDailyStartRoute =
    pathname.includes('daily-start') || segments.some((s) => s === 'daily-start');

  /** Main tabs and Daily Start: same inset so the bar matches “above the tab bar” placement. */
  if (onMainTabs || isDailyStartRoute) return TAB_BAR_TOTAL;
  return insetsBottom + 10;
}

export function GuidedAudioBarProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const pathname = usePathname();
  const hideMiniBarForRoute = isSettingsScreenPath(pathname);

  const [session, setSession] = useState<Session | null>(null);
  const [pendingMeta, setPendingMeta] = useState<GuidedAudioSessionMeta | null>(null);
  const [idleAtEndMeta, setIdleAtEndMeta] = useState<GuidedAudioSessionMeta | null>(null);
  const [isStartingSession, setIsStartingSession] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [positionMs, setPositionMs] = useState(0);
  const [durationMs, setDurationMs] = useState(0);

  const sessionRef = useRef<Session | null>(null);
  sessionRef.current = session;
  const playNextRef = useRef<(() => void | Promise<void>) | null>(null);
  const activePlaybackHandleRef = useRef<LegacySoundHandle | null>(null);
  const onDidJustFinishRef = useRef<(() => void | Promise<void>) | null>(null);
  /** Last successful start args — used for restart after natural end. */
  const lastStartArgsRef = useRef<StartGuidedSessionArgs | null>(null);
  const bedHandleRef = useRef<InstrumentalBedHandle | null>(null);
  const instrumentalBedEnabledRef = useRef(false);
  const instrumentalBedVolumeRef = useRef(0.3);
  const instrumentalTrackIdRef = useRef<InstrumentalTrackId>(DEFAULT_INSTRUMENTAL_TRACK_ID);

  const [instrumentalBedEnabled, setInstrumentalBedEnabledState] = useState(false);
  const [instrumentalBedVolume, setInstrumentalBedVolumeState] = useState(0.3);
  const [instrumentalTrackId, setInstrumentalTrackIdState] = useState<InstrumentalTrackId>(DEFAULT_INSTRUMENTAL_TRACK_ID);

  useEffect(() => {
    void getInstrumentalBedEnabled().then((v) => {
      instrumentalBedEnabledRef.current = v;
      setInstrumentalBedEnabledState(v);
    });
    void getInstrumentalBedVolume().then((vol) => {
      instrumentalBedVolumeRef.current = vol;
      setInstrumentalBedVolumeState(vol);
    });
    void getInstrumentalTrackId().then((id) => {
      instrumentalTrackIdRef.current = id;
      setInstrumentalTrackIdState(id);
    });
  }, []);

  const setInstrumentalBedEnabled = useCallback(async (value: boolean) => {
    instrumentalBedEnabledRef.current = value;
    setInstrumentalBedEnabledState(value);
    await setInstrumentalBedEnabledPersist(value);
  }, []);

  const previewInstrumentalBedVolume = useCallback((value: number) => {
    const c = Math.min(1, Math.max(0, value));
    instrumentalBedVolumeRef.current = c;
    setInstrumentalBedVolumeState(c);
    bedHandleRef.current?.setInstrumentalVolume(c);
  }, []);

  const setInstrumentalBedVolume = useCallback(async (value: number) => {
    const c = Math.min(1, Math.max(0, value));
    previewInstrumentalBedVolume(value);
    await setInstrumentalBedVolumePersist(c);
  }, [previewInstrumentalBedVolume]);

  const setInstrumentalTrackId = useCallback(async (id: InstrumentalTrackId) => {
    instrumentalTrackIdRef.current = id;
    setInstrumentalTrackIdState(id);
    await setInstrumentalTrackIdPersist(id);
  }, []);

  const unloadHandleOnly = useCallback(async (handle: LegacySoundHandle) => {
    try {
      await handle.pauseAsync();
    } catch {
      /* ignore */
    }
    try {
      await handle.unloadAsync();
    } catch {
      /* ignore */
    }
    if (activePlaybackHandleRef.current === handle) {
      activePlaybackHandleRef.current = null;
    }
  }, []);

  const clearSessionState = useCallback(() => {
    setSession(null);
    setPendingMeta(null);
    setIdleAtEndMeta(null);
    setIsPlaying(false);
    setPositionMs(0);
    setDurationMs(0);
    onDidJustFinishRef.current = null;
    lastStartArgsRef.current = null;
  }, []);

  const dismiss = useCallback(async () => {
    const bed = bedHandleRef.current;
    if (bed) {
      await unloadHandleOnly(bed);
      bedHandleRef.current = null;
    }
    /** Prefer session handle; fall back to ref when state hasn’t committed yet or after a desync. */
    const handle = sessionRef.current?.handle ?? activePlaybackHandleRef.current;
    if (handle) {
      await unloadHandleOnly(handle);
    }
    setPendingMeta(null);
    setIsStartingSession(false);
    clearSessionState();
  }, [clearSessionState, unloadHandleOnly]);

  const prevAuthUserIdRef = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    const prev = prevAuthUserIdRef.current;
    const current = user?.id ?? null;
    if (prev && !current) {
      void dismiss();
    }
    prevAuthUserIdRef.current = current;
  }, [user, dismiss]);

  const applyStatusUpdate = useCallback((s: LegacyPlaybackStatus) => {
    const { playing, positionMs: pos, durationMs: dur } = statusToReport(s);
    setIsPlaying(playing);
    setPositionMs(pos);
    setDurationMs(dur);
  }, []);

  const handlePlaybackStatus = useCallback(
    (status: unknown) => {
      if (typeof status !== 'object' || status === null) return;
      const s = status as LegacyPlaybackStatus;
      if (typeof s.isPlaying !== 'boolean') return;

      const pos = s.positionMillis ?? 0;
      const dur = s.durationMillis ?? 0;

      if (s.didJustFinish) {
        void (async () => {
          const cur = sessionRef.current;
          const userCb = onDidJustFinishRef.current;
          const finishDur = dur > 0 ? dur : pos;
          const finishHandle = cur?.handle;
          const meta: GuidedAudioSessionMeta | null = cur
            ? {
                title: cur.title,
                subtitle: cur.subtitle,
                origin: cur.origin,
                trackId: cur.trackId,
                dateKey: cur.dateKey,
                coverGradient: cur.coverGradient,
              }
            : null;
          if (finishHandle) {
            await unloadHandleOnly(finishHandle);
          }
          const bed = bedHandleRef.current;
          if (bed) {
            await unloadHandleOnly(bed);
            bedHandleRef.current = null;
          }
          setSession(null);
          setPendingMeta(null);
          setIsPlaying(false);
          if (meta) {
            setIdleAtEndMeta(meta);
            const endMs = finishDur > 0 ? finishDur : 0;
            setPositionMs(endMs);
            setDurationMs(endMs);
          }
          if (userCb) {
            try {
              await userCb();
            } catch {
              /* ignore */
            }
          }
        })();
        return;
      }

      if (!shouldSyncPlayingFromStatus(s)) {
        setPositionMs(pos);
        setDurationMs(dur);
        return;
      }

      setIsPlaying(s.isPlaying);
      setPositionMs(pos);
      setDurationMs(dur);
    },
    [unloadHandleOnly]
  );

  const startSession = useCallback(
    async (args: StartGuidedSessionArgs) => {
      setIdleAtEndMeta(null);
      setIsStartingSession(true);
      setPendingMeta(args.meta);
      onDidJustFinishRef.current = args.onDidJustFinish ?? null;

      const prev = sessionRef.current;
      if (prev) {
        await unloadHandleOnly(prev.handle);
        setSession(null);
        setIsPlaying(false);
        setPositionMs(0);
        setDurationMs(0);
      }
      if (bedHandleRef.current) {
        await unloadHandleOnly(bedHandleRef.current);
        bedHandleRef.current = null;
      }

      try {
        const sound = await createGuidedLegacySound(
          args.source,
          { shouldPlay: true, progressUpdateIntervalMillis: 400 },
          handlePlaybackStatus,
          args.lockScreen
        );
        activePlaybackHandleRef.current = sound;
        setSession({ ...args.meta, handle: sound });
        setPendingMeta(null);
        setIsPlaying(true);
        lastStartArgsRef.current = args;

        const initial = (await sound.getStatusAsync()) as LegacyPlaybackStatus;
        const pos = initial.positionMillis ?? 0;
        const dur = initial.durationMillis ?? 0;
        setPositionMs(pos);
        setDurationMs(dur);
        if (shouldSyncPlayingFromStatus(initial)) {
          applyStatusUpdate(initial);
        }

        if (instrumentalBedEnabledRef.current) {
          try {
            const bedId = pickRandomInstrumentalTrackId();
            const bedAsset = resolveInstrumentalAsset(bedId);
            const bed = await createInstrumentalBedPlayer(bedAsset, {
              shouldPlay: true,
              progressUpdateIntervalMillis: 800,
              volume: instrumentalBedVolumeRef.current,
              startPositionSeconds: INSTRUMENTAL_BED_START_SECONDS,
            });
            bedHandleRef.current = bed;
          } catch {
            /* optional bed — ignore failure */
          }
        }
      } catch {
        activePlaybackHandleRef.current = null;
        if (bedHandleRef.current) {
          await unloadHandleOnly(bedHandleRef.current);
          bedHandleRef.current = null;
        }
        setPendingMeta(null);
        onDidJustFinishRef.current = null;
        throw new Error('Guided audio failed to start');
      } finally {
        setIsStartingSession(false);
      }
    },
    [applyStatusUpdate, handlePlaybackStatus, unloadHandleOnly]
  );

  const toggle = useCallback(async () => {
    const s = sessionRef.current;
    if (!s) return;
    const bed = bedHandleRef.current;
    try {
      const after = await toggleLegacyPlayback(s.handle);
      if (after && bed) {
        try {
          if (after.isPlaying) {
            await bed.playAsync();
          } else {
            await bed.pauseAsync();
          }
        } catch {
          /* ignore */
        }
      }
      if (after) {
        applyStatusUpdate(after);
      }
    } catch {
      /* ignore */
    }
  }, [applyStatusUpdate]);

  const restart = useCallback(async () => {
    const args = lastStartArgsRef.current;
    if (!args) return;
    setIdleAtEndMeta(null);
    await startSession(args);
  }, [startSession]);

  const setPlayNextHandler = useCallback((fn: (() => void | Promise<void>) | null) => {
    playNextRef.current = fn;
  }, []);

  const playNextTrack = useCallback(() => {
    void playNextRef.current?.();
  }, []);

  const value = useMemo(
    () => ({
      session,
      pendingMeta,
      idleAtEndMeta,
      isStartingSession,
      isPlaying,
      positionMs,
      durationMs,
      instrumentalBedEnabled,
      setInstrumentalBedEnabled,
      instrumentalTrackId,
      setInstrumentalTrackId,
      instrumentalBedVolume,
      previewInstrumentalBedVolume,
      setInstrumentalBedVolume,
      startSession,
      toggle,
      restart,
      dismiss,
      setPlayNextHandler,
      playNextTrack,
    }),
    [
      session,
      pendingMeta,
      idleAtEndMeta,
      isStartingSession,
      isPlaying,
      positionMs,
      durationMs,
      instrumentalBedEnabled,
      setInstrumentalBedEnabled,
      instrumentalTrackId,
      setInstrumentalTrackId,
      instrumentalBedVolume,
      previewInstrumentalBedVolume,
      setInstrumentalBedVolume,
      startSession,
      toggle,
      restart,
      dismiss,
      setPlayNextHandler,
      playNextTrack,
    ]
  );

  const showMiniChrome = !!(session || pendingMeta || idleAtEndMeta) && !hideMiniBarForRoute;

  return (
    <View style={{ flex: 1 }}>
      <GuidedAudioBarContext.Provider value={value}>
        <View style={{ flex: 1 }}>{children}</View>
        {/*
          In-tree overlay (not full-screen Modal): Modal would sit above the window and block
          touches to the screen (e.g. Daily Start Finish). pointerEvents box-none keeps the rest interactive.
        */}
        {showMiniChrome ? (
          <View pointerEvents="box-none" style={styles.overlayHost}>
            <GuidedAudioMiniBarInner />
          </View>
        ) : null}
      </GuidedAudioBarContext.Provider>
    </View>
  );
}

export function useGuidedAudioBar(): GuidedAudioBarContextValue {
  const ctx = useContext(GuidedAudioBarContext);
  if (!ctx) {
    throw new Error('useGuidedAudioBar must be used within GuidedAudioBarProvider');
  }
  return ctx;
}

export function useGuidedAudioBarOptional(): GuidedAudioBarContextValue | null {
  return useContext(GuidedAudioBarContext);
}

function GuidedAudioMiniBarInner() {
  const ctx = useContext(GuidedAudioBarContext);
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const segments = useSegments() as string[];
  const router = useRouter();
  const { darkGlass } = useAppTheme();

  if (!ctx) return null;

  const { session, pendingMeta, idleAtEndMeta, isStartingSession, isPlaying, positionMs, durationMs, toggle, restart, dismiss } =
    ctx;

  const title = session?.title ?? pendingMeta?.title ?? idleAtEndMeta?.title ?? 'Guided audio';
  const subtitle = session?.subtitle ?? pendingMeta?.subtitle ?? idleAtEndMeta?.subtitle;
  const showNext =
    session?.origin === 'audio' || pendingMeta?.origin === 'audio' || idleAtEndMeta?.origin === 'audio';
  const loading = isStartingSession || (!!pendingMeta && !session);
  const atEnd = !!idleAtEndMeta && !session && !loading;
  const trackForGradient = session?.trackId ?? pendingMeta?.trackId ?? idleAtEndMeta?.trackId;
  const coverColors =
    session?.coverGradient ??
    pendingMeta?.coverGradient ??
    idleAtEndMeta?.coverGradient ??
    getCoverGradientForTrackId(trackForGradient);

  const bottomPad = computeGuidedMiniBarBottomPad(pathname, segments, insets.bottom);

  const progress = durationMs > 0 ? Math.min(1, positionMs / durationMs) : 0;

  const openSource = () => {
    const origin = session ?? idleAtEndMeta;
    if (!origin) return;
    if (origin.origin === 'audio') {
      router.push('/(tabs)/audio');
      return;
    }
    if (origin.dateKey) {
      router.push({ pathname: '/(tabs)/daily-start', params: { date: origin.dateKey } });
      return;
    }
    router.push('/(tabs)/daily-start');
  };

  return (
    <View pointerEvents="box-none" style={[styles.overlayFill, { paddingBottom: bottomPad }]}>
      <View style={[styles.bar, { backgroundColor: 'rgba(18,18,22,0.98)', borderColor: 'rgba(255,255,255,0.08)' }]}>
        <View style={styles.row}>
          <Pressable
            onPress={() => void dismiss()}
            hitSlop={10}
            style={styles.dismissBtn}
            accessibilityRole="button"
            accessibilityLabel="Close mini player and stop audio"
            disabled={loading}
          >
            <Ionicons name="close" size={20} color={darkGlass.textMuted} />
          </Pressable>
          <TouchableOpacity
            style={styles.mainTap}
            onPress={openSource}
            activeOpacity={0.88}
            accessibilityRole="button"
            accessibilityLabel="Open now playing"
            disabled={!session && !idleAtEndMeta}
          >
            <AudioCoverArt colors={coverColors} style={styles.artImage} />
            <View style={styles.meta}>
              <Text style={[styles.titleLine, { color: darkGlass.textPrimary }]} numberOfLines={1}>
                {title}
              </Text>
              <Text style={[styles.subtitleLine, { color: darkGlass.textMuted }]} numberOfLines={1}>
                {subtitle?.trim() ? subtitle : `${APP_NAME} guided audio`}
              </Text>
            </View>
          </TouchableOpacity>
          <View style={styles.controlsRight}>
            {loading ? (
              <View style={styles.roundControl}>
                <ActivityIndicator size="small" color="#FFFFFF" />
              </View>
            ) : atEnd ? (
              <Pressable
                onPress={() => void restart()}
                style={styles.roundControl}
                accessibilityRole="button"
                accessibilityLabel="Play again from the start"
              >
                <Ionicons name="refresh" size={26} color="#FFFFFF" />
              </Pressable>
            ) : (
              <Pressable
                onPress={() => void toggle()}
                style={styles.roundControl}
                accessibilityRole="button"
                accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
              >
                <Ionicons
                  name={isPlaying ? 'pause' : 'play'}
                  size={26}
                  color="#FFFFFF"
                  style={isPlaying ? undefined : { marginLeft: 3 }}
                />
              </Pressable>
            )}
            {showNext ? (
              <Pressable
                onPress={() => ctx.playNextTrack()}
                style={styles.roundControl}
                accessibilityRole="button"
                accessibilityLabel="Next track"
                disabled={loading}
              >
                <Ionicons name="play-skip-forward" size={22} color="#FFFFFF" />
              </Pressable>
            ) : null}
          </View>
        </View>
        <View style={[styles.progressBottom, { backgroundColor: 'rgba(255,255,255,0.12)' }]}>
          <View style={[styles.progressBottomFill, { width: `${progress * 100}%`, backgroundColor: '#FFFFFF' }]} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlayHost: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
    zIndex: 100000,
    elevation: 100,
    pointerEvents: 'box-none',
  },
  overlayFill: {
    flex: 1,
    width: '100%',
    justifyContent: 'flex-end',
    pointerEvents: 'box-none',
  },
  bar: {
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    borderLeftWidth: 0,
    borderRightWidth: 0,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: 0,
    overflow: 'hidden',
    width: '100%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingLeft: 12,
    paddingRight: 12,
    gap: 6,
  },
  mainTap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 0 },
  artImage: {
    width: 48,
    height: 48,
    borderRadius: 6,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  meta: { flex: 1, minWidth: 0, justifyContent: 'center' },
  titleLine: { fontSize: 15, fontWeight: '700', letterSpacing: -0.2 },
  subtitleLine: { fontSize: 12, fontWeight: '500', marginTop: 2 },
  controlsRight: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  roundControl: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dismissBtn: {
    width: 32,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressBottom: { height: 3, width: '100%' },
  progressBottomFill: { height: '100%' },
});
