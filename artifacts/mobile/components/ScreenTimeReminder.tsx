import React, { useEffect, useRef, useState } from 'react';
import { AppState, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';
import Feather from '@expo/vector-icons/Feather';
import { VideoView, useVideoPlayer } from 'expo-video';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ParentGate from '@/components/ParentGate';
import { useGameState } from '@/lib/gameState';
import { useI18n } from '@/lib/i18n';
import {
  EMPTY_SCREEN_TIME,
  finishBreak,
  isOnBreak,
  resumeSession,
  tickSession,
  type ScreenTimeState,
} from '@/constants/screenTime';

const BREAK_VIDEO = require('../assets/videos/break_time.mp4');
const STORAGE_KEY = 'kelime-bulmaca:screen-time:v1';
const TICK_MS = 5_000;

export default function ScreenTimeReminder() {
  const insets = useSafeAreaInsets();
  const { screenTimeMinutes, loaded } = useGameState();
  const { t } = useI18n();
  const [visible, setVisible] = useState(false);
  const [phase, setPhase] = useState<'video' | 'card'>('video');
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [showParentGate, setShowParentGate] = useState(false);
  const sessionRef = useRef<ScreenTimeState>(EMPTY_SCREEN_TIME);
  const readyRef = useRef(false);
  const limitMs = Math.max(1, screenTimeMinutes) * 60_000;
  const limitRef = useRef(limitMs);
  limitRef.current = limitMs;

  const player = useVideoPlayer(BREAK_VIDEO, (videoPlayer) => {
    videoPlayer.loop = false;
  });

  const save = (state: ScreenTimeState) => {
    sessionRef.current = state;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
  };

  const showBreak = (fromStart: boolean) => {
    setPhase(fromStart ? 'video' : 'card');
    setVisible(true);
  };

  // Restore saved play time, then keep counting while the app is in front.
  useEffect(() => {
    if (!loaded) return;
    let cancelled = false;

    const resume = () => {
      const next = resumeSession(sessionRef.current, Date.now());
      save(next);
      if (isOnBreak(next, Date.now())) showBreak(false);
    };

    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (cancelled) return;
        if (raw) sessionRef.current = { ...EMPTY_SCREEN_TIME, ...(JSON.parse(raw) as ScreenTimeState) };
      })
      .catch(() => {})
      .finally(() => {
        if (cancelled) return;
        readyRef.current = true;
        resume();
      });

    const tick = () => {
      if (!readyRef.current || AppState.currentState !== 'active') return;
      const { state, startedBreak } = tickSession(sessionRef.current, Date.now(), limitRef.current);
      save(state);
      if (startedBreak) showBreak(true);
    };
    const timer = setInterval(tick, TICK_MS);

    const subscription = AppState.addEventListener('change', (state) => {
      if (!readyRef.current) return;
      if (state === 'active') resume();
      else tick();
    });

    return () => {
      cancelled = true;
      clearInterval(timer);
      subscription.remove();
    };
  }, [loaded]);

  // Countdown shown on the break card.
  useEffect(() => {
    if (!visible) return;
    const update = () =>
      setSecondsLeft(Math.max(0, Math.ceil((sessionRef.current.breakUntil - Date.now()) / 1000)));
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [visible]);

  // Video playback lifecycle
  useEffect(() => {
    if (visible && phase === 'video') {
      try {
        player.replay();
      } catch {
        // Fallback to card if video cannot start
        setPhase('card');
      }
    } else {
      player.pause();
    }
  }, [visible, phase, player]);

  // When video reaches end, transition to the child-friendly break card quietly
  useEffect(() => {
    const subscription = player.addListener('playToEnd', () => {
      setPhase('card');
    });
    return () => subscription.remove();
  }, [player]);

  const handleVideoSkip = () => {
    player.pause();
    setPhase('card');
  };

  const continueAfterBreak = () => {
    save(finishBreak(sessionRef.current, Date.now()));
    setShowParentGate(false);
    setVisible(false);
    setPhase('video');
  };
  const breakOver = secondsLeft <= 0;
  const countdown = `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}`;

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent>
      {phase === 'video' ? (
        <View style={styles.videoRoot}>
          <VideoView
            player={player}
            style={styles.video}
            contentFit="contain"
            nativeControls={false}
            playsInline
          />
          <Pressable
            onPress={handleVideoSkip}
            style={({ pressed }) => [
              styles.skipButton,
              { top: Math.max(insets.top, 16) + 12 },
              pressed && styles.buttonPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel={t('skip')}
          >
            <Text style={styles.skipText}>{t('skip')}</Text>
            <Feather name="skip-forward" size={18} color="#FFFFFF" />
          </Pressable>
        </View>
      ) : (
        <View style={styles.backdrop}>
          <View style={styles.card}>
            {/* Playful Glowing Break Mascot Emojis */}
            <View style={styles.emojisHeaderRow}>
              <View style={styles.iconCircle}>
                <Text style={styles.bigSunEmoji}>☀️</Text>
              </View>
            </View>

            {/* Child-Friendly Title */}
            <Text style={styles.title}>{t('breakTimeTitle')}</Text>

            {/* Visual Rest Activities for Kids */}
            <View style={styles.activitiesPillRow}>
              <View style={styles.activityChip}>
                <Text style={styles.chipEmoji}>💧</Text>
                <Text style={styles.chipText}>{t('breakDrinkWater')}</Text>
              </View>
              <View style={styles.activityChip}>
                <Text style={styles.chipEmoji}>👀</Text>
                <Text style={styles.chipText}>{t('breakRestEyes')}</Text>
              </View>
              <View style={styles.activityChip}>
                <Text style={styles.chipEmoji}>🤸</Text>
                <Text style={styles.chipText}>{t('breakStretch')}</Text>
              </View>
            </View>

            <Text style={styles.body}>{t('breakTimeBody')}</Text>

            {/* Big Green Ready Button */}
            <Pressable
              onPress={continueAfterBreak}
              disabled={!breakOver}
              style={({ pressed }) => [
                styles.continueBtn,
                !breakOver && styles.continueBtnWaiting,
                pressed && breakOver && styles.buttonPressed,
              ]}
              accessibilityRole="button"
              accessibilityState={{ disabled: !breakOver }}
              accessibilityLabel={breakOver ? t('breakTimeButton') : t('breakWaitButton', { n: countdown })}
            >
              <LinearGradient
                colors={breakOver ? ['#06D6A0', '#00BFA5', '#048A64'] : ['#C9C2D6', '#B3AAC4', '#9F96B3']}
                style={styles.btnGradient}
              >
                <Text style={styles.continueBtnText}>
                  {breakOver ? t('breakTimeButton') : t('breakWaitButton', { n: countdown })}
                </Text>
                {breakOver ? <Feather name="arrow-right" size={24} color="#FFFFFF" /> : null}
              </LinearGradient>
            </Pressable>

            {!breakOver ? (
              <Pressable
                onPress={() => setShowParentGate(true)}
                style={styles.parentLink}
                accessibilityRole="button"
                accessibilityLabel={t('breakParentContinue')}
                hitSlop={8}
              >
                <Feather name="shield" size={14} color="#8B809C" />
                <Text style={styles.parentLinkText}>{t('breakParentContinue')}</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      )}
      <ParentGate
        visible={showParentGate}
        onClose={() => setShowParentGate(false)}
        onSuccess={continueAfterBreak}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  videoRoot: {
    flex: 1,
    backgroundColor: '#0F0C20',
    alignItems: 'center',
    justifyContent: 'center',
  },
  video: {
    width: '100%',
    height: '100%',
  },
  skipButton: {
    position: 'absolute',
    right: 20,
    minHeight: 46,
    paddingHorizontal: 20,
    borderRadius: 23,
    backgroundColor: 'rgba(23,17,43,0.85)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.4)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 6,
  },
  skipText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900',
  },
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    backgroundColor: 'rgba(28, 18, 51, 0.78)',
  },
  card: {
    width: '100%',
    maxWidth: 380,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 36,
    borderWidth: 3,
    borderBottomWidth: 9,
    borderColor: '#FFE0A3',
    paddingHorizontal: 24,
    paddingVertical: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 18,
    elevation: 10,
  },
  emojisHeaderRow: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  iconCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF4C9',
    borderWidth: 3.5,
    borderColor: '#F8D150',
  },
  bigSunEmoji: {
    fontSize: 52,
  },
  title: {
    color: '#2B2D42',
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '900',
    textAlign: 'center',
  },
  activitiesPillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginVertical: 18,
  },
  activityChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F3F8FD',
    borderWidth: 2,
    borderColor: '#CCE4FC',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
  },
  chipEmoji: {
    fontSize: 22,
  },
  chipText: {
    color: '#1D68C4',
    fontSize: 15,
    fontWeight: '900',
  },
  body: {
    color: '#6C757D',
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 24,
    paddingHorizontal: 8,
  },
  continueBtn: {
    width: '100%',
    borderRadius: 28,
    overflow: 'hidden',
    shadowColor: '#06D6A0',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 5,
  },
  btnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingVertical: 18,
    borderRadius: 28,
  },
  continueBtnText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '900',
  },
  continueBtnWaiting: {
    shadowOpacity: 0,
    elevation: 0,
  },
  parentLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 16,
    paddingVertical: 6,
  },
  parentLinkText: {
    color: '#8B809C',
    fontSize: 13,
    fontWeight: '800',
  },
  buttonPressed: {
    transform: [{ scale: 0.96 }],
    opacity: 0.85,
  },
});
