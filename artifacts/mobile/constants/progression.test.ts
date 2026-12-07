import assert from 'node:assert/strict';
import test from 'node:test';
import { firstAvailableLevel, isWordUnlocked } from './progression';
import type { CategoryPlans, ChapterTheme } from './chapterPlan';
import type { WordItem } from './words';

const theme = { id: 't', emoji: '⭐', titleKey: 'chapterAnimalsPetsTitle', descKey: 'chapterAnimalsPetsDesc', colors: { main: '', pale: '', border: '' } } as ChapterTheme;

const words = [
  { id: 'cat', category: 'animals', spellings: { en: 'cat' } },
  { id: 'dog', category: 'animals', spellings: { en: 'dog' } },
  { id: 'cow', category: 'animals', spellings: { en: 'cow' } },
  { id: 'apple', category: 'fruits', spellings: { en: 'apple' } },
  { id: 'pear', category: 'fruits', spellings: { en: 'pear' } },
] as WordItem[];

const plans = {
  animals: [
    { theme, wordIds: ['cat', 'dog'] },
    { theme, wordIds: ['cow'] },
  ],
  fruits: [{ theme, wordIds: ['apple', 'pear'] }],
  numbers: [],
  colors: [],
  flags: [],
  body: [],
} as unknown as CategoryPlans;

test('every word of the first chapter of each category is playable', () => {
  assert.equal(isWordUnlocked(words, [], 0, plans), true);
  assert.equal(isWordUnlocked(words, [], 1, plans), true);
  assert.equal(isWordUnlocked(words, [], 3, plans), true);
  assert.equal(isWordUnlocked(words, [], 4, plans), true);
});

test('the next chapter opens only after the previous one is finished', () => {
  assert.equal(isWordUnlocked(words, [], 2, plans), false);
  assert.equal(isWordUnlocked(words, [0], 2, plans), false);
  assert.equal(isWordUnlocked(words, [0, 1], 2, plans), true);
  assert.equal(isWordUnlocked(words, [], 99, plans), false);
});

test('category selection picks the next unfinished word or restarts a finished category', () => {
  assert.equal(firstAvailableLevel(words, [], 'animals', plans), 0);
  assert.equal(firstAvailableLevel(words, [0], 'animals', plans), 1);
  assert.equal(firstAvailableLevel(words, [0, 1], 'animals', plans), 2);
  assert.equal(firstAvailableLevel(words, [0, 1, 2], 'animals', plans), 0);
  assert.equal(firstAvailableLevel(words, [], 'fruits', plans), 3);
});
