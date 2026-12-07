const http = require('http');
const crypto = require('crypto');
const os = require('os');

const PORT = Number(process.env.PORT || 8765);
const MAX_LIVES = 3;

const DIFFICULTY_CONFIGS = {
  easy: { rows: 18, cols: 14, targetArrows: 48, maxArrowLength: 14, turnSeconds: 20 },
  medium: { rows: 26, cols: 20, targetArrows: 92, maxArrowLength: 20, turnSeconds: 15 },
  hard: { rows: 34, cols: 26, targetArrows: 145, maxArrowLength: 28, turnSeconds: 12 },
  expert: { rows: 42, cols: 32, targetArrows: 210, maxArrowLength: 36, turnSeconds: 10 },
};

const ALL_SHAPES = ['butterfly', 'diamond', 'heart', 'hourglass', 'cross', 'rectangle'];

function isInsideShape(shape, nx, ny) {
  const ax = Math.abs(nx);
  const ay = Math.abs(ny);
  switch (shape) {
    case 'rectangle':
      return true;
    case 'diamond':
      return ax + ay <= 1.05;
    case 'hourglass':
      return ax <= 0.24 + 0.76 * Math.pow(ay, 1.15);
    case 'cross':
      return ax <= 0.38 || ay <= 0.36;
    case 'butterfly': {
      if (ax <= 0.12 && ay <= 0.72) return true;
      if (ax <= 0.12) return false;
      const upper = ny <= 0.08 && ax >= 0.1 && ax <= 0.98 && ay <= 0.92 * Math.sin((ax * Math.PI) / 1.05) + 0.18;
      const lower = ny > 0.08 && ax >= 0.1 && ax <= 0.86 && ay <= 0.78 * Math.sin((ax * Math.PI) / 0.95) + 0.15;
      if (Math.abs(ny - 0.06) < 0.09 && ax > 0.45) return false;
      return upper || lower;
    }
    case 'heart': {
      const x = nx * 1.18;
      const y = -ny * 1.18 + 0.12;
      const a = x * x + y * y - 1;
      return a * a * a - x * x * y * y * y <= 0.05;
    }
    default:
      return true;
  }
}

function createShapeMask(shape, rows, cols) {
  const mask = Array.from({ length: rows }, () => Array(cols).fill(false));
  for (let r = 0; r < rows; r++) {
    const ny = rows > 1 ? (r / (rows - 1)) * 2 - 1 : 0;
    for (let c = 0; c < cols; c++) {
      const nx = cols > 1 ? (c / (cols - 1)) * 2 - 1 : 0;
      mask[r][c] = isInsideShape(shape, nx, ny);
    }
  }
  return mask;
}

const ARROW_PALETTE = [
  '#2563EB', '#059669', '#D97706', '#DC2626', '#7C3AED',
  '#0891B2', '#DB2777', '#4F46E5', '#0D9488', '#EA580C',
];

const PLAYER_COLORS = ['#2563EB', '#E11D48', '#059669', '#D97706'];

const DIRECTION_DELTAS = {
  up: { dr: -1, dc: 0 },
  down: { dr: 1, dc: 0 },
  left: { dr: 0, dc: -1 },
  right: { dr: 0, dc: 1 },
};

const ALL_DIRECTIONS = ['up', 'down', 'left', 'right'];

function cellKey(r, c) {
  return `${r},${c}`;
}

function getExitRay(head, direction, rows, cols) {
  const { dr, dc } = DIRECTION_DELTAS[direction];
  const ray = [];
  let r = head.row + dr;
  let c = head.col + dc;
  while (r >= 0 && r < rows && c >= 0 && c < cols) {
    ray.push({ row: r, col: c });
    r += dr;
    c += dc;
  }
  return ray;
}

function isArrowFree(arrow, allArrows, rows, cols) {
  const head = arrow.cells[arrow.cells.length - 1];
  const ray = getExitRay(head, arrow.direction, rows, cols);
  if (ray.length === 0) return true;

  const occupied = new Set();
  for (const other of allArrows) {
    if (other.id === arrow.id) continue;
    for (const cell of other.cells) {
      occupied.add(cellKey(cell.row, cell.col));
    }
  }
  for (const rayCell of ray) {
    if (occupied.has(cellKey(rayCell.row, rayCell.col))) return false;
  }
  return true;
}

