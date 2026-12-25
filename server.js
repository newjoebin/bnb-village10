'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const C = require('./shared/constants');
const { createSimulation } = require('./shared/simulation');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const SHARED_DIR = path.join(__dirname, 'shared');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

// =============================================================================
// HTTP Static Server
// =============================================================================
const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/favicon.ico') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (urlPath === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size, players: clients.size }));
    return;
  }

  let filePath;
  if (urlPath.startsWith('/shared/')) {
    filePath = path.join(SHARED_DIR, path.normalize(urlPath.slice('/shared/'.length)));
    if (!filePath.startsWith(SHARED_DIR)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
  } else {
    const rel = urlPath === '/' ? 'index.html' : urlPath.slice(1);
    filePath = path.join(PUBLIC_DIR, path.normalize(rel));
    if (!filePath.startsWith(PUBLIC_DIR)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(err.code === 'ENOENT' ? 404 : 500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(err.code === 'ENOENT' ? 'Not Found' : 'Internal Server Error');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
    });
    res.end(content);
  });
});

// =============================================================================
// WebSocket Multiplayer & Room Manager
// =============================================================================
const wss = new WebSocketServer({ server });
const clients = new Map(); // id -> { id, ws, name, roomCode }
const rooms = new Map();   // code -> Room

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function genId(prefix = 'p') {
  return `${prefix}_${crypto.randomBytes(4).toString('hex')}`;
}

