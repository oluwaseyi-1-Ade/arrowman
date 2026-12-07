import { GameState } from '../engine/gameReducer';
import { Difficulty } from '../engine/types';

export interface WifiLobbyPlayer {
  id: string;
  name: string;
  isHost: boolean;
}

export type WifiClientMessage =
  | {
      type: 'CREATE_ROOM';
      playerName: string;
      difficulty: Difficulty;
    }
  | {
      type: 'JOIN_ROOM';
      roomCode: string;
      playerName: string;
    }
  | {
      type: 'SET_DIFFICULTY';
      roomCode: string;
      difficulty: Difficulty;
    }
  | {
      type: 'START_GAME';
      roomCode: string;
    }
  | {
      type: 'TAP_ARROW';
      roomCode: string;
      arrowId: string;
    }
  | {
      type: 'REMATCH';
      roomCode: string;
    };

export type WifiServerMessage =
  | {
      type: 'ROOM_CREATED';
      roomCode: string;
      playerId: string;
      difficulty: Difficulty;
      players: WifiLobbyPlayer[];
    }
  | {
      type: 'ROOM_JOINED';
      roomCode: string;
      playerId: string;
      difficulty: Difficulty;
      players: WifiLobbyPlayer[];
    }
  | {
      type: 'LOBBY_UPDATED';
      roomCode: string;
      difficulty: Difficulty;
      players: WifiLobbyPlayer[];
    }
  | {
      type: 'GAME_STATE';
      roomCode: string;
      gameState: GameState;
      secondsLeft: number;
    }
  | {
      type: 'TIMER_TICK';
      roomCode: string;
      secondsLeft: number;
    }
  | {
      type: 'OPPONENT_LEFT';
      roomCode: string;
      playerName: string;
    }
  | {
      type: 'ERROR';
      message: string;
    };
