import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCategoryChapters,
  buildPictureChoices,
  canSpell,
  chapterProgress,
  learningActivityFor,
  locateWord,
} from './curriculum';
import type { CategoryPlans, ChapterTheme } from './chapterPlan';
import type { WordItem } from './words';

function word(id: string, category: WordItem['category'] = 'animals', en = id): WordItem {
  return { id, category, spellings: { en } };
}

const theme = (id: string): ChapterTheme => ({
  id,
  emoji: '⭐',
  titleKey: 'chapterAnimalsPetsTitle',
  descKey: 'chapterAnimalsPetsDesc',
  colors: { main: '#000', pale: '#fff', border: '#000' },
});

// Global order deliberately differs from the plan order.
const allWords = [word('dog'), word('apple', 'fruits'), word('cat'), word('bird'), word('fish'), word('bear')];
const plans = {
  animals: [
    { theme: theme('a'), wordIds: ['cat', 'dog', 'bird'] },
    { theme: theme('b'), wordIds: ['fish', 'missing-word'] },
  ],
  fruits: [],
  numbers: [],
  colors: [],
  flags: [],
  body: [],
} as unknown as CategoryPlans;

test('chapters follow the plan order, skip unknown ids and keep unplanned words', () => {
  const chapters = buildCategoryChapters(allWords, [], 'animals', plans);
  assert.deepEqual(
    chapters.map((chapter) => chapter.entries.map((entry) => entry.word.id)),
    [['cat', 'dog', 'bird'], ['fish'], ['bear']],
  );
  assert.equal(chapters[0].entries[0].globalIndex, 2);
});

test('only the first chapter is open until the previous chapter is finished', () => {
  const fresh = buildCategoryChapters(allWords, [], 'animals', plans);
  assert.deepEqual(fresh.map((chapter) => chapter.unlocked), [true, false, false]);

  const partly = buildCategoryChapters(allWords, [0, 2], 'animals', plans);
  assert.equal(partly[1].unlocked, false);

  const done = buildCategoryChapters(allWords, [0, 2, 3], 'animals', plans);
  assert.equal(done[0].complete, true);
  assert.equal(done[1].unlocked, true);
  assert.equal(done[2].unlocked, false);
});

test('locateWord reports the chapter and position of a word', () => {
  const location = locateWord(allWords, [], 3, plans);
  assert.equal(location?.chapterIndex, 0);
  assert.equal(location?.position, 2);
  assert.equal(locateWord(allWords, [], 99, plans), undefined);
});

test('chapter progress points at the first unfinished chapter', () => {
  assert.deepEqual(chapterProgress(buildCategoryChapters(allWords, [], 'animals', plans)), {
    currentChapter: 1,
    totalChapters: 3,
  });
  assert.deepEqual(chapterProgress(buildCategoryChapters(allWords, [0, 2, 3], 'animals', plans)), {
    currentChapter: 2,
    totalChapters: 3,
  });
  assert.deepEqual(chapterProgress(buildCategoryChapters(allWords, [0, 2, 3, 4, 5], 'animals', plans)), {
    currentChapter: 3,
    totalChapters: 3,
  });
});

test('activities alternate and the chapter ends with a letter round for short words', () => {
  const cat = word('cat');
  assert.equal(learningActivityFor(cat, 0, 5), 'picture');
  assert.equal(learningActivityFor(cat, 1, 5), 'listen');
  assert.equal(learningActivityFor(cat, 2, 5), 'picture');
  assert.equal(learningActivityFor(cat, 4, 5), 'spell');
  assert.equal(learningActivityFor(word('elephant'), 4, 5), 'picture');
  assert.equal(learningActivityFor(cat, 1, 2), 'listen', 'tiny chapters skip the letter round');
});

test('only short single words are used for letter rounds', () => {
  assert.equal(canSpell(word('cat')), true);
  assert.equal(canSpell(word('horse')), true);
  assert.equal(canSpell(word('rabbit')), false);
  assert.equal(canSpell(word('nz', 'flags', 'new zealand')), false);
});

test('picture choices hold one answer, distinct distractors and never look-alikes', () => {
  const fruits = ['fruit_orange', 'fruit_tangerine', 'elma', 'fruit_banana', 'fruit_kiwi', 'fruit_plum'].map(
    (id) => word(id, 'fruits'),
  );
  const target = fruits[0];
  for (let run = 0; run < 50; run++) {
    const choices = buildPictureChoices(fruits, target);
    assert.equal(choices.length, 4);
    assert.equal(choices.filter((choice) => choice.id === target.id).length, 1);
    assert.equal(new Set(choices.map((choice) => choice.id)).size, 4);
    assert.equal(choices.some((choice) => choice.id === 'fruit_tangerine'), false);
  }
});

test('the answer position is not predictable', () => {
  const animals = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => word(id));
  const positions = new Set<number>();
  for (let run = 0; run < 200; run++) {
    positions.add(buildPictureChoices(animals, animals[2]).findIndex((choice) => choice.id === 'c'));
  }
  assert.deepEqual([...positions].sort(), [0, 1, 2, 3]);
});

test('distractors skip words without distinct artwork', () => {
  const animals = [word('a'), { ...word('b'), pictureReady: false }, word('c'), word('d'), word('e')];
  for (let run = 0; run < 30; run++) {
    assert.equal(buildPictureChoices(animals, animals[0]).some((choice) => choice.id === 'b'), false);
  }
});
