import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  GestureResponderEvent,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import Svg, { G, Path, Polygon } from 'react-native-svg';
import { Arrow, Direction } from '../engine/types';
import { COLORS } from '../theme/colors';

interface ArrowBoardProps {
  rows: number;
  cols: number;
  arrows: Arrow[];
  onTapArrow: (arrowId: string) => void;
  disabled?: boolean;
  mistakeArrowId?: string | null;
  mistakeTimestamp?: number;
}

const DIR_VEC: Record<Direction, { dx: number; dy: number }> = {
  up: { dx: 0, dy: -1 },
  down: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 },
};

const PAD = 6;

function buildArrowGeometry(arrow: Arrow, cellSize: number) {
  const vec = DIR_VEC[arrow.direction];
  const pts = arrow.cells.map((c) => ({
    x: PAD + c.col * cellSize + cellSize / 2,
    y: PAD + c.row * cellSize + cellSize / 2,
  }));

  const head = pts[pts.length - 1];
  const strokeWidth = Math.max(1.5, Math.min(2.6, cellSize * 0.16));
  const baseOffset = cellSize * 0.04;
  const tipOffset = cellSize * 0.36;
  const wing = Math.max(3.0, Math.min(5.2, cellSize * 0.25));
  const px = -vec.dy;
  const py = vec.dx;

  const tipX = head.x + vec.dx * tipOffset;
  const tipY = head.y + vec.dy * tipOffset;
  const leftX = head.x + vec.dx * baseOffset + px * wing;
  const leftY = head.y + vec.dy * baseOffset + py * wing;
  const rightX = head.x + vec.dx * baseOffset - px * wing;
  const rightY = head.y + vec.dy * baseOffset - py * wing;

  const bodyPts = pts.slice(0, -1);
  bodyPts.push({
    x: head.x + vec.dx * baseOffset,
    y: head.y + vec.dy * baseOffset,
  });

  const pathD = bodyPts
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  return {
    pathD,
    headPoints: `${tipX.toFixed(1)},${tipY.toFixed(1)} ${leftX.toFixed(1)},${leftY.toFixed(1)} ${rightX.toFixed(1)},${rightY.toFixed(1)}`,
    strokeWidth,
  };
}

interface Point {
  x: number;
  y: number;
}

function slicePolyline(
  points: Point[],
  cumDist: number[],
  startDist: number,
  endDist: number
): Point[] {
  const interpolate = (dist: number): Point => {
    if (dist <= 0) return points[0];
    const lastIdx = points.length - 1;
    if (dist >= cumDist[lastIdx]) return points[lastIdx];

    for (let i = 0; i < lastIdx; i++) {
      if (dist <= cumDist[i + 1]) {
        const segLen = cumDist[i + 1] - cumDist[i];
        const ratio = segLen > 0 ? (dist - cumDist[i]) / segLen : 0;
        return {
          x: points[i].x + ratio * (points[i + 1].x - points[i].x),
          y: points[i].y + ratio * (points[i + 1].y - points[i].y),
        };
      }
    }
    return points[lastIdx];
  };

  const result: Point[] = [interpolate(startDist)];
  for (let i = 1; i < points.length - 1; i++) {
    if (cumDist[i] > startDist && cumDist[i] < endDist) {
      result.push(points[i]);
    }
  }
  result.push(interpolate(endDist));
  return result;
}

