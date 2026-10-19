import assert from 'node:assert/strict';
import test from 'node:test';
import { syllablesFor, turkishSyllables } from './syllables';

test('turkish words split into one-vowel syllables', () => {
  assert.deepEqual(turkishSyllables('arı'), ['a', 'rı']);
  assert.deepEqual(turkishSyllables('elma'), ['el', 'ma']);
  assert.deepEqual(turkishSyllables('kırmızı'), ['kır', 'mı', 'zı']);
  assert.deepEqual(turkishSyllables('portakal'), ['por', 'ta', 'kal']);
  assert.deepEqual(turkishSyllables('saat'), ['sa', 'at']);
  assert.deepEqual(turkishSyllables('KEDİ'), ['ke', 'di']);
});

test('single syllables and other languages are read as whole words', () => {
  assert.equal(syllablesFor('at', 'tr'), null);
  assert.equal(syllablesFor('apple', 'en'), null);
  assert.deepEqual(syllablesFor('kedi', 'tr'), ['ke', 'di']);
});
