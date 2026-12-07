import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import PictureChoiceRound from '@/components/PictureChoiceRound';
import WordRound from '@/components/WordRound';
import Celebration from '@/components/Celebration';
import InstructionVideoOverlay from '@/components/InstructionVideoOverlay';
import ChapterCompletionCard from '@/components/ChapterCompletionCard';
import ResponsiveContainer from '@/components/ResponsiveContainer';
import words, { type WordItem } from '@/constants/words';
import { useColors } from '@/hooks/useColors';
import { playCelebrateSound } from '@/lib/sounds';
import {
  CHAPTER_REWARD_COINS,
  LEVEL_REWARD_COINS,
  completesChapter,
  useGameState,
} from '@/lib/gameState';
import { useI18n } from '@/lib/i18n';
import { gameTheme } from '@/constants/gameTheme';
import { learningActivityFor, locateWord } from '@/constants/curriculum';
import { useResponsive } from '@/hooks/useResponsive';

const INSTRUCTION_VIDEO_KEY = 'kelime-bulmaca:instruction-video-seen:v1';

const CATEGORY_STEP_ICONS: Record<string, { upcoming: string; current: string; completed: string }> = {
  animals: { completed: '⭐', current: '🌟', upcoming: '🐾' },
  fruits: { completed: '⭐', current: '🌟', upcoming: '🌱' },
  numbers: { completed: '⭐', current: '🌟', upcoming: '🎲' },
  colors: { completed: '⭐', current: '🌟', upcoming: '🎨' },
  flags: { completed: '⭐', current: '🌟', upcoming: '🚩' },
  body: { completed: '⭐', current: '🌟', upcoming: '❤️' },
};

type ResultCard = {
  kind: 'chapter' | 'category';
  words: WordItem[];
  coinsEarned: number;
  nextChapterIndex?: number;
  unlockedNext: boolean;
};

