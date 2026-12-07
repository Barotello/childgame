import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Feather from '@expo/vector-icons/Feather';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import GameHeader from '@/components/GameHeader';
import ResponsiveContainer from '@/components/ResponsiveContainer';
import WordVisual from '@/components/WordVisual';
import categories from '@/constants/library';
import words from '@/constants/words';
import { buildCategoryChapters } from '@/constants/curriculum';
import { gameTheme } from '@/constants/gameTheme';
import { useGameState } from '@/lib/gameState';
import { useI18n } from '@/lib/i18n';
import { useResponsive } from '@/hooks/useResponsive';
import { playCorrectSound } from '@/lib/sounds';
import { speakWord } from '@/lib/speech';

type BadgeProps = {
  emoji: string;
  title: string;
  progress: string;
  unlocked: boolean;
  color: string;
};

function Badge({ emoji, title, progress, unlocked, color }: BadgeProps) {
  return (
    <View style={[styles.badge, !unlocked && styles.badgeLocked]}>
      <View style={[styles.badgeIcon, { backgroundColor: `${color}24`, borderColor: color }]}>
        <Text style={styles.badgeEmoji}>{emoji}</Text>
        <View style={[styles.badgeState, unlocked ? styles.badgeStateDone : styles.badgeStateLocked]}>
          <Feather
            name={unlocked ? 'check' : 'lock'}
            size={11}
            color={unlocked ? '#FFFFFF' : gameTheme.colors.inkSoft}
          />
        </View>
      </View>
      <Text style={styles.badgeTitle} numberOfLines={2}>{title}</Text>
      <Text style={styles.badgeProgress}>{progress}</Text>
    </View>
  );
}

