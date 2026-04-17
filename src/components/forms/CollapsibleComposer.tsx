import { View, StyleSheet } from 'react-native';
import { ReactNode } from 'react';
import { PillButton } from '../tabs/TabThemePrimitives';

type Props = {
  visible: boolean;
  onToggle: () => void;
  showLabel: string;
  hideLabel: string;
  children: ReactNode;
};

export function CollapsibleComposer({ visible, onToggle, showLabel, hideLabel, children }: Props) {
  return (
    <View>
      <PillButton variant="outline" onPress={onToggle} style={styles.toggleButton}>
        {visible ? hideLabel : showLabel}
      </PillButton>
      {visible ? children : null}
    </View>
  );
}

const styles = StyleSheet.create({
  toggleButton: { marginBottom: 16 },
});
