import React from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { RecoverableRun } from '../../services/runRecoveryService';
import { calculatePace } from '../../utils/distance';
import { runzoColors, runzoSpacing, runzoType } from '../../theme/runzo';

type Props = {
  visible: boolean;
  recoverableRun: RecoverableRun | null;
  onResume: () => void;
  onSave: () => void;
  onDiscard: () => void;
};

export function RecoveryDialog({ visible, recoverableRun, onResume, onSave, onDiscard }: Props) {
  if (!recoverableRun) return null;

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hours > 0) return `${hours}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    return `${minutes}:${String(secs).padStart(2, '0')}`;
  };

  const handleDiscard = () => {
    Alert.alert('Discard Run?', 'Are you sure you want to discard this run? This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: onDiscard },
    ]);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => {}}>
      <View style={styles.overlay}>
        <View style={styles.dialog}>
          <View style={styles.header}>
            <Ionicons name="warning" size={32} color={runzoColors.warning} />
            <Text style={styles.title}>Recover Run?</Text>
          </View>
          <Text style={styles.message}>We found an interrupted run from your last session. Would you like to recover it?</Text>
          <View style={styles.runInfo}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Distance:</Text>
              <Text style={styles.infoValue}>{recoverableRun.distance.toFixed(2)} miles</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Time:</Text>
              <Text style={styles.infoValue}>{formatTime(recoverableRun.time)}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Pace:</Text>
              <Text style={styles.infoValue}>{calculatePace(recoverableRun.distance, recoverableRun.time)}</Text>
            </View>
          </View>
          <View style={styles.buttons}>
            <TouchableOpacity style={[styles.button, styles.discardButton]} onPress={handleDiscard}>
              <Text style={styles.discardButtonText}>Discard</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.button, styles.saveButton]} onPress={onSave}>
              <Text style={styles.saveButtonText}>Save</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.button, styles.resumeButton]} onPress={onResume}>
              <Text style={styles.resumeButtonText}>Resume</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: runzoSpacing.lg,
  },
  dialog: {
    backgroundColor: runzoColors.white,
    borderRadius: 16,
    padding: runzoSpacing.xl,
    width: '100%',
    maxWidth: 400,
    shadowColor: runzoColors.black,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: runzoSpacing.base,
  },
  title: {
    fontSize: runzoType['2xl'],
    fontWeight: 'bold',
    color: runzoColors.black,
    marginLeft: runzoSpacing.sm,
  },
  message: {
    fontSize: runzoType.base,
    color: runzoColors.gray[600],
    marginBottom: runzoSpacing.lg,
    lineHeight: 22,
  },
  runInfo: {
    backgroundColor: runzoColors.gray[100],
    borderRadius: 8,
    padding: runzoSpacing.base,
    marginBottom: runzoSpacing.lg,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: runzoSpacing.xs,
  },
  infoLabel: {
    fontSize: runzoType.base,
    color: runzoColors.gray[600],
  },
  infoValue: {
    fontSize: runzoType.base,
    fontWeight: '600',
    color: runzoColors.black,
  },
  buttons: {
    flexDirection: 'column',
    gap: runzoSpacing.sm,
  },
  button: {
    padding: runzoSpacing.base,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  discardButton: {
    backgroundColor: runzoColors.gray[100],
  },
  discardButtonText: {
    color: runzoColors.danger,
    fontSize: runzoType.base,
    fontWeight: '600',
  },
  saveButton: {
    backgroundColor: runzoColors.gray[200],
  },
  saveButtonText: {
    color: runzoColors.black,
    fontSize: runzoType.base,
    fontWeight: '600',
  },
  resumeButton: {
    backgroundColor: runzoColors.teal,
  },
  resumeButtonText: {
    color: runzoColors.white,
    fontSize: runzoType.base,
    fontWeight: '600',
  },
});
