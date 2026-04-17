import React, { useState, useEffect, useContext, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Animated,
  GestureResponderEvent,
  Easing,
  Modal,
  Platform,
} from 'react-native';
import MapView, { Polyline, PROVIDER_DEFAULT } from 'react-native-maps';
import * as Location from 'expo-location';
import * as Haptics from 'expo-haptics';
import { theme } from '../../theme';
import { colors, spacing, typography } from '../../theme/runzo';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { TabVisibilityContext } from '../../contexts/TabVisibilityContext';
import { useFonts, Anton_400Regular } from '@expo-google-fonts/anton';
import { saveGpsWorkout } from '../../services/workoutService';
import { useAuth } from '../../contexts/AuthContext';
import { calculateTotalDistance, calculatePace } from '../../utils/distance';
import type { RouteCoordinate } from '../../types/runTracking';
import {
  saveRunProgress,
  clearRunProgress,
  loadRunProgress,
  hasRecoverableRun,
  type RecoverableRun,
} from '../../services/runRecoveryService';
import { RecoveryDialog } from './RecoveryDialog';


interface Split {
  mile: number;
  pace: string;
  paceSeconds: number;
}

function CountdownScreen({ onComplete }: { onComplete: () => void }) {
  const [count, setCount] = useState(3);
  const scaleAnim = React.useRef(new Animated.Value(0)).current;
  const [fontsLoaded] = useFonts({
    Anton: Anton_400Regular,
  });

  useEffect(() => {
    if (!fontsLoaded) return;

    let animationRef: Animated.CompositeAnimation | null = null;

    const startCountdown = () => {
      if (count > 0) {
        // Play heavy impact for each count
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        
        // Reset scale to 0
        scaleAnim.setValue(0);

        // Burst animation
        animationRef = Animated.sequence([
          // Quick burst out with no bounce
          Animated.spring(scaleAnim, {
            toValue: 1,
            tension: 100,
            friction: 20,
            useNativeDriver: true,
          }),
          // Hold for a moment
          Animated.timing(scaleAnim, {
            toValue: 1,
            duration: 500,
            useNativeDriver: true,
          }),
          // Quick shrink
          Animated.timing(scaleAnim, {
            toValue: 0,
            duration: 200,
            useNativeDriver: true,
          }),
        ]);

        animationRef.start(({ finished }) => {
          if (finished) {
            // Decrement count after animation completes
            setCount(prevCount => prevCount - 1);
          }
        });
      } else {
        // Single strong haptic feedback for completion
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).then(() => {
          onComplete();
        });
      }
    };

    // Start the countdown immediately
    startCountdown();

    // Cleanup function to stop animation if component unmounts
    return () => {
      if (animationRef) {
        animationRef.stop();
      }
    };
  }, [count, fontsLoaded, onComplete]);

  if (!fontsLoaded) {
    return null;
  }

  return (
    <View style={styles.countdownContainer}>
      <Animated.Text 
        style={[
          styles.countdownText, 
          { 
            fontFamily: 'Anton',
            transform: [{ scale: scaleAnim }],
          }
        ]}
      >
        {count}
      </Animated.Text>
    </View>
  );
}

function formatPaceChange(currentPaceSeconds: number, previousPaceSeconds: number): string {
  if (!previousPaceSeconds) return '--';
  
  const difference = previousPaceSeconds - currentPaceSeconds;
  const absDifference = Math.abs(difference);
  const minutes = Math.floor(absDifference / 60);
  const seconds = Math.floor(absDifference % 60);
  
  const sign = difference > 0 ? '+' : '-';
  return `${sign}${minutes}'${String(seconds).padStart(2, '0')}"`;
}

