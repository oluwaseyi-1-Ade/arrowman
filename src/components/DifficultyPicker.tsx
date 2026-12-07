import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { DIFFICULTY_CONFIGS, Difficulty } from '../engine/types';
import { COLORS } from '../theme/colors';

interface DifficultyPickerProps {
  value: Difficulty;
  onChange: (difficulty: Difficulty) => void;
  disabled?: boolean;
}

const ORDER: Difficulty[] = ['easy', 'medium', 'hard', 'expert'];

export function DifficultyPicker({
  value,
  onChange,
  disabled = false,
}: DifficultyPickerProps) {
  return (
    <View style={styles.grid}>
      {ORDER.map((id) => {
        const cfg = DIFFICULTY_CONFIGS[id];
        const selected = value === id;
        return (
          <Pressable
            key={id}
            disabled={disabled}
            onPress={() => onChange(id)}
            style={({ pressed }) => [
              styles.card,
              selected && styles.cardSelected,
              disabled && styles.cardDisabled,
              pressed && !disabled && styles.cardPressed,
            ]}
          >
            <Text style={[styles.label, selected && styles.labelSelected]}>
              {cfg.label}
            </Text>
            <Text style={[styles.sub, selected && styles.subSelected]}>
              {cfg.rows}×{cfg.cols} • {cfg.turnSeconds}s
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  card: {
    width: '48%',
    flexGrow: 1,
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  cardSelected: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primary,
  },
  cardDisabled: {
    opacity: 0.6,
  },
  cardPressed: {
    transform: [{ scale: 0.98 }],
  },
  label: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
  },
  labelSelected: {
    color: COLORS.primary,
  },
  sub: {
    marginTop: 2,
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  subSelected: {
    color: COLORS.primary,
  },
});
