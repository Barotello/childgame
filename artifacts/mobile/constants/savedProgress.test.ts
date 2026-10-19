import assert from 'node:assert/strict';
import test from 'node:test';
import { completedIndexes, migrateSavedProgress, purchase } from './savedProgress';
import type { WordItem } from './words';

const words = [
  { id: 'cat', category: 'animals' },
  { id: 'dog', category: 'animals' },
  { id: 'apple', category: 'fruits' },
  { id: 'pear', category: 'fruits' },
] as WordItem[];

test('progress survives words being inserted into the list', () => {
  const saved = migrateSavedProgress(words, { completedWordIds: ['apple'], currentWordId: 'pear' }, 'cat');
  const reordered = [words[0], { id: 'ball', category: 'sports' } as WordItem, ...words.slice(1)];

  assert.deepEqual(completedIndexes(reordered, saved.completedWordIds), [3]);
  assert.equal(saved.currentWordId, 'pear');
});

test('legacy index-based saves are converted to word ids', () => {
  const saved = migrateSavedProgress(words, { completedLevels: [0, 2, 99], currentLevel: 3 }, 'cat');

  assert.deepEqual(saved.completedWordIds, ['cat', 'apple']);
  assert.equal(saved.currentWordId, 'pear');
});

test('unknown or removed word ids are dropped', () => {
  const saved = migrateSavedProgress(words, { completedWordIds: ['cat', 'gone', 'cat'], currentWordId: 'gone' }, 'cat');

  assert.deepEqual(saved.completedWordIds, ['cat']);
  assert.equal(saved.currentWordId, 'cat');
});

test('purchases only succeed with enough coins', () => {
  assert.deepEqual(purchase({ coins: 25, hintTokens: 1 }, 20, 1), { coins: 5, hintTokens: 2 });
  assert.equal(purchase({ coins: 19, hintTokens: 1 }, 20, 1), null);
});