function PauseOverviewScreen({ 
  onResume, 
  onEnd,
  distance,
  time
}: { 
  onResume: () => void;
  onEnd: () => void;
  distance: number;
  time: number;
}) {
  const [fontsLoaded] = useFonts({
    Anton: Anton_400Regular,
  });

  const getPace = () => {
    return calculatePace(distance, time);
  };

  const calculateCalories = () => {
    return Math.round(distance * 100);
  };

  if (!fontsLoaded) {
    return null;
  }

  return (
    <View style={styles.pauseOverviewContainer}>
      <Text style={[styles.pauseTitle, { fontFamily: 'Anton' }]}>Workout Paused</Text>
      
      <View style={styles.statsContainer}>
        <View style={styles.statRow}>
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { fontFamily: 'Anton' }]}>{distance.toFixed(2)}</Text>
            <Text style={[styles.statLabel, { fontFamily: 'Anton' }]}>MILES</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { fontFamily: 'Anton' }]}>
              {String(Math.floor(time / 60)).padStart(2, '0')}:{String(time % 60).padStart(2, '0')}
            </Text>
            <Text style={[styles.statLabel, { fontFamily: 'Anton' }]}>TIME</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { fontFamily: 'Anton' }]}>{getPace()}</Text>
            <Text style={[styles.statLabel, { fontFamily: 'Anton' }]}>PACE</Text>
          </View>
        </View>
        <View style={styles.statRow}>
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { fontFamily: 'Anton' }]}>{calculateCalories()}</Text>
            <Text style={[styles.statLabel, { fontFamily: 'Anton' }]}>CALORIES</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { fontFamily: 'Anton' }]}>--</Text>
            <Text style={[styles.statLabel, { fontFamily: 'Anton' }]}>BPM</Text>
          </View>
        </View>
      </View>

      <View style={styles.pauseButtonsContainer}>
        <TouchableOpacity 
          style={[styles.pauseActionButton, styles.endButton]} 
          onPress={onEnd}
        >
          <Ionicons name="stop" size={40} color="white" />
        </TouchableOpacity>

        <TouchableOpacity 
          style={[styles.pauseActionButton, styles.resumeButton]} 
          onPress={onResume}
        >
          <Ionicons name="play" size={40} color="white" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

function SplitsScreen({ visible, onClose, splits }: { visible: boolean; onClose: () => void; splits: Split[] }) {
  return (
    <Modal
      animationType="slide"
      transparent={false}
      visible={visible}
      onRequestClose={onClose}
    >
      <View style={styles.splitsContainer}>
        <View style={styles.splitsHeader}>
          <Text style={[styles.splitsTitle, { fontFamily: 'Anton' }]}>SPLITS</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Ionicons name="close" size={24} color="#4ECDC4" />
          </TouchableOpacity>
        </View>

        <View style={styles.splitsTableHeader}>
          <Text style={[styles.splitsHeaderText, { fontFamily: 'Anton' }]}>MILE</Text>
          <Text style={[styles.splitsHeaderText, { fontFamily: 'Anton' }]}>AVG. PACE</Text>
          <Text style={[styles.splitsHeaderText, { fontFamily: 'Anton' }]}>CHANGE</Text>
        </View>

        {splits.map((split, index) => (
          <View key={split.mile} style={styles.splitRow}>
            <Text style={[styles.splitText, { fontFamily: 'Anton' }]}>{split.mile}</Text>
            <Text style={[styles.splitText, { fontFamily: 'Anton' }]}>{split.pace}</Text>
            <Text 
              style={[
                styles.splitText, 
                styles.changeText,
                { 
                  fontFamily: 'Anton',
                  color: index === 0 ? 'rgba(255, 255, 255, 0.6)' : 
                    splits[index].paceSeconds < splits[index - 1].paceSeconds ? colors.success : 
                    splits[index].paceSeconds > splits[index - 1].paceSeconds ? colors.danger : 
                    '#4ECDC4'
                }
              ]}
            >
              {index === 0 ? '--' : formatPaceChange(split.paceSeconds, splits[index - 1].paceSeconds)}
            </Text>
          </View>
        ))}
      </View>
    </Modal>
  );
}

