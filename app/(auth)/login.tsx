import { View, StyleSheet } from 'react-native';
import { VideoView } from 'expo-video';
import { useWelcomeVideoPlayer } from '../../src/contexts/WelcomeVideoContext';
import { LoginForm } from '../../src/components/auth/LoginForm';

export default function LoginScreen() {
  const { player } = useWelcomeVideoPlayer();

  return (
    <View style={styles.root}>
      <VideoView player={player} style={styles.videoBackground} contentFit="cover" nativeControls={false} />
      <View style={styles.overlay}>
        <LoginForm />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#050507',
  },
  videoBackground: {
    ...StyleSheet.absoluteFillObject,
  },
  overlay: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
  },
});
