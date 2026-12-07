import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path, Polygon } from 'react-native-svg';
import { DifficultyPicker } from '../components/DifficultyPicker';
import { Difficulty } from '../engine/types';
import { COLORS } from '../theme/colors';

export default function HomeScreen() {
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [showRules, setShowRules] = useState(false);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* Header / Brand */}
        <View style={styles.brandHeader}>
          <View style={styles.logoBox}>
            <Svg width={32} height={32} viewBox="0 0 32 32">
              <Path
                d="M7 22 L19 22 L19 10"
                stroke="#FFFFFF"
                strokeWidth={4}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
              <Polygon points="19,5 13,13 25,13" fill="#FFFFFF" />
            </Svg>
          </View>
          <View style={styles.brandText}>
            <Text style={styles.title}>Arrowman</Text>
            <Text style={styles.tagline}>
              Free every arrow from the stack without colliding.
            </Text>
          </View>
        </View>

        {/* Difficulty Selection */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Difficulty</Text>
          <DifficultyPicker value={difficulty} onChange={setDifficulty} />
        </View>

        {/* Game Modes */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Choose Mode</Text>

          <Pressable
            onPress={() =>
              router.push({
                pathname: '/game',
                params: { mode: 'single', difficulty },
              })
            }
            style={({ pressed }) => [
              styles.modeCard,
              styles.modeCardPrimary,
              pressed && styles.pressed,
            ]}
          >
            <View style={[styles.modeIcon, { backgroundColor: '#1D4ED8' }]}>
              <Ionicons name="person" size={22} color="#FFFFFF" />
            </View>
            <View style={styles.modeBody}>
              <Text style={styles.modeTitleLight}>Solo Play</Text>
              <Text style={styles.modeSubLight}>
                3 lives • Clear the board before time runs out
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#BFDBFE" />
          </Pressable>

          <Pressable
            onPress={() =>
              router.push({
                pathname: '/local-setup',
                params: { difficulty },
              })
            }
            style={({ pressed }) => [styles.modeCard, pressed && styles.pressed]}
          >
            <View
              style={[styles.modeIcon, { backgroundColor: COLORS.successSoft }]}
            >
              <Ionicons name="people" size={22} color={COLORS.success} />
            </View>
            <View style={styles.modeBody}>
              <Text style={styles.modeTitle}>Pass & Play (1 Phone)</Text>
              <Text style={styles.modeSub}>
                2–4 players take turns on this device
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={20}
              color={COLORS.textMuted}
            />
          </Pressable>

          <Pressable
            onPress={() =>
              router.push({
                pathname: '/wifi-lobby',
                params: { difficulty },
              })
            }
            style={({ pressed }) => [styles.modeCard, pressed && styles.pressed]}
          >
            <View
              style={[styles.modeIcon, { backgroundColor: COLORS.warningSoft }]}
            >
              <Ionicons name="wifi" size={22} color={COLORS.warning} />
            </View>
            <View style={styles.modeBody}>
              <Text style={styles.modeTitle}>Local WiFi Multiplayer</Text>
              <Text style={styles.modeSub}>
                Connect phones on the same WiFi network
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={20}
              color={COLORS.textMuted}
            />
          </Pressable>
        </View>

        {/* Rules Accordion */}
        <View style={styles.rulesCard}>
          <Pressable
            onPress={() => setShowRules((v) => !v)}
            style={styles.rulesHeader}
          >
            <View style={styles.rulesLeft}>
              <Ionicons
                name="help-circle-outline"
                size={20}
                color={COLORS.textSecondary}
              />
              <Text style={styles.rulesTitle}>How to Play</Text>
            </View>
            <Ionicons
              name={showRules ? 'chevron-up' : 'chevron-down'}
              size={18}
              color={COLORS.textMuted}
            />
          </Pressable>

          {showRules && (
            <View style={styles.rulesBody}>
              <Text style={styles.ruleLine}>
                1. Tap any arrow whose front path to the edge is completely clear.
              </Text>
              <Text style={styles.ruleLine}>
                2. Tapping a blocked arrow costs 1 life (everyone starts with 3 lives) and ends your turn.
              </Text>
              <Text style={styles.ruleLine}>
                3. Each turn has a shot clock. If time runs out, you lose your turn and 1 life.
              </Text>
              <Text style={styles.ruleLine}>
                4. Last player standing—or the player with the most arrows freed when the board clears—wins.
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  scroll: {
    padding: 20,
    gap: 24,
  },
  brandHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: 6,
  },
  logoBox: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandText: {
    flex: 1,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.text,
    letterSpacing: -0.5,
  },
  tagline: {
    marginTop: 2,
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 19,
  },
  section: {
    gap: 12,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.7,
  },
  modeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 18,
    padding: 16,
  },
  modeCardPrimary: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  pressed: {
    transform: [{ scale: 0.985 }],
    opacity: 0.94,
  },
  modeIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeBody: {
    flex: 1,
    gap: 2,
  },
  modeTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  modeSub: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  modeTitleLight: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  modeSubLight: {
    fontSize: 13,
    color: '#DBEAFE',
  },
  rulesCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  rulesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rulesLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rulesTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
  },
  rulesBody: {
    marginTop: 12,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 12,
  },
  ruleLine: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textSecondary,
  },
});