function WorkoutScreen({ 
  onPause,
  distance,
  time,
  splits,
  currentElevation
}: { 
  onPause: (distance: number, time: number) => void;
  distance: number;
  time: number;
  splits: Split[];
  currentElevation: number;
}) {
  const [bpm, setBpm] = useState('--');
  const [displayMetric, setDisplayMetric] = useState<'distance' | 'time' | 'pace'>('distance');
  const [showSplits, setShowSplits] = useState(false);
  const rotateAnim = React.useRef(new Animated.Value(0)).current;
  const scaleAnim = React.useRef(new Animated.Value(1)).current;
  const [fontsLoaded] = useFonts({
    Anton: Anton_400Regular,
  });

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const formatDistance = (miles: number) => {
    return miles.toFixed(2);
  };

  const handlePausePress = (_: GestureResponderEvent) => {
    onPause(distance, time);
  };

  const animateMetricChange = (callback: () => void) => {
    // Reset animations
    rotateAnim.setValue(0);
    scaleAnim.setValue(1);

    // Flip down and shrink
    Animated.parallel([
      Animated.sequence([
        Animated.timing(rotateAnim, {
          toValue: 1,
          duration: 150,
          useNativeDriver: true,
          easing: Easing.bezier(0.175, 0.885, 0.32, 1.275), // Custom bounce easing
        }),
      ]),
      Animated.sequence([
        Animated.timing(scaleAnim, {
          toValue: 0.8,
          duration: 75,
          useNativeDriver: true,
        }),
        Animated.timing(scaleAnim, {
          toValue: 1,
          duration: 75,
          useNativeDriver: true,
        }),
      ]),
    ]).start();

    // Change the metric halfway through the flip
    setTimeout(callback, 75);
  };

  const spin = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const handleMetricPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    animateMetricChange(() => {
      setDisplayMetric(current => {
        switch (current) {
          case 'distance':
            return 'time';
          case 'time':
            return 'pace';
          case 'pace':
            return 'distance';
          default:
            return 'distance';
        }
      });
    });
  };

  const getCurrentPace = () => {
    return calculatePace(distance, time);
  };

  const getDisplayValue = () => {
      switch (displayMetric) {
        case 'distance':
          return formatDistance(distance);
        case 'time':
          return formatTime(time);
        case 'pace':
          return getCurrentPace();
        default:
          return formatDistance(distance);
      }
  };

  const getDisplayLabel = () => {
    switch (displayMetric) {
      case 'distance':
        return 'MILES';
      case 'time':
        return 'TIME';
      case 'pace':
        return 'PACE';
      default:
        return 'MILES';
    }
  };

  if (!fontsLoaded) {
    return null;
  }

  return (
    <View style={styles.workoutContainer}>
      <View style={styles.metricsContainer}>
        <View style={styles.metricItem}>
          <Text style={[styles.metricValue, { fontFamily: 'Anton' }]}>{getCurrentPace()}</Text>
          <Text style={[styles.metricLabel, { fontFamily: 'Anton' }]}>PACE</Text>
        </View>
        <View style={styles.metricItem}>
          <Text style={[styles.metricValue, { fontFamily: 'Anton' }]}>{bpm}</Text>
          <Text style={[styles.metricLabel, { fontFamily: 'Anton' }]}>BPM</Text>
        </View>
        <View style={styles.metricItem}>
          <Text style={[styles.metricValue, { fontFamily: 'Anton' }]}>{formatTime(time)}</Text>
          <Text style={[styles.metricLabel, { fontFamily: 'Anton' }]}>TIME</Text>
        </View>
      </View>

      <TouchableOpacity 
        style={styles.distanceContainer}
        onPress={handleMetricPress}
      >
        <Animated.Text 
          style={[
            styles.distanceValue, 
            { 
              fontFamily: 'Anton',
              transform: [
                { rotateX: spin },
                { scale: scaleAnim }
              ],
            }
          ]}
        >
          {getDisplayValue()}
        </Animated.Text>
        <Animated.Text 
          style={[
            styles.distanceLabel, 
            { 
              fontFamily: 'Anton',
              transform: [
                { rotateX: spin },
                { scale: scaleAnim }
              ],
            }
          ]}
        >
          {getDisplayLabel()}
        </Animated.Text>
      </TouchableOpacity>

      <View style={styles.controlsContainer}>
          <TouchableOpacity 
            style={styles.splitsButton}
            onPress={() => setShowSplits(true)}
          >
            <Ionicons name="stats-chart" size={24} color="#4ECDC4" />
          </TouchableOpacity>

        <TouchableOpacity 
          style={styles.pauseButton} 
          onPress={handlePausePress}
        >
          <Ionicons name="pause" size={50} color="white" />
        </TouchableOpacity>
      </View>

      <SplitsScreen 
        visible={showSplits} 
        onClose={() => setShowSplits(false)}
        splits={splits}
      />
    </View>
  );
}

