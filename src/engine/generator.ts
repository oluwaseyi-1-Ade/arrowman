import { BoardShape, createShapeMask, pickRandomShape } from './shapes';
import {
  ARROW_PALETTE,
  Arrow,
  Cell,
  DIFFICULTY_CONFIGS,
  Difficulty,
  Direction,
  PuzzleBoard,
} from './types';

const DIRECTION_DELTAS: Record<Direction, { dr: number; dc: number }> = {
  up: { dr: -1, dc: 0 },
  down: { dr: 1, dc: 0 },
  left: { dr: 0, dc: -1 },
  right: { dr: 0, dc: 1 },
};

const ALL_DIRECTIONS: Direction[] = ['up', 'down', 'left', 'right'];

function cellKey(r: number, c: number): string {
  return `${r},${c}`;
}

/**
 * Returns all grid cells in the exit ray strictly in front of the arrow's head.
 */
export function getExitRay(
  head: Cell,
  direction: Direction,
  rows: number,
  cols: number
): Cell[] {
  const { dr, dc } = DIRECTION_DELTAS[direction];
  const ray: Cell[] = [];
  let r = head.row + dr;
  let c = head.col + dc;

  while (r >= 0 && r < rows && c >= 0 && c < cols) {
    ray.push({ row: r, col: c });
    r += dr;
    c += dc;
  }
  return ray;
}

/**
 * Checks whether a single arrow can currently exit the board without hitting any other arrow.
 */
export function isArrowFree(
  arrow: Arrow,
  allArrows: Arrow[],
  rows: number,
  cols: number
): boolean {
  const head = arrow.cells[arrow.cells.length - 1];
  const { dr, dc } = DIRECTION_DELTAS[arrow.direction];
  let r = head.row + dr;
  let c = head.col + dc;
  if (r < 0 || r >= rows || c < 0 || c >= cols) return true;

  const occupied = new Set<string>();
  for (const other of allArrows) {
    if (other.id === arrow.id) continue;
    for (const cell of other.cells) {
      occupied.add(cellKey(cell.row, cell.col));
    }
  }

  while (r >= 0 && r < rows && c >= 0 && c < cols) {
    if (occupied.has(cellKey(r, c))) return false;
    r += dr;
    c += dc;
  }
  return true;
}

/**
 * Finds the ID of the first blocking arrow in the exit ray, or null if free.
 */
export function getBlockingArrowId(
  arrow: Arrow,
  allArrows: Arrow[],
  rows: number,
  cols: number
): string | null {
  const head = arrow.cells[arrow.cells.length - 1];
  const ray = getExitRay(head, arrow.direction, rows, cols);

  const cellOwner = new Map<string, string>();
  for (const other of allArrows) {
    if (other.id === arrow.id) continue;
    for (const cell of other.cells) {
      cellOwner.set(cellKey(cell.row, cell.col), other.id);
    }
  }

  for (const rayCell of ray) {
    const owner = cellOwner.get(cellKey(rayCell.row, rayCell.col));
    if (owner) return owner;
  }
  return null;
}

function isArrowFreeFast(
  arrow: Arrow,
  arrowIdx: number,
  ownerGrid: Int16Array,
  rows: number,
  cols: number
): boolean {
  const head = arrow.cells[arrow.cells.length - 1];
  const { dr, dc } = DIRECTION_DELTAS[arrow.direction];
  let r = head.row + dr;
  let c = head.col + dc;
  while (r >= 0 && r < rows && c >= 0 && c < cols) {
    const owner = ownerGrid[r * cols + c];
    if (owner !== -1 && owner !== arrowIdx) {
      return false;
    }
    r += dr;
    c += dc;
  }
  return true;
}

/**
 * Fast O(N * (rows+cols)) solvability check using a flat Int16Array grid.
 */
