import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DifficultyPicker } from '../components/DifficultyPicker';
import { Difficulty, PLAYER_COLORS } from '../engine/types';
import { COLORS } from '../theme/colors';

const DEFAULT_NAMES = ['Alex', 'Jordan', 'Sam', 'Taylor'];

export default function LocalSetupScreen() {
  const params = useLocalSearchParams<{ difficulty?: string }>();
  const initialDifficulty = (['easy', 'medium', 'hard', 'expert'].includes(
    params.difficulty || ''
  )
    ? params.difficulty
    : 'medium') as Difficulty;

  const [difficulty, setDifficulty] = useState<Difficulty>(initialDifficulty);
  const [playerCount, setPlayerCount] = useState<number>(2);
  const [names, setNames] = useState<string[]>(DEFAULT_NAMES);

  const updateName = (idx: number, value: string) => {
    setNames((prev) => prev.map((n, i) => (i === idx ? value : n)));
  };

  const handleStart = () => {
    const activeNames = names
      .slice(0, playerCount)
      .map((n, i) => n.trim() || `Player ${i + 1}`);

    router.push({
      pathname: '/game',
      params: {
        mode: 'local-pass',
        difficulty,
        players: JSON.stringify(activeNames),
      },
    });
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={COLORS.text} />
        </Pressable>
        <Text style={styles.headerTitle}>Pass & Play</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Number of Players</Text>
          <View style={styles.countRow}>
            {[2, 3, 4].map((count) => {
              const selected = playerCount === count;
              return (
                <Pressable
                  key={count}
                  onPress={() => setPlayerCount(count)}
                  style={[
                    styles.countPill,
                    selected && styles.countPillSelected,
                  ]}
                >
                  <Text
                    style={[
                      styles.countText,
                      selected && styles.countTextSelected,
                    ]}
                  >
                    {count} Players
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Player Names</Text>
          <View style={styles.namesList}>
            {Array.from({ length: playerCount }).map((_, idx) => (
              <View key={idx} style={styles.nameInputWrap}>
                <View
                  style={[
                    styles.colorDot,
                    { backgroundColor: PLAYER_COLORS[idx] },
                  ]}
                />
                <TextInput
                  value={names[idx]}
                  onChangeText={(text) => updateName(idx, text)}
                  placeholder={`Player ${idx + 1}`}
                  placeholderTextColor={COLORS.textMuted}
                  maxLength={16}
                  style={styles.input}
                />
              </View>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Difficulty</Text>
          <DifficultyPicker value={difficulty} onChange={setDifficulty} />
        </View>

        <Pressable
          onPress={handleStart}
          style={({ pressed }) => [
            styles.startBtn,
            pressed && { opacity: 0.92 },
          ]}
        >
          <Text style={styles.startText}>Start Match</Text>
          <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.text,
  },
  scroll: {
    padding: 20,
    gap: 24,
  },
  section: {
    gap: 10,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.7,
  },
  countRow: {
    flexDirection: 'row',
    gap: 10,
  },
  countPill: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
  },
  countPillSelected: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primary,
  },
  countText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  countTextSelected: {
    color: COLORS.primary,
  },
  namesList: {
    gap: 10,
  },
  nameInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  colorDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
    paddingVertical: 10,
  },
  startBtn: {
    marginTop: 6,
    backgroundColor: COLORS.primary,
    borderRadius: 16,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  startText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