export default function RunzoRunTab() {
  const router = useRouter();
  const { setHideTabBar } = useContext(TabVisibilityContext);
  const { user, isGuest } = useAuth();
  const [isTracking, setIsTracking] = useState(false);
  const [showCountdown, setShowCountdown] = useState(false);
  const [showWorkout, setShowWorkout] = useState(false);
  const [showPauseOverview, setShowPauseOverview] = useState(false);
  const [currentDistance, setCurrentDistance] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [routeCoordinates, setRouteCoordinates] = useState<RouteCoordinate[]>([]);
  const [splits, setSplits] = useState<Split[]>([]);
  const [lastSplitDistance, setLastSplitDistance] = useState(0);
  const [lastSplitTime, setLastSplitTime] = useState(0);
  const [currentElevation, setCurrentElevation] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [runStartTime, setRunStartTime] = useState<string | null>(null);
  const [showRecoveryDialog, setShowRecoveryDialog] = useState(false);
  const [recoverableRun, setRecoverableRun] = useState<RecoverableRun | null>(null);
  const fadeAnim = React.useRef(new Animated.Value(0)).current;
  const pauseFadeAnim = React.useRef(new Animated.Value(0)).current;
  const pulseAnim = React.useRef(new Animated.Value(1)).current;

  // Check for recoverable run on mount
  useEffect(() => {
    (async () => {
      const hasRecovery = await hasRecoverableRun();
      if (hasRecovery) {
        const savedRun = await loadRunProgress();
        if (savedRun) {
          setRecoverableRun(savedRun);
          setShowRecoveryDialog(true);
        }
      }
    })();
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') {
      setErrorMsg('GPS run tracking is available on iOS and Android.');
      return;
    }
    (async () => {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setErrorMsg('Permission to access location was denied');
        return;
      }

      let location = await Location.getCurrentPositionAsync({});
      setLocation(location);
    })();
  }, []);

  // Track splits when distance increases
  useEffect(() => {
    const currentMile = Math.floor(currentDistance);
    const lastMile = Math.floor(lastSplitDistance);

    if (currentMile > lastMile && currentMile > 0) {
      const splitTime = currentTime - lastSplitTime;
      const splitDistance = currentDistance - lastSplitDistance;
      const paceInSeconds = splitTime / splitDistance;
      const minutes = Math.floor(paceInSeconds / 60);
      const seconds = Math.floor(paceInSeconds % 60);
      const paceString = `${minutes}'${String(seconds).padStart(2, '0')}"`;

      const newSplit: Split = {
        mile: currentMile,
        pace: paceString,
        paceSeconds: paceInSeconds
      };

      setSplits(prev => [...prev, newSplit]);
      setLastSplitDistance(currentMile);
      setLastSplitTime(currentTime);
    }
  }, [currentDistance, currentTime, lastSplitDistance, lastSplitTime]);

  // Timer effect
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    if (isTracking) {
      timer = setInterval(() => {
        setCurrentTime(prev => prev + 1);
      }, 1000);
    }
    return () => {
      if (timer) {
        clearInterval(timer);
      }
    };
  }, [isTracking]);

  // Auto-save run progress every 30 seconds
  useEffect(() => {
    if (!isTracking || !runStartTime) {
      return;
    }

    const autoSaveInterval = setInterval(async () => {
      try {
        const recoverableRun: RecoverableRun = {
          distance: currentDistance,
          time: currentTime,
          routeCoordinates: routeCoordinates,
          splits: splits,
          lastSplitDistance: lastSplitDistance,
          lastSplitTime: lastSplitTime,
          currentElevation: currentElevation,
          startTime: runStartTime,
          lastSavedAt: new Date().toISOString(),
        };

        await saveRunProgress(recoverableRun);
      } catch (error) {
        // Silently fail - don't interrupt the run
      }
    }, 30000); // Save every 30 seconds

    return () => {
      clearInterval(autoSaveInterval);
    };
  }, [isTracking, runStartTime, currentDistance, currentTime, routeCoordinates, splits, lastSplitDistance, lastSplitTime, currentElevation]);

  // GPS tracking and distance calculation
  useEffect(() => {
    let locationSubscription: { remove: () => void } | null = null;

    if (isTracking) {
      Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.BestForNavigation,
          timeInterval: 1000,
          distanceInterval: 5,
        },
        (newLocation) => {
          const newCoord: RouteCoordinate = {
            latitude: newLocation.coords.latitude,
            longitude: newLocation.coords.longitude,
            altitude: newLocation.coords.altitude || undefined,
            timestamp: newLocation.timestamp,
          };

          setRouteCoordinates(current => {
            const updated = [...current, newCoord];
            
            // Calculate distance from all coordinates
            if (updated.length >= 2) {
              const totalDistance = calculateTotalDistance(updated);
              setCurrentDistance(totalDistance);
            }
            
            // Update elevation
            if (newLocation.coords.altitude) {
              setCurrentElevation(Math.round(newLocation.coords.altitude));
            }
            
            return updated;
          });
        }
      ).then(subscription => {
        locationSubscription = subscription;
      });
    }

    return () => {
      if (locationSubscription) {
        locationSubscription.remove();
      }
    };
  }, [isTracking]);

  // Control tab bar visibility
  useEffect(() => {
    const shouldHide = showCountdown || showWorkout || showPauseOverview;
    setHideTabBar(shouldHide);
    
    // Cleanup: ensure tab bar is shown when component unmounts
    return () => {
      setHideTabBar(false);
    };
  }, [showCountdown, showWorkout, showPauseOverview, setHideTabBar]);

  // Pulse animation for GO button when idle
  useEffect(() => {
    if (!isTracking && !showCountdown && !showWorkout && !showPauseOverview) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.1,
            duration: 1000,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1000,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      );
      pulse.start();
      return () => pulse.stop();
    } else {
      pulseAnim.setValue(1);
    }
  }, [isTracking, showCountdown, showWorkout, showPauseOverview]);

  const handleStartActivity = async () => {
    if (!user?.id || isGuest) {
      Alert.alert('Sign in to run', 'Create an account or sign in to save GPS runs.');
      return;
    }
    if (Platform.OS === 'web') {
      Alert.alert('Not available on web', 'Use the iOS or Android app to track a run with GPS.');
      return;
    }
    // Double heavy impact for extra strong feedback
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setShowCountdown(true);
  };

  const handleCountdownComplete = () => {
    const startTime = new Date().toISOString();
    setRunStartTime(startTime);
    
    // Set workout screen and tracking immediately
    setShowWorkout(true);
    setIsTracking(true);
    
    // Set opacity to 1 immediately (no fade) to prevent any flash
    fadeAnim.setValue(1);
    
    // Hide countdown immediately after a tiny delay to ensure render
    setTimeout(() => {
      setShowCountdown(false);
    }, 50);
  };

  const handleWorkoutPause = (distance: number, time: number) => {
    setCurrentDistance(distance);
    setCurrentTime(time);
    setIsTracking(false);
    
    // Set opacity to 1 immediately to prevent white flash
    pauseFadeAnim.setValue(1);
    
    // Show pause overview immediately - keep workout screen visible underneath
    setShowPauseOverview(true);
  };

  const handleResume = () => {
    // Hide pause screen and show workout screen immediately
    pauseFadeAnim.setValue(0);
    setShowPauseOverview(false);
    setShowWorkout(true);
    setIsTracking(true);
  };

  // Recovery dialog handlers
  const handleRecoveryResume = async () => {
    if (!recoverableRun) return;

    // Restore run state
    setCurrentDistance(recoverableRun.distance);
    setCurrentTime(recoverableRun.time);
    setRouteCoordinates(recoverableRun.routeCoordinates);
    setSplits(recoverableRun.splits);
    setLastSplitDistance(recoverableRun.lastSplitDistance);
    setLastSplitTime(recoverableRun.lastSplitTime);
    setCurrentElevation(recoverableRun.currentElevation);
    setRunStartTime(recoverableRun.startTime);

    // Close dialog and show workout screen
    setShowRecoveryDialog(false);
    setShowWorkout(true);
    setIsTracking(true);
  };

  const handleRecoverySave = async () => {
    if (!recoverableRun || !user) return;

    try {
      // Validate workout data
      if (recoverableRun.distance < 0 || recoverableRun.time < 0) {
        throw new Error('Invalid workout data: distance and time cannot be negative');
      }

      const hour = new Date(recoverableRun.startTime).getHours();
      const timeOfDay = hour < 12 ? 'Morning' : hour < 17 ? 'Afternoon' : 'Evening';
      const dayOfWeek = new Date(recoverableRun.startTime).toLocaleDateString('en-US', { weekday: 'long' });
      const title = `${dayOfWeek} ${timeOfDay} Run (Recovered)`;

      // Calculate metrics - use "00:00" as default if pace can't be calculated
      const avgPace = calculatePace(recoverableRun.distance, recoverableRun.time) === '--:--' 
        ? '00:00' 
        : calculatePace(recoverableRun.distance, recoverableRun.time);

      await saveGpsWorkout(user.id, {
        durationSeconds: recoverableRun.time,
        distanceMiles: recoverableRun.distance,
        avgPace: avgPace,
        routeCoordinates: recoverableRun.routeCoordinates.length > 0 ? recoverableRun.routeCoordinates : undefined,
        splits: recoverableRun.splits.length > 0 ? recoverableRun.splits : undefined,
        title,
      });

      await clearRunProgress();
      setShowRecoveryDialog(false);
      setRecoverableRun(null);
    } catch (error) {
      const errorMessage = error instanceof Error 
        ? error.message 
        : 'Failed to save recovered run. Please try again.';
      
      if (__DEV__) {
        console.error('Error saving recovered workout:', error);
      }
      
      // Show more specific error messages
      if (errorMessage.includes('not authenticated')) {
        Alert.alert('Authentication Error', 'Please log in to save your workout.');
      } else if (errorMessage.includes('network') || errorMessage.includes('fetch')) {
        Alert.alert('Network Error', 'Unable to connect to the server. Please check your internet connection and try again.');
      } else if (errorMessage.includes('RLS') || errorMessage.includes('permission')) {
        Alert.alert('Permission Error', 'You do not have permission to save workouts. Please contact support.');
      } else {
        Alert.alert('Error', errorMessage);
      }
    }
  };

  const handleRecoveryDiscard = async () => {
    await clearRunProgress();
    setShowRecoveryDialog(false);
    setRecoverableRun(null);
  };

  const handleEndWorkout = async () => {
    try {
      if (!user) {
        throw new Error('User not authenticated');
      }

      // Format the title based on time of day
      const hour = new Date().getHours();
      const timeOfDay = hour < 12 ? 'Morning' : hour < 17 ? 'Afternoon' : 'Evening';
      const dayOfWeek = new Date().toLocaleDateString('en-US', { weekday: 'long' });
      const title = `${dayOfWeek} ${timeOfDay} Run`;

      // Validate workout data
      if (currentDistance < 0 || currentTime < 0) {
        throw new Error('Invalid workout data: distance and time cannot be negative');
      }

      // Calculate metrics - use "00:00" as default if pace can't be calculated
      const avgPace = calculatePace(currentDistance, currentTime) === '--:--' 
        ? '00:00' 
        : calculatePace(currentDistance, currentTime);

      await saveGpsWorkout(user.id, {
        durationSeconds: currentTime,
        distanceMiles: currentDistance,
        avgPace: avgPace,
        routeCoordinates: routeCoordinates.length > 0 ? routeCoordinates : undefined,
        splits: splits.length > 0 ? splits : undefined,
        title,
      });

      // Clear recovery data after successful save
      await clearRunProgress();

      // Reset all state
      setIsTracking(false);
      setShowCountdown(false);
      setShowWorkout(false);
      setShowPauseOverview(false);
      setCurrentDistance(0);
      setCurrentTime(0);
      setRouteCoordinates([]);
      setSplits([]);
      setLastSplitDistance(0);
      setLastSplitTime(0);
      setCurrentElevation(0);
      setRunStartTime(null);
      fadeAnim.setValue(0);
      pauseFadeAnim.setValue(0);
      
      router.push('/(tabs)/schedule');
    } catch (error) {
      const errorMessage = error instanceof Error 
        ? error.message 
        : 'Failed to save workout. Please try again.';
      
      if (__DEV__) {
        console.error('Error saving workout:', error);
      }
      
      // Show more specific error messages
      if (errorMessage.includes('not authenticated')) {
        Alert.alert('Authentication Error', 'Please log in to save your workout.');
      } else if (errorMessage.includes('network') || errorMessage.includes('fetch')) {
        Alert.alert('Network Error', 'Unable to connect to the server. Please check your internet connection and try again.');
      } else if (errorMessage.includes('RLS') || errorMessage.includes('permission')) {
        Alert.alert('Permission Error', 'You do not have permission to save workouts. Please contact support.');
      } else {
        Alert.alert('Error', errorMessage);
      }
    }
  };

  const handleStartButtonPress = (_event: GestureResponderEvent) => {
    if (isTracking) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      setShowWorkout(false);
      setShowPauseOverview(true);
      setIsTracking(false);
    } else {
      handleStartActivity();
    }
  };

  return (
    <View style={styles.container}>
      {/* Recovery Dialog */}
      <RecoveryDialog
        visible={showRecoveryDialog}
        recoverableRun={recoverableRun}
        onResume={handleRecoveryResume}
        onSave={handleRecoverySave}
        onDiscard={handleRecoveryDiscard}
      />

      {/* Map Container */}
      <View style={styles.mapWrapper}>
        {location && Platform.OS !== 'web' ? (
          <>
            <MapView
              style={styles.map}
              provider={PROVIDER_DEFAULT}
              showsUserLocation
              followsUserLocation
              initialRegion={{
                latitude: location.coords.latitude,
                longitude: location.coords.longitude,
                latitudeDelta: 0.005,
                longitudeDelta: 0.005,
              }}
              customMapStyle={[
                {
                  "elementType": "geometry",
                  "stylers": [
                    {
                      "color": "#f5f5f5"
                    }
                  ]
                },
                {
                  "elementType": "labels.text.fill",
                  "stylers": [
                    {
                      "color": "#616161"
                    }
                  ]
                },
                {
                  "elementType": "labels.text.stroke",
                  "stylers": [
                    {
                      "color": "#f5f5f5"
                    }
                  ]
                },
                {
                  "featureType": "water",
                  "elementType": "geometry",
                  "stylers": [
                    {
                      "color": "#e9e9e9"
                    }
                  ]
                },
                {
                  "featureType": "water",
                  "elementType": "labels.text.fill",
                  "stylers": [
                    {
                      "color": "#9e9e9e"
                    }
                  ]
                }
              ]}
            >
              {routeCoordinates.length > 0 && (
                <Polyline
                  coordinates={routeCoordinates}
                  strokeColor={colors.primary}
                  strokeWidth={4}
                />
              )}
            </MapView>
            {/* Gradients and overlays - softened for cleaner look */}
            <LinearGradient
              colors={['rgba(255,255,255,0.4)', 'rgba(255,255,255,0.2)', 'rgba(255,255,255,0)']}
              style={styles.topGradient}
              pointerEvents="none"
            />
            <LinearGradient
              colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.2)', 'rgba(255,255,255,0.4)']}
              style={styles.bottomGradient}
              pointerEvents="none"
            />
            <LinearGradient
              colors={['rgba(255,255,255,0.4)', 'rgba(255,255,255,0.2)', 'rgba(255,255,255,0)']}
              start={{x: 0, y: 0.5}}
              end={{x: 1, y: 0.5}}
              style={styles.leftGradient}
              pointerEvents="none"
            />
            <LinearGradient
              colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.2)', 'rgba(255,255,255,0.4)']}
              start={{x: 0, y: 0.5}}
              end={{x: 1, y: 0.5}}
              style={styles.rightGradient}
              pointerEvents="none"
            />
          </>
        ) : (
          <View style={styles.mapPlaceholder}>
            <Text style={styles.mapText}>
              {errorMsg || 'Loading map...'}
            </Text>
          </View>
        )}

        {/* Overlay Controls */}
        <View style={styles.overlayControls} pointerEvents="box-none">
          <View style={styles.bottomControls} pointerEvents="box-none">
            <Animated.View
              style={[
                { transform: [{ scale: pulseAnim }] }
              ]}
              pointerEvents="auto"
            >
              <TouchableOpacity
                style={[styles.startButton, isTracking ? styles.stopButton : styles.startButton]}
                onPress={handleStartButtonPress}
              >
                {!isTracking && (
                  <Ionicons name="play" size={32} color={colors.white} style={styles.startButtonIcon} />
                )}
                <Text style={styles.startButtonText}>
                  {isTracking ? 'PAUSE' : 'START'}
                </Text>
              </TouchableOpacity>
            </Animated.View>
          </View>
        </View>
      </View>

      {/* Countdown and Workout Screens */}
      {showCountdown && !showWorkout && (
        <View 
          style={[styles.screenContainer, styles.visible]}
          pointerEvents="auto"
        >
          <CountdownScreen onComplete={handleCountdownComplete} />
        </View>
      )}
      
      {/* Workout Screen - Keep mounted when pause is active, just covered */}
      {showWorkout && (
        <View 
          style={[
            styles.screenContainer,
            { 
              zIndex: showPauseOverview ? 0 : 1,
              opacity: showPauseOverview ? 0 : 1
            }
          ]}
          pointerEvents={showPauseOverview ? 'none' : 'auto'}
        >
          <WorkoutScreen 
            onPause={handleWorkoutPause}
            distance={currentDistance}
            time={currentTime}
            splits={splits}
            currentElevation={currentElevation}
          />
        </View>
      )}

      {/* Pause Overview Screen */}
      {showPauseOverview && (
        <Animated.View 
          style={[
            styles.screenContainer,
            styles.visible,
            { 
              zIndex: 2,
              opacity: pauseFadeAnim
            }
          ]}
          pointerEvents="auto"
        >
          <PauseOverviewScreen 
            onResume={handleResume}
            onEnd={handleEndWorkout}
            distance={currentDistance}
            time={currentTime}
          />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1A1A1A',
  },
  screenContainer: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#1A1A1A',
  },
  visible: {
    zIndex: 1,
  },
  hidden: {
    zIndex: 0,
  },
  mapWrapper: {
    flex: 1,
    position: 'relative',
    zIndex: 0,
  },
  map: {
    ...StyleSheet.absoluteFillObject,
  },
  mapPlaceholder: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.gray[200],
    justifyContent: 'center',
    alignItems: 'center',
  },
  topGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 200,
  },
  bottomGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 200,
  },
  leftGradient: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 100,
  },
  rightGradient: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: 100,
  },
  mapText: {
    fontSize: typography.fontSize.base,
    color: colors.gray[600],
  },
  overlayControls: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    /** Extra bottom inset so START sits higher above the tab bar / home indicator. */
    paddingBottom: spacing['2xl'],
    justifyContent: 'flex-end',
    zIndex: 100,
  },
  bottomControls: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    /** Pushes the control row up from the bottom padding edge. */
    marginBottom: spacing['2xl'],
    paddingHorizontal: spacing.base,
    position: 'relative',
    height: 120,
  },
  startButton: {
    width: 120,
    height: 120,
    backgroundColor: '#2A2A2A',
    borderRadius: 60,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: theme.darkGlass.screenAccent,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 20,
    elevation: 8,
  },
  stopButton: {
    backgroundColor: '#2A2A2A',
    shadowColor: '#2A2A2A',
  },
  startButtonText: {
    fontSize: typography.fontSize['2xl'],
    fontWeight: '900',
    color: colors.white,
    letterSpacing: 0.5,
    marginTop: 4,
  },
  startButtonIcon: {
    marginBottom: 2,
  },
  countdownContainer: {
    flex: 1,
    backgroundColor: colors.white,
    justifyContent: 'center',
    alignItems: 'center',
  },
  countdownText: {
    fontSize: 250,
    fontWeight: '900',
    color: colors.black,
  },
  workoutContainer: {
    flex: 1,
    backgroundColor: '#1A1A1A',
    padding: spacing.xl,
  },
  metricsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 100,
  },
  metricItem: {
    alignItems: 'center',
  },
  metricValue: {
    fontSize: typography.fontSize['2xl'],
    fontWeight: 'bold',
    color: '#4ECDC4',
  },
  metricLabel: {
    fontSize: typography.fontSize.sm,
    color: 'rgba(255, 255, 255, 0.6)',
    marginTop: spacing.xs,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  distanceContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginVertical: spacing.xl,
  },
  distanceValue: {
    fontSize: 120,
    fontWeight: '900',
    color: '#4ECDC4',
  },
  distanceLabel: {
    fontSize: typography.fontSize.xl,
    color: 'rgba(255, 255, 255, 0.7)',
    marginTop: spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  pauseButton: {
    width: 100,
    height: 100,
    backgroundColor: '#4ECDC4',
    borderRadius: 50,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    marginBottom: spacing.sm,
    shadowColor: '#4ECDC4',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 5,
  },
  pauseOverviewContainer: {
    flex: 1,
    backgroundColor: '#1A1A1A',
    padding: spacing.xl,
    justifyContent: 'space-between',
  },
  pauseTitle: {
    fontSize: typography.fontSize['3xl'],
    fontWeight: '900',
    color: '#4ECDC4',
    textAlign: 'center',
    marginTop: spacing.xl,
  },
  statsContainer: {
    flex: 1,
    justifyContent: 'center',
    gap: spacing.xl,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: typography.fontSize['4xl'],
    fontWeight: '900',
    color: '#4ECDC4',
  },
  milesValue: {
    fontFamily: 'Anton',
  },
  statLabel: {
    fontSize: typography.fontSize.lg,
    color: 'rgba(255, 255, 255, 0.6)',
    marginTop: spacing.xs,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  pauseButtonsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.xl,
    marginBottom: spacing.xl * 2,
  },
  pauseActionButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: colors.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  resumeButton: {
    backgroundColor: '#4ECDC4',
    shadowColor: '#4ECDC4',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 20,
    elevation: 10,
  },
  endButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  pauseButtonText: {
    fontSize: typography.fontSize.xl,
    fontWeight: '900',
    color: 'white',
  },
  endButtonText: {
    color: 'white',
  },
  splitsContainer: {
    flex: 1,
    backgroundColor: '#1A1A1A',
    paddingTop: 60,
    paddingHorizontal: spacing.lg,
  },
  splitsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  splitsTitle: {
    fontSize: 32,
    color: '#4ECDC4',
    fontWeight: '900',
  },
  closeButton: {
    padding: spacing.sm,
  },
  splitsTableHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(78, 205, 196, 0.2)',
  },
  splitsHeaderText: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.6)',
    flex: 1,
    textAlign: 'center',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  splitRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.lg,
    backgroundColor: 'rgba(78, 205, 196, 0.05)',
    marginVertical: 2,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(78, 205, 196, 0.1)',
  },
  splitText: {
    fontSize: 18,
    color: '#4ECDC4',
    flex: 1,
    textAlign: 'center',
    fontWeight: '600',
  },
  backButton: {
    backgroundColor: '#4ECDC4',
    padding: spacing.lg,
    borderRadius: 8,
    alignItems: 'center',
    position: 'absolute',
    bottom: 40,
    left: spacing.lg,
    right: spacing.lg,
    shadowColor: '#4ECDC4',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 20,
    elevation: 10,
  },
  backButtonText: {
    color: 'white',
    fontSize: 16,
  },
  controlsContainer: {
    alignItems: 'center',
    marginBottom: spacing.xl,
    gap: spacing.lg,
  },
  splitsButton: {
    width: 44,
    height: 44,
    backgroundColor: 'rgba(78, 205, 196, 0.15)',
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(78, 205, 196, 0.3)',
    shadowColor: '#4ECDC4',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  changeText: {
    textAlign: 'center',
  },
}); 