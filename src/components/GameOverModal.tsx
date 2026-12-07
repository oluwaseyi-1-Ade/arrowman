import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { GamePhase } from '../engine/gameReducer';
import { GameMode, Player } from '../engine/types';
import { COLORS } from '../theme/colors';

interface GameOverModalProps {
  visible: boolean;
  phase: GamePhase;
  mode: GameMode;
  players: Player[];
  winnerId: string | null;
  onPlayAgain: () => void;
  onHome: () => void;
  canPlayAgain?: boolean;
}

export function GameOverModal({
  visible,
  phase,
  mode,
  players,
  winnerId,
  onPlayAgain,
  onHome,
  canPlayAgain = true,
}: GameOverModalProps) {
  const winner = players.find((p) => p.id === winnerId);
  const isWin = phase === 'won';

  let title = isWin ? 'Board Cleared!' : 'Out of Lives';
  let subtitle = isWin
    ? 'Every arrow escaped cleanly.'
    : 'You ran out of chances on this stack.';

  if (mode !== 'single') {
    if (winner) {
      title = `${winner.name} Wins!`;
      subtitle = `${winner.score} arrows freed • ${winner.lives} ${
        winner.lives === 1 ? 'life' : 'lives'
      } left`;
    } else {
      title = 'Match Over';
      subtitle = 'All players ran out of lives.';
    }
  }

  const sortedPlayers = [...players].sort((a, b) => {
    if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
    if (b.score !== a.score) return b.score - a.score;
    return b.lives - a.lives;
  });

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View
            style={[
              styles.iconCircle,
              { backgroundColor: isWin ? COLORS.successSoft : COLORS.dangerSoft },
            ]}
          >
            <Ionicons
              name={isWin ? 'trophy' : 'close-circle'}
              size={34}
              color={isWin ? COLORS.success : COLORS.danger}
            />
          </View>

          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>

          {mode !== 'single' && (
            <View style={styles.scoreboard}>
              {sortedPlayers.map((p, idx) => (
                <View key={p.id} style={styles.scoreRow}>
                  <View style={styles.scoreLeft}>
                    <Text style={styles.rank}>#{idx + 1}</Text>
                    <View style={[styles.dot, { backgroundColor: p.color }]} />
                    <Text style={styles.playerName}>{p.name}</Text>
                  </View>
                  <Text style={styles.playerStats}>
                    {p.score} pts • {p.lives}♥
                  </Text>
                </View>
              ))}
            </View>
          )}

          <View style={styles.actions}>
            {canPlayAgain && (
              <Pressable
                onPress={onPlayAgain}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  pressed && { opacity: 0.9 },
                ]}
              >
                <Ionicons name="refresh" size={18} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>Play Again</Text>
              </Pressable>
            )}
            <Pressable
              onPress={onHome}
              style={({ pressed }) => [
                styles.secondaryBtn,
                pressed && { opacity: 0.85 },
              ]}
            >
              <Text style={styles.secondaryBtnText}>Back to Home</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.text,
    textAlign: 'center',
  },
  subtitle: {
    marginTop: 4,
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  scoreboard: {
    width: '100%',
    marginTop: 18,
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: 14,
    padding: 12,
    gap: 8,
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  scoreLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rank: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textMuted,
    width: 22,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  playerName: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  playerStats: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  actions: {
    width: '100%',
    marginTop: 22,
    gap: 10,
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryBtn: {
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '700',
  },
});