function SlitheringArrowOverlay({
  arrow,
  cellSize,
  svgWidth,
  svgHeight,
}: {
  arrow: Arrow;
  cellSize: number;
  svgWidth: number;
  svgHeight: number;
}) {
  const vec = DIR_VEC[arrow.direction];
  const strokeWidth = Math.max(1.5, Math.min(2.6, cellSize * 0.16));
  const baseOffset = cellSize * 0.04;
  const tipOffset = cellSize * 0.36;
  const wing = Math.max(3.0, Math.min(5.2, cellSize * 0.25));
  const px = -vec.dy;
  const py = vec.dx;

  const { fullPoints, cumDist, bodyLen, travelDist } = useMemo(() => {
    const bodyPts: Point[] = arrow.cells.map((c) => ({
      x: PAD + c.col * cellSize + cellSize / 2,
      y: PAD + c.row * cellSize + cellSize / 2,
    }));
    const head = bodyPts[bodyPts.length - 1];
    const exitDist = Math.max(svgWidth, svgHeight) * 0.55;
    const pts: Point[] = [
      ...bodyPts,
      { x: head.x + vec.dx * exitDist, y: head.y + vec.dy * exitDist },
    ];
    const dists = [0];
    for (let i = 1; i < pts.length; i++) {
      const dx = pts[i].x - pts[i - 1].x;
      const dy = pts[i].y - pts[i - 1].y;
      dists.push(dists[i - 1] + Math.hypot(dx, dy));
    }
    const bLen = dists[bodyPts.length - 1];
    const tDist = bLen + Math.min(exitDist, cellSize * 6);
    return { fullPoints: pts, cumDist: dists, bodyLen: bLen, travelDist: tDist };
  }, [arrow.cells, cellSize, svgWidth, svgHeight, vec.dx, vec.dy]);

  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let rafId = 0;
    const duration = 270;
    const startTime = Date.now();

    const tick = () => {
      const raw = Math.min(1, (Date.now() - startTime) / duration);
      setProgress(raw);
      if (raw < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const eased =
    progress < 0.5
      ? 2 * progress * progress
      : 1 - Math.pow(-2 * progress + 2, 2) / 2;

  const startDist = eased * travelDist;
  const maxDist = cumDist[cumDist.length - 1];
  const endDist = Math.min(maxDist, bodyLen + eased * travelDist);
  const sliced = slicePolyline(fullPoints, cumDist, startDist, endDist);

  const head = sliced[sliced.length - 1];
  const bodyForPath = sliced.slice(0, -1);
  bodyForPath.push({
    x: head.x + vec.dx * baseOffset,
    y: head.y + vec.dy * baseOffset,
  });
  const pathD = bodyForPath
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const tipX = head.x + vec.dx * tipOffset;
  const tipY = head.y + vec.dy * tipOffset;
  const leftX = head.x + vec.dx * baseOffset + px * wing;
  const leftY = head.y + vec.dy * baseOffset + py * wing;
  const rightX = head.x + vec.dx * baseOffset - px * wing;
  const rightY = head.y + vec.dy * baseOffset - py * wing;
  const headPoints = `${tipX.toFixed(1)},${tipY.toFixed(1)} ${leftX.toFixed(1)},${leftY.toFixed(1)} ${rightX.toFixed(1)},${rightY.toFixed(1)}`;

  const opacity = progress > 0.65 ? Math.max(0, 1 - (progress - 0.65) / 0.35) : 1;

  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: -PAD,
        top: -PAD,
        width: svgWidth,
        height: svgHeight,
        opacity,
      }}
    >
      <Svg width={svgWidth} height={svgHeight}>
        <Path
          d={pathD}
          stroke={arrow.color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <Polygon points={headPoints} fill={arrow.color} />
      </Svg>
    </View>
  );
}

interface AnimatedArrowOverlayProps {
  arrow: Arrow;
  cellSize: number;
  svgWidth: number;
  svgHeight: number;
  shakeKey: number;
}

function ShakingArrowOverlay({
  arrow,
  cellSize,
  svgWidth,
  svgHeight,
  shakeKey,
}: AnimatedArrowOverlayProps) {
  const translateX = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(0)).current;
  const [flashRed, setFlashRed] = useState(false);

  const vec = DIR_VEC[arrow.direction];
  const geom = useMemo(() => buildArrowGeometry(arrow, cellSize), [arrow, cellSize]);

  useEffect(() => {
    if (shakeKey === 0) return;
    setFlashRed(true);
    const t = setTimeout(() => setFlashRed(false), 260);

    Animated.sequence([
      Animated.parallel([
        Animated.timing(translateX, {
          toValue: vec.dx * 7,
          duration: 55,
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: vec.dy * 7,
          duration: 55,
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(translateX, {
          toValue: -vec.dx * 4,
          duration: 60,
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: -vec.dy * 4,
          duration: 60,
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(translateX, {
          toValue: 0,
          duration: 65,
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: 0,
          duration: 65,
          useNativeDriver: true,
        }),
      ]),
    ]).start();

    return () => clearTimeout(t);
  }, [shakeKey, translateX, translateY, vec.dx, vec.dy]);

  const fillColor = flashRed ? COLORS.danger : arrow.color;

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: -PAD,
        top: -PAD,
        width: svgWidth,
        height: svgHeight,
        transform: [{ translateX }, { translateY }],
      }}
    >
      <Svg width={svgWidth} height={svgHeight}>
        <Path
          d={geom.pathD}
          stroke={fillColor}
          strokeWidth={geom.strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <Polygon points={geom.headPoints} fill={fillColor} />
      </Svg>
    </Animated.View>
  );
}

const StaticArrowsLayer = React.memo(function StaticArrowsLayer({
  svgWidth,
  svgHeight,
  geometries,
}: {
  svgWidth: number;
  svgHeight: number;
  geometries: { id: string; color: string; pathD: string; headPoints: string; strokeWidth: number }[];
}) {
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: -PAD,
        top: -PAD,
        width: svgWidth,
        height: svgHeight,
      }}
    >
      <Svg width={svgWidth} height={svgHeight}>
        <G>
          {geometries.map((g) => (
            <G key={g.id}>
              <Path
                d={g.pathD}
                stroke={g.color}
                strokeWidth={g.strokeWidth}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
              <Polygon points={g.headPoints} fill={g.color} />
            </G>
          ))}
        </G>
      </Svg>
    </View>
  );
});

