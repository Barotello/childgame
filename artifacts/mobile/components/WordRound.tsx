import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, Text, View, Pressable, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import LetterTile, { DropResult, MIN_TILE_SIZE } from './LetterTile';
import MascotGuide from './MascotGuide';
import type { WordItem } from '@/constants/words';
import { type Locale } from '@/constants/translations';
import { useColors } from '@/hooks/useColors';
import { playCorrectSound } from '@/lib/sounds';
import {
  shouldSpeakInstruction,
  speakLetter,
  speakSyllablesThenWord,
  speakText,
} from '@/lib/speech';
import { spellableLetters } from '@/constants/curriculum';
import { useI18n } from '@/lib/i18n';
import { useGameState } from '@/lib/gameState';
import Feather from '@expo/vector-icons/Feather';
import { gameTheme } from '@/constants/gameTheme';

const TILE_COLORS = ['#FF6F59', '#3AB0FF', '#FFC93C', '#B57BFF', '#FF8FB1', '#38C6B0'];

const DISTRACTOR_POOLS: Record<Locale, string[]> = {
  en: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''),
  tr: 'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ'.split(''),
  fr: 'ABCDEFGHIJKLMNOPQRSTUVWXYZÀÂÇÉÈÊËÎÏÔÖÙÛÜ'.split(''),
  es: 'ABCDEFGHIJKLMNOPQRSTUVWXYZÁÉÍÓÚÑÜ'.split(''),
  it: 'ABCDEFGHIJKLMNOPQRSTUVWXYZÀÈÉÌÒÙ'.split(''),
  de: 'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ'.split(''),
};

const DISTRACTOR_COUNT = 2;

type SlotMeasurement = { pageX: number; pageY: number; width: number; height: number };

type ShuffledTile = { key: string; letter: string; color: string };

function pickDistractors(letters: string[], locale: Locale): string[] {
  const used = new Set(letters);
  const pool = DISTRACTOR_POOLS[locale].filter((letter) => !used.has(letter));
  const picked: string[] = [];
  const poolCopy = [...pool];
  while (picked.length < DISTRACTOR_COUNT && poolCopy.length > 0) {
    const index = Math.floor(Math.random() * poolCopy.length);
    picked.push(poolCopy.splice(index, 1)[0]);
  }
  return picked;
}

function buildTray(letters: string[], locale: Locale): ShuffledTile[] {
  const distractors = pickDistractors(letters, locale);
  const allLetters = [...letters, ...distractors];

  const arr = allLetters.map((letter, index) => ({
    key: `${letter}-${index}-${Math.random().toString(36).slice(2, 7)}`,
    letter,
    color: TILE_COLORS[index % TILE_COLORS.length],
  }));

  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }

  return arr;
}

type WordRoundProps = {
  word: WordItem;
  onComplete: () => void;
  /** Skip advances without awarding coins / completion credit. */
  onSkip?: () => void;
};