/** Sticker album: every learned word becomes a collectible sticker. */
export default function StickerAlbumScreen() {
  const insets = useSafeAreaInsets();
  const { t, locale } = useI18n();
  const { isTablet } = useResponsive();
  const { completedLevels } = useGameState();
  const learned = useMemo(() => new Set(completedLevels), [completedLevels]);
  const completeCount = completedLevels.length;
  const stickerSize = isTablet ? 104 : 74;

  const sections = useMemo(
    () =>
      categories.map((category) => {
        const entries = buildCategoryChapters(words, completedLevels, category.id).flatMap(
          (chapter) => chapter.entries,
        );
        return {
          category,
          entries,
          done: entries.filter(({ globalIndex }) => learned.has(globalIndex)).length,
        };
      }),
    [completedLevels, learned],
  );
  const championCount = sections.filter((section) => section.entries.length > 0 && section.done === section.entries.length).length;

  return (
    <LinearGradient
      colors={[gameTheme.colors.cream, '#FFF1DB', gameTheme.colors.peach]}
      style={[styles.root, { paddingTop: insets.top + 10 }]}
    >
      <ResponsiveContainer>
        <GameHeader />
        <View style={styles.heading}>
          <Text style={styles.title}>{t('stickerAlbum')} 📒</Text>
          <Text style={styles.subtitle}>{t('stickerAlbumBody')}</Text>
          <View style={styles.totalPill}>
            <Text style={styles.totalText}>
              {t('stickersProgress', { done: completeCount, total: words.length })}
            </Text>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 126 }]}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.sectionTitle}>{t('badgesTitle')}</Text>
          <View style={styles.badgeRow}>
            <Badge
              emoji="🌟"
              title={t('wordCollector')}
              progress={t('rewardProgress', { done: Math.min(completeCount, 5), total: 5 })}
              unlocked={completeCount >= 5}
              color={gameTheme.colors.sunshine}
            />
            <Badge
              emoji="🧠"
              title={t('superLearner')}
              progress={t('rewardProgress', { done: Math.min(completeCount, 20), total: 20 })}
              unlocked={completeCount >= 20}
              color={gameTheme.colors.sky}
            />
            <Badge
              emoji="🚀"
              title={t('wordExplorer')}
              progress={t('rewardProgress', { done: Math.min(completeCount, 50), total: 50 })}
              unlocked={completeCount >= 50}
              color={gameTheme.colors.mint}
            />
            <Badge
              emoji="🏆"
              title={t('categoryChampion')}
              progress={t('rewardProgress', { done: Math.min(championCount, 1), total: 1 })}
              unlocked={championCount >= 1}
              color={gameTheme.colors.coral}
            />
          </View>

          {sections.map(({ category, entries, done }) => (
            <View key={category.id} style={styles.albumPage}>
              <View style={styles.pageHeader}>
                <Text style={styles.pageEmoji}>{category.emoji}</Text>
                <Text style={styles.pageTitle}>{t(category.titleKey)}</Text>
                <Text style={styles.pageCount}>
                  {done}/{entries.length}
                </Text>
              </View>
              <View style={styles.stickerGrid}>
                {entries.map(({ word, globalIndex }) => {
                  const owned = learned.has(globalIndex);
                  const label = word.spellings[locale];
                  return (
                    <Pressable
                      key={word.id}
                      onPress={() => {
                        if (!owned) return;
                        playCorrectSound();
                        speakWord(label, locale);
                      }}
                      disabled={!owned}
                      accessibilityRole="button"
                      accessibilityLabel={owned ? label : t('locked')}
                      style={({ pressed }) => [
                        styles.sticker,
                        { width: stickerSize, height: stickerSize + 22 },
                        owned ? styles.stickerOwned : styles.stickerMissing,
                        pressed && owned && styles.stickerPressed,
                      ]}
                    >
                      <View style={{ width: stickerSize - 16, height: stickerSize - 16 }}>
                        <WordVisual
                          word={word}
                          emojiSize={isTablet ? 54 : 38}
                          silhouette={!owned}
                        />
                      </View>
                      <Text style={[styles.stickerLabel, !owned && styles.stickerLabelMissing]} numberOfLines={1}>
                        {owned ? label : '?'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))}
        </ScrollView>
      </ResponsiveContainer>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  heading: { paddingHorizontal: 20, marginBottom: 12 },
  title: { color: gameTheme.colors.ink, fontSize: 26, fontWeight: '900' },
  subtitle: { color: gameTheme.colors.inkSoft, fontSize: 14, lineHeight: 20, fontWeight: '700', marginTop: 4 },
  totalPill: {
    alignSelf: 'flex-start',
    marginTop: 10,
    backgroundColor: '#FFD166',
    borderColor: '#EAA812',
    borderWidth: 2,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  totalText: { color: '#8C5300', fontWeight: '900', fontSize: 15 },
  content: { paddingHorizontal: 18, gap: 16 },
  sectionTitle: { color: gameTheme.colors.ink, fontSize: 18, fontWeight: '900' },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  badge: {
    flexGrow: 1,
    flexBasis: '22%',
    minWidth: 76,
    backgroundColor: gameTheme.colors.white,
    borderWidth: 2,
    borderColor: gameTheme.colors.outline,
    borderRadius: 22,
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 6,
  },
  badgeLocked: { opacity: 0.6 },
  badgeIcon: {
    width: 58,
    height: 58,
    borderRadius: 20,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeEmoji: { fontSize: 30 },
  badgeState: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  badgeStateDone: { backgroundColor: gameTheme.colors.mint },
  badgeStateLocked: { backgroundColor: '#EEE8F2' },
  badgeTitle: { color: gameTheme.colors.ink, fontSize: 12, fontWeight: '900', textAlign: 'center', marginTop: 6 },
  badgeProgress: { color: gameTheme.colors.inkSoft, fontSize: 11, fontWeight: '800', marginTop: 2 },
  albumPage: {
    backgroundColor: '#FFFFFF',
    borderRadius: 26,
    borderWidth: 2.5,
    borderBottomWidth: 6,
    borderColor: '#EFE2CF',
    padding: 14,
  },
  pageHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  pageEmoji: { fontSize: 24 },
  pageTitle: { flex: 1, color: gameTheme.colors.ink, fontSize: 18, fontWeight: '900' },
  pageCount: { color: gameTheme.colors.inkSoft, fontSize: 14, fontWeight: '900' },
  stickerGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'flex-start' },
  sticker: {
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 4,
  },
  stickerOwned: {
    backgroundColor: '#FFF8E6',
    borderWidth: 2,
    borderColor: '#FFD98A',
  },
  stickerMissing: {
    backgroundColor: '#F4EFEA',
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#DDD3C6',
  },
  stickerPressed: { transform: [{ scale: 0.94 }] },
  stickerLabel: {
    color: gameTheme.colors.ink,
    fontSize: 11,
    fontWeight: '900',
    textTransform: 'capitalize',
    marginTop: 2,
    paddingHorizontal: 2,
  },
  stickerLabelMissing: { color: '#B5A99A' },
});
