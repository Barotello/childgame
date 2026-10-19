import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { type CategoryId } from '@/constants/library';
import {
  recordLearningEvent,
  type LearningRecords,
} from '@/constants/learning';
import words from '@/constants/words';
import { firstAvailableLevel, isWordUnlocked } from '@/constants/progression';
import { advanceDailyProgress } from '@/constants/dailyProgress';
import { completedIndexes, migrateSavedProgress, purchase } from '@/constants/savedProgress';
import { setSoundsMuted } from '@/lib/sounds';
import { setSpeechMuted } from '@/lib/speech';

const STORAGE_KEY = 'kelime-bulmaca:game-state:v1';
const HINT_COST = 20;
const HINT_PACK_COST = 80;
const HINT_PACK_SIZE = 5;
const LEVEL_REWARD_COINS = 15;
const DAILY_GOAL_REWARD_COINS = 30;
const DEFAULT_DAILY_GOAL = 3;

function localDayKey() {
  const now = new Date();
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
}

type PersistedState = {
  coins: number;
  completedWordIds: string[];
  hintTokens: number;
  skipTokens: number;
  wordsProgress: number;
  muted: boolean;
  currentWordId: string;
  selectedCategory: CategoryId;
  dailyDate: string;
  dailyWords: number;
  dailyGoal: number;
  dailyRewardClaimed: boolean;
  screenTimeMinutes: number;
  learningRecords: LearningRecords;
};

const FIRST_ANIMAL_INDEX = Math.max(
  0,
  words.findIndex((w) => w.category === 'animals'),
);
const FIRST_ANIMAL_ID = words[FIRST_ANIMAL_INDEX].id;
const WORD_INDEX_BY_ID = new Map(words.map((word, index) => [word.id, index]));

const DEFAULT_STATE: PersistedState = {
  coins: 20,
  completedWordIds: [],
  hintTokens: 1,
  skipTokens: 3,
  wordsProgress: 0,
  muted: false,
  currentWordId: FIRST_ANIMAL_ID,
  selectedCategory: 'animals',
  dailyDate: localDayKey(),
  dailyWords: 0,
  dailyGoal: DEFAULT_DAILY_GOAL,
  dailyRewardClaimed: false,
  screenTimeMinutes: 20,
  learningRecords: {},
};

type GameStateContextValue = Omit<PersistedState, 'completedWordIds' | 'currentWordId'> & {
  loaded: boolean;
  /** Global indexes into `words`, derived from the persisted word ids. */
  completedLevels: number[];
  currentLevel: number;
  totalLevels: number;
  hintCost: number;
  hintPackCost: number;
  hintPackSize: number;
  setCurrentLevel: (index: number) => void;
  setSelectedCategory: (category: CategoryId) => void;
  /** Select category and jump to a specific word index in one state update. */
  playWordAt: (index: number, category: CategoryId) => boolean;
  isLevelUnlocked: (index: number) => boolean;
  completeLevel: (index: number) => void;
  buyHint: () => boolean;
  buyHintPack: () => boolean;
  consumeHintToken: () => boolean;
  consumeSkipToken: () => boolean;
  recordWordAttempt: (wordId: string, correct: boolean) => void;
  recordHintUse: (wordId: string) => void;
  recordSkipUse: (wordId: string) => void;
  toggleMute: () => void;
  setDailyGoal: (goal: number) => void;
  setScreenTimeMinutes: (minutes: number) => void;
};

const GameStateContext = createContext<GameStateContextValue | null>(null);

