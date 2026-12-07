import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import type { WordItem } from '@/constants/words';

type WordVisualProps = {
  word: WordItem;
  style?: StyleProp<ViewStyle>;
  emojiSize?: number;
  /** Draw the artwork as a dark silhouette (locked stickers). */
  silhouette?: boolean;
};

const COUNTING_IMAGE = require('../assets/images/apple.webp');

/** Numeric value of a number word (`n7` → 7), or undefined for other words. */
export function numberValue(word: WordItem): number | undefined {
  if (word.category !== 'numbers') return undefined;
  const value = Number(word.emoji ?? word.id.replace(/^n/, ''));
  return Number.isFinite(value) && value > 0 ? value : undefined;
}

/** A digit plus that many apples, so children can count what the number means. */
function NumberVisual({ value, size }: { value: number; size: number }) {
  const perRow = value <= 5 ? value : Math.ceil(value / 2);
  const itemSize = Math.max(14, Math.min(size * 0.34, (size * 1.9) / Math.max(perRow, 3)));
  return (
    <View style={styles.numberRoot}>
      <Text style={[styles.numberDigit, { fontSize: size * 0.72, lineHeight: size * 0.86 }]}>{value}</Text>
      <View style={[styles.countRow, { maxWidth: perRow * (itemSize + 4) }]}>
        {Array.from({ length: value }, (_, index) => (
          <Image
            key={index}
            source={COUNTING_IMAGE}
            style={{ width: itemSize, height: itemSize }}
            contentFit="contain"
          />
        ))}
      </View>
    </View>
  );
}

export default function WordVisual({ word, style, emojiSize = 72, silhouette = false }: WordVisualProps) {
  const lightSwatch = word.swatch?.toLowerCase() === '#ffffff' || word.swatch?.toLowerCase() === '#fff';
  const isFlag = word.category === 'flags';
  const count = numberValue(word);

  let content: React.ReactNode;
  if (word.image) {
    content = (
      <Image
        source={word.image}
        style={styles.image}
        contentFit="contain"
        tintColor={silhouette ? '#3D315B' : undefined}
      />
    );
  } else if (isFlag) {
    // Flag emoji ship with iOS and Android, so flags work offline and
    // without contacting any third-party server.
    content = (
      <View style={styles.flagOuter}>
        <Text style={[styles.flagEmoji, { fontSize: emojiSize }, silhouette && styles.silhouetteText]}>
          {word.emoji}
        </Text>
      </View>
    );
  } else if (count !== undefined) {
    // Small thumbnails only have room for the digit itself.
    content = silhouette || emojiSize < 50 ? (
      <Text style={[styles.numberDigit, silhouette && styles.silhouetteText, { fontSize: emojiSize * 0.8 }]}>
        {count}
      </Text>
    ) : (
      <NumberVisual value={count} size={emojiSize} />
    );
  } else if (word.swatch) {
    content = (
      <View
        style={[
          styles.swatch,
          {
            backgroundColor: silhouette ? '#3D315B' : word.swatch,
            borderColor: lightSwatch ? '#D8CFE6' : '#FFFFFF',
          },
        ]}
      >
        <View style={styles.swatchShine} />
      </View>
    );
  } else {
    content = (
      <Text style={[styles.emoji, { fontSize: emojiSize }, silhouette && styles.silhouetteText]}>
        {word.emoji}
      </Text>
    );
  }

  return <View style={[styles.root, style, silhouette && styles.silhouetteRoot]}>{content}</View>;
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%' },
  silhouetteRoot: { opacity: 0.35 },
  silhouetteText: { opacity: 0.5 },
  image: { width: '100%', height: '100%' },
  flagOuter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  flagEmoji: { textAlign: 'center' },
  numberRoot: { alignItems: 'center', justifyContent: 'center', gap: 2 },
  numberDigit: {
    fontWeight: '900',
    color: '#3285BA',
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.12)',
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 3,
  },
  countRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 4,
  },
  swatch: {
    width: '78%',
    aspectRatio: 1,
    borderRadius: 999,
    borderWidth: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 6,
    elevation: 5,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchShine: {
    position: 'absolute',
    top: 6,
    left: 12,
    width: '38%',
    height: '24%',
    borderRadius: 99,
    backgroundColor: 'rgba(255, 255, 255, 0.45)',
    transform: [{ rotate: '-25deg' }],
  },
  emoji: { textAlign: 'center' },
});