export function isBoardSolvable(
  arrows: Arrow[],
  rows: number,
  cols: number
): boolean {
  const grid = new Int16Array(rows * cols).fill(-1);
  for (let i = 0; i < arrows.length; i++) {
    for (const cell of arrows[i].cells) {
      grid[cell.row * cols + cell.col] = i;
    }
  }

  const alive = new Uint8Array(arrows.length).fill(1);
  let remaining = arrows.length;

  while (remaining > 0) {
    let progressed = false;
    for (let i = 0; i < arrows.length; i++) {
      if (!alive[i]) continue;
      if (isArrowFreeFast(arrows[i], i, grid, rows, cols)) {
        alive[i] = 0;
        remaining--;
        progressed = true;
        for (const cell of arrows[i].cells) {
          grid[cell.row * cols + cell.col] = -1;
        }
      }
    }
    if (!progressed) return false;
  }
  return true;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function tryBuildMazeArrow(
  rows: number,
  cols: number,
  maxLength: number,
  minLength: number,
  mask: boolean[][],
  ownerGrid: Int16Array,
  freeCells: Cell[],
  id: string,
  color: string
): Arrow | null {
  if (freeCells.length < 2) return null;

  const sampleCount = Math.min(8, freeCells.length);
  for (let s = 0; s < sampleCount; s++) {
    const head = freeCells[Math.floor(Math.random() * freeCells.length)];
    if (ownerGrid[head.row * cols + head.col] !== -1) continue;

    const dirs = shuffle(ALL_DIRECTIONS);
    for (const dir of dirs) {
      const { dr, dc } = DIRECTION_DELTAS[dir];
      const neckRow = head.row - dr;
      const neckCol = head.col - dc;
      if (
        neckRow < 0 ||
        neckRow >= rows ||
        neckCol < 0 ||
        neckCol >= cols ||
        !mask[neckRow][neckCol] ||
        ownerGrid[neckRow * cols + neckCol] !== -1
      ) {
        continue;
      }

      const raySet = new Set<number>();
      let rr = head.row + dr;
      let rc = head.col + dc;
      while (rr >= 0 && rr < rows && rc >= 0 && rc < cols) {
        raySet.add(rr * cols + rc);
        rr += dr;
        rc += dc;
      }

      const reversedCells: Cell[] = [head, { row: neckRow, col: neckCol }];
      const localUsed = new Set<number>([
        head.row * cols + head.col,
        neckRow * cols + neckCol,
      ]);

      const targetLen =
        minLength +
        Math.floor(Math.random() * Math.max(1, maxLength - minLength + 1));
      let current = { row: neckRow, col: neckCol };
      let prevDelta = { dr: -dr, dc: -dc };

      while (reversedCells.length < targetLen) {
        const candidates: {
          cell: Cell;
          delta: { dr: number; dc: number };
          score: number;
        }[] = [];

        for (const d of ALL_DIRECTIONS) {
          const delta = DIRECTION_DELTAS[d];
          const nr = current.row + delta.dr;
          const nc = current.col + delta.dc;
          if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
          if (!mask[nr][nc]) continue;
          const idx = nr * cols + nc;
          if (ownerGrid[idx] !== -1 || localUsed.has(idx) || raySet.has(idx)) {
            continue;
          }

          let score = Math.random() * 1.5;
          if (delta.dr === prevDelta.dr && delta.dc === prevDelta.dc) {
            score += 2.2;
          }
          let adjOccupied = 0;
          for (const ad of ALL_DIRECTIONS) {
            const ar = nr + DIRECTION_DELTAS[ad].dr;
            const ac = nc + DIRECTION_DELTAS[ad].dc;
            if (
              ar < 0 ||
              ar >= rows ||
              ac < 0 ||
              ac >= cols ||
              !mask[ar][ac] ||
              ownerGrid[ar * cols + ac] !== -1
            ) {
              adjOccupied++;
            }
          }
          score += adjOccupied * 0.6;
          candidates.push({ cell: { row: nr, col: nc }, delta, score });
        }

        if (candidates.length === 0) break;
        candidates.sort((a, b) => b.score - a.score);
        const chosen = candidates[0];
        reversedCells.push(chosen.cell);
        localUsed.add(chosen.cell.row * cols + chosen.cell.col);
        prevDelta = chosen.delta;
        current = chosen.cell;
      }

      return {
        id,
        cells: reversedCells.reverse(),
        direction: dir,
        color,
      };
    }
  }

  return null;
}

/**
 * Generates a dense, guaranteed-solvable shaped puzzle board.
 */
export function generatePuzzle(
  difficulty: Difficulty,
  forcedShape?: BoardShape
): PuzzleBoard {
  const config = DIFFICULTY_CONFIGS[difficulty];
  const { rows, cols, targetArrows, maxArrowLength } = config;
  const shape = forcedShape ?? pickRandomShape();
  const mask = createShapeMask(shape, rows, cols);

  const allValidCells: Cell[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (mask[r][c]) allValidCells.push({ row: r, col: c });
    }
  }

  let bestArrows: Arrow[] = [];
  const attempts = difficulty === 'easy' || difficulty === 'medium' ? 2 : 1;

  for (let attempt = 0; attempt < attempts; attempt++) {
    const arrows: Arrow[] = [];
    const ownerGrid = new Int16Array(rows * cols).fill(-1);
    let freeCells = [...allValidCells];
    let consecutiveFailures = 0;
    let colorIdx = Math.floor(Math.random() * ARROW_PALETTE.length);

    while (
      arrows.length < targetArrows &&
      consecutiveFailures < 90 &&
      freeCells.length >= 2
    ) {
      const minLen = consecutiveFailures > 25 ? 2 : Math.min(4, maxArrowLength);
      const maxLen = consecutiveFailures > 40 ? 4 : maxArrowLength;

      const candidate = tryBuildMazeArrow(
        rows,
        cols,
        maxLen,
        minLen,
        mask,
        ownerGrid,
        freeCells,
        `arrow-${arrows.length + 1}`,
        ARROW_PALETTE[colorIdx % ARROW_PALETTE.length]
      );

      if (!candidate) {
        consecutiveFailures++;
        continue;
      }

      const nextIdx = arrows.length;
      for (const cell of candidate.cells) {
        ownerGrid[cell.row * cols + cell.col] = nextIdx;
      }
      arrows.push(candidate);

      if (!isBoardSolvable(arrows, rows, cols)) {
        arrows.pop();
        for (const cell of candidate.cells) {
          ownerGrid[cell.row * cols + cell.col] = -1;
        }
        consecutiveFailures++;
        continue;
      }

      const usedKeys = new Set(candidate.cells.map((c) => c.row * cols + c.col));
      freeCells = freeCells.filter((c) => !usedKeys.has(c.row * cols + c.col));
      colorIdx++;
      consecutiveFailures = 0;
    }

    if (arrows.length > bestArrows.length) {
      bestArrows = arrows;
    }
    if (bestArrows.length >= targetArrows) break;
  }

  return {
    rows,
    cols,
    arrows: bestArrows,
    difficulty,
    shape,
  };
}
