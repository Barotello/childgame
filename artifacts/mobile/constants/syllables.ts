import type { Locale } from './translations';

const TURKISH_VOWELS = new Set('aeıioöuü');

/**
 * Splits a Turkish word into syllables: every syllable has exactly one vowel
 * and a single consonant before a vowel starts a new syllable (el-ma, kır-mı-zı).
 */
export function turkishSyllables(word: string): string[] {
  const chars = [...word.toLocaleLowerCase('tr')];
  const vowelIndexes = chars
    .map((ch, index) => (TURKISH_VOWELS.has(ch) ? index : -1))
    .filter((index) => index >= 0);
  if (vowelIndexes.length <= 1) return [chars.join('')];

  const boundaries: number[] = [];
  for (let i = 1; i < vowelIndexes.length; i++) {
    const consonantsBetween = vowelIndexes[i] - vowelIndexes[i - 1] - 1;
    boundaries.push(consonantsBetween === 0 ? vowelIndexes[i] : vowelIndexes[i] - 1);
  }

  const syllables: string[] = [];
  let start = 0;
  for (const boundary of boundaries) {
    syllables.push(chars.slice(start, boundary).join(''));
    start = boundary;
  }
  syllables.push(chars.slice(start).join(''));
  return syllables;
}

/** Syllables to read aloud, or null where we don't have reliable rules. */
export function syllablesFor(word: string, locale: Locale): string[] | null {
  if (locale !== 'tr' || /\s/.test(word.trim())) return null;
  const syllables = turkishSyllables(word);
  return syllables.length > 1 ? syllables : null;
}