export function GameStateProvider({ children }: { children: React.ReactNode }) {
  const [state, setStateValue] = useState<PersistedState>(DEFAULT_STATE);
  const [loaded, setLoaded] = useState(false);
  // Mirrors the latest state synchronously so actions can report whether
  // they succeeded without waiting for React to flush the update.
  const stateRef = useRef(state);
  const setState = (update: PersistedState | ((prev: PersistedState) => PersistedState)) => {
    const next = typeof update === 'function' ? update(stateRef.current) : update;
    if (next === stateRef.current) return;
    stateRef.current = next;
    setStateValue(next);
  };

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<PersistedState> & {
            completedLevels?: unknown;
            currentLevel?: unknown;
            highestUnlocked?: unknown;
          };
          const progress = migrateSavedProgress(words, parsed, FIRST_ANIMAL_ID);
          const { completedLevels: _levels, currentLevel: _level, highestUnlocked: _highest, ...rest } = parsed;
          const merged: PersistedState = { ...DEFAULT_STATE, ...rest, ...progress };
          merged.learningRecords = parsed.learningRecords ?? {};
          if (merged.dailyDate !== localDayKey()) {
            merged.dailyDate = localDayKey();
            merged.dailyWords = 0;
            merged.dailyRewardClaimed = false;
          }
          // Guard against stale saves where the persisted level and category
          // don't correspond to the same word (e.g. saves from before
          // categories existed) — snap to the first word of the category.
          const currentWord = words[WORD_INDEX_BY_ID.get(merged.currentWordId) ?? -1];
          if (!currentWord || currentWord.category !== merged.selectedCategory) {
            const fallback = words.find((w) => w.category === merged.selectedCategory);
            merged.currentWordId = fallback?.id ?? FIRST_ANIMAL_ID;
          }
          setState(merged);
          setSoundsMuted(merged.muted);
          setSpeechMuted(merged.muted);
        }
      } catch {
        // Corrupt or unavailable storage: fall back to defaults silently.
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  useEffect(() => {
    if (!loaded) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {
      // Non-fatal: progress simply won't persist this session.
    });
  }, [state, loaded]);

  useEffect(() => {
    const refreshDay = () => {
      const today = localDayKey();
      setState((previous) =>
        previous.dailyDate === today
          ? previous
          : {
              ...previous,
              dailyDate: today,
              dailyWords: 0,
              dailyRewardClaimed: false,
            },
      );
    };
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') refreshDay();
    });
    const timer = setInterval(refreshDay, 60_000);
    return () => {
      subscription.remove();
      clearInterval(timer);
    };
  }, []);

  const value = useMemo<GameStateContextValue>(() => {
    const totalLevels = words.length;
    const { completedWordIds, currentWordId, ...publicState } = state;
    const completedLevels = completedIndexes(words, completedWordIds);
    const currentLevel = WORD_INDEX_BY_ID.get(currentWordId) ?? FIRST_ANIMAL_INDEX;
    const wordIdAt = (index: number) => words[Math.max(0, Math.min(index, totalLevels - 1))].id;
    const completedLevelsOf = (prev: PersistedState) => completedIndexes(words, prev.completedWordIds);

    return {
      ...publicState,
      completedLevels,
      currentLevel,
      loaded,
      totalLevels,
      hintCost: HINT_COST,
      hintPackCost: HINT_PACK_COST,
      hintPackSize: HINT_PACK_SIZE,
      setCurrentLevel: (index: number) => {
        setState((prev) => ({ ...prev, currentWordId: wordIdAt(index) }));
      },
      setSelectedCategory: (category: CategoryId) => {
        setState((prev) => {
          const firstAvailable = firstAvailableLevel(words, completedLevelsOf(prev), category);
          if (firstAvailable === undefined) {
            return { ...prev, selectedCategory: category };
          }

          return {
            ...prev,
            selectedCategory: category,
            currentWordId: wordIdAt(firstAvailable),
          };
        });
      },
      playWordAt: (index: number, category: CategoryId) => {
        const canOpen =
          words[index]?.category === category &&
          isWordUnlocked(words, completedLevelsOf(stateRef.current), index);
        if (!canOpen) return false;

        setState((prev) => ({ ...prev, selectedCategory: category, currentWordId: wordIdAt(index) }));
        return true;
      },
      isLevelUnlocked: (index: number) => isWordUnlocked(words, completedLevels, index),
      completeLevel: (index: number) => {
        const word = words[index];
        if (!word) return;
        setState((prev) => {
          const isNew = !prev.completedWordIds.includes(word.id);
          let newSkipTokens = prev.skipTokens;
          let newWordsProgress = prev.wordsProgress;
          const isToday = prev.dailyDate === localDayKey();
          const currentDailyWords = isToday ? prev.dailyWords : 0;
          const rewardAlreadyClaimed = isToday ? prev.dailyRewardClaimed : false;
          const dailyProgress = advanceDailyProgress({
            currentWords: currentDailyWords,
            goal: prev.dailyGoal,
            isNewCompletion: isNew,
            rewardClaimed: rewardAlreadyClaimed,
          });
          
          if (isNew) {
            newWordsProgress += 1;
            if (newWordsProgress >= 15) {
              newSkipTokens += 3;
              newWordsProgress = 0;
            }
          }

          return {
            ...prev,
            coins:
              prev.coins +
              (isNew ? LEVEL_REWARD_COINS : 0) +
              (dailyProgress.rewardEarned ? DAILY_GOAL_REWARD_COINS : 0),
            completedWordIds: isNew ? [...prev.completedWordIds, word.id] : prev.completedWordIds,
            skipTokens: newSkipTokens,
            wordsProgress: newWordsProgress,
            dailyDate: localDayKey(),
            dailyWords: dailyProgress.words,
            dailyRewardClaimed: dailyProgress.rewardClaimed,
            learningRecords: recordLearningEvent(prev.learningRecords, word.id, 'complete'),
          };
        });
      },
      buyHint: () => {
        const balance = purchase(stateRef.current, HINT_COST, 1);
        if (!balance) return false;
        setState((prev) => ({ ...prev, ...balance }));
        return true;
      },
      buyHintPack: () => {
        const balance = purchase(stateRef.current, HINT_PACK_COST, HINT_PACK_SIZE);
        if (!balance) return false;
        setState((prev) => ({ ...prev, ...balance }));
        return true;
      },
      consumeHintToken: () => {
        let consumed = false;
        setState((prev) => {
          if (prev.hintTokens > 0) {
            consumed = true;
            return { ...prev, hintTokens: prev.hintTokens - 1 };
          }
          return prev;
        });
        return consumed;
      },
      consumeSkipToken: () => {
        let consumed = false;
        setState((prev) => {
          if (prev.skipTokens > 0) {
            consumed = true;
            return { ...prev, skipTokens: prev.skipTokens - 1 };
          }
          return prev;
        });
        return consumed;
      },
      recordWordAttempt: (wordId: string, correct: boolean) => {
        setState((prev) => ({
          ...prev,
          learningRecords: recordLearningEvent(
            prev.learningRecords,
            wordId,
            correct ? 'correct' : 'wrong',
          ),
        }));
      },
      recordHintUse: (wordId: string) => {
        setState((prev) => ({
          ...prev,
          learningRecords: recordLearningEvent(prev.learningRecords, wordId, 'hint'),
        }));
      },
      recordSkipUse: (wordId: string) => {
        setState((prev) => ({
          ...prev,
          learningRecords: recordLearningEvent(prev.learningRecords, wordId, 'skip'),
        }));
      },
      toggleMute: () => {
        setState((prev) => {
          const nextMuted = !prev.muted;
          setSoundsMuted(nextMuted);
          setSpeechMuted(nextMuted);
          return { ...prev, muted: nextMuted };
        });
      },
      setDailyGoal: (goal: number) => {
        setState((prev) => ({ ...prev, dailyGoal: Math.max(1, Math.min(5, goal)) }));
      },
      setScreenTimeMinutes: (minutes: number) => {
        const allowed = [15, 20, 30, 45];
        setState((prev) => ({
          ...prev,
          screenTimeMinutes: allowed.includes(minutes) ? minutes : 20,
        }));
      },
    };
  }, [state, loaded]);

  return <GameStateContext.Provider value={value}>{children}</GameStateContext.Provider>;
}

export function useGameState() {
  const ctx = useContext(GameStateContext);
  if (!ctx) {
    throw new Error('useGameState must be used within a GameStateProvider');
  }
  return ctx;
}