function genRoomCode() {
  for (let i = 0; i < 50; i++) {
    let code = '';
    for (let j = 0; j < 4; j++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return genId('R').toUpperCase().slice(0, 6);
}

function send(ws, msg) {
  if (ws && ws.readyState === 1) {
    ws.send(JSON.stringify(msg));
  }
}

function broadcastRoom(room, msg) {
  const raw = JSON.stringify(msg);
  for (const seat of room.seats) {
    if (!seat || seat.isBot) continue;
    const c = clients.get(seat.id);
    if (c && c.ws.readyState === 1) {
      c.ws.send(raw);
    }
  }
}

function broadcastRoomList() {
  const list = getRoomList();
  const raw = JSON.stringify({ type: 'room_list', rooms: list });
  for (const c of clients.values()) {
    if (!c.roomCode && c.ws.readyState === 1) {
      c.ws.send(raw);
    }
  }
}

function getRoomList() {
  const list = [];
  for (const room of rooms.values()) {
    const occupied = room.seats.filter(Boolean).length;
    const humans = room.seats.filter((s) => s && !s.isBot).length;
    if (humans === 0) continue;
    list.push({
      code: room.code,
      name: room.name,
      map: '村莊10',
      status: room.status,
      occupied,
      humans,
      max: 4,
    });
  }
  return list;
}

function pickUnusedChar(room) {
  const used = new Set(room.seats.filter(Boolean).map((s) => s.charId));
  const free = C.CHARACTERS.find((ch) => !used.has(ch.id));
  return (free || C.CHARACTERS[Math.floor(Math.random() * C.CHARACTERS.length)]).id;
}

function serializeRoom(room) {
  return {
    code: room.code,
    name: room.name,
    hostId: room.hostId,
    status: room.status,
    map: '村莊10',
    seats: room.seats.map((s, idx) =>
      s
        ? {
            slot: idx,
            id: s.id,
            name: s.name,
            charId: s.charId,
            isBot: s.isBot,
            ready: s.ready,
            wins: s.wins,
          }
        : { slot: idx, empty: true }
    ),
  };
}

function createRoom(client, roomName) {
  const code = genRoomCode();
  const room = {
    code,
    name: (roomName || `${client.name} 的村10房`).slice(0, 20),
    hostId: client.id,
    status: 'waiting', // 'waiting' | 'playing'
    seats: [
      {
        id: client.id,
        name: client.name,
        charId: C.CHARACTERS[0].id,
        isBot: false,
        ready: true,
        wins: 0,
      },
      null,
      null,
      null,
    ],
    sim: null,
    tickTimer: null,
    snapshotTick: 0,
  };
  rooms.set(code, room);
  client.roomCode = code;
  send(client.ws, { type: 'joined_room', room: serializeRoom(room), you: client.id });
  broadcastRoomList();
}

function joinRoom(client, code) {
  const normalized = String(code || '').trim().toUpperCase();
  const room = rooms.get(normalized);
  if (!room) {
    send(client.ws, { type: 'error', message: `找不到房間 ${normalized}` });
    return;
  }
  if (room.status !== 'waiting') {
    send(client.ws, { type: 'error', message: '這個房間正在遊戲中' });
    return;
  }
  const emptyIdx = room.seats.findIndex((s) => s === null);
  if (emptyIdx === -1) {
    send(client.ws, { type: 'error', message: '房間已經滿了 (4/4)' });
    return;
  }

  room.seats[emptyIdx] = {
    id: client.id,
    name: client.name,
    charId: pickUnusedChar(room),
    isBot: false,
    ready: true,
    wins: 0,
  };
  client.roomCode = room.code;

  send(client.ws, { type: 'joined_room', room: serializeRoom(room), you: client.id });
  broadcastRoom(room, { type: 'room_update', room: serializeRoom(room) });
  broadcastRoomList();
}

function stopRoomSim(room) {
  if (room.tickTimer) {
    clearInterval(room.tickTimer);
    room.tickTimer = null;
  }
  room.sim = null;
}

function leaveRoom(client) {
  if (!client.roomCode) return;
  const room = rooms.get(client.roomCode);
  client.roomCode = null;
  if (!room) return;

  const idx = room.seats.findIndex((s) => s && s.id === client.id);
  if (idx !== -1) {
    room.seats[idx] = null;
  }

  const remainingHumans = room.seats.filter((s) => s && !s.isBot);
  if (remainingHumans.length === 0) {
    stopRoomSim(room);
    rooms.delete(room.code);
    broadcastRoomList();
    return;
  }

  if (room.hostId === client.id) {
    room.hostId = remainingHumans[0].id;
  }

  if (room.status === 'playing' && room.sim) {
    // Eliminate leaving player cleanly so match doesn't hang
    const simPlayer = room.sim.state.players.find((p) => p.id === client.id);
    if (simPlayer && simPlayer.alive) {
      simPlayer.alive = false;
      simPlayer.trapped = false;
    }
  }

  broadcastRoom(room, { type: 'room_update', room: serializeRoom(room) });
  broadcastRoomList();
}

function startRoomGame(room) {
  const active = room.seats
    .map((s, slot) => (s ? { ...s, slot } : null))
    .filter(Boolean);

  if (active.length < 2) {
    const hostClient = clients.get(room.hostId);
    if (hostClient) {
      send(hostClient.ws, { type: 'error', message: '至少需要 2 位玩家或電腦才能開始！' });
    }
    return;
  }

  stopRoomSim(room);
  room.status = 'playing';
  room.snapshotTick = 0;

  room.sim = createSimulation(
    active.map((s) => ({
      id: s.id,
      name: s.name,
      charId: s.charId,
      slot: s.slot,
      isBot: s.isBot,
    }))
  );

  broadcastRoom(room, {
    type: 'game_start',
    room: serializeRoom(room),
    snapshot: room.sim.getSnapshot(),
  });
  broadcastRoomList();

  const fixedDt = 1 / C.GAME_CONFIG.TICK_RATE;
  let lastTime = Date.now();
  let acc = 0;
  let recordedWin = false;

  room.tickTimer = setInterval(() => {
    const now = Date.now();
    const dt = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;
    acc += dt;

    while (acc >= fixedDt) {
      room.sim.step(fixedDt);
      acc -= fixedDt;
    }

    const evs = room.sim.drainEvents();
    if (!recordedWin && room.sim.state.phase === 'ended' && room.sim.state.winnerId) {
      recordedWin = true;
      const seat = room.seats.find((s) => s && s.id === room.sim.state.winnerId);
      if (seat) seat.wins += 1;
    }

    room.snapshotTick += 1;
    // Send snapshots at 30Hz (every 2 ticks) OR immediately on events
    if (room.snapshotTick % 2 === 0 || evs.length > 0) {
      broadcastRoom(room, {
        type: 'state',
        snapshot: room.sim.getSnapshot(),
        events: evs,
      });
    }
  }, 1000 / C.GAME_CONFIG.TICK_RATE);
}

wss.on('connection', (ws) => {
  const id = genId('p');
  const client = {
    id,
    ws,
    name: `玩家${Math.floor(100 + Math.random() * 900)}`,
    roomCode: null,
  };
  clients.set(id, client);

  send(ws, { type: 'welcome', id, name: client.name, rooms: getRoomList() });

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(String(raw));
    } catch {
      return;
    }

    switch (msg.type) {
      case 'set_name': {
        const clean = String(msg.name || '').trim().slice(0, 14);
        if (clean) client.name = clean;
        if (client.roomCode) {
          const room = rooms.get(client.roomCode);
          if (room) {
            const seat = room.seats.find((s) => s && s.id === client.id);
            if (seat) {
              seat.name = client.name;
              broadcastRoom(room, { type: 'room_update', room: serializeRoom(room) });
            }
          }
        }
        break;
      }

      case 'list_rooms': {
        send(ws, { type: 'room_list', rooms: getRoomList() });
        break;
      }

      case 'create_room': {
        if (msg.playerName) {
          const clean = String(msg.playerName).trim().slice(0, 14);
          if (clean) client.name = clean;
        }
        leaveRoom(client);
        createRoom(client, msg.roomName);
        break;
      }

      case 'join_room': {
        if (msg.playerName) {
          const clean = String(msg.playerName).trim().slice(0, 14);
          if (clean) client.name = clean;
        }
        leaveRoom(client);
        joinRoom(client, msg.code);
        break;
      }

      case 'quick_join': {
        if (msg.playerName) {
          const clean = String(msg.playerName).trim().slice(0, 14);
          if (clean) client.name = clean;
        }
        leaveRoom(client);
        const openRoom = Array.from(rooms.values()).find(
          (r) => r.status === 'waiting' && r.seats.some((s) => s === null)
        );
        if (openRoom) joinRoom(client, openRoom.code);
        else createRoom(client);
        break;
      }

      case 'leave_room': {
        leaveRoom(client);
        send(ws, { type: 'left_room', rooms: getRoomList() });
        break;
      }

      case 'select_char': {
        const room = rooms.get(client.roomCode);
        if (!room || room.status !== 'waiting') return;
        const charId = String(msg.charId || '');
        if (!C.CHARACTER_MAP[charId]) return;
        const seat = room.seats.find((s) => s && s.id === client.id);
        if (!seat) return;
        seat.charId = charId;
        broadcastRoom(room, { type: 'room_update', room: serializeRoom(room) });
        break;
      }

      case 'toggle_ready': {
        const room = rooms.get(client.roomCode);
        if (!room || room.status !== 'waiting') return;
        const seat = room.seats.find((s) => s && s.id === client.id);
        if (!seat) return;
        seat.ready = !seat.ready;
        broadcastRoom(room, { type: 'room_update', room: serializeRoom(room) });
        break;
      }

      case 'add_bot': {
        const room = rooms.get(client.roomCode);
        if (!room || room.status !== 'waiting' || room.hostId !== client.id) return;
        const emptyIdx = room.seats.findIndex((s) => s === null);
        if (emptyIdx === -1) return;
        const charId = pickUnusedChar(room);
        const charData = C.CHARACTER_MAP[charId];
        room.seats[emptyIdx] = {
          id: genId('bot'),
          name: `電腦・${charData.name}`,
          charId,
          isBot: true,
          ready: true,
          wins: 0,
        };
        broadcastRoom(room, { type: 'room_update', room: serializeRoom(room) });
        broadcastRoomList();
        break;
      }

      case 'remove_bot': {
        const room = rooms.get(client.roomCode);
        if (!room || room.status !== 'waiting' || room.hostId !== client.id) return;
        const slot = Number(msg.slot);
        if (slot >= 0 && slot < 4 && room.seats[slot] && room.seats[slot].isBot) {
          room.seats[slot] = null;
          broadcastRoom(room, { type: 'room_update', room: serializeRoom(room) });
          broadcastRoomList();
        }
        break;
      }

      case 'start_game': {
        const room = rooms.get(client.roomCode);
        if (!room || room.hostId !== client.id) return;
        const canRestart = room.status === 'waiting' || (room.status === 'playing' && room.sim && room.sim.state.phase === 'ended');
        if (!canRestart) return;
        startRoomGame(room);
        break;
      }

      case 'return_lobby': {
        const room = rooms.get(client.roomCode);
        if (!room || room.hostId !== client.id) return;
        stopRoomSim(room);
        room.status = 'waiting';
        broadcastRoom(room, { type: 'returned_lobby', room: serializeRoom(room) });
        broadcastRoomList();
        break;
      }

      case 'input': {
        const room = rooms.get(client.roomCode);
        if (!room || room.status !== 'playing' || !room.sim) return;
        room.sim.setPlayerInput(client.id, msg.input || {});
        break;
      }

      case 'ping': {
        send(ws, { type: 'pong', t: msg.t });
        break;
      }
    }
  });

  ws.on('close', () => {
    leaveRoom(client);
    clients.delete(id);
  });
});

server.listen(PORT, () => {
  console.log(`🎮 爆爆王：村莊10 伺服器已啟動 → http://localhost:${PORT}`);
});
