import type { WordItem } from './words';
import type { Locale } from './translations';

type SimpleSpec = readonly [id: string, tr: string, en: string, emoji: string, image?: any];

function spellings(_tr: string, en: string): Record<Locale, string> {
  return { en };
}

function simpleWords(
  category: WordItem['category'],
  specs: readonly SimpleSpec[],
  pictureReady = true,
): WordItem[] {
  return specs.map(([id, tr, en, emoji, image]) => ({
    id,
    category,
    spellings: spellings(tr, en),
    image,
    emoji,
    pictureReady,
  }));
}

const EXPANDED_ANIMALS: readonly SimpleSpec[] = [
  ['anim_deer', 'geyik', 'deer', '🦌', require('../assets/images/deer.webp')],
  ['anim_goat', 'keçi', 'goat', '🐐', require('../assets/images/goat.webp')],
  ['anim_sheep', 'koyun', 'sheep', '🐑', require('../assets/images/sheep.webp')],
  ['anim_camel', 'deve', 'camel', '🐫', require('../assets/images/camel.webp')],
  ['anim_donkey', 'eşek', 'donkey', '🫏', require('../assets/images/donkey.webp')],
  ['anim_zebra', 'zebra', 'zebra', '🦓', require('../assets/images/zebra.webp')],
  ['anim_snake', 'yılan', 'snake', '🐍', require('../assets/images/snake.webp')],
  ['anim_frog', 'kurbağa', 'frog', '🐸', require('../assets/images/frog.webp')],
  ['anim_seal', 'fok', 'seal', '🦭'],
  ['anim_goose', 'kaz', 'goose', '🪿'],
  ['anim_crab', 'yengeç', 'crab', '🦀'],
];

/**
 * Curated starter expansion for ages 4–7.
 */
export const expandedWords: WordItem[] = [
  ...simpleWords('animals', EXPANDED_ANIMALS),
];
