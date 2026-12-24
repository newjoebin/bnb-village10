(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./constants'));
  } else {
    root.BNBSimulation = factory(root.BNBConstants);
  }
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';

  const {
    COLS,
    ROWS,
    TILE_SIZE,
    TILE,
    ITEM,
    ITEM_META,
    CHARACTER_MAP,
    SPAWN_POINTS,
    VILLAGE10_MAP,
    GAME_CONFIG,
    isSolidTile,
    isDestructibleTile,
  } = C;

  const HALF = TILE_SIZE / 2;
  const DIRS = [
    { dx: 1, dy: 0, tip: 'right', body: 'h' },
    { dx: -1, dy: 0, tip: 'left', body: 'h' },
    { dx: 0, dy: 1, tip: 'down', body: 'v' },
    { dx: 0, dy: -1, tip: 'up', body: 'v' },
  ];

  function cloneGrid(src) {
    return src.map((row) => row.slice());
  }

  function tileCenter(col, row) {
    return {
      x: col * TILE_SIZE + HALF,
      y: row * TILE_SIZE + HALF,
    };
  }

  function toTile(x, y) {
    return {
      col: Math.max(0, Math.min(COLS - 1, Math.floor(x / TILE_SIZE))),
      row: Math.max(0, Math.min(ROWS - 1, Math.floor(y / TILE_SIZE))),
    };
  }

  function rollItem() {
    const entries = Object.entries(ITEM_META);
    const total = entries.reduce((sum, [, meta]) => sum + meta.weight, 0);
    let r = Math.random() * total;
    for (const [id, meta] of entries) {
      r -= meta.weight;
      if (r <= 0) return id;
    }
    return ITEM.BUBBLE;
  }

  function createSimulation(playerConfigs, options = {}) {
    const grid = cloneGrid(VILLAGE10_MAP);
    const balloons = [];
    const streams = [];
    const items = [];
    const events = [];
    const pushCooldowns = new Map();
    const botStates = new Map();

    let nextBalloonId = 1;
    let nextItemId = 1;
    let nextStreamId = 1;
    let elapsed = 0;

    const players = playerConfigs.map((cfg, idx) => {
      const spawn = SPAWN_POINTS[cfg.slot ?? idx] || SPAWN_POINTS[idx % SPAWN_POINTS.length];
      const charData = CHARACTER_MAP[cfg.charId] || CHARACTER_MAP.bazzi;
      const pos = tileCenter(spawn.col, spawn.row);
      return {
        id: cfg.id,
        name: cfg.name || charData.name,
        charId: charData.id,
        slot: cfg.slot ?? idx,
        isBot: Boolean(cfg.isBot),
        x: pos.x,
        y: pos.y,
        dir: 'down',
        moving: false,
        walkPhase: 0,
        alive: true,
        trapped: false,
        trapTimer: 0,
        inBush: false,
        bubblesMax: charData.initBubbles,
        bubblesCap: charData.maxBubbles,
        power: charData.initPower,
        powerCap: charData.maxPower,
        speed: charData.initSpeed,
        speedCap: charData.maxSpeed,
        needles: 0,
        kills: 0,
        input: { up: false, down: false, left: false, right: false, bomb: false, needle: false },
        prevBomb: false,
        prevNeedle: false,
        pushDir: null,
        pushAccum: 0,
        koTime: null,
      };
    });

    const state = {
      grid,
      players,
      balloons,
      streams,
      items,
      phase: options.skipCountdown ? 'playing' : 'countdown', // 'countdown' | 'playing' | 'ended'
      countdown: options.skipCountdown ? 0 : GAME_CONFIG.COUNTDOWN_SECONDS,
      lastCountdownInt: GAME_CONFIG.COUNTDOWN_SECONDS + 1,
      timeLeft: GAME_CONFIG.ROUND_DURATION,
      winnerId: null,
      winnerName: null,
      isDraw: false,
      elapsed: 0,
      endTimer: 0,
    };

    function emit(type, data = {}) {
      events.push({ type, ...data });
    }

    function drainEvents() {
      if (events.length === 0) return [];
      const out = events.slice();
      events.length = 0;
      return out;
    }

    function getBalloonAt(col, row) {
      return balloons.find((b) => b.col === col && b.row === row) || null;
    }

    function getItemAt(col, row) {
      return items.find((it) => it.col === col && it.row === row) || null;
    }

    function hasPlayerAtTile(col, row, excludeId = null) {
      return players.some((p) => {
        if (!p.alive || p.id === excludeId) return false;
        const t = toTile(p.x, p.y);
        return t.col === col && t.row === row;
      });
    }

    function isTileBlockedForPlayer(col, row, player) {
      if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return true;
      const tile = grid[row][col];
      if (isSolidTile(tile)) return true;
      const balloon = getBalloonAt(col, row);
      if (balloon && !balloon.passableBy.has(player.id)) return true;
      return false;
    }

    function setPlayerInput(playerId, input) {
      const p = players.find((pl) => pl.id === playerId);
      if (!p || p.isBot) return;
      p.input.up = Boolean(input.up);
      p.input.down = Boolean(input.down);
      p.input.left = Boolean(input.left);
      p.input.right = Boolean(input.right);
      p.input.bomb = Boolean(input.bomb);
      p.input.needle = Boolean(input.needle);
    }

    function placeBalloon(player) {
      if (!player.alive || player.trapped) return;
      const activeCount = balloons.filter((b) => b.ownerId === player.id).length;
      if (activeCount >= player.bubblesMax) return;
      const { col, row } = toTile(player.x, player.y);
      if (getBalloonAt(col, row)) return;
      if (isSolidTile(grid[row][col])) return;

      const passableBy = new Set();
      for (const other of players) {
        if (!other.alive) continue;
        const ot = toTile(other.x, other.y);
        if (ot.col === col && ot.row === row) {
          passableBy.add(other.id);
        }
      }

      balloons.push({
        id: nextBalloonId++,
        ownerId: player.id,
        col,
        row,
        power: player.power,
        timer: GAME_CONFIG.BALLOON_FUSE,
        maxTimer: GAME_CONFIG.BALLOON_FUSE,
        passableBy,
        spawnedAt: elapsed,
      });

      emit('place', { col, row, ownerId: player.id });
    }

    function useNeedle(player) {
      if (!player.alive || !player.trapped || player.needles <= 0) return;
      player.needles -= 1;
      player.trapped = false;
      player.trapTimer = 0;
      const { col, row } = toTile(player.x, player.y);
      emit('needle', { playerId: player.id, col, row, x: player.x, y: player.y });
    }

    function detonateBalloon(balloon, chainSet) {
      if (chainSet.has(balloon.id)) return;
      chainSet.add(balloon.id);

      const idx = balloons.findIndex((b) => b.id === balloon.id);
      if (idx !== -1) balloons.splice(idx, 1);

      const { col, row, power, ownerId } = balloon;
      const streamTiles = [{ col, row, kind: 'center' }];
      const destroyedBlocks = [];

      for (const d of DIRS) {
        for (let step = 1; step <= power; step++) {
          const nc = col + d.dx * step;
          const nr = row + d.dy * step;
          if (nc < 0 || nc >= COLS || nr < 0 || nr >= ROWS) break;

          const tile = grid[nr][nc];
          if (tile === TILE.HOUSE_RED || tile === TILE.HOUSE_YELLOW || tile === TILE.HOUSE_BLUE || tile === TILE.TREE) {
            break;
          }

          const isTip = step === power;
          if (isDestructibleTile(tile)) {
            grid[nr][nc] = TILE.EMPTY;
            destroyedBlocks.push({ col: nc, row: nr, tile });
            streamTiles.push({ col: nc, row: nr, kind: d.tip });

            const chance = tile === TILE.BUSH ? GAME_CONFIG.BUSH_DROP_CHANCE : GAME_CONFIG.DROP_CHANCE;
            if (Math.random() < chance && !getItemAt(nc, nr)) {
              items.push({
                id: nextItemId++,
                type: rollItem(),
                col: nc,
                row: nr,
                protectedUntil: elapsed + GAME_CONFIG.STREAM_DURATION + 0.12,
                spawnedAt: elapsed,
              });
            }
            break; // water stops at first destructible obstacle
          }

          // Destroy already-exposed items on ground
          const itemIdx = items.findIndex((it) => it.col === nc && it.row === nr && elapsed >= it.protectedUntil);
          if (itemIdx !== -1) {
            items.splice(itemIdx, 1);
          }

          // Chain-detonate other balloons
          const otherBalloon = getBalloonAt(nc, nr);
          if (otherBalloon && !chainSet.has(otherBalloon.id)) {
            streamTiles.push({ col: nc, row: nr, kind: isTip ? d.tip : d.body });
            detonateBalloon(otherBalloon, chainSet);
            break;
          }

          streamTiles.push({ col: nc, row: nr, kind: isTip ? d.tip : d.body });
        }
      }

      streams.push({
        id: nextStreamId++,
        ownerId,
        tiles: streamTiles,
        timer: GAME_CONFIG.STREAM_DURATION,
        maxTimer: GAME_CONFIG.STREAM_DURATION,
      });

      emit('explode', {
        col,
        row,
        power,
        ownerId,
        tiles: streamTiles,
        destroyedBlocks,
      });
    }

    function updatePassability() {
      for (const b of balloons) {
        if (b.passableBy.size === 0) continue;
        for (const pid of Array.from(b.passableBy)) {
          const p = players.find((pl) => pl.id === pid);
          if (!p || !p.alive) {
            b.passableBy.delete(pid);
            continue;
          }
          const t = toTile(p.x, p.y);
          // Also check slight overlap radius so players aren't clipped awkwardly
          const c = tileCenter(b.col, b.row);
          const dist = Math.hypot(p.x - c.x, p.y - c.y);
          if (t.col !== b.col || t.row !== b.row) {
            if (dist > TILE_SIZE * 0.62) {
              b.passableBy.delete(pid);
            }
          }
        }
      }
    }

    function tryPushBox(player, dx, dy, dt) {
      if (player.trapped) return false;
      const { col, row } = toTile(player.x, player.y);
      const tc = col + dx;
      const tr = row + dy;
      if (tc < 0 || tc >= COLS || tr < 0 || tr >= ROWS) return false;
      if (grid[tr][tc] !== TILE.BOX) return false;

      const bc = tc + dx;
      const br = tr + dy;
      if (bc < 0 || bc >= COLS || br < 0 || br >= ROWS) return false;
      if (grid[br][bc] !== TILE.EMPTY) return false;
      if (getBalloonAt(bc, br)) return false;
      if (hasPlayerAtTile(bc, br)) return false;

      const key = `${dx},${dy}`;
      if (player.pushDir !== key) {
        player.pushDir = key;
        player.pushAccum = 0;
      }
      player.pushAccum += dt;
      const cd = pushCooldowns.get(player.id) || 0;
      if (cd > 0) return false;

      if (player.pushAccum >= GAME_CONFIG.PUSH_COOLDOWN) {
        grid[tr][tc] = TILE.EMPTY;
        grid[br][bc] = TILE.BOX;
        // Destroy any item squashed by the pushed box
        const itemIdx = items.findIndex((it) => it.col === bc && it.row === br);
        if (itemIdx !== -1) items.splice(itemIdx, 1);

        player.pushAccum = 0;
        pushCooldowns.set(player.id, 0.22);
        emit('push', { fromCol: tc, fromRow: tr, toCol: bc, toRow: br, playerId: player.id });
        return true;
      }
      return false;
    }

    function movePlayer(player, dt) {
      if (!player.alive) return;

      const ix = (player.input.right ? 1 : 0) - (player.input.left ? 1 : 0);
      const iy = (player.input.down ? 1 : 0) - (player.input.up ? 1 : 0);

      // Prefer single cardinal direction (classic BnB arcade feel)
      let dx = 0;
      let dy = 0;
      if (ix !== 0 && iy === 0) {
        dx = ix;
      } else if (iy !== 0 && ix === 0) {
        dy = iy;
      } else if (ix !== 0 && iy !== 0) {
        // Choose axis closest to last facing or default horizontal
        if (player.dir === 'up' || player.dir === 'down') {
          dy = iy;
        } else {
          dx = ix;
        }
      }

      if (dx === 0 && dy === 0) {
        player.moving = false;
        player.pushDir = null;
        player.pushAccum = 0;
        return;
      }

      if (dx > 0) player.dir = 'right';
      else if (dx < 0) player.dir = 'left';
      else if (dy > 0) player.dir = 'down';
      else if (dy < 0) player.dir = 'up';

      player.moving = true;
      const moveSpeed = player.trapped
        ? GAME_CONFIG.TRAPPED_SPEED_PX
        : GAME_CONFIG.BASE_SPEED_PX + (player.speed - 1) * GAME_CONFIG.SPEED_STEP_PX;

      player.walkPhase += dt * (player.trapped ? 3 : 8 + player.speed * 0.8);

      const step = moveSpeed * dt;
      const curTile = toTile(player.x, player.y);
      const curCenter = tileCenter(curTile.col, curTile.row);

      if (dx !== 0) {
        // Attempt push crate if directly facing it
        const targetCol = curTile.col + dx;
        const aheadX = player.x + dx * (HALF * 0.56);
        const edgeCol = Math.floor(aheadX / TILE_SIZE);

        if (edgeCol !== curTile.col && isTileBlockedForPlayer(edgeCol, curTile.row, player)) {
          // Corner sliding assist
          const diffY = player.y - curCenter.y;
          if (Math.abs(diffY) > 6 && Math.abs(diffY) <= TILE_SIZE * 0.65) {
            const altRow = curTile.row + (diffY > 0 ? 1 : -1);
            if (!isTileBlockedForPlayer(edgeCol, altRow, player)) {
              const nudge = Math.min(Math.abs(diffY), step * 1.15);
              player.y += Math.sign(diffY) * nudge;
              return;
            }
          }
          // Snap softly toward lane center when blocked
          const clampedX = curCenter.x + dx * (TILE_SIZE * 0.16);
          if ((dx > 0 && player.x < clampedX) || (dx < 0 && player.x > clampedX)) {
            player.x += dx * Math.min(step, Math.abs(clampedX - player.x));
          }
          if (Math.abs(diffY) < GAME_CONFIG.CORNER_ASSIST) {
            tryPushBox(player, dx, 0, dt);
          }
          return;
        }

        // Smoothly pull toward vertical center of the lane
        const diffY = curCenter.y - player.y;
        if (Math.abs(diffY) > 1.2) {
          const pull = Math.min(Math.abs(diffY), step * 0.9);
          player.y += Math.sign(diffY) * pull;
        }
        player.x += dx * step;

        // Check after-move collision with next solid tile
        const nextTile = toTile(player.x + dx * (HALF * 0.52), player.y);
        if (nextTile.col !== curTile.col && isTileBlockedForPlayer(nextTile.col, nextTile.row, player)) {
          player.x = curCenter.x + dx * (TILE_SIZE * 0.16);
          tryPushBox(player, dx, 0, dt);
        } else {
          player.pushDir = null;
          player.pushAccum = 0;
        }
      } else if (dy !== 0) {
        const aheadY = player.y + dy * (HALF * 0.56);
        const edgeRow = Math.floor(aheadY / TILE_SIZE);

        if (edgeRow !== curTile.row && isTileBlockedForPlayer(curTile.col, edgeRow, player)) {
          const diffX = player.x - curCenter.x;
          if (Math.abs(diffX) > 6 && Math.abs(diffX) <= TILE_SIZE * 0.65) {
            const altCol = curTile.col + (diffX > 0 ? 1 : -1);
            if (!isTileBlockedForPlayer(altCol, edgeRow, player)) {
              const nudge = Math.min(Math.abs(diffX), step * 1.15);
              player.x += Math.sign(diffX) * nudge;
              return;
            }
          }
          const clampedY = curCenter.y + dy * (TILE_SIZE * 0.16);
          if ((dy > 0 && player.y < clampedY) || (dy < 0 && player.y > clampedY)) {
            player.y += dy * Math.min(step, Math.abs(clampedY - player.y));
          }
          if (Math.abs(diffX) < GAME_CONFIG.CORNER_ASSIST) {
            tryPushBox(player, 0, dy, dt);
          }
          return;
        }

        const diffX = curCenter.x - player.x;
        if (Math.abs(diffX) > 1.2) {
          const pull = Math.min(Math.abs(diffX), step * 0.9);
          player.x += Math.sign(diffX) * pull;
        }
        player.y += dy * step;

        const nextTile = toTile(player.x, player.y + dy * (HALF * 0.52));
        if (nextTile.row !== curTile.row && isTileBlockedForPlayer(nextTile.col, nextTile.row, player)) {
          player.y = curCenter.y + dy * (TILE_SIZE * 0.16);
          tryPushBox(player, 0, dy, dt);
        } else {
          player.pushDir = null;
          player.pushAccum = 0;
        }
      }

      // Clamp to board
      player.x = Math.max(HALF * 0.55, Math.min(COLS * TILE_SIZE - HALF * 0.55, player.x));
      player.y = Math.max(HALF * 0.55, Math.min(ROWS * TILE_SIZE - HALF * 0.55, player.y));
    }

    function applyItemPickup(player) {
      if (!player.alive || player.trapped) return;
      const { col, row } = toTile(player.x, player.y);
      const idx = items.findIndex((it) => it.col === col && it.row === row);
      if (idx === -1) return;

      const item = items[idx];
      items.splice(idx, 1);

      if (item.type === ITEM.BUBBLE) {
        player.bubblesMax = Math.min(player.bubblesCap, player.bubblesMax + 1);
      } else if (item.type === ITEM.POTION) {
        player.power = Math.min(player.powerCap, player.power + 1);
      } else if (item.type === ITEM.SKATE) {
        player.speed = Math.min(player.speedCap, player.speed + 1);
      } else if (item.type === ITEM.NEEDLE) {
        player.needles = Math.min(5, player.needles + 1);
      } else if (item.type === ITEM.SUPER_POTION) {
        player.power = player.powerCap;
      }

      emit('pickup', { playerId: player.id, type: item.type, col, row, x: player.x, y: player.y });
    }

    function checkStreamHits() {
      for (const s of streams) {
        for (const t of s.tiles) {
          for (const p of players) {
            if (!p.alive || p.trapped) continue;
            const pt = toTile(p.x, p.y);
            if (pt.col === t.col && pt.row === t.row) {
              p.trapped = true;
              p.trapTimer = GAME_CONFIG.TRAP_DURATION;
              p.lastHitBy = s.ownerId;
              emit('trap', { playerId: p.id, byId: s.ownerId, x: p.x, y: p.y });
            }
          }
        }
      }
    }

    function checkBubblePops() {
      const alive = players.filter((p) => p.alive);
      for (const trapped of alive) {
        if (!trapped.trapped) continue;
        for (const attacker of alive) {
          if (attacker.id === trapped.id || attacker.trapped) continue;
          const dist = Math.hypot(attacker.x - trapped.x, attacker.y - trapped.y);
          if (dist < TILE_SIZE * 0.62) {
            eliminatePlayer(trapped, attacker.id);
            break;
          }
        }
      }
    }

    function eliminatePlayer(player, killerId) {
      if (!player.alive) return;
      player.alive = false;
      player.trapped = false;
      player.koTime = elapsed;
      if (killerId && killerId !== player.id) {
        const killer = players.find((p) => p.id === killerId);
        if (killer) killer.kills += 1;
      }
      emit('pop', { playerId: player.id, killerId, x: player.x, y: player.y });
    }

    function checkWinCondition() {
      if (state.phase !== 'playing') return;
      const alive = players.filter((p) => p.alive);
      if (players.length > 1) {
        if (alive.length === 1) {
          state.phase = 'ended';
          state.winnerId = alive[0].id;
          state.winnerName = alive[0].name;
          state.isDraw = false;
          emit('win', { winnerId: alive[0].id, winnerName: alive[0].name, charId: alive[0].charId });
        } else if (alive.length === 0) {
          state.phase = 'ended';
          state.isDraw = true;
          emit('draw', {});
        }
      } else if (alive.length === 0) {
        state.phase = 'ended';
        state.isDraw = true;
        emit('draw', {});
      }
    }

    // =========================================================================
    // Smart AI Bot Logic
    // =========================================================================
    function computeDangerMap() {
      // returns 2D map of min time until tile is hit (Infinity = safe, 0 = active stream)
      const danger = Array.from({ length: ROWS }, () => Array(COLS).fill(Infinity));
      for (const s of streams) {
        for (const t of s.tiles) {
          if (t.row >= 0 && t.row < ROWS && t.col >= 0 && t.col < COLS) {
            danger[t.row][t.col] = 0;
          }
        }
      }
      for (const b of balloons) {
        danger[b.row][b.col] = Math.min(danger[b.row][b.col], b.timer);
        for (const d of DIRS) {
          for (let step = 1; step <= b.power; step++) {
            const nc = b.col + d.dx * step;
            const nr = b.row + d.dy * step;
            if (nc < 0 || nc >= COLS || nr < 0 || nr >= ROWS) break;
            const tile = grid[nr][nc];
            if (isSolidTile(tile) || tile === TILE.BUSH) {
              danger[nr][nc] = Math.min(danger[nr][nc], b.timer);
              break;
            }
            danger[nr][nc] = Math.min(danger[nr][nc], b.timer);
          }
        }
      }
      return danger;
    }

    function simulateBalloonDanger(danger, col, row, power) {
      const copy = danger.map((r) => r.slice());
      copy[row][col] = Math.min(copy[row][col], GAME_CONFIG.BALLOON_FUSE);
      for (const d of DIRS) {
        for (let step = 1; step <= power; step++) {
          const nc = col + d.dx * step;
          const nr = row + d.dy * step;
          if (nc < 0 || nc >= COLS || nr < 0 || nr >= ROWS) break;
          const tile = grid[nr][nc];
          if (isSolidTile(tile) || tile === TILE.BUSH) break;
          copy[nr][nc] = Math.min(copy[nr][nc], GAME_CONFIG.BALLOON_FUSE);
        }
      }
      return copy;
    }

    function findPathTo(startCol, startRow, goalFn, danger, botId, maxSteps = 18, allowDanger = false) {
      const visited = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
      const queue = [{ col: startCol, row: startRow, firstDir: null, dist: 0 }];
      visited[startRow][startCol] = true;

      while (queue.length > 0) {
        const cur = queue.shift();
        if (cur.dist > 0 && goalFn(cur.col, cur.row)) {
          return cur;
        }
        if (cur.dist >= maxSteps) continue;

        const shuffled = DIRS.slice().sort(() => Math.random() - 0.5);
        for (const d of shuffled) {
          const nc = cur.col + d.dx;
          const nr = cur.row + d.dy;
          if (nc < 0 || nc >= COLS || nr < 0 || nr >= ROWS) continue;
          if (visited[nr][nc]) continue;
          if (isSolidTile(grid[nr][nc])) continue;
          const b = getBalloonAt(nc, nr);
          if (b && !b.passableBy.has(botId)) continue;
          if (allowDanger) {
            if (danger[nr][nc] <= 0.15) continue;
          } else {
            if (danger[nr][nc] < Infinity && danger[nr][nc] <= 0.9 + cur.dist * 0.35) continue;
          }

          visited[nr][nc] = true;
          queue.push({
            col: nc,
            row: nr,
            firstDir: cur.firstDir || d,
            dist: cur.dist + 1,
          });
        }
      }
      return null;
    }

    function updateBot(bot, dt, danger) {
      bot.input.up = false;
      bot.input.down = false;
      bot.input.left = false;
      bot.input.right = false;
      bot.input.bomb = false;
      bot.input.needle = false;

      if (!bot.alive) return;

      if (bot.trapped) {
        if (bot.needles > 0 && bot.trapTimer < GAME_CONFIG.TRAP_DURATION - 0.4) {
          bot.input.needle = true;
        }
        return;
      }

      const bState = botStates.get(bot.id) || { thinkTimer: 0, dir: null, bombCooldown: 0 };
      bState.bombCooldown = Math.max(0, bState.bombCooldown - dt);
      bState.thinkTimer -= dt;

      const { col, row } = toTile(bot.x, bot.y);
      const curCenter = tileCenter(col, row);
      const inDanger = danger[row][col] < Infinity;

      const applyDir = (d) => {
        if (!d) return;
        if (d.dx > 0) bot.input.right = true;
        if (d.dx < 0) bot.input.left = true;
        if (d.dy > 0) bot.input.down = true;
        if (d.dy < 0) bot.input.up = true;
      };

      // Priority 1: Escape danger immediately!
      if (inDanger) {
        const escape = findPathTo(
          col,
          row,
          (c, r) => danger[r][c] === Infinity,
          danger,
          bot.id,
          10,
          true
        );
        if (escape && escape.firstDir) {
          bState.dir = escape.firstDir;
          bState.thinkTimer = 0.08;
          applyDir(bState.dir);
          botStates.set(bot.id, bState);
          return;
        }
      }

      // If our current planned direction leads straight into danger, re-think immediately
      if (bState.dir) {
        const nc = col + bState.dir.dx;
        const nr = row + bState.dir.dy;
        if (nc >= 0 && nc < COLS && nr >= 0 && nr < ROWS && danger[nr][nc] < Infinity) {
          bState.dir = null;
          bState.thinkTimer = 0;
        }
      }

      if (bState.thinkTimer <= 0) {
        bState.thinkTimer = 0.14 + Math.random() * 0.12;
        bState.dir = null;

        // Priority 2: Pop trapped enemies!
        const trappedTarget = players.find((p) => p.alive && p.trapped && p.id !== bot.id);
        if (trappedTarget) {
          const tt = toTile(trappedTarget.x, trappedTarget.y);
          const path = findPathTo(col, row, (c, r) => c === tt.col && r === tt.row, danger, bot.id, 14);
          if (path) bState.dir = path.firstDir;
        }

        // Priority 3: Grab safe nearby items
        if (!bState.dir && items.length > 0) {
          const path = findPathTo(
            col,
            row,
            (c, r) => danger[r][c] === Infinity && Boolean(getItemAt(c, r)),
            danger,
            bot.id,
            8
          );
          if (path) bState.dir = path.firstDir;
        }

        // Priority 4: Consider dropping balloon if near enemy or destructible block (only with guaranteed safe escape!)
        const activeOwn = balloons.filter((b) => b.ownerId === bot.id).length;
        const canDrop =
          bState.bombCooldown <= 0 &&
          activeOwn < bot.bubblesMax &&
          !getBalloonAt(col, row) &&
          Math.hypot(bot.x - curCenter.x, bot.y - curCenter.y) < TILE_SIZE * 0.35;

        if (canDrop) {
          let goodSpot = false;
          for (const d of DIRS) {
            const nc = col + d.dx;
            const nr = row + d.dy;
            if (nc >= 0 && nc < COLS && nr >= 0 && nr < ROWS && isDestructibleTile(grid[nr][nc])) {
              goodSpot = true;
              break;
            }
          }
          if (!goodSpot) {
            for (const other of players) {
              if (!other.alive || other.id === bot.id) continue;
              const ot = toTile(other.x, other.y);
              if (Math.abs(ot.col - col) + Math.abs(ot.row - row) <= Math.max(2, bot.power)) {
                goodSpot = true;
                break;
              }
            }
          }
          if (goodSpot) {
            const simDanger = simulateBalloonDanger(danger, col, row, bot.power);
            const escapeCheck = findPathTo(
              col,
              row,
              (c, r) => simDanger[r][c] === Infinity,
              simDanger,
              bot.id,
              6,
              true
            );
            // Require escape distance <= 4 so bot can comfortably walk out before fuse ends
            if (escapeCheck && escapeCheck.firstDir && escapeCheck.dist <= 4) {
              bot.input.bomb = true;
              bState.bombCooldown = 1.6;
              bState.dir = escapeCheck.firstDir;
              bState.thinkTimer = 0.2;
              applyDir(bState.dir);
              botStates.set(bot.id, bState);
              return;
            }
          }
        }

        // Priority 5: Move toward destructible block or opponent
        if (!bState.dir) {
          const pathBlock = findPathTo(
            col,
            row,
            (c, r) => {
              if (danger[r][c] < Infinity) return false;
              return DIRS.some((d) => {
                const nc = c + d.dx;
                const nr = r + d.dy;
                return nc >= 0 && nc < COLS && nr >= 0 && nr < ROWS && isDestructibleTile(grid[nr][nc]);
              });
            },
            danger,
            bot.id,
            12
          );
          if (pathBlock) {
            bState.dir = pathBlock.firstDir;
          } else {
            const pathEnemy = findPathTo(
              col,
              row,
              (c, r) =>
                players.some((p) => p.alive && p.id !== bot.id && toTile(p.x, p.y).col === c && toTile(p.x, p.y).row === r),
              danger,
              bot.id,
              18
            );
            if (pathEnemy) bState.dir = pathEnemy.firstDir;
          }
        }
      }

      if (bState.dir) {
        applyDir(bState.dir);
      }
      botStates.set(bot.id, bState);
    }

    // =========================================================================
    // Main Step
    // =========================================================================
    function step(dt) {
      dt = Math.min(dt, 0.05);
      elapsed += dt;
      state.elapsed = elapsed;

      if (state.phase === 'countdown') {
        state.countdown -= dt;
        const curInt = Math.ceil(state.countdown);
        if (curInt < state.lastCountdownInt && curInt > 0) {
          state.lastCountdownInt = curInt;
          emit('countdown', { value: curInt });
        }
        if (state.countdown <= 0) {
          state.phase = 'playing';
          emit('start', {});
        }
        return;
      }

      if (state.phase === 'ended') {
        state.endTimer += dt;
        return;
      }

      // Playing phase
      state.timeLeft = Math.max(0, state.timeLeft - dt);
      if (state.timeLeft <= 0) {
        state.phase = 'ended';
        state.isDraw = true;
        emit('draw', { reason: 'timeout' });
        return;
      }

      // Update cooldowns
      for (const [pid, cd] of pushCooldowns.entries()) {
        if (cd - dt <= 0) pushCooldowns.delete(pid);
        else pushCooldowns.set(pid, cd - dt);
      }

      // Bot AI inputs
      const hasBots = players.some((p) => p.isBot && p.alive);
      if (hasBots) {
        const danger = computeDangerMap();
        for (const p of players) {
          if (p.isBot && p.alive) {
            updateBot(p, dt, danger);
          }
        }
      }

      // Update players
      for (const p of players) {
        if (!p.alive) continue;

        if (p.input.needle && !p.prevNeedle) {
          useNeedle(p);
        }
        p.prevNeedle = p.input.needle;

        if (p.input.bomb && !p.prevBomb) {
          placeBalloon(p);
        }
        p.prevBomb = p.input.bomb;

        movePlayer(p, dt);

        if (p.trapped) {
          p.trapTimer -= dt;
          if (p.trapTimer <= 0) {
            eliminatePlayer(p, p.lastHitBy);
            continue;
          }
        }

        const t = toTile(p.x, p.y);
        p.inBush = grid[t.row][t.col] === TILE.BUSH;

        applyItemPickup(p);
      }

      updatePassability();

      // Update balloons
      const toExplode = [];
      for (const b of balloons) {
        b.timer -= dt;
        if (b.timer <= 0) toExplode.push(b);
      }
      if (toExplode.length > 0) {
        const chainSet = new Set();
        for (const b of toExplode) {
          detonateBalloon(b, chainSet);
        }
      }

      // Update water streams
      for (let i = streams.length - 1; i >= 0; i--) {
        streams[i].timer -= dt;
        if (streams[i].timer <= 0) streams.splice(i, 1);
      }

      checkStreamHits();
      checkBubblePops();
      checkWinCondition();
    }

    function getSnapshot() {
      return {
        phase: state.phase,
        countdown: Math.max(0, state.countdown),
        timeLeft: state.timeLeft,
        elapsed: state.elapsed,
        winnerId: state.winnerId,
        winnerName: state.winnerName,
        isDraw: state.isDraw,
        grid: state.grid,
        players: state.players.map((p) => ({
          id: p.id,
          name: p.name,
          charId: p.charId,
          slot: p.slot,
          isBot: p.isBot,
          x: Math.round(p.x * 10) / 10,
          y: Math.round(p.y * 10) / 10,
          dir: p.dir,
          moving: p.moving,
          walkPhase: Math.round(p.walkPhase * 100) / 100,
          alive: p.alive,
          trapped: p.trapped,
          trapTimer: Math.round(p.trapTimer * 100) / 100,
          inBush: p.inBush,
          bubblesMax: p.bubblesMax,
          bubblesCap: p.bubblesCap,
          power: p.power,
          powerCap: p.powerCap,
          speed: p.speed,
          speedCap: p.speedCap,
          needles: p.needles,
          kills: p.kills,
        })),
        balloons: state.balloons.map((b) => ({
          id: b.id,
          col: b.col,
          row: b.row,
          timer: Math.round(b.timer * 100) / 100,
          maxTimer: b.maxTimer,
          ownerId: b.ownerId,
        })),
        streams: state.streams.map((s) => ({
          id: s.id,
          tiles: s.tiles,
          timer: Math.round(s.timer * 100) / 100,
          maxTimer: s.maxTimer,
        })),
        items: state.items.map((it) => ({
          id: it.id,
          type: it.type,
          col: it.col,
          row: it.row,
        })),
      };
    }

    return {
      state,
      step,
      setPlayerInput,
      drainEvents,
      getSnapshot,
      placeBalloon,
      useNeedle,
    };
  }

  return {
    createSimulation,
    tileCenter,
    toTile,
  };
});