function isArrowFreeFast(arrow, arrowIdx, ownerGrid, rows, cols) {
  const head = arrow.cells[arrow.cells.length - 1];
  const { dr, dc } = DIRECTION_DELTAS[arrow.direction];
  let r = head.row + dr;
  let c = head.col + dc;
  while (r >= 0 && r < rows && c >= 0 && c < cols) {
    const owner = ownerGrid[r * cols + c];
    if (owner !== -1 && owner !== arrowIdx) return false;
    r += dr;
    c += dc;
  }
  return true;
}

function isBoardSolvable(arrows, rows, cols) {
  const grid = new Int16Array(rows * cols).fill(-1);
  for (let i = 0; i < arrows.length; i++) {
    for (const cell of arrows[i].cells) grid[cell.row * cols + cell.col] = i;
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
        for (const cell of arrows[i].cells) grid[cell.row * cols + cell.col] = -1;
      }
    }
    if (!progressed) return false;
  }
  return true;
}

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function tryBuildMazeArrow(rows, cols, maxLength, minLength, mask, ownerGrid, freeCells, id, color) {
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
        neckRow < 0 || neckRow >= rows || neckCol < 0 || neckCol >= cols ||
        !mask[neckRow][neckCol] || ownerGrid[neckRow * cols + neckCol] !== -1
      ) continue;

      const raySet = new Set();
      let rr = head.row + dr;
      let rc = head.col + dc;
      while (rr >= 0 && rr < rows && rc >= 0 && rc < cols) {
        raySet.add(rr * cols + rc);
        rr += dr;
        rc += dc;
      }

      const reversedCells = [head, { row: neckRow, col: neckCol }];
      const localUsed = new Set([head.row * cols + head.col, neckRow * cols + neckCol]);
      const targetLen = minLength + Math.floor(Math.random() * Math.max(1, maxLength - minLength + 1));
      let current = { row: neckRow, col: neckCol };
      let prevDelta = { dr: -dr, dc: -dc };

      while (reversedCells.length < targetLen) {
        const candidates = [];
        for (const d of ALL_DIRECTIONS) {
          const delta = DIRECTION_DELTAS[d];
          const nr = current.row + delta.dr;
          const nc = current.col + delta.dc;
          if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || !mask[nr][nc]) continue;
          const idx = nr * cols + nc;
          if (ownerGrid[idx] !== -1 || localUsed.has(idx) || raySet.has(idx)) continue;

          let score = Math.random() * 1.5;
          if (delta.dr === prevDelta.dr && delta.dc === prevDelta.dc) score += 2.2;
          let adjOccupied = 0;
          for (const ad of ALL_DIRECTIONS) {
            const ar = nr + DIRECTION_DELTAS[ad].dr;
            const ac = nc + DIRECTION_DELTAS[ad].dc;
            if (ar < 0 || ar >= rows || ac < 0 || ac >= cols || !mask[ar][ac] || ownerGrid[ar * cols + ac] !== -1) {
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

      return { id, cells: reversedCells.reverse(), direction: dir, color };
    }
  }
  return null;
}

function generatePuzzle(difficulty) {
  const cfg = DIFFICULTY_CONFIGS[difficulty] || DIFFICULTY_CONFIGS.medium;
  const { rows, cols, targetArrows, maxArrowLength } = cfg;
  const shape = ALL_SHAPES[Math.floor(Math.random() * ALL_SHAPES.length)];
  const mask = createShapeMask(shape, rows, cols);
  const allValidCells = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (mask[r][c]) allValidCells.push({ row: r, col: c });
    }
  }

  let bestArrows = [];
  for (let t = 0; t < 2; t++) {
    const arrows = [];
    const ownerGrid = new Int16Array(rows * cols).fill(-1);
    let freeCells = [...allValidCells];
    let failures = 0;
    let colorIdx = Math.floor(Math.random() * ARROW_PALETTE.length);

    while (arrows.length < targetArrows && failures < 90 && freeCells.length >= 2) {
      const minLen = failures > 25 ? 2 : Math.min(4, maxArrowLength);
      const maxLen = failures > 40 ? 4 : maxArrowLength;
      const candidate = tryBuildMazeArrow(
        rows, cols, maxLen, minLen, mask, ownerGrid, freeCells,
        `arrow-${arrows.length + 1}`,
        ARROW_PALETTE[colorIdx % ARROW_PALETTE.length]
      );
      if (!candidate) { failures++; continue; }
      const nextIdx = arrows.length;
      for (const c of candidate.cells) ownerGrid[c.row * cols + c.col] = nextIdx;
      arrows.push(candidate);
      if (!isBoardSolvable(arrows, rows, cols)) {
        arrows.pop();
        for (const c of candidate.cells) ownerGrid[c.row * cols + c.col] = -1;
        failures++;
        continue;
      }
      const used = new Set(candidate.cells.map((c) => c.row * cols + c.col));
      freeCells = freeCells.filter((c) => !used.has(c.row * cols + c.col));
      colorIdx++;
      failures = 0;
    }

    if (arrows.length > bestArrows.length) bestArrows = arrows;
    if (bestArrows.length >= targetArrows) break;
  }

  return { rows, cols, arrows: bestArrows, difficulty, shape };
}

