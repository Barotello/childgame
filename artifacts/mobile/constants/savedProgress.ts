import type { WordItem } from './words';

/**
 * Progress is persisted by word id, never by position in the word list, so
 * inserting or reordering words in a future release keeps every child's
 * completed words intact.
 */
export type SavedProgress = {
  completedWordIds: string[];
  currentWordId: string;
};

type LegacyProgress = {
  completedWordIds?: unknown;
  currentWordId?: unknown;
  /** v1 saves stored global indexes into the word list. */
  completedLevels?: unknown;
  currentLevel?: unknown;
};

export function migrateSavedProgress(
  words: readonly WordItem[],
  saved: LegacyProgress,
  fallbackWordId: string,
): SavedProgress {
  const knownIds = new Set(words.map((word) => word.id));

  let completedWordIds: string[];
  if (Array.isArray(saved.completedWordIds)) {
    completedWordIds = saved.completedWordIds.filter(
      (id): id is string => typeof id === 'string' && knownIds.has(id),
    );
  } else if (Array.isArray(saved.completedLevels)) {
    completedWordIds = saved.completedLevels
      .map((index) => (typeof index === 'number' ? words[index]?.id : undefined))
      .filter((id): id is string => id !== undefined);
  } else {
    completedWordIds = [];
  }

  let currentWordId = fallbackWordId;
  if (typeof saved.currentWordId === 'string' && knownIds.has(saved.currentWordId)) {
    currentWordId = saved.currentWordId;
  } else if (typeof saved.currentLevel === 'number' && words[saved.currentLevel]) {
    currentWordId = words[saved.currentLevel].id;
  }

  return { completedWordIds: [...new Set(completedWordIds)], currentWordId };
}

export function completedIndexes(
  words: readonly WordItem[],
  completedWordIds: readonly string[],
): number[] {
  const completed = new Set(completedWordIds);
  const indexes: number[] = [];
  words.forEach((word, index) => {
    if (completed.has(word.id)) indexes.push(index);
  });
  return indexes;
}

/** Returns the new balance after a purchase, or null when coins are short. */
export function purchase(
  balance: { coins: number; hintTokens: number },
  cost: number,
  tokens: number,
): { coins: number; hintTokens: number } | null {
  if (balance.coins < cost) return null;
  return { coins: balance.coins - cost, hintTokens: balance.hintTokens + tokens };
}
