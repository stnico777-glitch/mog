import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  useWindowDimensions,
  Pressable,
  Alert,
  ActivityIndicator,
  Modal,
  Switch,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useAppTheme } from '../../theme';
import { APP_NAME } from '../../config/env';
import {
  AUDIO_CATALOG,
  AUDIO_SECTIONS,
  resolveSectionTracks,
  resolveAudioPlaybackSource,
  type AudioCatalogItem,
} from '../../services/audioCatalog';
import { isGuidedAudioNativeAvailable } from '../../services/guidedAudioPlayback';
import { useGuidedAudioBarOptional } from '../../contexts/GuidedAudioBarContext';
import { AudioCoverArt } from './AudioCoverArt';

const CATEGORY_FILTERS: { id: 'all' | string; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'Morning', label: 'Morning' },
  { id: 'Calm', label: 'Calm' },
  { id: 'Focus', label: 'Focus' },
  { id: 'Sleep', label: 'Sleep' },
];

const HERO_GRADIENT = ['rgba(120, 171, 207, 0.22)', 'rgba(255,255,255,0.08)', 'rgba(42, 54, 72, 0.38)'] as const;

function formatMs(ms: number): string {
  if (!ms || ms < 0) return '0:00';
  const totalSec = Math.floor(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export default function AudioTab() {
  const navigation = useNavigation();
  const { darkGlass } = useAppTheme();
  const { width: windowWidth } = useWindowDimensions();
  const tileWidth = Math.min(172, Math.round(windowWidth * 0.44));

  const styles = useMemo(() => buildStyles(), []);

  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [detailTrack, setDetailTrack] = useState<AudioCatalogItem | null>(null);

  const activeTrackIdRef = useRef<string | null>(null);
  const [activeTrackId, setActiveTrackId] = useState<string | null>(null);
  const [loadingTrackId, setLoadingTrackId] = useState<string | null>(null);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerTitle: 'Audio',
      headerLeft: undefined,
    });
  }, [navigation]);

  const filtered = useMemo(() => {
    return AUDIO_CATALOG.filter((t) => (categoryFilter === 'all' ? true : t.category === categoryFilter));
  }, [categoryFilter]);

  useEffect(() => {
    if (!expandedId) return;
    if (!filtered.some((t) => t.id === expandedId)) setExpandedId(null);
  }, [expandedId, filtered]);

  const listTitle = useMemo(() => {
    if (categoryFilter === 'all') return '';
    return categoryFilter;
  }, [categoryFilter]);

  const guidedAudioReady = useMemo(() => isGuidedAudioNativeAvailable(), []);
  const guidedBar = useGuidedAudioBarOptional();
  const guidedBarRef = useRef(guidedBar);
  guidedBarRef.current = guidedBar;

  useEffect(() => {
    activeTrackIdRef.current = activeTrackId;
  }, [activeTrackId]);

  useEffect(() => {
    return () => {
      void guidedBarRef.current?.dismiss();
    };
  }, []);

  /** Session taken over (e.g. Start flow), dismissed from mini bar, or cleared — keep tile state in sync. */
  useEffect(() => {
    if (loadingTrackId) return;
    if (!guidedBar) return;
    const sess = guidedBar.session;
    const idle = guidedBar.idleAtEndMeta;
    if (sess?.origin === 'audio') return;
    if (idle?.origin === 'audio' && idle.trackId && activeTrackId === idle.trackId) return;
    if (activeTrackId) {
      setActiveTrackId(null);
    }
  }, [guidedBar, guidedBar?.session, guidedBar?.idleAtEndMeta, activeTrackId, loadingTrackId]);

  const togglePlay = async (track: AudioCatalogItem) => {
    if (loadingTrackId) return;
    if (!guidedBar) return;
    if (!guidedAudioReady) {
      Alert.alert(
        'Audio not available in this build',
        'This binary does not include the guided-audio module. Run npx expo run:ios (or expo run:android) after syncing native dependencies.'
      );
      return;
    }

    if (
      activeTrackId === track.id &&
      guidedBar.idleAtEndMeta?.origin === 'audio' &&
      guidedBar.idleAtEndMeta.trackId === track.id
    ) {
      await guidedBar.restart();
      return;
    }

    if (
      activeTrackId === track.id &&
      guidedBar.session?.origin === 'audio' &&
      guidedBar.session.trackId === track.id
    ) {
      await guidedBar.toggle();
      return;
    }

    setLoadingTrackId(track.id);
    try {
      await guidedBar.startSession({
        meta: {
          title: track.title,
          subtitle: `${track.category} · ${APP_NAME}`,
          trackId: track.id,
          origin: 'audio',
          coverGradient: [...track.coverGradient],
        },
        source: resolveAudioPlaybackSource(track),
        lockScreen: { title: track.title },
      });
      setActiveTrackId(track.id);
    } catch {
      Alert.alert('Playback', 'Could not load this track. Check your connection and try again.');
      setActiveTrackId(null);
    } finally {
      setLoadingTrackId(null);
    }
  };

  const togglePlayRef = useRef(togglePlay);
  togglePlayRef.current = togglePlay;

  // Keep play-next wired whenever this screen is mounted — not only while the Audio tab is focused.
  // useFocusEffect cleared the handler on blur, so the mini player "Next" did nothing on other tabs.
  useEffect(() => {
    if (!guidedBar?.setPlayNextHandler) return undefined;
    guidedBar.setPlayNextHandler(async () => {
      const bar = guidedBarRef.current;
      const id =
        activeTrackIdRef.current ??
        (bar?.session?.origin === 'audio' ? bar.session.trackId : null) ??
        (bar?.idleAtEndMeta?.origin === 'audio' ? bar.idleAtEndMeta.trackId : null);
      if (!id) return;
      const idx = AUDIO_CATALOG.findIndex((t) => t.id === id);
      if (idx < 0) return;
      const next = AUDIO_CATALOG[(idx + 1) % AUDIO_CATALOG.length];
      await togglePlayRef.current(next);
    });
    return () => guidedBar.setPlayNextHandler(null);
  }, [guidedBar]);

  const trackShowsPlaying = useCallback(
    (itemId: string) => {
      return (
        guidedBar?.session?.origin === 'audio' &&
        guidedBar.session.trackId === itemId &&
        guidedBar.isPlaying
      );
    },
    [guidedBar]
  );

  const trackIdleAtEnd = useCallback(
    (itemId: string) =>
      guidedBar?.idleAtEndMeta?.origin === 'audio' && guidedBar.idleAtEndMeta.trackId === itemId,
    [guidedBar]
  );

  const scrollBottomPad =
    guidedBar?.session?.origin === 'audio' || guidedBar?.idleAtEndMeta?.origin === 'audio' ? 108 : 88;

  const renderHorizontalTile = (item: AudioCatalogItem) => {
    const isActive = activeTrackId === item.id;
    const busy = loadingTrackId === item.id;
    const showPause = trackShowsPlaying(item.id);
    const idleEnded = isActive && trackIdleAtEnd(item.id);
    return (
      <View key={item.id} style={[styles.tileCard, { width: tileWidth, borderColor: darkGlass.border, backgroundColor: darkGlass.cardSurface }]}>
        <TouchableOpacity
          style={[styles.tileArtWrap, { opacity: guidedAudioReady ? 1 : 0.5 }]}
          activeOpacity={0.92}
          onPress={() => togglePlay(item)}
          disabled={busy || !guidedAudioReady}
          accessibilityRole="button"
          accessibilityLabel={`Play ${item.title}`}
        >
          <AudioCoverArt colors={item.coverGradient} style={styles.tileArtFill} />
          <LinearGradient colors={['transparent', 'rgba(32, 42, 58, 0.9)']} style={styles.tileArtGradient} pointerEvents="none" />
          <View style={styles.tileDurationPill}>
            <Text style={[styles.tileDurationText, { color: darkGlass.textPrimary }]}>{item.durationLabel}</Text>
          </View>
          <View style={[styles.tilePlayFab, { backgroundColor: darkGlass.screenAccent }]}>
            {busy ? (
              <ActivityIndicator size="small" color={darkGlass.textPrimary} />
            ) : (
              <Ionicons
                name={isActive && showPause ? 'pause' : idleEnded ? 'refresh' : 'play'}
                size={20}
                color={darkGlass.textPrimary}
              />
            )}
          </View>
        </TouchableOpacity>
        <View style={styles.tileBody}>
          <Text style={[styles.tileCategory, { color: darkGlass.screenAccentLight }]} numberOfLines={1}>
            {item.category}
          </Text>
          <Text style={[styles.tileTitle, { color: darkGlass.textPrimary }]} numberOfLines={2}>
            {item.title}
          </Text>
          <View style={styles.tileActions}>
            <TouchableOpacity onPress={() => setDetailTrack(item)} hitSlop={8} accessibilityLabel="About this track">
              <Ionicons name="information-circle-outline" size={22} color={darkGlass.textMuted} />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  const renderVerticalRowCard = (item: AudioCatalogItem) => {
    const isExpanded = expandedId === item.id;
    const isActive = activeTrackId === item.id;
    const busy = loadingTrackId === item.id;
    const showPause = trackShowsPlaying(item.id);
    const idleEndedHere = isActive && trackIdleAtEnd(item.id);
    const posMs =
      isActive && guidedBar?.session?.origin === 'audio' && guidedBar.session.trackId === item.id
        ? guidedBar.positionMs
        : idleEndedHere && guidedBar
          ? guidedBar.durationMs
          : 0;
    const durMs =
      isActive && guidedBar?.session?.origin === 'audio' && guidedBar.session.trackId === item.id
        ? guidedBar.durationMs
        : idleEndedHere && guidedBar
          ? guidedBar.durationMs
          : 0;
    const rowProgress = durMs > 0 ? Math.min(1, posMs / durMs) : 0;
    return (
      <View
        key={item.id}
        style={[
          styles.rowCard,
          {
            backgroundColor: darkGlass.cardSurface,
            borderColor: darkGlass.border,
          },
        ]}
      >
        <View style={styles.rowCardInner}>
          <View style={[styles.rowArtWrap, { backgroundColor: darkGlass.cardSurfaceStrong }]}>
            <AudioCoverArt colors={item.coverGradient} style={styles.rowArtFill} />
          </View>
          <View style={styles.rowCardBody}>
            <View style={styles.rowTop}>
              <TouchableOpacity
                style={styles.rowTap}
                onPress={() => setExpandedId((prev) => (prev === item.id ? null : item.id))}
                activeOpacity={0.9}
              >
                <View style={styles.rowHeaderBlock}>
                  <View style={styles.rowLeft}>
                    <Text style={[styles.rowCategory, { color: darkGlass.textMuted }]} numberOfLines={1}>
                      {item.category}
                    </Text>
                    <Text style={[styles.rowTitle, { color: darkGlass.textPrimary }]}>{item.title}</Text>
                  </View>
                  <View style={[styles.rowBadge, { backgroundColor: 'rgba(120, 171, 207, 0.22)' }]}>
                    <Text style={[styles.rowBadgeText, { color: darkGlass.screenAccentLight }]}>{item.durationLabel}</Text>
                  </View>
                </View>
                <Text style={[styles.rowHint, { color: darkGlass.textMuted }]}>{isExpanded ? 'Tap to collapse' : 'Tap for details'}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => togglePlay(item)}
                disabled={busy || !guidedAudioReady}
                style={[
                  styles.rowPlayBtn,
                  {
                    borderColor: darkGlass.border,
                    backgroundColor:
                      isActive && showPause
                        ? darkGlass.screenAccent
                        : isActive && idleEndedHere
                          ? darkGlass.screenAccent
                          : darkGlass.cardSurfaceStrong,
                    opacity: guidedAudioReady ? 1 : 0.45,
                  },
                ]}
                accessibilityLabel={
                  isActive && showPause ? 'Pause' : isActive && idleEndedHere ? 'Play again' : 'Play'
                }
              >
                {busy ? (
                  <ActivityIndicator size="small" color={darkGlass.textPrimary} />
                ) : (
                  <Ionicons
                    name={isActive && showPause ? 'pause' : idleEndedHere ? 'refresh' : 'play'}
                    size={22}
                    color={darkGlass.textPrimary}
                  />
                )}
              </TouchableOpacity>
            </View>
            {isExpanded ? (
              <View style={[styles.rowExpanded, { borderTopColor: darkGlass.border }]}>
                <Text style={[styles.rowDescription, { color: darkGlass.textPrimary }]}>{item.description}</Text>
                {isActive ? (
                  <View style={styles.progressBlock}>
                    <View style={[styles.progressTrack, { backgroundColor: 'rgba(255,255,255,0.12)' }]}>
                      <View style={[styles.progressFill, { width: `${rowProgress * 100}%`, backgroundColor: darkGlass.screenAccent }]} />
                    </View>
                    <Text style={[styles.timeRow, { color: darkGlass.textMuted }]}>
                      {formatMs(posMs)} / {durMs > 0 ? formatMs(durMs) : item.durationLabel}
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.scene}>
      <View style={styles.root}>
        <ScrollView
          style={styles.mainScroll}
          contentContainerStyle={[styles.mainScrollContent, { paddingTop: 8, paddingBottom: scrollBottomPad }]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.mainColumn}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterChipsRow}
              style={styles.filterChipsScroll}
            >
              {CATEGORY_FILTERS.map((c) => {
                const selected = categoryFilter === c.id;
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => setCategoryFilter(c.id)}
                    style={[
                      styles.filterChip,
                      {
                        borderColor: darkGlass.border,
                        backgroundColor: selected ? 'rgba(120, 171, 207, 0.22)' : darkGlass.cardSurface,
                      },
                    ]}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        { color: selected ? darkGlass.screenAccentLight : darkGlass.textMuted },
                      ]}
                    >
                      {c.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            {!guidedAudioReady ? (
              <View style={[styles.avMissingBanner, { borderColor: 'rgba(255, 193, 7, 0.45)', backgroundColor: 'rgba(255, 193, 7, 0.1)' }]}>
                <Ionicons name="warning-outline" size={20} color="#FFC107" />
                <Text style={[styles.avMissingText, { color: darkGlass.textPrimary }]}>
                  Playback needs the expo-audio native module (included in Expo Go SDK 55). If you use a custom build, run
                  npx expo run:ios after syncing dependencies.
                </Text>
              </View>
            ) : null}
            {categoryFilter === 'all' ? (
                <>
                  <View style={[styles.hero, { borderColor: darkGlass.border }]}>
                    <LinearGradient colors={[...HERO_GRADIENT]} locations={[0, 0.45, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
                    <Text style={[styles.heroKicker, { color: darkGlass.screenAccentLight }]}>Guided audio</Text>
                    <Text style={[styles.heroTitle, { color: darkGlass.textPrimary }]}>Listen in</Text>
                    <Text style={[styles.heroSub, { color: darkGlass.textMuted }]}>
                      Short sessions for faith, focus, and rest — swipe each row to explore.
                    </Text>
                    {guidedBar ? (
                      <View style={[styles.heroInstrumentalRow, { borderTopColor: darkGlass.border }]}>
                        <View style={styles.heroInstrumentalText}>
                          <Text style={[styles.heroToggleLabel, { color: darkGlass.textPrimary }]}>Instrumental</Text>
                          <Text style={[styles.heroToggleHint, { color: darkGlass.textMuted }]} numberOfLines={3}>
                            Soft loop under the guided voice. A random instrumental is chosen each time you play.
                          </Text>
                        </View>
                        <Switch
                          value={guidedBar.instrumentalBedEnabled}
                          onValueChange={(v) => void guidedBar.setInstrumentalBedEnabled(v)}
                          trackColor={{ false: 'rgba(255,255,255,0.18)', true: darkGlass.screenAccent }}
                          thumbColor="#f4f4f5"
                          ios_backgroundColor="rgba(255,255,255,0.18)"
                        />
                      </View>
                    ) : null}
                  </View>

                  {AUDIO_SECTIONS.map((section) => {
                    const tracks = resolveSectionTracks(section);
                    if (tracks.length === 0) return null;
                    return (
                      <View key={section.id} style={styles.sectionBlock}>
                        <View style={styles.sectionHeader}>
                          <Text style={[styles.sectionTitle, { color: darkGlass.textPrimary }]}>{section.title}</Text>
                          {section.subtitle ? (
                            <Text style={[styles.sectionSubtitle, { color: darkGlass.textMuted }]}>{section.subtitle}</Text>
                          ) : null}
                        </View>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hScrollContent}>
                          {tracks.map((t) => renderHorizontalTile(t))}
                        </ScrollView>
                      </View>
                    );
                  })}
                </>
              ) : (
                <>
                  <View style={styles.toolbar}>
                    {listTitle ? <Text style={[styles.toolbarTitle, { color: darkGlass.textMuted }]}>{listTitle}</Text> : null}
                  </View>
                  <View style={styles.listPad}>{filtered.map((item) => renderVerticalRowCard(item))}</View>
                </>
              )}
          </View>
        </ScrollView>
      </View>

      <Modal visible={detailTrack != null} animationType="fade" transparent statusBarTranslucent>
        <Pressable style={styles.detailOverlay} onPress={() => setDetailTrack(null)}>
          <Pressable style={[styles.detailCard, { backgroundColor: darkGlass.cardSurfaceStrong, borderColor: darkGlass.border }]} onPress={(e) => e.stopPropagation()}>
            {detailTrack ? (
              <>
                <View style={styles.detailHeader}>
                  <Text style={[styles.detailTitle, { color: darkGlass.textPrimary }]}>{detailTrack.title}</Text>
                  <TouchableOpacity onPress={() => setDetailTrack(null)} hitSlop={12}>
                    <Ionicons name="close" size={24} color={darkGlass.textMuted} />
                  </TouchableOpacity>
                </View>
                <Text style={[styles.detailMeta, { color: darkGlass.screenAccentLight }]}>{detailTrack.category}</Text>
                <Text style={[styles.detailBody, { color: darkGlass.textPrimary }]}>{detailTrack.description}</Text>
                <TouchableOpacity
                  style={[styles.detailPlayBtn, { backgroundColor: darkGlass.screenAccent }]}
                  onPress={() => {
                    const t = detailTrack;
                    setDetailTrack(null);
                    if (t) void togglePlay(t);
                  }}
                >
                  <Ionicons name="play" size={20} color={darkGlass.textPrimary} />
                  <Text style={[styles.detailPlayLabel, { color: darkGlass.textPrimary }]}>Play</Text>
                </TouchableOpacity>
              </>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function buildStyles() {
  return StyleSheet.create({
    scene: { flex: 1, overflow: 'hidden' },
    root: { flex: 1 },
    mainScroll: { flex: 1 },
    mainScrollContent: {},
    mainColumn: { flex: 1, minWidth: 0 },
    avMissingBanner: {
      flexDirection: 'row',
      gap: 10,
      alignItems: 'flex-start',
      marginHorizontal: 16,
      marginBottom: 12,
      padding: 12,
      borderRadius: 14,
      borderWidth: 1,
    },
    avMissingText: { flex: 1, fontSize: 13, lineHeight: 18, fontWeight: '600' },
    hero: {
      marginHorizontal: 16,
      marginBottom: 8,
      paddingHorizontal: 20,
      paddingVertical: 22,
      borderRadius: 20,
      borderWidth: 1,
      overflow: 'hidden',
    },
    heroKicker: { fontSize: 12, fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase', marginBottom: 8 },
    heroTitle: { fontSize: 26, fontWeight: '700', letterSpacing: -0.5, marginBottom: 8 },
    heroSub: { fontSize: 15, lineHeight: 22 },
    heroInstrumentalRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      marginTop: 16,
      paddingTop: 14,
      borderTopWidth: StyleSheet.hairlineWidth,
    },
    heroInstrumentalText: { flex: 1, minWidth: 0 },
    heroToggleLabel: { fontSize: 15, fontWeight: '700', marginBottom: 2 },
    heroToggleHint: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
    sectionBlock: { marginBottom: 8 },
    sectionHeader: { paddingHorizontal: 16, marginTop: 18, marginBottom: 12 },
    sectionTitle: { fontSize: 20, fontWeight: '700', letterSpacing: -0.3 },
    sectionSubtitle: { fontSize: 14, marginTop: 4, lineHeight: 20 },
    hScrollContent: { paddingLeft: 16, paddingRight: 8, paddingBottom: 8 },
    tileCard: {
      marginRight: 12,
      borderRadius: 18,
      borderWidth: 1,
      overflow: 'hidden',
    },
    tileArtWrap: {
      width: '100%',
      aspectRatio: 1,
      backgroundColor: '#111',
    },
    tileArtFill: { ...StyleSheet.absoluteFillObject },
    tileArtGradient: { ...StyleSheet.absoluteFillObject },
    tileDurationPill: {
      position: 'absolute',
      top: 10,
      left: 10,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
      backgroundColor: 'rgba(0,0,0,0.55)',
    },
    tileDurationText: { fontSize: 11, fontWeight: '700' },
    tilePlayFab: {
      position: 'absolute',
      bottom: 10,
      right: 10,
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tileBody: { paddingHorizontal: 12, paddingTop: 10, paddingBottom: 12 },
    tileCategory: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 4 },
    tileTitle: { fontSize: 15, fontWeight: '600', lineHeight: 20, minHeight: 40 },
    tileActions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 6 },
    rowCard: {
      marginBottom: 10,
      borderRadius: 16,
      borderWidth: 1,
      overflow: 'hidden',
    },
    rowCardInner: { flexDirection: 'row', alignItems: 'flex-start', padding: 12, gap: 12 },
    rowArtWrap: {
      width: 72,
      height: 72,
      borderRadius: 14,
      overflow: 'hidden',
    },
    rowArtFill: { ...StyleSheet.absoluteFillObject },
    rowCardBody: { flex: 1, minWidth: 0 },
    rowTop: { flexDirection: 'row', alignItems: 'flex-start' },
    rowTap: { flex: 1, minWidth: 0 },
    rowHeaderBlock: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginBottom: 4 },
    rowLeft: { flex: 1, minWidth: 0 },
    rowCategory: { fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 2 },
    rowTitle: { fontSize: 17, fontWeight: '600' },
    rowBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, alignSelf: 'flex-start', marginTop: 2 },
    rowBadgeText: { fontSize: 11, fontWeight: '700' },
    rowHint: { fontSize: 11, marginTop: 2 },
    rowPlayBtn: {
      width: 44,
      height: 44,
      borderRadius: 22,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 2,
    },
    rowExpanded: { marginTop: 10, paddingTop: 12, borderTopWidth: 1, gap: 10 },
    rowDescription: { fontSize: 15, lineHeight: 22 },
    detailOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.72)',
      justifyContent: 'center',
      padding: 24,
    },
    detailCard: {
      borderRadius: 20,
      borderWidth: 1,
      padding: 20,
    },
    detailHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 8 },
    detailTitle: { flex: 1, fontSize: 20, fontWeight: '700' },
    detailMeta: { fontSize: 13, fontWeight: '600', marginBottom: 12 },
    detailBody: { fontSize: 16, lineHeight: 24, marginBottom: 16 },
    detailPlayBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      minHeight: 48,
      borderRadius: 14,
    },
    detailPlayLabel: { fontSize: 16, fontWeight: '600' },
    filterChipsScroll: { flexGrow: 0, marginBottom: 12 },
    filterChipsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 16,
      paddingBottom: 4,
    },
    filterChip: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 999,
      borderWidth: 1,
    },
    filterChipText: { fontSize: 13, fontWeight: '700' },
    toolbar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginHorizontal: 16,
      marginBottom: 8,
    },
    toolbarTitle: { fontSize: 20, fontWeight: '600', flex: 1 },
    listPad: { paddingHorizontal: 16, gap: 10, paddingBottom: 16 },
    progressBlock: { gap: 6 },
    progressTrack: { height: 4, borderRadius: 2, overflow: 'hidden' },
    progressFill: { height: '100%', borderRadius: 2 },
    timeRow: { fontSize: 12, fontWeight: '600' },
  });
}
