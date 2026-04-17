import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  Platform,
  useWindowDimensions,
  KeyboardAvoidingView,
  Pressable,
} from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { useNavigation } from '@react-navigation/native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../contexts/AuthContext';
import { useAppTheme } from '../../theme';
import { getRecentWorkouts, getAchievements, saveWorkout, type Workout } from '../../services/workoutService';
import { buildStreakSummary, getRecentDailyProgress, type StreakSummary } from '../../services/engagementService';
import { GlassTextInput } from '../forms/GlassTextInput';
import { coordinateForWorkout, MAP_DEFAULT_CENTER, regionFromCoordinates } from '../../utils/runsMapGeometry';

const RUN_TYPES = ['run', 'interval', 'tempo', 'long', 'cross_training'] as const;

export default function RunsMapTab() {
  const navigation = useNavigation();
  const { user, isGuest } = useAuth();
  const { darkGlass } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { height: winH } = useWindowDimensions();
  const mapHeight = Math.round(Math.min(winH * 0.42, 340));

  const mapRef = useRef<MapView | null>(null);
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [achievements, setAchievements] = useState<Awaited<ReturnType<typeof getAchievements>>>([]);
  const [streaks, setStreaks] = useState<StreakSummary>({ overall: 0, journal: 0, workout: 0 });
  const [showLogModal, setShowLogModal] = useState(false);
  const [title, setTitle] = useState('');
  const [duration, setDuration] = useState('');
  const [type, setType] = useState<string>('run');
  const [saving, setSaving] = useState(false);

  const styles = useMemo(() => buildStyles(), []);

  const coords = useMemo(() => {
    return workouts.map((w, i) => coordinateForWorkout(w.id, i));
  }, [workouts]);

  const polylineCoords = useMemo(() => {
    const sorted = [...workouts].sort((a, b) => a.workout_date.localeCompare(b.workout_date));
    return sorted.map((w, i) => {
      const idx = workouts.findIndex((x) => x.id === w.id);
      return coordinateForWorkout(w.id, idx >= 0 ? idx : i);
    });
  }, [workouts]);

  const initialRegion = useMemo(() => regionFromCoordinates(coords.length ? coords : [{ ...MAP_DEFAULT_CENTER }]), [coords]);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerTitle: 'Runs',
      headerTransparent: false,
    });
  }, [navigation]);

  const loadInsights = useCallback(async (uid: string) => {
    const recent = await getRecentDailyProgress(uid, 21);
    setStreaks(buildStreakSummary(recent));
  }, []);

  useEffect(() => {
    if (!user?.id || isGuest) return;
    getRecentWorkouts(user.id).then(setWorkouts);
    getAchievements(user.id).then(setAchievements);
    loadInsights(user.id);
  }, [user?.id, isGuest, loadInsights]);

  useEffect(() => {
    if (Platform.OS === 'web' || !mapRef.current || coords.length < 1) return;
    const t = setTimeout(() => {
      mapRef.current?.fitToCoordinates(coords, {
        edgePadding: { top: 48, right: 36, bottom: 36, left: 36 },
        animated: true,
      });
    }, 400);
    return () => clearTimeout(t);
  }, [coords]);

  const weekStats = useMemo(() => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 7);
    const iso = cutoff.toISOString().slice(0, 10);
    const week = workouts.filter((w) => w.workout_date >= iso);
    const minutes = week.reduce((s, w) => s + (w.duration ?? 0), 0);
    return { count: week.length, minutes };
  }, [workouts]);

  const onLog = async () => {
    if (!user?.id || isGuest) return;
    const workout_date = new Date().toISOString().slice(0, 10);
    setSaving(true);
    const saved = await saveWorkout(user.id, {
      workout_date,
      title: title.trim() || undefined,
      duration: duration ? parseInt(duration, 10) : undefined,
      type,
    });
    if (saved) {
      setWorkouts((prev) => [saved, ...prev]);
      setTitle('');
      setDuration('');
      setShowLogModal(false);
      if (user.id) await loadInsights(user.id);
    }
    setSaving(false);
  };

  const showMap = Platform.OS !== 'web';

  return (
    <View style={styles.root}>
      {showMap ? (
        <MapView
          ref={mapRef}
          style={[styles.map, { height: mapHeight }]}
          initialRegion={initialRegion}
          userInterfaceStyle="dark"
          showsCompass={false}
          toolbarEnabled={false}
          pitchEnabled={false}
        >
          {workouts.map((w, i) => (
            <Marker
              key={w.id}
              coordinate={coordinateForWorkout(w.id, i)}
              title={w.title || w.type || 'Run'}
              description={w.duration ? `${w.duration} min` : w.workout_date}
            />
          ))}
          {polylineCoords.length > 1 ? (
            <Polyline
              coordinates={polylineCoords}
              strokeColor={darkGlass.screenAccent}
              strokeWidth={3}
            />
          ) : null}
        </MapView>
      ) : (
        <View style={[styles.map, styles.mapWebFallback, { height: mapHeight }]}>
          <LinearGradient
            colors={['rgba(25,35,48,0.95)', 'rgba(5,5,7,0.98)']}
            style={StyleSheet.absoluteFill}
          />
          <MaterialCommunityIcons name="map-outline" size={48} color={darkGlass.textMuted} />
          <Text style={[styles.mapWebText, { color: darkGlass.textMuted }]}>Map on iOS & Android</Text>
        </View>
      )}

      <LinearGradient
        colors={['transparent', 'rgba(5,5,7,0.92)']}
        style={[styles.mapFade, { height: mapHeight }]}
        pointerEvents="none"
      />

      <View style={[styles.sheet, { borderColor: darkGlass.border, backgroundColor: darkGlass.screenBackground }]}>
        <View style={[styles.sheetHandle, { backgroundColor: darkGlass.border }]} />
        <ScrollView
          style={styles.sheetScroll}
          contentContainerStyle={[styles.sheetContent, { paddingBottom: insets.bottom + 88 }]}
          showsVerticalScrollIndicator={false}
        >
          <Text style={[styles.sheetKicker, { color: darkGlass.screenAccentLight }]}>ACTIVITY</Text>
          <View style={styles.statsRow}>
            <View style={[styles.statCell, { borderColor: darkGlass.border, backgroundColor: darkGlass.cardSurface }]}>
              <Text style={[styles.statValue, { color: darkGlass.textPrimary }]}>{weekStats.count}</Text>
              <Text style={[styles.statLabel, { color: darkGlass.textMuted }]}>Runs (7d)</Text>
            </View>
            <View style={[styles.statCell, { borderColor: darkGlass.border, backgroundColor: darkGlass.cardSurface }]}>
              <Text style={[styles.statValue, { color: darkGlass.textPrimary }]}>{weekStats.minutes}</Text>
              <Text style={[styles.statLabel, { color: darkGlass.textMuted }]}>Minutes</Text>
            </View>
            <View style={[styles.statCell, { borderColor: darkGlass.border, backgroundColor: darkGlass.cardSurface }]}>
              <Text style={[styles.statValue, { color: darkGlass.textPrimary }]}>{streaks.workout}</Text>
              <Text style={[styles.statLabel, { color: darkGlass.textMuted }]}>Run streak</Text>
            </View>
          </View>

          <Text style={[styles.sectionLabel, { color: darkGlass.textMuted }]}>RECENT RUNS</Text>
          {!user || isGuest ? (
            <Text style={[styles.guestHint, { color: darkGlass.textMuted }]}>Sign in to log runs and see them on the map.</Text>
          ) : workouts.length === 0 ? (
            <Text style={[styles.guestHint, { color: darkGlass.textMuted }]}>No runs yet — tap + to log your first.</Text>
          ) : (
            workouts.map((w) => (
              <View key={w.id} style={[styles.runRow, { borderColor: darkGlass.border, backgroundColor: darkGlass.cardSurface }]}>
                <View style={[styles.runIcon, { backgroundColor: 'rgba(120, 171, 207, 0.2)' }]}>
                  <MaterialCommunityIcons name="run-fast" size={22} color={darkGlass.screenAccentLight} />
                </View>
                <View style={styles.runRowBody}>
                  <Text style={[styles.runTitle, { color: darkGlass.textPrimary }]}>{w.title || w.type || 'Run'}</Text>
                  <Text style={[styles.runMeta, { color: darkGlass.textMuted }]}>
                    {w.workout_date}
                    {w.duration != null ? ` · ${w.duration} min` : ''}
                  </Text>
                </View>
              </View>
            ))
          )}

          <Text style={[styles.sectionLabel, { color: darkGlass.textMuted, marginTop: 20 }]}>ACHIEVEMENTS</Text>
          {achievements.length === 0 ? (
            <Text style={[styles.guestHint, { color: darkGlass.textMuted }]}>Keep logging — achievements unlock here.</Text>
          ) : (
            achievements.slice(0, 6).map((a) => (
              <View key={a.id} style={[styles.runRow, { borderColor: darkGlass.border, backgroundColor: darkGlass.cardSurface }]}>
                <View style={[styles.runIcon, { backgroundColor: 'rgba(201, 162, 39, 0.15)' }]}>
                  <Ionicons name="trophy-outline" size={20} color="#C9A227" />
                </View>
                <View style={styles.runRowBody}>
                  <Text style={[styles.runTitle, { color: darkGlass.textPrimary }]}>{a.title}</Text>
                  {a.description ? <Text style={[styles.runMeta, { color: darkGlass.textMuted }]}>{a.description}</Text> : null}
                </View>
              </View>
            ))
          )}
        </ScrollView>
      </View>

      {user && !isGuest ? (
        <TouchableOpacity
          style={[styles.fab, { backgroundColor: darkGlass.screenAccent }]}
          onPress={() => setShowLogModal(true)}
          activeOpacity={0.9}
          accessibilityLabel="Log run"
        >
          <Ionicons name="add" size={28} color={darkGlass.textPrimary} />
        </TouchableOpacity>
      ) : null}

      <Modal visible={showLogModal} animationType="slide" transparent>
        <KeyboardAvoidingView style={styles.modalRoot} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Pressable style={styles.modalScrim} onPress={() => !saving && setShowLogModal(false)} />
          <View style={[styles.modalCard, { backgroundColor: darkGlass.cardSurfaceStrong, borderColor: darkGlass.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: darkGlass.textPrimary }]}>Log run</Text>
              <TouchableOpacity onPress={() => !saving && setShowLogModal(false)} hitSlop={12}>
                <Ionicons name="close" size={24} color={darkGlass.textMuted} />
              </TouchableOpacity>
            </View>
            <GlassTextInput label="Title" value={title} onChangeText={setTitle} placeholder="e.g. Morning 5K" style={styles.modalInput} />
            <GlassTextInput
              label="Duration (min)"
              value={duration}
              onChangeText={setDuration}
              keyboardType="numeric"
              style={styles.modalInput}
            />
            <View style={styles.typeRow}>
              {RUN_TYPES.map((t) => (
                <TouchableOpacity
                  key={t}
                  onPress={() => setType(t)}
                  style={[
                    styles.typeChip,
                    { borderColor: darkGlass.border, backgroundColor: type === t ? 'rgba(120, 171, 207, 0.25)' : darkGlass.screenBackground },
                  ]}
                >
                  <Text style={[styles.typeChipText, { color: type === t ? darkGlass.screenAccentLight : darkGlass.textMuted }]}>
                    {t.replace('_', ' ')}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity
              style={[styles.saveBtn, { backgroundColor: darkGlass.screenAccent }, saving && { opacity: 0.6 }]}
              onPress={onLog}
              disabled={saving}
            >
              <Text style={[styles.saveBtnText, { color: darkGlass.textPrimary }]}>{saving ? 'Saving…' : 'Save run'}</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

function buildStyles() {
  return StyleSheet.create({
    root: { flex: 1 },
    map: { width: '100%' },
    mapWebFallback: { alignItems: 'center', justifyContent: 'center' },
    mapWebText: { marginTop: 12, fontSize: 14 },
    mapFade: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
    },
    sheet: {
      flex: 1,
      marginTop: -18,
      borderTopLeftRadius: 22,
      borderTopRightRadius: 22,
      borderWidth: 1,
      overflow: 'hidden',
    },
    sheetHandle: {
      alignSelf: 'center',
      width: 40,
      height: 4,
      borderRadius: 2,
      marginTop: 10,
      marginBottom: 6,
    },
    sheetScroll: { flex: 1 },
    sheetContent: { paddingHorizontal: 16, paddingTop: 4 },
    sheetKicker: {
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 1.2,
      marginBottom: 12,
    },
    statsRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
    statCell: {
      flex: 1,
      borderRadius: 14,
      borderWidth: 1,
      paddingVertical: 12,
      paddingHorizontal: 8,
      alignItems: 'center',
    },
    statValue: { fontSize: 22, fontWeight: '700' },
    statLabel: { fontSize: 11, marginTop: 4, fontWeight: '600' },
    sectionLabel: {
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 1,
      marginBottom: 10,
    },
    guestHint: { fontSize: 14, lineHeight: 20, marginBottom: 8 },
    runRow: {
      flexDirection: 'row',
      alignItems: 'center',
      borderRadius: 14,
      borderWidth: 1,
      padding: 12,
      marginBottom: 8,
      gap: 12,
    },
    runIcon: {
      width: 44,
      height: 44,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    runRowBody: { flex: 1, minWidth: 0 },
    runTitle: { fontSize: 16, fontWeight: '600' },
    runMeta: { fontSize: 12, marginTop: 4 },
    fab: {
      position: 'absolute',
      right: 20,
      bottom: 88,
      width: 56,
      height: 56,
      borderRadius: 28,
      alignItems: 'center',
      justifyContent: 'center',
      elevation: 6,
      shadowColor: '#000',
      shadowOpacity: 0.3,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 4 },
    },
    modalRoot: { flex: 1, justifyContent: 'flex-end' },
    modalScrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.6)' },
    modalCard: {
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      borderWidth: 1,
      padding: 20,
      paddingBottom: 32,
    },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
    modalTitle: { fontSize: 20, fontWeight: '700' },
    modalInput: { marginBottom: 12 },
    typeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
    typeChip: {
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 999,
      borderWidth: 1,
    },
    typeChipText: { fontSize: 12, fontWeight: '600' },
    saveBtn: { paddingVertical: 14, borderRadius: 14, alignItems: 'center' },
    saveBtnText: { fontSize: 16, fontWeight: '700' },
  });
}
