import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowBoard } from '../components/ArrowBoard';
import { GameOverModal } from '../components/GameOverModal';
import { PlayerHud } from '../components/PlayerHud';
import {
  GameState,
  createInitialGameState,
  createPlayers,
  gameReducer,
} from '../engine/gameReducer';
import { generatePuzzle } from '../engine/generator';
import { DIFFICULTY_CONFIGS, Difficulty, GameMode } from '../engine/types';
import { WifiSessionSnapshot, wifiSession } from '../network/wifiClient';
import { COLORS } from '../theme/colors';

function parseDifficulty(raw?: string): Difficulty {
  if (raw === 'easy' || raw === 'medium' || raw === 'hard' || raw === 'expert') {
    return raw;
  }
  return 'medium';
}

function parseMode(raw?: string): GameMode {
  if (raw === 'local-pass' || raw === 'wifi') {
    return raw;
  }
  return 'single';
}

export default function GameScreen() {
  const params = useLocalSearchParams<{
    mode?: string;
    difficulty?: string;
    players?: string;
  }>();

  const mode = parseMode(params.mode);
  const difficulty = parseDifficulty(params.difficulty);

  const initialPlayers = useMemo(() => {
    if (mode === 'local-pass' && params.players) {
      try {
        const parsed = JSON.parse(params.players) as string[];
        return createPlayers('local-pass', parsed);
      } catch {
        return createPlayers('local-pass', ['Alex', 'Jordan']);
      }
    }
    return createPlayers(mode, ['You']);
  }, [mode, params.players]);

  const [localState, dispatch] = useReducer(gameReducer, undefined, () =>
    createInitialGameState(mode, generatePuzzle(difficulty), initialPlayers)
  );
  const [localSeconds, setLocalSeconds] = useState<number>(
    DIFFICULTY_CONFIGS[difficulty].turnSeconds
  );

  const [wifiSnapshot, setWifiSnapshot] = useState<WifiSessionSnapshot>(
    wifiSession.getSnapshot()
  );

  useEffect(() => {
    if (mode !== 'wifi') return;
    const unsub = wifiSession.subscribe((next) => {
      setWifiSnapshot(next);
      if (next.opponentLeftBy) {
        wifiSession.disconnect();
        router.replace('/');
      }
    });
    return unsub;
  }, [mode]);

  const gameState: GameState =
    mode === 'wifi' && wifiSnapshot.gameState ? wifiSnapshot.gameState : localState;
  const secondsLeft =
    mode === 'wifi' ? wifiSnapshot.secondsLeft : localSeconds;

  // Local countdown timer for Single Player and Pass & Play
  useEffect(() => {
    if (mode === 'wifi' || localState.phase !== 'playing') return;

    const timer = setInterval(() => {
      setLocalSeconds((prev) => {
        if (prev <= 1) {
          dispatch({ type: 'TIMEOUT' });
          return localState.turnSeconds;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [mode, localState.phase, localState.turnSeconds]);

  // Reset local timer whenever turn/event changes
  const lastEventTs = gameState.lastEvent?.timestamp;
  useEffect(() => {
    if (mode !== 'wifi' && lastEventTs) {
      setLocalSeconds(localState.turnSeconds);
    }
  }, [mode, lastEventTs, localState.turnSeconds]);

  // Haptic feedback on game events
  const prevHapticTs = useRef<number | undefined>(undefined);
  useEffect(() => {
    const ev = gameState.lastEvent;
    if (!ev || ev.timestamp === prevHapticTs.current) return;
    prevHapticTs.current = ev.timestamp;

    if (ev.type === 'freed') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
        () => {}
      );
    }
  }, [gameState.lastEvent]);

  const activePlayer = gameState.players[gameState.currentPlayerIndex];
  const isMyWifiTurn =
    mode !== 'wifi' || activePlayer?.id === wifiSnapshot.playerId;
  const isHost =
    mode !== 'wifi' ||
    (wifiSnapshot.players.find((p) => p.id === wifiSnapshot.playerId)?.isHost ??
      false);

  const handleTapArrow = (arrowId: string) => {
    if (gameState.phase !== 'playing') return;
    if (mode === 'wifi') {
      if (!isMyWifiTurn || !wifiSnapshot.roomCode) return;
      wifiSession.send({
        type: 'TAP_ARROW',
        roomCode: wifiSnapshot.roomCode,
        arrowId,
      });
      return;
    }

    dispatch({ type: 'TAP_ARROW', arrowId });
  };

  const handleRestart = () => {
    if (mode === 'wifi') {
      if (wifiSnapshot.roomCode && isHost) {
        wifiSession.send({
          type: 'REMATCH',
          roomCode: wifiSnapshot.roomCode,
        });
      }
      return;
    }

    const freshBoard = generatePuzzle(difficulty);
    dispatch({ type: 'RESET_GAME', board: freshBoard });
    setLocalSeconds(DIFFICULTY_CONFIGS[difficulty].turnSeconds);
  };

  const handleExit = () => {
    if (mode === 'wifi') {
      wifiSession.disconnect();
    }
    router.replace('/');
  };

  const freedCount = gameState.totalArrows - gameState.arrows.length;

  let bannerText =
    mode === 'single'
      ? 'Tap an arrow with a clear path to free it'
      : isMyWifiTurn
      ? `${activePlayer?.name}'s turn — tap a clear arrow`
      : `Waiting for ${activePlayer?.name}...`;
  let bannerBg = COLORS.surface;
  let bannerColor = COLORS.textSecondary;

  if (gameState.lastEvent) {
    const ev = gameState.lastEvent;
    if (ev.type === 'freed') {
      bannerText = `${ev.playerName} freed an arrow!`;
      bannerBg = COLORS.successSoft;
      bannerColor = COLORS.success;
    } else if (ev.type === 'mistake') {
      bannerText = `Blocked! ${ev.playerName} lost 1 life`;
      bannerBg = COLORS.dangerSoft;
      bannerColor = COLORS.danger;
    } else if (ev.type === 'timeout') {
      bannerText = `Time's up! ${ev.playerName} lost 1 life`;
      bannerBg = COLORS.warningSoft;
      bannerColor = COLORS.warning;
    } else if (ev.type === 'eliminated') {
      bannerText = `${ev.playerName} ran out of lives!`;
      bannerBg = COLORS.dangerSoft;
      bannerColor = COLORS.danger;
    }
  }

  const mistakeArrowId =
    gameState.lastEvent &&
    (gameState.lastEvent.type === 'mistake' ||
      gameState.lastEvent.type === 'eliminated')
      ? gameState.lastEvent.arrowId
      : null;

  return (
    <SafeAreaView style={styles.safe}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <Pressable onPress={handleExit} style={styles.iconBtn}>
          <Ionicons name="arrow-back" size={21} color={COLORS.text} />
        </Pressable>

        <View style={styles.centerMeta}>
          <View style={styles.diffBadge}>
            <Text style={styles.diffText}>
              {DIFFICULTY_CONFIGS[gameState.difficulty].label}
            </Text>
          </View>
          <Text style={styles.progressText}>
            {freedCount} / {gameState.totalArrows} freed
          </Text>
        </View>

        {mode !== 'wifi' ? (
          <Pressable onPress={handleRestart} style={styles.iconBtn}>
            <Ionicons name="refresh" size={20} color={COLORS.text} />
          </Pressable>
        ) : (
          <View style={{ width: 40 }} />
        )}
      </View>

      <View style={styles.content}>
        {/* Player HUD & Turn Timer */}
        <PlayerHud
          players={gameState.players}
          currentPlayerIndex={gameState.currentPlayerIndex}
          secondsLeft={secondsLeft}
          turnSeconds={gameState.turnSeconds}
          localPlayerId={mode === 'wifi' ? wifiSnapshot.playerId : null}
        />

        {/* Turn / Event Banner */}
        <View style={[styles.banner, { backgroundColor: bannerBg }]}>
          <Text
            numberOfLines={1}
            style={[styles.bannerText, { color: bannerColor }]}
          >
            {bannerText}
          </Text>
        </View>

        {/* Puzzle Board */}
        <View style={styles.boardWrap}>
          <ArrowBoard
            rows={gameState.rows}
            cols={gameState.cols}
            arrows={gameState.arrows}
            onTapArrow={handleTapArrow}
            disabled={gameState.phase !== 'playing' || !isMyWifiTurn}
            mistakeArrowId={mistakeArrowId}
            mistakeTimestamp={gameState.lastEvent?.timestamp}
          />
        </View>

        <View style={styles.footerSlot}>
          {mode === 'wifi' && !isMyWifiTurn && gameState.phase === 'playing' && (
            <Text numberOfLines={1} style={styles.waitHint}>
              Watch {activePlayer?.name}&apos;s move — your turn is next.
            </Text>
          )}
        </View>
      </View>

      <GameOverModal
        visible={gameState.phase !== 'playing'}
        phase={gameState.phase}
        mode={mode}
        players={gameState.players}
        winnerId={gameState.winnerId}
        onPlayAgain={handleRestart}
        onHome={handleExit}
        canPlayAgain={isHost}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  diffBadge: {
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  diffText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.primary,
  },
  progressText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
    fontVariant: ['tabular-nums'],
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 4,
    gap: 14,
  },
  banner: {
    height: 38,
    borderRadius: 12,
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  bannerText: {
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  boardWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerSlot: {
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  waitHint: {
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
});
