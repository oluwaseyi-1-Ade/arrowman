import { Ionicons } from '@expo/vector-icons';
import * as Network from 'expo-network';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DifficultyPicker } from '../components/DifficultyPicker';
import { Difficulty } from '../engine/types';
import { WifiSessionSnapshot, wifiSession } from '../network/wifiClient';
import { COLORS } from '../theme/colors';

export default function WifiLobbyScreen() {
  const params = useLocalSearchParams<{ difficulty?: string }>();
  const initialDifficulty = (['easy', 'medium', 'hard', 'expert'].includes(
    params.difficulty || ''
  )
    ? params.difficulty
    : 'medium') as Difficulty;

  const [snapshot, setSnapshot] = useState<WifiSessionSnapshot>(
    wifiSession.getSnapshot()
  );
  const [deviceIp, setDeviceIp] = useState<string>('Checking...');
  const [serverAddress, setServerAddress] = useState<string>('192.168.1.100:8765');
  const [playerName, setPlayerName] = useState<string>('Alex');
  const [roomCodeInput, setRoomCodeInput] = useState<string>('');
  const [difficulty, setDifficulty] = useState<Difficulty>(initialDifficulty);

  useEffect(() => {
    const unsub = wifiSession.subscribe((next) => {
      setSnapshot(next);
      if (next.gameState && next.gameState.phase === 'playing') {
        router.replace({
          pathname: '/game',
          params: { mode: 'wifi', difficulty: next.gameState.difficulty },
        });
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    let mounted = true;
    Network.getIpAddressAsync()
      .then((ip) => {
        if (!mounted) return;
        setDeviceIp(ip || 'Unavailable');
        if (ip && ip !== '0.0.0.0' && !ip.startsWith('127.')) {
          const parts = ip.split('.');
          if (parts.length === 4) {
            setServerAddress(`${parts[0]}.${parts[1]}.${parts[2]}.100:8765`);
          }
        }
      })
      .catch(() => {
        if (mounted) setDeviceIp('Unavailable');
      });
    return () => {
      mounted = false;
    };
  }, []);

  const isHost =
    snapshot.players.find((p) => p.id === snapshot.playerId)?.isHost ?? false;

  const handleCreateRoom = () => {
    wifiSession.connectAndSend(serverAddress, {
      type: 'CREATE_ROOM',
      playerName: playerName.trim() || 'Host',
      difficulty,
    });
  };

  const handleJoinRoom = () => {
    if (roomCodeInput.trim().length < 4) return;
    wifiSession.connectAndSend(serverAddress, {
      type: 'JOIN_ROOM',
      roomCode: roomCodeInput.trim(),
      playerName: playerName.trim() || 'Player',
    });
  };

  const handleLeave = () => {
    wifiSession.disconnect();
  };

  const handleBack = () => {
    wifiSession.disconnect();
    router.back();
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable onPress={handleBack} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={COLORS.text} />
        </Pressable>
        <Text style={styles.headerTitle}>Local WiFi Lobby</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.infoBanner}>
          <Ionicons name="wifi" size={18} color={COLORS.primary} />
          <View style={{ flex: 1 }}>
            <Text style={styles.infoTitle}>Your WiFi IP: {deviceIp}</Text>
            <Text style={styles.infoSub}>
              Start the local server with{' '}
              <Text style={styles.mono}>npm run wifi-server</Text> on your WiFi
              network, then enter its IP:8765 on each phone.
            </Text>
          </View>
        </View>

        {snapshot.error && (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle" size={18} color={COLORS.danger} />
            <Text style={styles.errorText}>{snapshot.error}</Text>
          </View>
        )}

        {!snapshot.roomCode ? (
          <>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Your Name</Text>
              <TextInput
                value={playerName}
                onChangeText={setPlayerName}
                placeholder="Enter your name"
                placeholderTextColor={COLORS.textMuted}
                maxLength={16}
                style={styles.input}
              />
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>WiFi Server Address</Text>
              <TextInput
                value={serverAddress}
                onChangeText={setServerAddress}
                placeholder="192.168.1.100:8765"
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.input}
              />
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Difficulty (If Hosting)</Text>
              <DifficultyPicker value={difficulty} onChange={setDifficulty} />
            </View>

            <Pressable
              onPress={handleCreateRoom}
              disabled={snapshot.connecting}
              style={({ pressed }) => [
                styles.primaryBtn,
                pressed && { opacity: 0.92 },
              ]}
            >
              {snapshot.connecting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="add-circle-outline" size={20} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>Create Room</Text>
                </>
              )}
            </Pressable>

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>OR JOIN WITH CODE</Text>
              <View style={styles.dividerLine} />
            </View>

            <View style={styles.joinRow}>
              <TextInput
                value={roomCodeInput}
                onChangeText={setRoomCodeInput}
                placeholder="4-digit code"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="number-pad"
                maxLength={4}
                style={[styles.input, styles.codeInput]}
              />
              <Pressable
                onPress={handleJoinRoom}
                disabled={snapshot.connecting || roomCodeInput.trim().length < 4}
                style={({ pressed }) => [
                  styles.joinBtn,
                  (snapshot.connecting || roomCodeInput.trim().length < 4) &&
                    styles.disabledBtn,
                  pressed && { opacity: 0.9 },
                ]}
              >
                <Text style={styles.joinBtnText}>Join</Text>
              </Pressable>
            </View>
          </>
        ) : (
          <>
            <View style={styles.roomCard}>
              <Text style={styles.roomLabel}>ROOM CODE</Text>
              <Text style={styles.roomCode}>{snapshot.roomCode}</Text>
              <Text style={styles.roomHint}>
                Share this code with players on {snapshot.serverUrl}
              </Text>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>
                Players ({snapshot.players.length}/4)
              </Text>
              <View style={styles.playerList}>
                {snapshot.players.map((p) => (
                  <View key={p.id} style={styles.playerItem}>
                    <Ionicons
                      name="person-circle-outline"
                      size={22}
                      color={COLORS.primary}
                    />
                    <Text style={styles.playerItemName}>
                      {p.name}
                      {p.id === snapshot.playerId ? ' (You)' : ''}
                    </Text>
                    {p.isHost && (
                      <View style={styles.hostBadge}>
                        <Text style={styles.hostBadgeText}>HOST</Text>
                      </View>
                    )}
                  </View>
                ))}
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Difficulty</Text>
              <DifficultyPicker
                value={snapshot.difficulty}
                disabled={!isHost}
                onChange={(d) => {
                  if (!isHost || !snapshot.roomCode) return;
                  wifiSession.send({
                    type: 'SET_DIFFICULTY',
                    roomCode: snapshot.roomCode,
                    difficulty: d,
                  });
                }}
              />
            </View>

            {isHost ? (
              <Pressable
                onPress={() => {
                  if (!snapshot.roomCode) return;
                  wifiSession.send({
                    type: 'START_GAME',
                    roomCode: snapshot.roomCode,
                  });
                }}
                disabled={snapshot.players.length < 2}
                style={[
                  styles.primaryBtn,
                  snapshot.players.length < 2 && styles.disabledBtn,
                ]}
              >
                <Text style={styles.primaryBtnText}>
                  {snapshot.players.length < 2
                    ? 'Waiting for 1+ player...'
                    : 'Start WiFi Match'}
                </Text>
              </Pressable>
            ) : (
              <View style={styles.waitingBox}>
                <ActivityIndicator color={COLORS.primary} />
                <Text style={styles.waitingText}>
                  Waiting for host to start the match...
                </Text>
              </View>
            )}

            <Pressable onPress={handleLeave} style={styles.leaveBtn}>
              <Text style={styles.leaveBtnText}>Leave Room</Text>
            </Pressable>
          </>
        )}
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
    gap: 20,
  },
  infoBanner: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 16,
    padding: 14,
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.primary,
  },
  infoSub: {
    marginTop: 3,
    fontSize: 12,
    lineHeight: 17,
    color: COLORS.textSecondary,
  },
  mono: {
    fontWeight: '700',
    color: COLORS.text,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.dangerSoft,
    borderRadius: 12,
    padding: 12,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.danger,
  },
  section: {
    gap: 8,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.7,
  },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 16,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  disabledBtn: {
    opacity: 0.5,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.border,
  },
  dividerText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  joinRow: {
    flexDirection: 'row',
    gap: 10,
  },
  codeInput: {
    flex: 1,
    textAlign: 'center',
    letterSpacing: 6,
    fontSize: 18,
    fontWeight: '800',
  },
  joinBtn: {
    backgroundColor: COLORS.text,
    borderRadius: 14,
    paddingHorizontal: 26,
    justifyContent: 'center',
  },
  joinBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  roomCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.primaryBorder,
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    gap: 4,
  },
  roomLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.textMuted,
    letterSpacing: 1.2,
  },
  roomCode: {
    fontSize: 38,
    fontWeight: '900',
    color: COLORS.primary,
    letterSpacing: 8,
  },
  roomHint: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  playerList: {
    gap: 8,
  },
  playerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 12,
  },
  playerItemName: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
  },
  hostBadge: {
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  hostBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.primary,
  },
  waitingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: 14,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  waitingText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  leaveBtn: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  leaveBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.danger,
  },
});
