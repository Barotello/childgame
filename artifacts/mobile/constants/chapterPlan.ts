/**
 * Explicit chapter plan for every category.
 *
 * Chapters reference words by id instead of by position in `words.ts`, so
 * chapters can be regrouped thematically without changing the global word
 * order (saved progress is stored as global word indexes).
 *
 * This file must stay free of asset `require()` calls so it can be unit-tested.
 */
import type { TranslationKey } from './translations';

export type CategoryId = 'animals' | 'fruits' | 'numbers' | 'colors' | 'flags' | 'body';

export type ChapterTheme = {
  id: string;
  emoji: string;
  titleKey: TranslationKey;
  descKey: TranslationKey;
  colors: { main: string; pale: string; border: string };
};

export type ChapterPlan = {
  theme: ChapterTheme;
  wordIds: readonly string[];
};

export type CategoryPlans = Record<CategoryId, readonly ChapterPlan[]>;

export const CHAPTER_PLANS: CategoryPlans = {
  animals: [
    {
      theme: {
        id: 'pets',
        emoji: '🐶',
        titleKey: 'chapterAnimalsPetsTitle',
        descKey: 'chapterAnimalsPetsDesc',
        colors: { main: '#48BB78', pale: '#F0FFF4', border: '#2F855A' },
      },
      wordIds: ['kedi', 'anim_dog', 'anim_rabbit', 'anim_mouse', 'anim_hamster'],
    },
    {
      theme: {
        id: 'farm',
        emoji: '🐮',
        titleKey: 'chapterAnimalsFarmTitle',
        descKey: 'chapterAnimalsFarmDesc',
        colors: { main: '#F6AD55', pale: '#FFFAF0', border: '#DD6B20' },
      },
      wordIds: ['inek', 'anim_horse', 'anim_pig', 'anim_sheep', 'anim_goat', 'anim_donkey'],
    },
    {
      theme: {
        id: 'birds',
        emoji: '🐦',
        titleKey: 'chapterAnimalsBirdsTitle',
        descKey: 'chapterAnimalsBirdsDesc',
        colors: { main: '#4299E1', pale: '#EBF8FF', border: '#3182CE' },
      },
      wordIds: ['kus', 'tavuk', 'ordek', 'anim_goose', 'anim_owl', 'anim_eagle'],
    },
    {
      theme: {
        id: 'safari',
        emoji: '🦁',
        titleKey: 'chapterAnimalsSafariTitle',
        descKey: 'chapterAnimalsSafariDesc',
        colors: { main: '#ED8936', pale: '#FFF5EB', border: '#C05621' },
      },
      wordIds: ['anim_lion', 'fil', 'anim_giraffe', 'anim_zebra', 'anim_monkey'],
    },
    {
      theme: {
        id: 'forest',
        emoji: '🦊',
        titleKey: 'chapterAnimalsForestTitle',
        descKey: 'chapterAnimalsForestDesc',
        colors: { main: '#38A169', pale: '#EFFBF3', border: '#276749' },
      },
      wordIds: ['ayi', 'anim_wolf', 'anim_fox', 'anim_deer', 'anim_panda'],
    },
    {
      theme: {
        id: 'water',
        emoji: '🐬',
        titleKey: 'chapterAnimalsWaterTitle',
        descKey: 'chapterAnimalsWaterDesc',
        colors: { main: '#00B4D8', pale: '#E3F8FC', border: '#0077B6' },
      },
      wordIds: ['balik', 'anim_dolphin', 'anim_whale', 'anim_seal', 'anim_crab', 'anim_swan'],
    },
    {
      theme: {
        id: 'wild_world',
        emoji: '🐯',
        titleKey: 'chapterAnimalsWildTitle',
        descKey: 'chapterAnimalsWildDesc',
        colors: { main: '#DD6B20', pale: '#FFF4EA', border: '#9C4221' },
      },
      wordIds: ['anim_tiger', 'anim_koala', 'anim_camel', 'anim_snake'],
    },
    {
      theme: {
        id: 'garden',
        emoji: '🐝',
        titleKey: 'chapterAnimalsGardenTitle',
        descKey: 'chapterAnimalsGardenDesc',
        colors: { main: '#9D4EDD', pale: '#F6ECFC', border: '#7209B7' },
      },
      wordIds: ['ari', 'anim_ant', 'anim_worm', 'anim_frog'],
    },
  ],
  fruits: [
    {
      theme: {
        id: 'fruits_1',
        emoji: '🍎',
        titleKey: 'chapterFruitsOrchardTitle',
        descKey: 'chapterFruitsOrchardDesc',
        colors: { main: '#E63946', pale: '#FFF2F4', border: '#C0202D' },
      },
      wordIds: ['elma', 'fruit_banana', 'fruit_strawberry', 'fruit_orange', 'fruit_watermelon'],
    },
    {
      theme: {
        id: 'fruits_2',
        emoji: '🍇',
        titleKey: 'chapterFruitsTropicalTitle',
        descKey: 'chapterFruitsTropicalDesc',
        colors: { main: '#FFB703', pale: '#FFFBEB', border: '#D97706' },
      },
      wordIds: ['fruit_lemon', 'fruit_grape', 'fruit_cherry', 'fruit_pear', 'fruit_peach'],
    },
    {
      theme: {
        id: 'fruits_3',
        emoji: '🍍',
        titleKey: 'chapterFruitsCitrusTitle',
        descKey: 'chapterFruitsCitrusDesc',
        colors: { main: '#FB8500', pale: '#FFF5EB', border: '#C45700' },
      },
      wordIds: ['fruit_pineapple', 'fruit_tangerine', 'fruit_melon', 'fruit_kiwi', 'fruit_plum'],
    },
    {
      theme: {
        id: 'fruits_4',
        emoji: '🥑',
        titleKey: 'chapterFruitsSummerTitle',
        descKey: 'chapterFruitsSummerDesc',
        colors: { main: '#06D6A0', pale: '#EDFAF5', border: '#039E75' },
      },
      wordIds: ['fruit_mango', 'fruit_pomegranate', 'fruit_avocado', 'fruit_coconut', 'fruit_blueberry'],
    },
  ],
  numbers: [
    {
      theme: {
        id: 'numbers_1',
        emoji: '1️⃣',
        titleKey: 'chapterNumbersSmallTitle',
        descKey: 'chapterNumbersSmallDesc',
        colors: { main: '#59B3EA', pale: '#F0F8FE', border: '#3285BA' },
      },
      wordIds: ['n1', 'n2', 'n3', 'n4', 'n5'],
    },
    {
      theme: {
        id: 'numbers_2',
        emoji: '🔟',
        titleKey: 'chapterNumbersBigTitle',
        descKey: 'chapterNumbersBigDesc',
        colors: { main: '#4C6EF5', pale: '#EEF2FF', border: '#364FC7' },
      },
      wordIds: ['n6', 'n7', 'n8', 'n9', 'n10'],
    },
  ],
  colors: [
    {
      theme: {
        id: 'colors_1',
        emoji: '🌈',
        titleKey: 'chapterColorsRainbowTitle',
        descKey: 'chapterColorsRainbowDesc',
        colors: { main: '#F05E7D', pale: '#FFF2F5', border: '#C63B5B' },
      },
      wordIds: ['red', 'blue', 'yellow', 'green', 'orange'],
    },
    {
      theme: {
        id: 'colors_2',
        emoji: '🎨',
        titleKey: 'chapterColorsMoreTitle',
        descKey: 'chapterColorsMoreDesc',
        colors: { main: '#9D4EDD', pale: '#F6ECFC', border: '#7209B7' },
      },
      wordIds: ['purple', 'pink', 'black', 'white'],
    },
  ],
  flags: [
    {
      theme: {
        id: 'flags_europe',
        emoji: '🇪🇺',
        titleKey: 'chapterFlagsEuropeTitle',
        descKey: 'chapterFlagsEuropeDesc',
        colors: { main: '#3A86FF', pale: '#EEF5FF', border: '#1A67DD' },
      },
      wordIds: ['flag_tr', 'flag_de', 'flag_it', 'flag_fr', 'flag_es'],
    },
    {
      theme: {
        id: 'flags_asia',
        emoji: '🌏',
        titleKey: 'chapterFlagsAsiaTitle',
        descKey: 'chapterFlagsAsiaDesc',
        colors: { main: '#E63946', pale: '#FFF0F2', border: '#C0202D' },
      },
      wordIds: ['flag_jp', 'flag_kr', 'flag_cn', 'flag_in', 'flag_az'],
    },
    {
      theme: {
        id: 'flags_americas',
        emoji: '🌎',
        titleKey: 'chapterFlagsAmericasTitle',
        descKey: 'chapterFlagsAmericasDesc',
        colors: { main: '#06D6A0', pale: '#EDFAF5', border: '#039E75' },
      },
      wordIds: ['flag_us', 'flag_ca', 'flag_br', 'flag_mx', 'flag_ar'],
    },
    {
      theme: {
        id: 'flags_africa_oceania',
        emoji: '🌍',
        titleKey: 'chapterFlagsAfricaOceaniaTitle',
        descKey: 'chapterFlagsAfricaOceaniaDesc',
        colors: { main: '#FF9F1C', pale: '#FFF7ED', border: '#D97706' },
      },
      wordIds: ['flag_eg', 'flag_za', 'flag_ke', 'flag_au', 'flag_nz'],
    },
  ],
  body: [
    {
      theme: {
        id: 'body_face',
        emoji: '👀',
        titleKey: 'chapterBodyFaceTitle',
        descKey: 'chapterBodyFaceDesc',
        colors: { main: '#F27DB1', pale: '#FFF2F8', border: '#C94F86' },
      },
      wordIds: ['body_goz', 'body_kulak', 'body_burun', 'body_dis', 'body_dil'],
    },
    {
      theme: {
        id: 'body_more',
        emoji: '✋',
        titleKey: 'chapterBodyMoreTitle',
        descKey: 'chapterBodyMoreDesc',
        colors: { main: '#E8590C', pale: '#FFF4E6', border: '#C2410C' },
      },
      wordIds: ['body_el', 'body_ayak', 'body_sac', 'body_kalp', 'body_beyin'],
    },
  ],
};

/**
 * Words that look too similar to appear in the same picture round.
 * A child should never have to tell an orange from a tangerine.
 */
export const CONFUSABLE_GROUPS: readonly (readonly string[])[] = [
  ['fruit_orange', 'fruit_tangerine'],
  ['fruit_melon', 'fruit_watermelon'],
  ['flag_it', 'flag_mx'],
  ['flag_au', 'flag_nz'],
  ['n6', 'n9'],
];