export default function PlayScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t, locale } = useI18n();
  const { isTablet } = useResponsive();
  const {
    currentLevel,
    selectedCategory,
    completedLevels,
    completeLevel,
    setCurrentLevel,
    coins,
  } = useGameState();

  const currentWord = words[currentLevel];
  const stepIcons = CATEGORY_STEP_ICONS[selectedCategory] || CATEGORY_STEP_ICONS.animals;
  const [celebration, setCelebration] = useState<{ word: WordItem; coins: number } | null>(null);
  const [resultCard, setResultCard] = useState<ResultCard | null>(null);
  const [instructionChecked, setInstructionChecked] = useState(false);
  const [showInstructionVideo, setShowInstructionVideo] = useState(false);

  useEffect(() => {
    setResultCard(null);
  }, [selectedCategory]);

  useEffect(() => {
    AsyncStorage.getItem(INSTRUCTION_VIDEO_KEY)
      .then((seen) => setShowInstructionVideo(!seen))
      .catch(() => setShowInstructionVideo(true))
      .finally(() => setInstructionChecked(true));
  }, []);

  const location = useMemo(
    () => locateWord(words, completedLevels, currentLevel),
    [completedLevels, currentLevel],
  );
  const chapter = location?.chapters[location.chapterIndex];
  const chapterEntries = chapter?.entries ?? [];
  const position = location?.position ?? 0;
  const isPlayable = Boolean(currentWord && currentWord.category === selectedCategory && chapter);
  // A skipped letter round comes back as a picture round, so the chapter can still be finished.
  const [skippedSpellLevel, setSkippedSpellLevel] = useState<number | null>(null);
  const plannedActivity = currentWord
    ? learningActivityFor(currentWord, position, chapterEntries.length)
    : 'picture';
  const activity = plannedActivity === 'spell' && skippedSpellLevel === currentLevel ? 'picture' : plannedActivity;

  const latestRef = useRef({ currentLevel, completedLevels });
  latestRef.current = { currentLevel, completedLevels };
  const completingRef = useRef(false);
  const pendingAdvanceRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    completingRef.current = false;
  }, [currentWord?.id, selectedCategory]);

  const openChapter = (chapterIndex: number, completed: readonly number[]) => {
    const target = location?.chapters[chapterIndex];
    if (!target) {
      router.navigate('/category');
      return;
    }
    const next = target.entries.find(({ globalIndex }) => !completed.includes(globalIndex)) ?? target.entries[0];
    setResultCard(null);
    setCurrentLevel(next.globalIndex);
  };

  /** Moves on after a word. `award` is false for skipped spelling rounds. */
  const advance = (award: boolean) => {
    if (completingRef.current) return;
    completingRef.current = true;

    const { currentLevel: level, completedLevels: before } = latestRef.current;
    const isNew = award && !before.includes(level);
    const finishesChapter = award && completesChapter(before, level);
    if (award) completeLevel(level);

    const after = isNew ? [...before, level] : [...before];
    const loc = locateWord(words, after, level);
    const word = words[level];

    const goNext = () => {
      setCelebration(null);
      completingRef.current = false;
      if (!loc) {
        router.navigate('/category');
        return;
      }
      const current = loc.chapters[loc.chapterIndex];
      const nextChapterIndex = loc.chapterIndex + 1 < loc.chapters.length ? loc.chapterIndex + 1 : undefined;

      if (!current.complete) {
        const unfinished = current.entries.filter(({ globalIndex }) => !after.includes(globalIndex));
        const next =
          unfinished.find((entry) => current.entries.indexOf(entry) > loc.position) ?? unfinished[0];
        if (next) {
          setCurrentLevel(next.globalIndex);
          return;
        }
      }

      // Replaying an already finished chapter: walk through it in order.
      if (!finishesChapter && loc.position + 1 < current.entries.length) {
        setCurrentLevel(current.entries[loc.position + 1].globalIndex);
        return;
      }

      const categoryDone = loc.chapters.every((item) => item.complete);
      setResultCard({
        kind: finishesChapter && categoryDone ? 'category' : 'chapter',
        words: current.entries.map((entry) => entry.word),
        coinsEarned: finishesChapter ? CHAPTER_REWARD_COINS : 0,
        nextChapterIndex,
        unlockedNext: finishesChapter && nextChapterIndex !== undefined,
      });
    };

    if (award && word) {
      setCelebration({ word, coins: isNew ? LEVEL_REWARD_COINS : 0 });
      playCelebrateSound();
      pendingAdvanceRef.current = goNext;
    } else {
      goNext();
    }
  };

  const handleCelebrationComplete = () => {
    const next = pendingAdvanceRef.current;
    pendingAdvanceRef.current = null;
    next?.();
  };

  const roundKey = isPlayable ? `${currentWord.id}-${currentLevel}-${locale}-${activity}` : 'empty';
  const bottomPad = Math.max(insets.bottom, 12) + 16;
  const stepSize = isTablet ? 50 : 38;

  return (
    <LinearGradient
      colors={[gameTheme.colors.cream, '#FFF1DB', gameTheme.colors.peach]}
      style={[styles.root, { paddingTop: insets.top + 22, paddingBottom: bottomPad }]}
    >
      <View style={styles.backgroundShapes} pointerEvents="none">
        <View style={[styles.bubble, styles.bubbleSky]} />
        <View style={[styles.bubble, styles.bubbleSun]} />
        <View style={[styles.bubble, styles.bubbleMint]} />
      </View>

      <ResponsiveContainer maxWidth={900}>
        <View style={styles.gameTopBar}>
          <Pressable
            onPress={() => router.navigate('/category')}
            style={styles.backBtn}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={t('backToChapters')}
          >
            <Feather name="arrow-left" size={26} color={gameTheme.colors.ink} />
          </Pressable>

          <View style={styles.starsCenterRow}>
            {chapterEntries.map((entry, stepIdx) => {
              const isCompleted = completedLevels.includes(entry.globalIndex);
              const isCurrent = stepIdx === position && !resultCard;
              return (
                <View
                  key={entry.word.id}
                  style={[
                    styles.stepBadge,
                    { width: stepSize, height: stepSize, borderRadius: stepSize / 2 },
                    isCompleted && styles.stepCompleted,
                    isCurrent && styles.stepCurrent,
                  ]}
                >
                  <Text style={{ fontSize: isCurrent ? stepSize * 0.52 : stepSize * 0.42 }}>
                    {isCompleted ? stepIcons.completed : isCurrent ? stepIcons.current : stepIcons.upcoming}
                  </Text>
                </View>
              );
            })}
          </View>

          <View style={styles.coinBadge}>
            <Text style={styles.coinStar}>⭐</Text>
            <Text style={styles.coinText}>{coins}</Text>
          </View>
        </View>

        {!instructionChecked || showInstructionVideo ? (
          <View style={styles.tutorialPlaceholder} />
        ) : resultCard ? (
          <ChapterCompletionCard
            words={resultCard.words}
            isCategoryComplete={resultCard.kind === 'category'}
            coinsEarned={resultCard.coinsEarned}
            unlockedNext={resultCard.unlockedNext}
            onNextChapter={
              resultCard.nextChapterIndex !== undefined
                ? () => openChapter(resultCard.nextChapterIndex as number, completedLevels)
                : undefined
            }
            onReplay={() => openChapter(location?.chapterIndex ?? 0, [])}
            onBackToChapters={() => router.navigate('/category')}
          />
        ) : isPlayable && activity === 'spell' ? (
          <WordRound
            key={roundKey}
            word={currentWord}
            onComplete={() => advance(true)}
            onSkip={() => setSkippedSpellLevel(currentLevel)}
          />
        ) : isPlayable ? (
          <PictureChoiceRound
            key={roundKey}
            word={currentWord}
            mode={activity === 'listen' ? 'listen' : 'picture'}
            onComplete={() => advance(true)}
          />
        ) : (
          <View style={[styles.emptyCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Feather name="book-open" size={40} color={colors.secondary} />
            <Text style={[styles.emptyBody, { color: colors.mutedForeground }]}>{t('emptyCategoryBody')}</Text>
          </View>
        )}
      </ResponsiveContainer>

      {celebration ? (
        <Celebration
          word={celebration.word}
          coinsEarned={celebration.coins}
          onNarrationComplete={handleCelebrationComplete}
        />
      ) : null}

      {instructionChecked && showInstructionVideo ? (
        <InstructionVideoOverlay
          visible
          source={require('../../assets/videos/chapter-1.mp4')}
          onComplete={() => {
            AsyncStorage.setItem(INSTRUCTION_VIDEO_KEY, '1').catch(() => {});
            setShowInstructionVideo(false);
          }}
        />
      ) : null}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'visible',
  },
  tutorialPlaceholder: { flex: 1 },
  backgroundShapes: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: 'hidden',
  },
  bubble: {
    position: 'absolute',
    borderRadius: 999,
    opacity: 0.22,
  },
  bubbleSky: {
    width: 180,
    height: 180,
    backgroundColor: gameTheme.colors.sky,
    top: 80,
    right: -105,
  },
  bubbleSun: {
    width: 130,
    height: 130,
    backgroundColor: gameTheme.colors.sunshine,
    bottom: 180,
    left: -82,
  },
  bubbleMint: {
    width: 90,
    height: 90,
    backgroundColor: gameTheme.colors.mint,
    bottom: 60,
    right: -55,
  },
  gameTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 12,
    gap: 8,
  },
  backBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#EFE3D3',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  starsCenterRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  stepBadge: {
    backgroundColor: '#FFFFFFCC',
    borderWidth: 1.5,
    borderColor: '#EFE5D8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCompleted: {
    backgroundColor: '#FFEFA7',
    borderColor: '#F4C824',
    borderWidth: 2,
  },
  stepCurrent: {
    backgroundColor: '#FFF7E6',
    borderColor: '#FF9D55',
    borderWidth: 2,
    transform: [{ scale: 1.1 }],
  },
  coinBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 18,
    backgroundColor: '#FFD166',
    borderWidth: 1.5,
    borderColor: '#EAA812',
  },
  coinStar: {
    fontSize: 14,
  },
  coinText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#8C5300',
  },
  emptyCard: {
    flex: 1,
    marginHorizontal: 20,
    borderRadius: 26,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    marginBottom: 12,
    gap: 14,
  },
  emptyBody: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 20,
  },
});
