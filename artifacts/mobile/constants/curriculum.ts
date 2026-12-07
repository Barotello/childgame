import type { WordItem } from './words';
import {
  CHAPTER_PLANS,
  CONFUSABLE_GROUPS,
  type CategoryId,
  type CategoryPlans,
  type ChapterTheme,
} from './chapterPlan';

export type { ChapterTheme } from './chapterPlan';

/** Fallback chapter size for words that are not listed in the chapter plan. */
export const WORDS_PER_CHAPTER = 5;

/**
 * Set to true only while developing to open every chapter without playing.
 * Must stay false in release builds.
 */
export const DEV_UNLOCK_ALL_CHAPTERS = false;

export type LearningActivity = 'picture' | 'listen' | 'spell';

export type ChapterEntry = { word: WordItem; globalIndex: number };

export type CategoryChapter = {
  number: number;
  theme?: ChapterTheme;
  entries: ChapterEntry[];
  completedCount: number;
  complete: boolean;
  unlocked: boolean;
};

/**
 * Builds the chapters of a category from the explicit chapter plan.
 * Words of the category that are missing from the plan are appended in
 * groups of WORDS_PER_CHAPTER so new content is never silently dropped.
 */
export function buildCategoryChapters(
  allWords: readonly WordItem[],
  completedLevels: readonly number[],
  category: WordItem['category'],
  plans: CategoryPlans = CHAPTER_PLANS,
): CategoryChapter[] {
  const indexById = new Map<string, number>();
  allWords.forEach((word, index) => {
    if (word.category === category) indexById.set(word.id, index);
  });

  const completed = new Set(completedLevels);
  const groups: Array<{ theme?: ChapterTheme; entries: ChapterEntry[] }> = [];
  const planned = new Set<string>();

  for (const plan of plans[category as CategoryId] ?? []) {
    const entries: ChapterEntry[] = [];
    for (const id of plan.wordIds) {
      const globalIndex = indexById.get(id);
      if (globalIndex === undefined || planned.has(id)) continue;
      planned.add(id);
      entries.push({ word: allWords[globalIndex], globalIndex });
    }
    if (entries.length > 0) groups.push({ theme: plan.theme, entries });
  }

  const leftovers: ChapterEntry[] = [];
  indexById.forEach((globalIndex, id) => {
    if (!planned.has(id)) leftovers.push({ word: allWords[globalIndex], globalIndex });
  });
  leftovers.sort((a, b) => a.globalIndex - b.globalIndex);
  for (let start = 0; start < leftovers.length; start += WORDS_PER_CHAPTER) {
    groups.push({ entries: leftovers.slice(start, start + WORDS_PER_CHAPTER) });
  }

  const chapters: CategoryChapter[] = [];
  groups.forEach((group, index) => {
    const completedCount = group.entries.filter(({ globalIndex }) => completed.has(globalIndex)).length;
    const previous = chapters[index - 1];
    chapters.push({
      number: index + 1,
      theme: group.theme,
      entries: group.entries,
      completedCount,
      complete: completedCount === group.entries.length,
      unlocked: DEV_UNLOCK_ALL_CHAPTERS || index === 0 || Boolean(previous?.complete),
    });
  });
  return chapters;
}

export type WordLocation = {
  chapters: CategoryChapter[];
  chapterIndex: number;
  position: number;
};

/** Finds which chapter (and position inside it) a global word index belongs to. */
export function locateWord(
  allWords: readonly WordItem[],
  completedLevels: readonly number[],
  globalIndex: number,
  plans: CategoryPlans = CHAPTER_PLANS,
): WordLocation | undefined {
  const word = allWords[globalIndex];
  if (!word) return undefined;
  const chapters = buildCategoryChapters(allWords, completedLevels, word.category, plans);
  for (let chapterIndex = 0; chapterIndex < chapters.length; chapterIndex++) {
    const position = chapters[chapterIndex].entries.findIndex((entry) => entry.globalIndex === globalIndex);
    if (position >= 0) return { chapters, chapterIndex, position };
  }
  return undefined;
}

/** Category-level progress used by the journey map. */
export function chapterProgress(chapters: readonly CategoryChapter[]) {
  const totalChapters = Math.max(1, chapters.length);
  const firstOpen = chapters.findIndex((chapter) => !chapter.complete);
  const currentChapter = firstOpen === -1 ? totalChapters : firstOpen + 1;
  return { currentChapter, totalChapters };
}

/**
 * Activity rotation inside a chapter. The last word of a chapter becomes a
 * letter-matching round when the word is short enough for early readers.
 */
export function learningActivityFor(
  word: WordItem,
  position: number,
  chapterLength: number,
): LearningActivity {
  const isLast = chapterLength >= 4 && position === chapterLength - 1;
  if (isLast && canSpell(word)) return 'spell';
  return position % 2 === 0 ? 'picture' : 'listen';
}

/** Short, single, letters-only words can be built letter by letter. */
export function canSpell(word: WordItem): boolean {
  const spelling = word.spellings.en ?? '';
  return /^[a-z]{2,5}$/i.test(spelling);
}

type Random = () => number;

function shuffle<T>(items: readonly T[], random: Random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function confusableWith(id: string): Set<string> {
  const blocked = new Set<string>();
  for (const group of CONFUSABLE_GROUPS) {
    if (group.includes(id)) group.forEach((member) => blocked.add(member));
  }
  return blocked;
}

/**
 * Picks the target plus random distractors from the same category.
 * Distractors never include look-alike words, and the answer lands in a
 * random position so children cannot learn a positional pattern.
 */
export function buildPictureChoices(
  allWords: readonly WordItem[],
  target: WordItem,
  count = 4,
  random: Random = Math.random,
): WordItem[] {
  const blocked = confusableWith(target.id);
  const pool = allWords.filter(
    (word) =>
      word.category === target.category &&
      word.id !== target.id &&
      !blocked.has(word.id) &&
      word.pictureReady !== false,
  );

  const distractors: WordItem[] = [];
  for (const candidate of shuffle(pool, random)) {
    if (distractors.length >= count - 1) break;
    // Keep distractors distinct from each other as well.
    const clashes = distractors.some((picked) => confusableWith(picked.id).has(candidate.id));
    if (!clashes) distractors.push(candidate);
  }

  return shuffle([target, ...distractors], random);
}