export function ArrowBoard({
  rows,
  cols,
  arrows,
  onTapArrow,
  disabled = false,
  mistakeArrowId,
  mistakeTimestamp,
}: ArrowBoardProps) {
  const { width, height } = useWindowDimensions();
  const cellSize = Math.min((width - 24) / cols, (height * 0.62) / rows);
  const boardWidth = Math.ceil(cellSize * cols);
  const boardHeight = Math.ceil(cellSize * rows);
  const svgWidth = boardWidth + PAD * 2;
  const svgHeight = boardHeight + PAD * 2;

  const [departingArrows, setDepartingArrows] = useState<Arrow[]>([]);
  const prevArrowsRef = useRef<Arrow[]>(arrows);

  useEffect(() => {
    const prev = prevArrowsRef.current;
    const currentIds = new Set(arrows.map((a) => a.id));
    const newlyRemoved = prev.filter((a) => !currentIds.has(a.id));
    prevArrowsRef.current = arrows;

    if (newlyRemoved.length > 0 && arrows.length < prev.length) {
      setDepartingArrows((curr) => [...curr, ...newlyRemoved]);
      const timer = setTimeout(() => {
        const removedIds = new Set(newlyRemoved.map((a) => a.id));
        setDepartingArrows((curr) => curr.filter((a) => !removedIds.has(a.id)));
      }, 290);
      return () => clearTimeout(timer);
    } else if (arrows.length >= prev.length) {
      setDepartingArrows([]);
    }
  }, [arrows]);

  const [activeShakeId, setActiveShakeId] = useState<string | null>(null);
  useEffect(() => {
    if (!mistakeArrowId || !mistakeTimestamp) return;
    setActiveShakeId(mistakeArrowId);
    const t = setTimeout(() => setActiveShakeId(null), 280);
    return () => clearTimeout(t);
  }, [mistakeArrowId, mistakeTimestamp]);

  const staticGeometries = useMemo(() => {
    return arrows
      .filter((a) => a.id !== activeShakeId)
      .map((arrow) => ({
        id: arrow.id,
        color: arrow.color,
        ...buildArrowGeometry(arrow, cellSize),
      }));
  }, [arrows, activeShakeId, cellSize]);

  const shakingArrow = useMemo(
    () => (activeShakeId ? arrows.find((a) => a.id === activeShakeId) ?? null : null),
    [arrows, activeShakeId]
  );

  const cellToArrow = useMemo(() => {
    const map = new Map<string, string>();
    for (const arrow of arrows) {
      for (const cell of arrow.cells) {
        map.set(`${cell.row},${cell.col}`, arrow.id);
      }
    }
    return map;
  }, [arrows]);

  const handlePress = (e: GestureResponderEvent) => {
    if (disabled) return;
    const native = e.nativeEvent as unknown as {
      locationX?: number;
      locationY?: number;
      offsetX?: number;
      offsetY?: number;
    };
    const x = native.locationX ?? native.offsetX;
    const y = native.locationY ?? native.offsetY;
    if (typeof x !== 'number' || typeof y !== 'number') return;

    const col = Math.floor(x / cellSize);
    const row = Math.floor(y / cellSize);

    const direct = cellToArrow.get(`${row},${col}`);
    if (direct) {
      onTapArrow(direct);
      return;
    }

    let bestId: string | null = null;
    let bestDist = (cellSize * 0.9) ** 2;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const id = cellToArrow.get(`${row + dr},${col + dc}`);
        if (!id) continue;
        const cx = (col + dc) * cellSize + cellSize / 2;
        const cy = (row + dr) * cellSize + cellSize / 2;
        const d2 = (x - cx) ** 2 + (y - cy) ** 2;
        if (d2 < bestDist) {
          bestDist = d2;
          bestId = id;
        }
      }
    }
    if (bestId) {
      onTapArrow(bestId);
    }
  };

  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled}
      style={[styles.board, { width: boardWidth, height: boardHeight }]}
    >
      <StaticArrowsLayer
        svgWidth={svgWidth}
        svgHeight={svgHeight}
        geometries={staticGeometries}
      />

      {shakingArrow && (
        <ShakingArrowOverlay
          key={`shake-${shakingArrow.id}`}
          arrow={shakingArrow}
          cellSize={cellSize}
          svgWidth={svgWidth}
          svgHeight={svgHeight}
          shakeKey={mistakeTimestamp ?? 0}
        />
      )}

      {departingArrows.map((arrow) => (
        <SlitheringArrowOverlay
          key={`depart-${arrow.id}`}
          arrow={arrow}
          cellSize={cellSize}
          svgWidth={svgWidth}
          svgHeight={svgHeight}
        />
      ))}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  board: {
    position: 'relative',
    backgroundColor: 'transparent',
    overflow: 'visible',
  },
});