// --- Minimal RFC 6455 WebSocket helpers ---
function encodeFrame(text) {
  const payload = Buffer.from(text, 'utf8');
  const len = payload.length;
  let header;
  if (len < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x81;
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

function sendJson(client, data) {
  if (!client || client.closed || client.socket.destroyed) return;
  try {
    client.socket.write(encodeFrame(JSON.stringify(data)));
  } catch {
    // ignore broken pipe
  }
}

function attachWebSocket(socket, onMessage, onClose) {
  let buffer = Buffer.alloc(0);
  const client = { socket, closed: false };

  socket.on('data', (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    while (buffer.length >= 2) {
      const firstByte = buffer[0];
      const secondByte = buffer[1];
      const opcode = firstByte & 0x0f;
      const masked = (secondByte & 0x80) !== 0;
      let payloadLen = secondByte & 0x7f;
      let offset = 2;

      if (payloadLen === 126) {
        if (buffer.length < 4) return;
        payloadLen = buffer.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (buffer.length < 10) return;
        payloadLen = Number(buffer.readBigUInt64BE(2));
        offset = 10;
      }

      const maskSize = masked ? 4 : 0;
      if (buffer.length < offset + maskSize + payloadLen) return;

      const mask = masked ? buffer.subarray(offset, offset + 4) : null;
      offset += maskSize;
      const payload = Buffer.from(buffer.subarray(offset, offset + payloadLen));
      buffer = buffer.subarray(offset + payloadLen);

      if (opcode === 0x8) {
        client.closed = true;
        socket.end();
        onClose();
        return;
      }
      if (opcode === 0x9) {
        // Ping -> Pong
        const pongHeader = Buffer.from([0x8a, payload.length]);
        socket.write(Buffer.concat([pongHeader, payload]));
        continue;
      }
      if (opcode === 0x1 || opcode === 0x0) {
        if (mask) {
          for (let i = 0; i < payload.length; i++) {
            payload[i] ^= mask[i % 4];
          }
        }
        try {
          onMessage(JSON.parse(payload.toString('utf8')));
        } catch {
          sendJson(client, { type: 'ERROR', message: 'Invalid JSON message' });
        }
      }
    }
  });

  socket.on('close', () => {
    if (!client.closed) {
      client.closed = true;
      onClose();
    }
  });
  socket.on('error', () => {
    if (!client.closed) {
      client.closed = true;
      onClose();
    }
  });

  return client;
}

// --- Room & Game State Management ---
const rooms = new Map();

function generateRoomCode() {
  let code;
  do {
    code = String(Math.floor(1000 + Math.random() * 9000));
  } while (rooms.has(code));
  return code;
}

function getNextAlivePlayerIndex(players, currentIndex) {
  for (let offset = 1; offset <= players.length; offset++) {
    const candidate = (currentIndex + offset) % players.length;
    if (!players[candidate].eliminated) return candidate;
  }
  return currentIndex;
}

function applyPenalty(room, reason, arrowId) {
  const gs = room.gameState;
  const active = gs.players[gs.currentPlayerIndex];
  const nextLives = Math.max(0, active.lives - 1);
  const justEliminated = nextLives === 0;

  gs.players = gs.players.map((p, idx) =>
    idx === gs.currentPlayerIndex ? { ...p, lives: nextLives, eliminated: justEliminated } : p
  );

  gs.lastEvent = {
    type: justEliminated ? 'eliminated' : reason,
    arrowId,
    playerId: active.id,
    playerName: active.name,
    timestamp: Date.now(),
  };

  const alive = gs.players.filter((p) => !p.eliminated);
  if (alive.length === 1) {
    gs.phase = 'won';
    gs.winnerId = alive[0].id;
    stopRoomTimer(room);
  } else if (alive.length === 0) {
    gs.phase = 'lost';
    gs.winnerId = null;
    stopRoomTimer(room);
  } else {
    gs.currentPlayerIndex = getNextAlivePlayerIndex(gs.players, gs.currentPlayerIndex);
    room.secondsLeft = gs.turnSeconds;
  }
}

function stopRoomTimer(room) {
  if (room.timer) {
    clearInterval(room.timer);
    room.timer = null;
  }
}

function broadcastGameState(room) {
  for (const member of room.members) {
    sendJson(member.client, {
      type: 'GAME_STATE',
      roomCode: room.code,
      gameState: room.gameState,
      secondsLeft: room.secondsLeft,
    });
  }
}

function broadcastTimerTick(room) {
  for (const member of room.members) {
    sendJson(member.client, {
      type: 'TIMER_TICK',
      roomCode: room.code,
      secondsLeft: room.secondsLeft,
    });
  }
}

function startGameInRoom(room) {
  stopRoomTimer(room);
  const board = generatePuzzle(room.difficulty);
  const cfg = DIFFICULTY_CONFIGS[room.difficulty] || DIFFICULTY_CONFIGS.medium;
  const players = room.members.map((m, idx) => ({
    id: m.id,
    name: m.name,
    lives: MAX_LIVES,
    maxLives: MAX_LIVES,
    score: 0,
    eliminated: false,
    color: PLAYER_COLORS[idx % PLAYER_COLORS.length],
    isHost: m.isHost,
  }));

  room.gameState = {
    mode: 'wifi',
    difficulty: room.difficulty,
    turnSeconds: cfg.turnSeconds,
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
  room.secondsLeft = cfg.turnSeconds;
  broadcastGameState(room);

  room.timer = setInterval(() => {
    if (!room.gameState || room.gameState.phase !== 'playing') {
      stopRoomTimer(room);
      return;
    }
    room.secondsLeft -= 1;
    if (room.secondsLeft <= 0) {
      applyPenalty(room, 'timeout');
      broadcastGameState(room);
    } else {
      broadcastTimerTick(room);
    }
  }, 1000);
}

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ ok: true, service: 'arrowman-wifi-server', rooms: rooms.size }));
});

