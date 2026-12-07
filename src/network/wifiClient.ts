import { GameState } from '../engine/gameReducer';
import { Difficulty } from '../engine/types';
import {
  WifiClientMessage,
  WifiLobbyPlayer,
  WifiServerMessage,
} from './wifiProtocol';

export interface WifiSessionSnapshot {
  connected: boolean;
  connecting: boolean;
  serverUrl: string;
  roomCode: string | null;
  playerId: string | null;
  difficulty: Difficulty;
  players: WifiLobbyPlayer[];
  gameState: GameState | null;
  secondsLeft: number;
  opponentLeftBy: string | null;
  error: string | null;
}

type Listener = (snapshot: WifiSessionSnapshot) => void;

class WifiSessionManager {
  private ws: WebSocket | null = null;
  private listeners = new Set<Listener>();
  private state: WifiSessionSnapshot = {
    connected: false,
    connecting: false,
    serverUrl: '',
    roomCode: null,
    playerId: null,
    difficulty: 'medium',
    players: [],
    gameState: null,
    secondsLeft: 0,
    opponentLeftBy: null,
    error: null,
  };

  getSnapshot(): WifiSessionSnapshot {
    return this.state;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private setState(partial: Partial<WifiSessionSnapshot>) {
    this.state = { ...this.state, ...partial };
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }

  connectAndSend(rawAddress: string, initialMessage: WifiClientMessage) {
    const trimmed = rawAddress.trim().replace(/^ws:\/\//i, '');
    const withPort = trimmed.includes(':') ? trimmed : `${trimmed}:8765`;
    const url = `ws://${withPort}`;

    this.disconnect(false);
    this.setState({
      connecting: true,
      connected: false,
      serverUrl: withPort,
      opponentLeftBy: null,
      error: null,
    });

    try {
      const socket = new WebSocket(url);
      this.ws = socket;

      socket.onopen = () => {
        this.setState({ connected: true, connecting: false, error: null });
        this.send(initialMessage);
      };

      socket.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as WifiServerMessage;
          this.handleServerMessage(msg);
        } catch {
          this.setState({ error: 'Received invalid data from server.' });
        }
      };

      socket.onerror = () => {
        this.setState({
          connecting: false,
          connected: false,
          error: `Could not reach ${withPort}. Check WiFi and server IP.`,
        });
      };

      socket.onclose = () => {
        if (this.ws === socket) {
          this.ws = null;
          this.setState({ connected: false, connecting: false });
        }
      };
    } catch {
      this.setState({
        connecting: false,
        connected: false,
        error: `Invalid server address: ${withPort}`,
      });
    }
  }

  send(msg: WifiClientMessage) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      this.setState({ error: 'Not connected to WiFi server.' });
      return;
    }
    this.ws.send(JSON.stringify(msg));
  }

  disconnect(clearError = true) {
    if (this.ws) {
      const old = this.ws;
      this.ws = null;
      try {
        old.close();
      } catch {
        // ignore
      }
    }
    this.setState({
      connected: false,
      connecting: false,
      roomCode: null,
      playerId: null,
      players: [],
      gameState: null,
      secondsLeft: 0,
      opponentLeftBy: null,
      ...(clearError ? { error: null } : {}),
    });
  }

  clearError() {
    this.setState({ error: null });
  }

  private handleServerMessage(msg: WifiServerMessage) {
    switch (msg.type) {
      case 'ROOM_CREATED':
      case 'ROOM_JOINED':
        this.setState({
          roomCode: msg.roomCode,
          playerId: msg.playerId,
          difficulty: msg.difficulty,
          players: msg.players,
          gameState: null,
          error: null,
        });
        break;
      case 'LOBBY_UPDATED':
        this.setState({
          difficulty: msg.difficulty,
          players: msg.players,
        });
        break;
      case 'GAME_STATE':
        this.setState({
          gameState: msg.gameState,
          secondsLeft: msg.secondsLeft,
          error: null,
        });
        break;
      case 'TIMER_TICK':
        this.setState({
          secondsLeft: msg.secondsLeft,
        });
        break;
      case 'OPPONENT_LEFT':
        this.setState({
          opponentLeftBy: msg.playerName,
        });
        break;
      case 'ERROR':
        this.setState({ error: msg.message });
        break;
    }
  }
}

export const wifiSession = new WifiSessionManager();
