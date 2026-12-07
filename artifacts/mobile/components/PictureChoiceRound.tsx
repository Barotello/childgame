import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import Feather from '@expo/vector-icons/Feather';
import * as Haptics from 'expo-haptics';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { buildPictureChoices } from '@/constants/curriculum';
import type { WordItem } from '@/constants/words';
import words from '@/constants/words';
import { useGameState } from '@/lib/gameState';
import type { Locale } from '@/constants/translations';
import { useI18n } from '@/lib/i18n';
import { playCorrectSound, playWrongSound } from '@/lib/sounds';
import { speakWord } from '@/lib/speech';
import { useResponsive } from '@/hooks/useResponsive';
import WordVisual from './WordVisual';

/** Seconds of no interaction before Mino repeats the word, then shows the answer. */
const REPEAT_AFTER_MS = 6000;
const HINT_AFTER_MS = 12000;
const SOLVED_HOLD_MS = 1200;

type PictureChoiceRoundProps = {
  word: WordItem;
  /** `listen` hides the written word so the child relies on hearing it. */
  mode: 'picture' | 'listen';
  onComplete: () => void;
};

function haptic(kind: 'tap' | 'success' | 'error') {
  if (Platform.OS === 'web') return;
  try {
    if (kind === 'success') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else if (kind === 'error') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } catch {
    // Haptics are a nice-to-have.
  }
}

function ChoiceCard({
  choice,
  isWrong,
  hinted,
  locked,
  onPress,
  locale,
  maxHeight,
}: {
  choice: WordItem;
  isWrong: boolean;
  hinted: boolean;
  locked: boolean;
  onPress: () => void;
  locale: Locale;
  maxHeight: number;
}) {
  const scale = useSharedValue(1);
  const glow = useSharedValue(0);

  useEffect(() => {
    if (isWrong) {
      scale.value = withSequence(
        withTiming(1.04, { duration: 60 }),
        withSpring(0.82, { damping: 12, stiffness: 120 }),
      );
    } else {
      scale.value = withSpring(1);
    }
  }, [isWrong]);

  useEffect(() => {
    if (hinted) {
      glow.value = withRepeat(
        withSequence(withTiming(1, { duration: 550 }), withTiming(0.25, { duration: 550 })),
        -1,
        true,
      );
      scale.value = withRepeat(
        withSequence(withTiming(1.05, { duration: 550 }), withTiming(1, { duration: 550 })),
        -1,
        true,
      );
    } else {
      cancelAnimation(glow);
      glow.value = withTiming(0, { duration: 150 });
    }
  }, [hinted]);

  const animatedCardStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));
  const glowStyle = useAnimatedStyle(() => ({ opacity: glow.value }));

  return (
    <Animated.View style={[styles.choiceWrap, { maxHeight }, animatedCardStyle]}>
      <Pressable
        onPress={onPress}
        disabled={locked || isWrong}
        accessibilityRole="button"
        accessibilityLabel={choice.spellings[locale]}
        style={({ pressed }) => [
          styles.choice,
          isWrong && styles.choiceWrong,
          pressed && !locked && !isWrong && styles.choicePressed,
        ]}
      >
        <Animated.View pointerEvents="none" style={[styles.hintGlow, glowStyle]} />
        <WordVisual word={choice} style={styles.visual} emojiSize={choice.category === 'flags' ? 98 : 82} />
        {isWrong ? (
          <View style={styles.statusWrongBadge}>
            <Feather name="x" size={18} color="#FFFFFF" />
          </View>
        ) : null}
      </Pressable>
    </Animated.View>
  );
}

