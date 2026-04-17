import { createContext, useContext, useEffect, useMemo } from 'react';
import { VideoSource, useVideoPlayer } from 'expo-video';

const SLOW_RATE = 1;
const PING_PONG_THRESHOLD = 0.2;

type WelcomeVideoContextValue = {
  player: ReturnType<typeof useVideoPlayer>;
};

const WelcomeVideoContext = createContext<WelcomeVideoContextValue | null>(null);

export function WelcomeVideoProvider({ children }: { children: React.ReactNode }) {
  const videoSource = useMemo<VideoSource>(() => require('../../assets/welcomemog.mp4'), []);

  const player = useVideoPlayer(videoSource, (videoPlayer) => {
    // We control looping manually via ping-pong logic.
    videoPlayer.loop = false;
    videoPlayer.muted = true;
    videoPlayer.playbackRate = SLOW_RATE;
    videoPlayer.timeUpdateEventInterval = 0.25;
    videoPlayer.play();
  });

  const goingForward = useMemo(() => ({ current: true }), []);

  // Ping-pong playback so the loop is seamless and shared across screens.
  useEffect(() => {
    const subTime = player.addListener('timeUpdate', ({ currentTime }) => {
      const duration = player.duration;
      if (duration <= 0) return;
      if (goingForward.current && currentTime >= duration - PING_PONG_THRESHOLD) {
        goingForward.current = false;
        player.playbackRate = -SLOW_RATE;
        player.play();
      } else if (!goingForward.current && currentTime <= PING_PONG_THRESHOLD) {
        goingForward.current = true;
        player.playbackRate = SLOW_RATE;
        player.play();
      }
    });

    return () => {
      subTime.remove();
    };
  }, [player, goingForward]);

  return <WelcomeVideoContext.Provider value={{ player }}>{children}</WelcomeVideoContext.Provider>;
}

export function useWelcomeVideoPlayer() {
  const ctx = useContext(WelcomeVideoContext);
  if (!ctx) {
    throw new Error('useWelcomeVideoPlayer must be used within a WelcomeVideoProvider');
  }
  return ctx;
}

