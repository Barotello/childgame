import assert from 'node:assert/strict';
import test from 'node:test';
import words from './words';
import { CHAPTER_PLANS, CONFUSABLE_GROUPS } from './chapterPlan';
import { translations } from './translations';

test('every word belongs to exactly one chapter of its own category', () => {
  const seen = new Map<string, string>();
  for (const [category, chapters] of Object.entries(CHAPTER_PLANS)) {
    for (const chapter of chapters) {
      for (const id of chapter.wordIds) {
        const word = words.find((item) => item.id === id);
        assert.ok(word, `${id} in ${category} plan does not exist`);
        assert.equal(word.category, category, `${id} is planned in the wrong category`);
        assert.equal(seen.has(id), false, `${id} appears in more than one chapter`);
        seen.set(id, chapter.theme.id);
      }
    }
  }
  const unplanned = words.filter((word) => !seen.has(word.id)).map((word) => word.id);
  assert.deepEqual(unplanned, []);
});

test('chapter titles and descriptions exist and chapters stay small', () => {
  for (const chapters of Object.values(CHAPTER_PLANS)) {
    for (const chapter of chapters) {
      assert.ok(translations.en[chapter.theme.titleKey], chapter.theme.titleKey);
      assert.ok(translations.en[chapter.theme.descKey], chapter.theme.descKey);
      assert.ok(chapter.wordIds.length >= 4 && chapter.wordIds.length <= 6, chapter.theme.id);
    }
  }
});

test('chapter descriptions only name words that are in the chapter', () => {
  for (const chapters of Object.values(CHAPTER_PLANS)) {
    for (const chapter of chapters) {
      const desc = translations.en[chapter.theme.descKey].toLowerCase();
      const names = chapter.wordIds.map((id) => words.find((word) => word.id === id)?.spellings.en ?? '');
      const listed = desc
        .replace(' and ', ', ')
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean);
      assert.deepEqual(listed.sort(), [...names].sort(), chapter.theme.id);
    }
  }
});

test('look-alike groups reference real words', () => {
  for (const group of CONFUSABLE_GROUPS) {
    for (const id of group) assert.ok(words.some((word) => word.id === id), id);
  }
});
