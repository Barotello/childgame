import type { WordItem } from './words';
import { buildCategoryChapters, locateWord } from './curriculum';
import type { CategoryPlans } from './chapterPlan';

/**
 * Every category is its own learning path. The first chapter of each
 * category is open; the next chapter opens once every word of the previous
 * chapter is complete. Inside an open chapter any word can be played.
 */
export function isWordUnlocked(
  words: readonly WordItem[],
  completedLevels: readonly number[],
  level: number,
  plans?: CategoryPlans,
): boolean {
  const location = locateWord(words, completedLevels, level, plans);
  if (!location) return false;
  return location.chapters[location.chapterIndex].unlocked;
}

/** The next unfinished word in an open chapter, or the first word to replay. */
export function firstAvailableLevel(
  words: readonly WordItem[],
  completedLevels: readonly number[],
  category: WordItem['category'],
  plans?: CategoryPlans,
): number | undefined {
  const chapters = buildCategoryChapters(words, completedLevels, category, plans);
  for (const chapter of chapters) {
    if (!chapter.unlocked) break;
    const next = chapter.entries.find(({ globalIndex }) => !completedLevels.includes(globalIndex));
    if (next) return next.globalIndex;
  }
  return chapters[0]?.entries[0]?.globalIndex;
}
