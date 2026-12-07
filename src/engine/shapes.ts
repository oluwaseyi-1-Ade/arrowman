export type BoardShape =
  | 'butterfly'
  | 'diamond'
  | 'heart'
  | 'hourglass'
  | 'cross'
  | 'rectangle';

export const ALL_SHAPES: BoardShape[] = [
  'butterfly',
  'diamond',
  'heart',
  'hourglass',
  'cross',
  'rectangle',
];

export const SHAPE_LABELS: Record<BoardShape, string> = {
  butterfly: 'Butterfly',
  diamond: 'Diamond',
  heart: 'Heart',
  hourglass: 'Hourglass',
  cross: 'Cross',
  rectangle: 'Classic Grid',
};

/**
 * Generates a 2D boolean mask (rows x cols) where `true` means a cell is part of the shape.
 */
export function createShapeMask(
  shape: BoardShape,
  rows: number,
  cols: number
): boolean[][] {
  const mask: boolean[][] = Array.from({ length: rows }, () =>
    Array(cols).fill(false)
  );

  for (let r = 0; r < rows; r++) {
    // Normalized coordinates in [-1, 1]
    const ny = rows > 1 ? (r / (rows - 1)) * 2 - 1 : 0;
    for (let c = 0; c < cols; c++) {
      const nx = cols > 1 ? (c / (cols - 1)) * 2 - 1 : 0;
      mask[r][c] = isInsideShape(shape, nx, ny);
    }
  }

  return mask;
}

function isInsideShape(shape: BoardShape, nx: number, ny: number): boolean {
  const ax = Math.abs(nx);
  const ay = Math.abs(ny);

  switch (shape) {
    case 'rectangle':
      return true;

    case 'diamond':
      return ax + ay <= 1.05;

    case 'hourglass': {
      // Wide at top and bottom, pinched at center waist
      const halfWidth = 0.24 + 0.76 * Math.pow(ay, 1.15);
      return ax <= halfWidth;
    }

    case 'cross': {
      const inVertical = ax <= 0.38;
      const inHorizontal = ay <= 0.36;
      return inVertical || inHorizontal;
    }

    case 'butterfly': {
      // Pinched center body + two flared wings (upper lobes taller than lower lobes)
      if (ax <= 0.12 && ay <= 0.72) return true; // center body
      if (ax <= 0.12) return false;
      // Wing envelope: wider away from center, notched at middle (ny = 0.08)
      const upperWing = ny <= 0.08 && ax >= 0.1 && ax <= 0.98 && ay <= 0.92 * Math.sin((ax * Math.PI) / 1.05) + 0.18;
      const lowerWing = ny > 0.08 && ax >= 0.1 && ax <= 0.86 && ay <= 0.78 * Math.sin((ax * Math.PI) / 0.95) + 0.15;
      // Pinch right at the waist between upper & lower wings
      if (Math.abs(ny - 0.06) < 0.09 && ax > 0.45) return false;
      return upperWing || lowerWing;
    }

    case 'heart': {
      // Classic implicit heart curve scaled to [-1, 1] (ny = -1 is top)
      const x = nx * 1.18;
      const y = -ny * 1.18 + 0.12;
      const a = x * x + y * y - 1;
      return a * a * a - x * x * y * y * y <= 0.05;
    }
  }
}

export function pickRandomShape(): BoardShape {
  return ALL_SHAPES[Math.floor(Math.random() * ALL_SHAPES.length)];
}
