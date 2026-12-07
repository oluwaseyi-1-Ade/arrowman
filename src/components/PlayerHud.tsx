import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Player } from '../engine/types';
import { COLORS } from '../theme/colors';

interface PlayerHudProps {
  players: Player[];
  currentPlayerIndex: number;
  secondsLeft: number;
  turnSeconds: number;
  localPlayerId?: string | null;
}

export function PlayerHud({
  players,
  currentPlayerIndex,
  secondsLeft,
  turnSeconds,
  localPlayerId,
}: PlayerHudProps) {
  const progress = Math.max(0, Math.min(1, secondsLeft / Math.max(1, turnSeconds)));
  const isUrgent = secondsLeft <= 4;

  return (
    <View style={styles.container}>
      <View style={styles.playersRow}>
        {players.map((player, idx) => {
          const isActive = idx === currentPlayerIndex && !player.eliminated;
          const isYou = localPlayerId && player.id === localPlayerId;

          return (
            <View
              key={player.id}
              style={[
                styles.playerCard,
                isActive && {
                  borderColor: player.color,
                  backgroundColor: COLORS.surface,
                  shadowColor: player.color,
                  shadowOpacity: 0.16,
                  shadowRadius: 8,
                  shadowOffset: { width: 0, height: 3 },
                  elevation: 3,
                },
                player.eliminated && styles.eliminatedCard,
              ]}
            >
              <View style={styles.topLine}>
                <View style={styles.nameRow}>
                  <View
                    style={[
                      styles.dot,
                      { backgroundColor: player.eliminated ? COLORS.textMuted : player.color },
                    ]}
                  />
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.name,
                      player.eliminated && styles.eliminatedText,
                    ]}
                  >
                    {player.name}
                    {isYou ? ' (You)' : ''}
                  </Text>
                </View>
                <Text style={styles.score}>{player.score}</Text>
              </View>

              <View style={styles.heartsRow}>
                {Array.from({ length: player.maxLives }).map((_, hIdx) => {
                  const alive = hIdx < player.lives;
                  return (
                    <Ionicons
                      key={hIdx}
                      name={alive ? 'heart' : 'heart-outline'}
                      size={15}
                      color={alive ? COLORS.danger : COLORS.borderStrong}
                    />
                  );
                })}
                {player.eliminated && <Text style={styles.outBadge}>OUT</Text>}
              </View>
            </View>
          );
        })}
      </View>

      <View style={styles.timerRow}>
        <View style={styles.timerTrack}>
          <View
            style={[
              styles.timerFill,
              {
                width: `${progress * 100}%`,
                backgroundColor: isUrgent ? COLORS.danger : players[currentPlayerIndex]?.color || COLORS.primary,
              },
            ]}
          />
        </View>
        <View style={styles.timerBadge}>
          <Ionicons
            name="time-outline"
            size={14}
            color={isUrgent ? COLORS.danger : COLORS.textSecondary}
          />
          <Text style={[styles.timerText, isUrgent && styles.timerTextUrgent]}>
            {secondsLeft}s
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
  },
  playersRow: {
    flexDirection: 'row',
    gap: 8,
  },
  playerCard: {
    flex: 1,
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 5,
  },
  eliminatedCard: {
    opacity: 0.5,
  },
  topLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  name: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.text,
    flexShrink: 1,
  },
  eliminatedText: {
    textDecorationLine: 'line-through',
    color: COLORS.textMuted,
  },
  score: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.text,
  },
  heartsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  outBadge: {
    marginLeft: 'auto',
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.danger,
  },
  timerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  timerTrack: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.border,
    overflow: 'hidden',
  },
  timerFill: {
    height: '100%',
    borderRadius: 4,
  },
  timerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    minWidth: 42,
    justifyContent: 'flex-end',
  },
  timerText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  timerTextUrgent: {
    color: COLORS.danger,
  },
});
