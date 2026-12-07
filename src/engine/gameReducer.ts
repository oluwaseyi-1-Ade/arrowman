import { isArrowFree } from './generator';
import {
  Arrow,
  DIFFICULTY_CONFIGS,
  Difficulty,
  GameMode,
  PLAYER_COLORS,
  Player,
  PuzzleBoard,
} from './types';

export const MAX_LIVES = 3;

export type GamePhase = 'playing' | 'won' | 'lost';

export interface GameEvent {
  type: 'freed' | 'mistake' | 'timeout' | 'eliminated';
  arrowId?: string;
  playerId: string;
  playerName: string;
  timestamp: number;
}

export interface GameState {
  mode: GameMode;
  difficulty: Difficulty;
  turnSeconds: number;
  rows: number;
  cols: number;
  arrows: Arrow[];
  totalArrows: number;
  players: Player[];
  currentPlayerIndex: number;
  phase: GamePhase;
  winnerId: string | null;
  lastEvent: GameEvent | null;
}

export type GameAction =
  | { type: 'TAP_ARROW'; arrowId: string; playerId?: string }
  | { type: 'TIMEOUT'; playerId?: string }
  | { type: 'RESET_GAME'; board: PuzzleBoard; players?: Player[] };

export function createPlayers(
  mode: GameMode,
  names: string[]
): Player[] {
  if (mode === 'single') {
    return [
      {
        id: 'p1',
        name: names[0]?.trim() || 'You',
        lives: MAX_LIVES,
        maxLives: MAX_LIVES,
        score: 0,
        eliminated: false,
        color: PLAYER_COLORS[0],
        isHost: true,
      },
    ];
  }

  const count = Math.max(2, Math.min(4, names.length));
  return Array.from({ length: count }, (_, idx) => ({
    id: `p${idx + 1}`,
    name: names[idx]?.trim() || `Player ${idx + 1}`,
    lives: MAX_LIVES,
    maxLives: MAX_LIVES,
    score: 0,
    eliminated: false,
    color: PLAYER_COLORS[idx % PLAYER_COLORS.length],
    isHost: idx === 0,
  }));
}

export function createInitialGameState(
  mode: GameMode,
  board: PuzzleBoard,
  players: Player[]
): GameState {
  const config = DIFFICULTY_CONFIGS[board.difficulty];
  return {
    mode,
    difficulty: board.difficulty,
    turnSeconds: config.turnSeconds,
    rows: board.rows,
    cols: board.cols,
    arrows: board.arrows,
    totalArrows: board.arrows.length,
    players,
    currentPlayerIndex: 0,
    phase: 'playing',
    winnerId: null,
    lastEvent: null,
  };
}

function getNextAlivePlayerIndex(
  players: Player[],
  currentIndex: number
): number {
  if (players.length <= 1) return 0;
  for (let offset = 1; offset <= players.length; offset++) {
    const candidate = (currentIndex + offset) % players.length;
    if (!players[candidate].eliminated) {
      return candidate;
    }
  }
  return currentIndex;
}

function pickBoardClearWinner(players: Player[]): string | null {
  if (players.length === 0) return null;
  const sorted = [...players].sort((a, b) => {
    if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
    if (b.score !== a.score) return b.score - a.score;
    return b.lives - a.lives;
  });
  return sorted[0].id;
}

function applyPenalty(
  state: GameState,
  reason: 'mistake' | 'timeout',
  arrowId?: string
): GameState {
  const active = state.players[state.currentPlayerIndex];
  const nextLives = Math.max(0, active.lives - 1);
  const justEliminated = nextLives === 0;

  const updatedPlayers = state.players.map((p, idx) =>
    idx === state.currentPlayerIndex
      ? { ...p, lives: nextLives, eliminated: justEliminated }
      : p
  );

  const event: GameEvent = {
    type: justEliminated ? 'eliminated' : reason,
    arrowId,
    playerId: active.id,
    playerName: active.name,
    timestamp: Date.now(),
  };

  if (state.mode === 'single') {
    return {
      ...state,
      players: updatedPlayers,
      phase: justEliminated ? 'lost' : 'playing',
      lastEvent: event,
    };
  }

  const alivePlayers = updatedPlayers.filter((p) => !p.eliminated);
  if (alivePlayers.length === 1) {
    return {
      ...state,
      players: updatedPlayers,
      phase: 'won',
      winnerId: alivePlayers[0].id,
      lastEvent: event,
    };
  }

  if (alivePlayers.length === 0) {
    return {
      ...state,
      players: updatedPlayers,
      phase: 'lost',
      winnerId: null,
      lastEvent: event,
    };
  }

  return {
    ...state,
    players: updatedPlayers,
    currentPlayerIndex: getNextAlivePlayerIndex(
      updatedPlayers,
      state.currentPlayerIndex
    ),
    lastEvent: event,
  };
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  if (action.type === 'RESET_GAME') {
    const resetPlayers = (action.players ?? state.players).map((p) => ({
      ...p,
      lives: MAX_LIVES,
      score: 0,
      eliminated: false,
    }));
    return createInitialGameState(state.mode, action.board, resetPlayers);
  }

  if (state.phase !== 'playing') {
    return state;
  }

  const activePlayer = state.players[state.currentPlayerIndex];
  if (action.playerId && action.playerId !== activePlayer.id) {
    return state;
  }

  if (action.type === 'TIMEOUT') {
    return applyPenalty(state, 'timeout');
  }

  if (action.type === 'TAP_ARROW') {
    const arrow = state.arrows.find((a) => a.id === action.arrowId);
    if (!arrow) return state;

    const free = isArrowFree(arrow, state.arrows, state.rows, state.cols);
    if (!free) {
      return applyPenalty(state, 'mistake', arrow.id);
    }

    const nextArrows = state.arrows.filter((a) => a.id !== arrow.id);
    const updatedPlayers = state.players.map((p, idx) =>
      idx === state.currentPlayerIndex ? { ...p, score: p.score + 1 } : p
    );

    const event: GameEvent = {
      type: 'freed',
      arrowId: arrow.id,
      playerId: activePlayer.id,
      playerName: activePlayer.name,
      timestamp: Date.now(),
    };

    if (nextArrows.length === 0) {
      return {
        ...state,
        arrows: nextArrows,
        players: updatedPlayers,
        phase: 'won',
        winnerId: pickBoardClearWinner(updatedPlayers),
        lastEvent: event,
      };
    }

    return {
      ...state,
      arrows: nextArrows,
      players: updatedPlayers,
      currentPlayerIndex: getNextAlivePlayerIndex(
        updatedPlayers,
        state.currentPlayerIndex
      ),
      lastEvent: event,
    };
  }

  return state;
}
