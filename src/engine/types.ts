import { BoardShape } from './shapes';

export type Direction = 'up' | 'down' | 'left' | 'right';

export type Difficulty = 'easy' | 'medium' | 'hard' | 'expert';

export interface Cell {
  row: number;
  col: number;
}

export interface Arrow {
  id: string;
  /** Ordered from tail (index 0) to head (last index). */
  cells: Cell[];
  direction: Direction;
  color: string;
}

export interface DifficultyConfig {
  id: Difficulty;
  label: string;
  subtitle: string;
  rows: number;
  cols: number;
  targetArrows: number;
  maxArrowLength: number;
  turnSeconds: number;
}

export const DIFFICULTY_CONFIGS: Record<Difficulty, DifficultyConfig> = {
  easy: {
    id: 'easy',
    label: 'Easy',
    subtitle: '14×18 • 20s Turn',
    rows: 18,
    cols: 14,
    targetArrows: 48,
    maxArrowLength: 14,
    turnSeconds: 20,
  },
  medium: {
    id: 'medium',
    label: 'Medium',
    subtitle: '20×26 • 15s Turn',
    rows: 26,
    cols: 20,
    targetArrows: 92,
    maxArrowLength: 20,
    turnSeconds: 15,
  },
  hard: {
    id: 'hard',
    label: 'Hard',
    subtitle: '26×34 • 12s Turn',
    rows: 34,
    cols: 26,
    targetArrows: 145,
    maxArrowLength: 28,
    turnSeconds: 12,
  },
  expert: {
    id: 'expert',
    label: 'Expert',
    subtitle: '32×42 • 10s Turn',
    rows: 42,
    cols: 32,
    targetArrows: 210,
    maxArrowLength: 36,
    turnSeconds: 10,
  },
};

export const ARROW_PALETTE = [
  '#2563EB', // Cobalt Blue
  '#059669', // Emerald
  '#D97706', // Amber
  '#DC2626', // Crimson
  '#7C3AED', // Violet
  '#0891B2', // Cyan
  '#DB2777', // Rose
  '#4F46E5', // Indigo
  '#0D9488', // Teal
  '#EA580C', // Orange
];

export interface PuzzleBoard {
  rows: number;
  cols: number;
  arrows: Arrow[];
  difficulty: Difficulty;
  shape?: BoardShape;
}

export type GameMode = 'single' | 'local-pass' | 'wifi';

export interface Player {
  id: string;
  name: string;
  lives: number;
  maxLives: number;
  score: number;
  eliminated: boolean;
  color: string;
  isHost?: boolean;
}

export const PLAYER_COLORS = ['#2563EB', '#E11D48', '#059669', '#D97706'];