export default function PictureChoiceRound({ word, mode, onComplete }: PictureChoiceRoundProps) {
  const { locale, t } = useI18n();
  const { isTablet, scale } = useResponsive();
  const { recordWordAttempt } = useGameState();
  // New random distractors and answer position every time a round starts.
  const choices = useMemo(() => buildPictureChoices(words, word), [word.id]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [wrongIds, setWrongIds] = useState<string[]>([]);
  const [hinted, setHinted] = useState(false);
  const [locked, setLocked] = useState(false);
  const [idleTick, setIdleTick] = useState(0);
  const finishTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mascotScale = useSharedValue(1);
  const speakerPulse = useSharedValue(1);
  const heroScale = useSharedValue(0.7);
  const heroOpacity = useSharedValue(0);
  const gridOpacity = useSharedValue(1);
  const wordLabel = word.spellings[locale];
  const isSolved = selectedId === word.id;
  const isListen = mode === 'listen';

  const sayWord = () => {
    speakWord(wordLabel, locale);
    mascotScale.value = withSequence(withSpring(1.15), withSpring(1));
  };

  useEffect(() => {
    const timer = setTimeout(sayWord, 350);
    return () => {
      clearTimeout(timer);
      if (finishTimer.current) clearTimeout(finishTimer.current);
    };
  }, [word.id, locale, wordLabel]);

  useEffect(() => {
    if (!isListen) return;
    speakerPulse.value = withRepeat(
      withSequence(withTiming(1.08, { duration: 650 }), withTiming(1, { duration: 650 })),
      -1,
      true,
    );
  }, [isListen]);

  // Gentle help when the child stops interacting: repeat the word, then
  // make the right picture glow. Restarts after every tap.
  useEffect(() => {
    if (locked) return;
    const repeat = setTimeout(sayWord, REPEAT_AFTER_MS);
    const hint = setTimeout(() => {
      setHinted(true);
      sayWord();
    }, HINT_AFTER_MS);
    return () => {
      clearTimeout(repeat);
      clearTimeout(hint);
    };
  }, [idleTick, locked, word.id]);

  const mascotStyle = useAnimatedStyle(() => ({
    transform: [{ scale: mascotScale.value }],
  }));
  const speakerStyle = useAnimatedStyle(() => ({
    transform: [{ scale: speakerPulse.value }],
  }));
  const heroAnimatedStyle = useAnimatedStyle(() => ({
    opacity: heroOpacity.value,
    transform: [{ scale: heroScale.value }],
  }));
  const gridAnimatedStyle = useAnimatedStyle(() => ({
    opacity: gridOpacity.value,
  }));

  const choose = (choice: WordItem) => {
    if (locked || wrongIds.includes(choice.id)) return;
    setSelectedId(choice.id);
    setIdleTick((value) => value + 1);

    if (choice.id === word.id) {
      setLocked(true);
      setHinted(false);
      recordWordAttempt(word.id, !hinted && wrongIds.length === 0);
      playCorrectSound();
      haptic('success');

      gridOpacity.value = withTiming(0, { duration: 280 });
      heroOpacity.value = withTiming(1, { duration: 320 });
      heroScale.value = withSpring(1, { damping: 14, stiffness: 70 });
      mascotScale.value = withSequence(withSpring(1.25), withSpring(1));

      finishTimer.current = setTimeout(onComplete, SOLVED_HOLD_MS);
      return;
    }

    recordWordAttempt(word.id, false);
    playWrongSound();
    haptic('error');
    setWrongIds((current) => [...current, choice.id]);
    mascotScale.value = withSequence(withSpring(0.9), withSpring(1));
    // Hearing the target again right after a miss is how the word sticks.
    setTimeout(() => speakWord(wordLabel, locale), 450);
  };

  const mascotSize = Math.round(62 * scale);
  const listenSize = Math.round(56 * scale);
  const cardMaxHeight = isTablet ? 340 : 235;

  return (
    <View style={styles.container}>
      <View style={styles.promptCard}>
        <Animated.View style={[{ width: mascotSize, height: mascotSize }, mascotStyle]}>
          <Image source={require('../assets/images/mino.webp')} style={styles.mascot} contentFit="contain" />
        </Animated.View>

        <View style={styles.wordNameCenterWrap}>
          {isListen && !isSolved ? (
            <Pressable
              onPress={sayWord}
              accessibilityRole="button"
              accessibilityLabel={t('hearWord')}
              style={styles.listenPrompt}
            >
              <Animated.Text style={[styles.listenEar, { fontSize: 40 * scale }, speakerStyle]}>👂</Animated.Text>
              <Text style={[styles.listenPromptText, { fontSize: 18 * scale }]}>{t('listenPrompt')}</Text>
            </Pressable>
          ) : (
            <Text style={[styles.wordNameCenterText, { fontSize: 34 * scale }]}>{wordLabel}</Text>
          )}
        </View>

        <Pressable
          onPress={sayWord}
          style={({ pressed }) => [
            styles.listenButtonPill,
            { width: listenSize, height: listenSize, borderRadius: listenSize / 2 },
            pressed && { transform: [{ scale: 0.96 }] },
          ]}
          accessibilityRole="button"
          accessibilityLabel={t('hearWord')}
        >
          <LinearGradient colors={['#FF9F1C', '#FF7A00', '#F26419']} style={styles.listenGradient}>
            <Text style={{ fontSize: 26 * scale }}>🔊</Text>
          </LinearGradient>
        </Pressable>
      </View>

      <View style={styles.gridContainer}>
        <Animated.View style={[styles.grid, gridAnimatedStyle]} pointerEvents={isSolved ? 'none' : 'auto'}>
          {choices.map((choice) => (
            <ChoiceCard
              key={choice.id}
              choice={choice}
              isWrong={wrongIds.includes(choice.id)}
              hinted={hinted && choice.id === word.id}
              locked={locked}
              onPress={() => {
                haptic('tap');
                choose(choice);
              }}
              locale={locale}
              maxHeight={cardMaxHeight}
            />
          ))}
        </Animated.View>

        {isSolved ? (
          <Animated.View style={[styles.fullCenteredCard, heroAnimatedStyle]}>
            <View style={styles.heroCheckBadge}>
              <Feather name="check" size={30} color="#FFFFFF" />
            </View>
            <View style={styles.heroImageWrap}>
              <WordVisual word={word} style={styles.heroVisual} emojiSize={word.category === 'flags' ? 165 : 135} />
            </View>
            <View style={styles.heroLabelRow}>
              <Text style={[styles.heroWordLabel, { fontSize: 28 * scale }]}>{wordLabel}</Text>
            </View>
          </Animated.View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16, paddingBottom: 8 },
  promptCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginBottom: 8,
  },
  mascot: { width: '100%', height: '100%' },
  wordNameCenterWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  wordNameCenterText: {
    color: '#382210',
    fontWeight: '900',
    textTransform: 'capitalize',
    textAlign: 'center',
    letterSpacing: 0.8,
    textShadowColor: 'rgba(255, 255, 255, 0.9)',
    textShadowOffset: { width: 0, height: 1.5 },
    textShadowRadius: 2,
  },
  listenPrompt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFFD9',
    borderRadius: 999,
    borderWidth: 2,
    borderColor: '#FFD8A8',
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  listenEar: { textAlign: 'center' },
  listenPromptText: { color: '#8C4A00', fontWeight: '900' },
  listenButtonPill: {
    overflow: 'hidden',
    shadowColor: '#FF7A00',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  listenGradient: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#FFAE4A',
  },
  gridContainer: {
    flex: 1,
    position: 'relative',
    marginTop: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grid: {
    width: '100%',
    height: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceWrap: {
    width: '48%',
    height: '48%',
    minHeight: 145,
  },
  choice: {
    width: '100%',
    height: '100%',
    backgroundColor: '#FFFFFF',
    borderWidth: 3,
    borderBottomWidth: 7,
    borderColor: '#E5D7C4',
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 5,
    elevation: 3,
  },
  choicePressed: {
    transform: [{ scale: 0.96 }, { translateY: 2 }],
  },
  choiceWrong: {
    borderColor: '#FF4D6D',
    backgroundColor: '#FFF0F2',
    borderBottomWidth: 3,
    opacity: 0.55,
  },
  hintGlow: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: 22,
    borderWidth: 6,
    borderColor: '#FFC93C',
    backgroundColor: '#FFF6D6',
  },
  statusWrongBadge: {
    position: 'absolute',
    right: 8,
    top: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FF4D6D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  visual: { width: '80%', height: '80%' },
  fullCenteredCard: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 99,
    backgroundColor: '#FFFDF5',
    borderWidth: 3.5,
    borderBottomWidth: 8,
    borderColor: '#FFD166',
    borderBottomColor: '#F59F00',
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'space-evenly',
    padding: 16,
    shadowColor: '#FF9F1C',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 14,
    elevation: 8,
  },
  heroCheckBadge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#06D6A0',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
  },
  heroImageWrap: {
    width: '80%',
    height: '58%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroVisual: {
    width: '100%',
    height: '100%',
  },
  heroLabelRow: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 26,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 2.5,
    borderColor: '#FFE082',
  },
  heroWordLabel: {
    color: '#2B1E16',
    fontWeight: '900',
    textTransform: 'capitalize',
    letterSpacing: 0.5,
  },
});