server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'];
  if (!key) {
    socket.destroy();
    return;
  }
  const accept = crypto
    .createHash('sha1')
    .update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
    .digest('base64');

  socket.write(
    [
      'HTTP/1.1 101 Switching Protocols',
      'Upgrade: websocket',
      'Connection: Upgrade',
      `Sec-WebSocket-Accept: ${accept}`,
      '\r\n',
    ].join('\r\n')
  );

  let joinedRoom = null;
  let memberId = null;

  const client = attachWebSocket(
    socket,
    (msg) => {
      if (msg.type === 'CREATE_ROOM') {
        const code = generateRoomCode();
        memberId = 'p1';
        const room = {
          code,
          difficulty: DIFFICULTY_CONFIGS[msg.difficulty] ? msg.difficulty : 'medium',
          members: [
            {
              id: memberId,
              name: (msg.playerName || 'Host').trim() || 'Host',
              isHost: true,
              client,
            },
          ],
          gameState: null,
          secondsLeft: 0,
          timer: null,
        };
        rooms.set(code, room);
        joinedRoom = room;
        sendJson(client, {
          type: 'ROOM_CREATED',
          roomCode: code,
          playerId: memberId,
          difficulty: room.difficulty,
          players: room.members.map((m) => ({ id: m.id, name: m.name, isHost: m.isHost })),
        });
        return;
      }

      if (msg.type === 'JOIN_ROOM') {
        const code = String(msg.roomCode || '').trim();
        const room = rooms.get(code);
        if (!room) {
          sendJson(client, { type: 'ERROR', message: `Room ${code} not found.` });
          return;
        }
        if (room.gameState && room.gameState.phase === 'playing') {
          sendJson(client, { type: 'ERROR', message: 'Game already in progress.' });
          return;
        }
        if (room.members.length >= 4) {
          sendJson(client, { type: 'ERROR', message: 'Room is full (max 4 players).' });
          return;
        }
        memberId = `p${room.members.length + 1}`;
        const member = {
          id: memberId,
          name: (msg.playerName || `Player ${room.members.length + 1}`).trim(),
          isHost: false,
          client,
        };
        room.members.push(member);
        joinedRoom = room;

        const lobbyPlayers = room.members.map((m) => ({
          id: m.id,
          name: m.name,
          isHost: m.isHost,
        }));

        sendJson(client, {
          type: 'ROOM_JOINED',
          roomCode: code,
          playerId: memberId,
          difficulty: room.difficulty,
          players: lobbyPlayers,
        });

        for (const m of room.members) {
          sendJson(m.client, {
            type: 'LOBBY_UPDATED',
            roomCode: code,
            difficulty: room.difficulty,
            players: lobbyPlayers,
          });
        }
        return;
      }

      if (msg.type === 'SET_DIFFICULTY') {
        const room = rooms.get(String(msg.roomCode || ''));
        if (!room || !DIFFICULTY_CONFIGS[msg.difficulty]) return;
        room.difficulty = msg.difficulty;
        const lobbyPlayers = room.members.map((m) => ({
          id: m.id,
          name: m.name,
          isHost: m.isHost,
        }));
        for (const m of room.members) {
          sendJson(m.client, {
            type: 'LOBBY_UPDATED',
            roomCode: room.code,
            difficulty: room.difficulty,
            players: lobbyPlayers,
          });
        }
        return;
      }

      if (msg.type === 'START_GAME' || msg.type === 'REMATCH') {
        const room = rooms.get(String(msg.roomCode || ''));
        if (!room || room.members.length < 2) {
          sendJson(client, { type: 'ERROR', message: 'Need at least 2 players to start.' });
          return;
        }
        startGameInRoom(room);
        return;
      }

      if (msg.type === 'TAP_ARROW') {
        const room = rooms.get(String(msg.roomCode || ''));
        if (!room || !room.gameState || room.gameState.phase !== 'playing') return;
        const gs = room.gameState;
        const active = gs.players[gs.currentPlayerIndex];
        if (active.id !== memberId) return;

        const arrow = gs.arrows.find((a) => a.id === msg.arrowId);
        if (!arrow) return;

        if (!isArrowFree(arrow, gs.arrows, gs.rows, gs.cols)) {
          applyPenalty(room, 'mistake', arrow.id);
          broadcastGameState(room);
          return;
        }

        gs.arrows = gs.arrows.filter((a) => a.id !== arrow.id);
        gs.players = gs.players.map((p, idx) =>
          idx === gs.currentPlayerIndex ? { ...p, score: p.score + 1 } : p
        );
        gs.lastEvent = {
          type: 'freed',
          arrowId: arrow.id,
          playerId: active.id,
          playerName: active.name,
          timestamp: Date.now(),
        };

        if (gs.arrows.length === 0) {
          gs.phase = 'won';
          const sorted = [...gs.players].sort((a, b) => {
            if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
            if (b.score !== a.score) return b.score - a.score;
            return b.lives - a.lives;
          });
          gs.winnerId = sorted[0]?.id || null;
          stopRoomTimer(room);
        } else {
          gs.currentPlayerIndex = getNextAlivePlayerIndex(gs.players, gs.currentPlayerIndex);
          room.secondsLeft = gs.turnSeconds;
        }
        broadcastGameState(room);
      }
    },
    () => {
      if (!joinedRoom) return;
      const leaving = joinedRoom.members.find((m) => m.id === memberId);
      joinedRoom.members = joinedRoom.members.filter((m) => m.id !== memberId);
      if (joinedRoom.members.length === 0) {
        stopRoomTimer(joinedRoom);
        rooms.delete(joinedRoom.code);
      } else if (joinedRoom.gameState && joinedRoom.members.length < 2) {
        stopRoomTimer(joinedRoom);
        for (const m of joinedRoom.members) {
          sendJson(m.client, {
            type: 'OPPONENT_LEFT',
            roomCode: joinedRoom.code,
            playerName: leaving ? leaving.name : 'Opponent',
          });
        }
        rooms.delete(joinedRoom.code);
      } else {
        if (!joinedRoom.members.some((m) => m.isHost)) {
          joinedRoom.members[0].isHost = true;
        }
        const lobbyPlayers = joinedRoom.members.map((m) => ({
          id: m.id,
          name: m.name,
          isHost: m.isHost,
        }));
        for (const m of joinedRoom.members) {
          sendJson(m.client, {
            type: 'LOBBY_UPDATED',
            roomCode: joinedRoom.code,
            difficulty: joinedRoom.difficulty,
            players: lobbyPlayers,
          });
        }
      }
    }
  );
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`\nArrowman Local WiFi Server running on port ${PORT}`);
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        console.log(`  Connect phones to: ${net.address}:${PORT}`);
      }
    }
  }
  console.log('');
});