export default function WordRound({ word, onComplete, onSkip }: WordRoundProps) {
  const {
    hintTokens,
    consumeHintToken,
    skipTokens,
    consumeSkipToken,
    recordWordAttempt,
    recordHintUse,
    recordSkipUse,
  } = useGameState();
  const colors = useColors();
  const { locale, t } = useI18n();
  const { width: windowWidth } = useWindowDimensions();
  const letters = spellableLetters(word, locale);
  const tiles = useMemo(() => buildTray(letters, locale), [word.id, locale]);

  const maxGap = 8;
  const availableWidth = Math.min(windowWidth, 560);
  const padding = 48;
  const rawSize = Math.floor((availableWidth - padding - maxGap * Math.max(0, letters.length - 1)) / Math.max(1, letters.length));
  // Keep every letter comfortably tappable; long words wrap instead of shrinking.
  const dynamicTileSize = Math.min(56, Math.max(MIN_TILE_SIZE, rawSize));
  const dynamicGap = Math.min(
    10,
    Math.max(6, Math.floor((availableWidth - padding - letters.length * dynamicTileSize) / Math.max(1, letters.length - 1))),
  );

  const [filled, setFilled] = useState<Array<string | null>>(() => letters.map(() => null));
  const filledRef = useRef<Array<string | null>>(filled);
  filledRef.current = filled;

  const usedTileKeys = useRef<Set<string>>(new Set());
  const [, forceRender] = useState(0);

  const slotRefs = useRef<Array<View | null>>([]);
  const slotMeasurements = useRef<SlotMeasurement[]>([]);
  const revealProgress = useSharedValue(0);
  const completionTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const feedbackTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hadWrongAttempt = useRef(false);
  const usedSupport = useRef(false);
  const [feedback, setFeedback] = useState<'correct' | 'wrong' | null>(null);
  // Wrong tries on the current slot; after two, the right tile starts bouncing.
  const [wrongStreak, setWrongStreak] = useState(0);
  const feedbackProgress = useSharedValue(0);

  useEffect(() => {
    return () => {
      if (completionTimeout.current) clearTimeout(completionTimeout.current);
      if (feedbackTimeout.current) clearTimeout(feedbackTimeout.current);
    };
  }, []);

  // Pre-readers can't read the prompt, so Mino says what to do (for the first
  // few rounds) and then the word.
  useEffect(() => {
    const label = word.spellings[locale];
    const prompt = shouldSpeakInstruction('spell') ? `${t('spellInstruction')} ${label}` : label;
    const timer = setTimeout(() => speakText(prompt, locale), 400);
    return () => clearTimeout(timer);
  }, [word.id, locale]);

  const measureSlots = () => {
    letters.forEach((_, index) => {
      const node = slotRefs.current[index] as any;
      if (node?.measureInWindow) {
        node.measureInWindow((x: number, y: number, width: number, height: number) => {
          slotMeasurements.current[index] = { pageX: x, pageY: y, width, height };
        });
      } else if (node?.measure) {
        node.measure((_x: number, _y: number, width: number, height: number, pageX: number, pageY: number) => {
          slotMeasurements.current[index] = { pageX, pageY, width, height };
        });
      }
    });
  };

  useEffect(() => {
    const timeout = setTimeout(measureSlots, 250);
    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [word.id, locale, dynamicTileSize]);

  const handleSlotsLayout = (_event: LayoutChangeEvent) => {
    measureSlots();
  };

  const showFeedback = (result: 'correct' | 'wrong') => {
    setFeedback(result);
    feedbackProgress.value = 0;
    feedbackProgress.value = withSequence(
      withSpring(1, { damping: 12, stiffness: 170 }),
      withTiming(1, { duration: 700 }),
      withTiming(0, { duration: 180 }),
    );
    if (feedbackTimeout.current) clearTimeout(feedbackTimeout.current);
    feedbackTimeout.current = setTimeout(() => setFeedback(null), 1100);
  };

  const handleLearningFeedback = (result: 'correct' | 'wrong') => {
    showFeedback(result);
    if (result === 'wrong') {
      hadWrongAttempt.current = true;
      setWrongStreak((count) => count + 1);
      speakText(t('notThisOne'), locale);
    }
  };

  const applyLetterAtIndex = (index: number, letter: string, tileKey?: string) => {
    const next = [...filledRef.current];
    next[index] = letter;
    filledRef.current = next;
    setFilled(next);
    setWrongStreak(0);
    if (tileKey) usedTileKeys.current.add(tileKey);

    const total = letters.length;
    const doneCount = next.filter(Boolean).length;
    revealProgress.value = withTiming(doneCount / total, { duration: 250 });
    if (doneCount < total) speakLetter(letter, locale);

    if (doneCount === total) {
      if (completionTimeout.current) clearTimeout(completionTimeout.current);
      recordWordAttempt(word.id, !hadWrongAttempt.current && !usedSupport.current);
      speakSyllablesThenWord(word.spellings[locale], locale).then(() => {
        completionTimeout.current = setTimeout(onComplete, 250);
      });
    }
  };

  const handleHintPress = () => {
    if (hintTokens <= 0) return;
    const emptyIndex = filledRef.current.findIndex((value) => value === null);
    if (emptyIndex === -1) return;

    const consumed = consumeHintToken();
    if (!consumed) return;
    usedSupport.current = true;
    recordHintUse(word.id);

    const targetLetter = letters[emptyIndex];
    const matchingTile = tiles.find(
      (tile) => tile.letter === targetLetter && !usedTileKeys.current.has(tile.key),
    );

    applyLetterAtIndex(emptyIndex, targetLetter, matchingTile?.key);
    playCorrectSound();
    showFeedback('correct');
    forceRender((n) => n + 1);
  };

  const handleSkipPress = () => {
    if (skipTokens <= 0) return;
    const consumed = consumeSkipToken();
    if (!consumed) return;
    recordSkipUse(word.id);

    if (completionTimeout.current) clearTimeout(completionTimeout.current);
    if (onSkip) {
      onSkip();
    } else {
      onComplete();
    }
  };

  // Letters are filled strictly left to right so children follow reading
  // direction. A correct letter dropped anywhere snaps into the glowing slot.
  const attemptDrop = (letter: string, centerX: number, centerY: number, tileKey?: string): DropResult => {
    const index = filledRef.current.findIndex((value) => value === null);
    if (index === -1 || letters[index] !== letter) {
      return { correct: false, dx: 0, dy: 0 };
    }

    applyLetterAtIndex(index, letter, tileKey);
    forceRender((n) => n + 1);

    const box = slotMeasurements.current[index];
    if (!box) return { correct: true, dx: 0, dy: 0 };
    const slotCenterX = box.pageX + box.width / 2;
    const slotCenterY = box.pageY + box.height / 2;
    return { correct: true, dx: slotCenterX - centerX, dy: slotCenterY - centerY };
  };

  /** Tap: place the letter into the glowing slot if it's the one that comes next. */
  const handleTapPlace = (letter: string, tileKey?: string): boolean => {
    const emptyIndex = filledRef.current.findIndex((value) => value === null);
    if (emptyIndex === -1 || letters[emptyIndex] !== letter) return false;

    const chosenKey = tileKey || tiles.find(
      (tile) => tile.letter === letter && !usedTileKeys.current.has(tile.key),
    )?.key;

    applyLetterAtIndex(emptyIndex, letter, chosenKey);
    forceRender((n) => n + 1);
    return true;
  };

  const imageWrapStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + revealProgress.value * 0.08 }],
  }));

  const silhouetteStyle = useAnimatedStyle(() => ({
    opacity: 1 - revealProgress.value,
  }));

  const emojiStyle = useAnimatedStyle(() => ({
    opacity: 0.7 + 0.3 * revealProgress.value,
  }));

  const feedbackStyle = useAnimatedStyle(() => ({
    opacity: feedbackProgress.value,
    transform: [
      { translateY: (1 - feedbackProgress.value) * 8 },
      { scale: 0.94 + feedbackProgress.value * 0.06 },
    ],
  }));

  const wordLabel = word.spellings[locale];
  const nextSlot = filled.findIndex((value) => value === null);
  const nextLetter = nextSlot >= 0 ? letters[nextSlot] : undefined;
  const helpTileKey =
    wrongStreak >= 2 && nextLetter
      ? tiles.find((tile) => tile.letter === nextLetter && !usedTileKeys.current.has(tile.key))?.key
      : undefined;

  return (
    <View style={styles.container}>
      <View style={[styles.screenCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.mascotWrapper}>
          <MascotGuide
            message={`${t('minoSays')}: ${t('spellInstruction')}`}
            onPress={() => speakText(`${t('spellInstruction')} ${wordLabel}`, locale)}
          />
        </View>

        <View
          style={[
            styles.screenInner,
            { borderColor: gameTheme.colors.sky, backgroundColor: gameTheme.colors.skySoft },
          ]}
        >
          <Animated.View style={[styles.imageWrap, imageWrapStyle]}>
            {word.image ? (
              <View style={styles.imageContainer}>
                <Image source={word.image} style={styles.image} contentFit="contain" />
                {word.category === 'animals' ? (
                  <Animated.View
                    style={[StyleSheet.absoluteFillObject, styles.silhouetteOverlay, silhouetteStyle]}
                    pointerEvents="none"
                  >
                    <Image
                      source={word.image}
                      style={styles.image}
                      contentFit="contain"
                      tintColor="#2D3142"
                    />
                  </Animated.View>
                ) : null}
              </View>
            ) : word.swatch ? (
              <Animated.View
                style={[
                  styles.swatchWrap,
                  {
                    backgroundColor: word.swatch,
                    opacity: 0.6 + 0.4 * revealProgress.value,
                  },
                ]}
              />
            ) : (
              <Animated.Text style={[{ fontSize: 84, textAlign: 'center', lineHeight: 140 }, emojiStyle]}>
                {word.emoji}
              </Animated.Text>
            )}
          </Animated.View>
        </View>

        <View style={[styles.slotsRow, { gap: dynamicGap }]} onLayout={handleSlotsLayout}>
          {letters.map((letter, index) => {
            const value = filled[index];
            const isNext = index === nextSlot;
            return (
              <View
                key={`slot-${index}`}
                ref={(node) => {
                  slotRefs.current[index] = node;
                }}
                style={[
                  styles.slot,
                  {
                    borderColor: value ? '#38C6B0' : isNext ? gameTheme.colors.sunshine : colors.border,
                    backgroundColor: value ? '#E4FBEE' : isNext ? '#FFF6D6' : '#F7F8FC',
                    borderWidth: isNext ? 4 : 3,
                    width: dynamicTileSize,
                    height: dynamicTileSize,
                    borderRadius: dynamicTileSize / 2,
                    minWidth: MIN_TILE_SIZE,
                    minHeight: MIN_TILE_SIZE,
                  },
                ]}
              >
                {/* Faded guide letter: children match the shape instead of having to read. */}
                <Text
                  style={[
                    styles.slotLetter,
                    { fontSize: dynamicTileSize * 0.48 },
                    !value && styles.guideLetter,
                  ]}
                >
                  {value ?? letter}
                </Text>
              </View>
            );
          })}
        </View>
      </View>

      <View style={styles.playZone}>
        <View style={styles.feedbackSlot} pointerEvents="none">
          {feedback ? (
            <Animated.View
              style={[
                styles.feedbackPill,
                feedback === 'correct' ? styles.feedbackCorrect : styles.feedbackWrong,
                feedbackStyle,
              ]}
            >
              <Feather
                name={feedback === 'correct' ? 'check-circle' : 'refresh-cw'}
                size={20}
                color={feedback === 'correct' ? gameTheme.colors.mint : gameTheme.colors.retry}
              />
              <Text
                style={[
                  styles.feedbackText,
                  { color: feedback === 'correct' ? '#238A59' : '#A95D37' },
                ]}
              >
                {t(feedback === 'correct' ? 'correctLetter' : 'tryAnotherLetter')}
              </Text>
            </Animated.View>
          ) : null}
        </View>

        <Text style={styles.dragHint}>{t('dragHint')}</Text>

        <View style={[styles.tray, { gap: dynamicGap }]}>
          {tiles.map((tile) => (
            <View
              key={tile.key}
              style={[styles.trayItem, { width: dynamicTileSize, height: dynamicTileSize }]}
            >
              <LetterTile
                letter={tile.letter}
                color={tile.color}
                tileKey={tile.key}
                locked={usedTileKeys.current.has(tile.key)}
                size={dynamicTileSize}
                onAttemptDrop={attemptDrop}
                onTapPlace={handleTapPlace}
                onFeedback={handleLearningFeedback}
                highlighted={tile.key === helpTileKey}
              />
            </View>
          ))}
        </View>

        <View style={styles.actionsRow}>
          <Pressable
            onPress={handleHintPress}
            disabled={hintTokens <= 0}
            style={[
              styles.actionButton,
              {
                backgroundColor: gameTheme.colors.sky,
                opacity: hintTokens <= 0 ? 0.4 : 1,
              },
            ]}
            accessibilityLabel={`${t('hint')} ${hintTokens}`}
          >
            <Feather name="help-circle" size={18} color="#FFFFFF" />
            <Text style={styles.actionText}>
              {t('hint')} ({hintTokens})
            </Text>
          </Pressable>

          <Pressable
            onPress={handleSkipPress}
            disabled={skipTokens <= 0}
            style={[
              styles.actionButton,
              styles.skipButton,
              { opacity: skipTokens <= 0 ? 0.4 : 1 },
            ]}
            accessibilityLabel={`${t('skip')} ${skipTokens}`}
          >
            <Feather name="skip-forward" size={18} color={gameTheme.colors.ink} />
            <Text style={[styles.actionText, { color: gameTheme.colors.ink }]}>
              {t('skip')} ({skipTokens})
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingHorizontal: 16,
    overflow: 'visible',
  },
  screenCard: {
    width: '100%',
    borderRadius: gameTheme.radius.card,
    borderWidth: 2,
    padding: 14,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    marginTop: 4,
  },
  guideRow: {
    width: '100%',
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 10,
    gap: 9,
  },
  mascotWrapper: {
    width: '100%',
    paddingBottom: 8,
  },
  screenInner: {
    width: '100%',
    height: 148,
    borderRadius: 20,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  hearButton: {
    width: gameTheme.touchTarget,
    height: gameTheme.touchTarget,
    borderRadius: 24,
    backgroundColor: gameTheme.colors.sky,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 5,
    elevation: 4,
  },
  imageWrap: {
    width: 140,
    height: 140,
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageContainer: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  silhouetteOverlay: {
    width: '100%',
    height: '100%',
  },
  swatchWrap: {
    width: 120,
    height: 120,
    borderRadius: 60,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  dragHint: {
    color: gameTheme.colors.inkSoft,
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 10,
    textAlign: 'center',
  },
  slotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    paddingTop: 12,
    paddingBottom: 4,
    paddingHorizontal: 4,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 16,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: gameTheme.touchTarget,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: gameTheme.radius.pill,
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 3,
  },
  actionText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: 'bold',
  },
  slot: {
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotLetter: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1F8A55',
  },
  guideLetter: {
    color: gameTheme.colors.inkSoft,
    opacity: 0.28,
  },
  tray: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    paddingVertical: 4,
    width: '100%',
    overflow: 'visible',
  },
  trayItem: {
    overflow: 'visible',
  },
  playZone: {
    width: '100%',
    alignItems: 'center',
    paddingTop: 2,
  },
  feedbackSlot: {
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  feedbackPill: {
    minHeight: 36,
    maxWidth: '96%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderRadius: gameTheme.radius.pill,
    borderWidth: 2,
    paddingHorizontal: 14,
  },
  feedbackCorrect: {
    backgroundColor: gameTheme.colors.mintSoft,
    borderColor: '#B7EBCF',
  },
  feedbackWrong: {
    backgroundColor: gameTheme.colors.retrySoft,
    borderColor: '#F6C8AA',
  },
  feedbackText: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'center',
  },
  skipButton: {
    backgroundColor: gameTheme.colors.sunshine,
  },
});
