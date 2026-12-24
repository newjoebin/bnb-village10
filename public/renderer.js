(function (root) {
  'use strict';

  const C = root.BNBConstants;
  const { COLS, ROWS, TILE_SIZE, TILE, ITEM, CHARACTER_MAP, VILLAGE10_FLOOR } = C;

  const BOARD_W = COLS * TILE_SIZE;
  const BOARD_H = ROWS * TILE_SIZE;

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  class VillageRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.particles = [];
      this.shake = 0;
      this.floorCanvas = document.createElement('canvas');
      this.floorCanvas.width = BOARD_W;
      this.floorCanvas.height = BOARD_H;
      this.prerenderFloor();
      this.resize();
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = BOARD_W * dpr;
      this.canvas.height = BOARD_H * dpr;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    prerenderFloor() {
      const fctx = this.floorCanvas.getContext('2d');
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const x = c * TILE_SIZE;
          const y = r * TILE_SIZE;
          const type = VILLAGE10_FLOOR[r][c];

          if (type === 2) {
            // Cobblestone village plaza/road
            fctx.fillStyle = (r + c) % 2 === 0 ? '#e7e2d3' : '#ded8c6';
            fctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
            fctx.strokeStyle = 'rgba(130, 120, 100, 0.22)';
            fctx.lineWidth = 1;
            fctx.strokeRect(x + 1, y + 1, TILE_SIZE - 2, TILE_SIZE - 2);
            // subtle stone seam
            fctx.fillStyle = 'rgba(255,255,255,0.22)';
            fctx.fillRect(x + 4, y + 4, TILE_SIZE * 0.42, 6);
            fctx.fillRect(x + TILE_SIZE * 0.52, y + TILE_SIZE * 0.55, TILE_SIZE * 0.36, 6);
          } else {
            // Lush sunny Village 10 grass checkerboard
            fctx.fillStyle = type === 0 ? '#86cf5b' : '#7ac450';
            fctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
            // tiny grass tufts
            fctx.fillStyle = type === 0 ? '#77c04c' : '#6cb643';
            if ((r * 7 + c * 13) % 3 === 0) {
              fctx.fillRect(x + 10, y + 14, 3, 6);
              fctx.fillRect(x + 14, y + 12, 3, 8);
              fctx.fillRect(x + 34, y + 32, 3, 6);
            }
          }
        }
      }

      // Soft road borders where grass meets cobblestone
      fctx.strokeStyle = 'rgba(92, 134, 62, 0.32)';
      fctx.lineWidth = 2;
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (VILLAGE10_FLOOR[r][c] !== 2) continue;
          const x = c * TILE_SIZE;
          const y = r * TILE_SIZE;
          if (r > 0 && VILLAGE10_FLOOR[r - 1][c] !== 2) {
            fctx.beginPath(); fctx.moveTo(x, y + 1); fctx.lineTo(x + TILE_SIZE, y + 1); fctx.stroke();
          }
          if (r < ROWS - 1 && VILLAGE10_FLOOR[r + 1][c] !== 2) {
            fctx.beginPath(); fctx.moveTo(x, y + TILE_SIZE - 1); fctx.lineTo(x + TILE_SIZE, y + TILE_SIZE - 1); fctx.stroke();
          }
          if (c > 0 && VILLAGE10_FLOOR[r][c - 1] !== 2) {
            fctx.beginPath(); fctx.moveTo(x + 1, y); fctx.lineTo(x + 1, y + TILE_SIZE); fctx.stroke();
          }
          if (c < COLS - 1 && VILLAGE10_FLOOR[r][c + 1] !== 2) {
            fctx.beginPath(); fctx.moveTo(x + TILE_SIZE - 1, y); fctx.lineTo(x + TILE_SIZE - 1, y + TILE_SIZE); fctx.stroke();
          }
        }
      }
    }

    spawnBurst(x, y, color, count = 12, speed = 150) {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const spd = speed * (0.4 + Math.random() * 0.8);
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd - 20,
          life: 0.35 + Math.random() * 0.35,
          maxLife: 0.7,
          size: 3 + Math.random() * 5,
          color,
        });
      }
    }

    triggerEvents(events) {
      if (!events) return;
      for (const ev of events) {
        if (ev.type === 'explode') {
          this.shake = Math.min(10, this.shake + 4.5);
          for (const b of ev.destroyedBlocks || []) {
            const cx = b.col * TILE_SIZE + TILE_SIZE / 2;
            const cy = b.row * TILE_SIZE + TILE_SIZE / 2;
            const color = b.tile === TILE.BUSH ? '#4ade80' : b.tile === TILE.BOX ? '#d97706' : '#fb923c';
            this.spawnBurst(cx, cy, color, 8, 120);
          }
          this.spawnBurst(ev.col * TILE_SIZE + TILE_SIZE / 2, ev.row * TILE_SIZE + TILE_SIZE / 2, '#60a5fa', 10, 140);
        } else if (ev.type === 'pop') {
          this.shake = Math.min(12, this.shake + 7);
          this.spawnBurst(ev.x, ev.y, '#38bdf8', 18, 190);
          this.spawnBurst(ev.x, ev.y, '#ffffff', 10, 130);
        } else if (ev.type === 'needle') {
          this.spawnBurst(ev.x, ev.y, '#facc15', 14, 140);
        } else if (ev.type === 'pickup') {
          this.spawnBurst(ev.x, ev.y, '#fef08a', 8, 95);
        }
      }
    }

    drawHouse(ctx, x, y, roofColor, roofDark, doorColor) {
      // shadow
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      roundRect(ctx, x + 5, y + TILE_SIZE - 10, TILE_SIZE - 8, 10, 5);
      ctx.fill();

      // cottage wall
      ctx.fillStyle = '#fef6e4';
      roundRect(ctx, x + 4, y + 18, TILE_SIZE - 8, TILE_SIZE - 22, 4);
      ctx.fill();
      ctx.strokeStyle = '#d4b483';
      ctx.lineWidth = 2;
      ctx.stroke();

      // door & window
      ctx.fillStyle = doorColor;
      roundRect(ctx, x + 19, y + 30, 14, 18, 4);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(x + 9, y + 29, 7, 7);
      ctx.fillRect(x + 36, y + 29, 7, 7);
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 9, y + 29, 7, 7);
      ctx.strokeRect(x + 36, y + 29, 7, 7);

      // pitched roof (slightly taller than tile for 2.5D depth)
      ctx.fillStyle = roofColor;
      ctx.beginPath();
      ctx.moveTo(x + 1, y + 22);
      ctx.lineTo(x + TILE_SIZE / 2, y - 5);
      ctx.lineTo(x + TILE_SIZE - 1, y + 22);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = roofDark;
      ctx.lineWidth = 2.5;
      ctx.lineJoin = 'round';
      ctx.stroke();

      // roof shine
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x + 10, y + 15);
      ctx.lineTo(x + TILE_SIZE / 2, y + 1);
      ctx.stroke();

      // chimney
      ctx.fillStyle = '#c2410c';
      ctx.fillRect(x + TILE_SIZE - 16, y - 3, 7, 11);
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + TILE_SIZE - 16, y - 3, 7, 11);
    }

    drawTree(ctx, x, y) {
      // shadow
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath();
      ctx.ellipse(x + TILE_SIZE / 2, y + TILE_SIZE - 6, 18, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // trunk
      ctx.fillStyle = '#8b5a2b';
      roundRect(ctx, x + 20, y + 28, 12, 18, 3);
      ctx.fill();
      ctx.strokeStyle = '#5c3a1a';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // foliage layers
      const drawPuff = (cx, cy, r, fill) => {
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      };
      drawPuff(x + 26, y + 16, 20, '#16a34a');
      drawPuff(x + 15, y + 22, 12, '#15803d');
      drawPuff(x + 37, y + 22, 12, '#15803d');
      drawPuff(x + 26, y + 13, 16, '#22c55e');
      drawPuff(x + 20, y + 9, 9, '#4ade80');
      // tiny apples
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.arc(x + 16, y + 19, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + 34, y + 14, 3, 0, Math.PI * 2); ctx.fill();
    }

    drawBlock(ctx, x, y, topColor, frontColor, borderColor) {
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      roundRect(ctx, x + 4, y + TILE_SIZE - 7, TILE_SIZE - 6, 7, 3);
      ctx.fill();

      // front face (3D thickness)
      ctx.fillStyle = frontColor;
      roundRect(ctx, x + 3, y + 6, TILE_SIZE - 6, TILE_SIZE - 9, 6);
      ctx.fill();
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 2;
      ctx.stroke();

      // top cap
      ctx.fillStyle = topColor;
      roundRect(ctx, x + 3, y + 2, TILE_SIZE - 6, TILE_SIZE - 16, 6);
      ctx.fill();
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // glossy highlight
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      roundRect(ctx, x + 8, y + 6, TILE_SIZE - 16, 8, 4);
      ctx.fill();
    }

    drawBox(ctx, x, y) {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      roundRect(ctx, x + 4, y + TILE_SIZE - 6, TILE_SIZE - 6, 6, 3);
      ctx.fill();

      // wooden crate body
      ctx.fillStyle = '#b45309';
      roundRect(ctx, x + 3, y + 3, TILE_SIZE - 6, TILE_SIZE - 6, 5);
      ctx.fill();
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // inner wood panel
      ctx.fillStyle = '#d97706';
      ctx.fillRect(x + 9, y + 9, TILE_SIZE - 18, TILE_SIZE - 18);
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 9, y + 9, TILE_SIZE - 18, TILE_SIZE - 18);

      // diagonal brace
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x + 11, y + TILE_SIZE - 11);
      ctx.lineTo(x + TILE_SIZE - 11, y + 11);
      ctx.stroke();
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // corner nails
      ctx.fillStyle = '#451a03';
      const nails = [[8, 8], [TILE_SIZE - 8, 8], [8, TILE_SIZE - 8], [TILE_SIZE - 8, TILE_SIZE - 8]];
      for (const [nx, ny] of nails) {
        ctx.beginPath(); ctx.arc(x + nx, y + ny, 1.8, 0, Math.PI * 2); ctx.fill();
      }
    }

    drawBush(ctx, x, y, alpha = 1) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.beginPath();
      ctx.ellipse(x + TILE_SIZE / 2, y + TILE_SIZE - 7, 21, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      const puff = (cx, cy, r, col) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      };
      puff(x + 16, y + 29, 13, '#15803d');
      puff(x + 36, y + 29, 13, '#15803d');
      puff(x + 26, y + 22, 16, '#16a34a');
      puff(x + 20, y + 20, 10, '#4ade80');
      puff(x + 34, y + 24, 9, '#22c55e');

      // cute flower dots
      ctx.fillStyle = '#fef08a';
      ctx.beginPath(); ctx.arc(x + 18, y + 25, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fbcfe8';
      ctx.beginPath(); ctx.arc(x + 32, y + 19, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    drawItem(ctx, item, now) {
      const cx = item.col * TILE_SIZE + TILE_SIZE / 2;
      const cy = item.row * TILE_SIZE + TILE_SIZE / 2 + Math.sin(now * 5 + item.id) * 3;

      // shadow
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.beginPath();
      ctx.ellipse(cx, item.row * TILE_SIZE + TILE_SIZE - 8, 12, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // glowing badge
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.beginPath();
      ctx.arc(cx, cy, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(15,23,42,0.18)';
      ctx.lineWidth = 2;
      ctx.stroke();

      if (item.type === ITEM.BUBBLE) {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath(); ctx.arc(cx, cy, 10, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#0284c7'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(cx - 3.5, cy - 3.5, 3, 0, Math.PI * 2); ctx.fill();
      } else if (item.type === ITEM.POTION || item.type === ITEM.SUPER_POTION) {
        const isSuper = item.type === ITEM.SUPER_POTION;
        // flask
        ctx.fillStyle = isSuper ? '#ef4444' : '#22c55e';
        ctx.beginPath(); ctx.arc(cx, cy + 3, 8.5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = isSuper ? '#991b1b' : '#166534'; ctx.lineWidth = 1.8; ctx.stroke();
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(cx - 3.5, cy - 10, 7, 7);
        ctx.fillStyle = isSuper ? '#facc15' : '#92400e';
        ctx.fillRect(cx - 4.5, cy - 12, 9, 3);
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.beginPath(); ctx.arc(cx - 3, cy + 1, 2.5, 0, Math.PI * 2); ctx.fill();
      } else if (item.type === ITEM.SKATE) {
        ctx.fillStyle = '#f97316';
        roundRect(ctx, cx - 10, cy - 3, 20, 9, 4);
        ctx.fill();
        roundRect(ctx, cx - 10, cy - 9, 9, 10, 3);
        ctx.fill();
        ctx.strokeStyle = '#9a3412'; ctx.lineWidth = 1.8; ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx - 9, cy + 5, 18, 3);
      } else if (item.type === ITEM.NEEDLE) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(-Math.PI / 4);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(7, 0); ctx.stroke();
        ctx.fillStyle = '#eab308';
        ctx.beginPath(); ctx.arc(-9, 0, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#854d0e'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.restore();
      }
    }

    drawBalloon(ctx, b, now) {
      const cx = b.col * TILE_SIZE + TILE_SIZE / 2;
      const cy = b.row * TILE_SIZE + TILE_SIZE / 2 + 2;
      const urgency = 1 - Math.max(0, b.timer / b.maxTimer);
      const pulseFreq = 6 + urgency * 14;
      const scaleX = 1 + Math.sin(now * pulseFreq) * (0.06 + urgency * 0.06);
      const scaleY = 1 - Math.sin(now * pulseFreq) * (0.05 + urgency * 0.05);

      ctx.save();
      ctx.translate(cx, cy);

      // shadow
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(0, 16, 15, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.scale(scaleX, scaleY);

      const grad = ctx.createRadialGradient(-6, -7, 3, 0, 0, 20);
      if (urgency > 0.72 && Math.sin(now * 28) > 0) {
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.45, '#7dd3fc');
        grad.addColorStop(1, '#0369a1');
      } else {
        grad.addColorStop(0, '#e0f2fe');
        grad.addColorStop(0.35, '#38bdf8');
        grad.addColorStop(1, '#0284c7');
      }

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 18.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0369a1';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // specular highlight
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.ellipse(-7, -7, 5.5, 3.2, -0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-2, -12, 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    drawStream(ctx, stream) {
      const alpha = Math.min(1, stream.timer / (stream.maxTimer * 0.45));
      ctx.save();
      ctx.globalAlpha = alpha;

      for (const t of stream.tiles) {
        const x = t.col * TILE_SIZE;
        const y = t.row * TILE_SIZE;
        const cx = x + TILE_SIZE / 2;
        const cy = y + TILE_SIZE / 2;

        ctx.fillStyle = '#0ea5e9';
        if (t.kind === 'center') {
          ctx.beginPath(); ctx.arc(cx, cy, TILE_SIZE * 0.52, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#bae6fd';
          ctx.beginPath(); ctx.arc(cx, cy, TILE_SIZE * 0.3, 0, Math.PI * 2); ctx.fill();
        } else if (t.kind === 'h') {
          ctx.fillRect(x, y + 6, TILE_SIZE, TILE_SIZE - 12);
          ctx.fillStyle = '#7dd3fc';
          ctx.fillRect(x, y + 14, TILE_SIZE, TILE_SIZE - 28);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(x, y + 22, TILE_SIZE, 6);
        } else if (t.kind === 'v') {
          ctx.fillRect(x + 6, y, TILE_SIZE - 12, TILE_SIZE);
          ctx.fillStyle = '#7dd3fc';
          ctx.fillRect(x + 14, y, TILE_SIZE - 28, TILE_SIZE);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(x + 22, y, 6, TILE_SIZE);
        } else {
          // tips
          ctx.fillRect(x + (t.kind === 'right' ? 0 : 8), y + (t.kind === 'down' ? 0 : 8),
            t.kind === 'left' || t.kind === 'right' ? TILE_SIZE - 8 : TILE_SIZE - 16,
            t.kind === 'up' || t.kind === 'down' ? TILE_SIZE - 8 : TILE_SIZE - 16);
          ctx.beginPath(); ctx.arc(cx, cy, TILE_SIZE * 0.38, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#e0f2fe';
          ctx.beginPath(); ctx.arc(cx, cy, TILE_SIZE * 0.2, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();
    }

    drawCharacterSprite(ctx, charId, x, y, options = {}) {
      const ch = CHARACTER_MAP[charId] || CHARACTER_MAP.bazzi;
      const {
        dir = 'down',
        moving = false,
        walkPhase = 0,
        trapped = false,
        trapTimer = 0,
        isYou = false,
        scale = 1,
      } = options;

      const bob = moving ? Math.abs(Math.sin(walkPhase)) * 4 : Math.sin(performance.now() * 0.004) * 1.2;
      const footSwing = moving ? Math.sin(walkPhase) * 4 : 0;

      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);

      // Ground shadow
      if (!trapped) {
        ctx.fillStyle = isYou ? 'rgba(250, 204, 21, 0.55)' : 'rgba(0,0,0,0.22)';
        ctx.beginPath();
        ctx.ellipse(0, 17, isYou ? 17 : 14, 6, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      const bodyY = trapped ? -4 + Math.sin(performance.now() * 0.008) * 3 : -bob;
      ctx.save();
      ctx.translate(0, bodyY);

      // Feet
      ctx.fillStyle = ch.accent;
      ctx.beginPath();
      ctx.ellipse(-6, 14 + footSwing * 0.5, 5.5, 4, 0, 0, Math.PI * 2);
      ctx.ellipse(6, 14 - footSwing * 0.5, 5.5, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Torso
      ctx.fillStyle = ch.primary;
      roundRect(ctx, -11, 2, 22, 13, 6);
      ctx.fill();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Head
      ctx.fillStyle = ch.skin;
      ctx.beginPath();
      ctx.arc(0, -6, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Character-specific cute hat / hair
      if (charId === 'bazzi') {
        // Red classic cap with white stripe
        ctx.fillStyle = ch.primary;
        ctx.beginPath();
        ctx.arc(0, -10, 14.5, Math.PI, 0, false);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 1.8; ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(0, -16, 4.5, 0, Math.PI * 2); ctx.fill();
        // brim
        ctx.fillStyle = '#b91c1c';
        ctx.beginPath(); ctx.ellipse(dir === 'left' ? -6 : dir === 'right' ? 6 : 0, -10, 11, 3.5, 0, 0, Math.PI * 2); ctx.fill();
      } else if (charId === 'dao') {
        // Blue round sleep-cap helmet
        ctx.fillStyle = ch.primary;
        ctx.beginPath();
        ctx.arc(0, -10, 15, Math.PI * 0.92, Math.PI * 0.08, false);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 1.8; ctx.stroke();
        ctx.fillStyle = '#93c5fd';
        ctx.beginPath(); ctx.ellipse(0, -13, 12, 4, 0, 0, Math.PI * 2); ctx.fill();
      } else if (charId === 'marid') {
        // Pink pigtails & ribbon
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath(); ctx.arc(-14, -10, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(14, -10, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = ch.primary;
        ctx.beginPath(); ctx.arc(0, -10, 14.5, Math.PI * 0.98, Math.PI * 0.02, false); ctx.closePath(); ctx.fill(); ctx.stroke();
        // bow
        ctx.fillStyle = '#fdf2f8';
        ctx.beginPath(); ctx.arc(0, -21, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else {
        // Cappi: sunny yellow hat + green sprout leaf
        ctx.fillStyle = ch.primary;
        ctx.beginPath(); ctx.arc(0, -10, 14.5, Math.PI, 0, false); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.ellipse(-4, -25, 6, 3.2, -0.5, 0, Math.PI * 2);
        ctx.ellipse(5, -24, 5.5, 3, 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#14532d'; ctx.lineWidth = 1.2; ctx.stroke();
      }

      // Eyes (hidden when facing up)
      if (dir !== 'up') {
        const ox = dir === 'left' ? -3.5 : dir === 'right' ? 3.5 : 0;
        if (trapped) {
          // worried >< eyes
          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-7 + ox, -5); ctx.lineTo(-3 + ox, -3); ctx.lineTo(-7 + ox, -1);
          ctx.moveTo(7 + ox, -5); ctx.lineTo(3 + ox, -3); ctx.lineTo(7 + ox, -1);
          ctx.stroke();
          // O mouth
          ctx.fillStyle = '#ef4444';
          ctx.beginPath(); ctx.arc(ox, 1, 2.8, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.fillStyle = '#1e293b';
          ctx.beginPath();
          ctx.ellipse(-5 + ox, -4, 2.3, 3.1, 0, 0, Math.PI * 2);
          ctx.ellipse(5 + ox, -4, 2.3, 3.1, 0, 0, Math.PI * 2);
          ctx.fill();
          // eye glint
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(-5.7 + ox, -5.2, 1, 0, Math.PI * 2);
          ctx.arc(4.3 + ox, -5.2, 1, 0, Math.PI * 2);
          ctx.fill();
          // blush
          ctx.fillStyle = 'rgba(244, 114, 182, 0.45)';
          ctx.beginPath();
          ctx.ellipse(-9 + ox, -1, 3, 1.8, 0, 0, Math.PI * 2);
          ctx.ellipse(9 + ox, -1, 3, 1.8, 0, 0, Math.PI * 2);
          ctx.fill();
          // smile
          ctx.strokeStyle = '#7c2d12';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(ox, -0.5, 3, 0.15, Math.PI - 0.15);
          ctx.stroke();
        }
      }

      // Trapped Giant Bubble Overlay
      if (trapped) {
        const warn = trapTimer < 1.8 && Math.sin(performance.now() * 0.025) > 0;
        const bGrad = ctx.createRadialGradient(-9, -14, 4, 0, -2, 27);
        bGrad.addColorStop(0, 'rgba(255,255,255,0.68)');
        bGrad.addColorStop(0.6, warn ? 'rgba(248,113,113,0.45)' : 'rgba(56,189,248,0.45)');
        bGrad.addColorStop(1, warn ? 'rgba(220,38,38,0.72)' : 'rgba(2,132,199,0.7)');
        ctx.fillStyle = bGrad;
        ctx.beginPath();
        ctx.arc(0, -2, 25.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = warn ? '#ef4444' : '#0284c7';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath();
        ctx.ellipse(-9, -13, 6.5, 3.5, -0.6, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
      ctx.restore();
    }

    render(snapshot, myId, dt = 0.016) {
      const ctx = this.ctx;
      const now = performance.now() / 1000;

      // update particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 260 * dt;
        p.life -= dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }

      // screen shake decay
      this.shake = Math.max(0, this.shake - dt * 28);
      const sx = this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0;
      const sy = this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0;

      ctx.save();
      ctx.clearRect(0, 0, BOARD_W, BOARD_H);
      ctx.translate(sx, sy);

      // 1. Pre-rendered Village 10 floor
      ctx.drawImage(this.floorCanvas, 0, 0);

      if (!snapshot) {
        ctx.restore();
        return;
      }

      // 2. Ground items
      for (const item of snapshot.items) {
        this.drawItem(ctx, item, now);
      }

      // 3. Balloons
      for (const b of snapshot.balloons) {
        this.drawBalloon(ctx, b, now);
      }

      // 4. Water streams
      for (const s of snapshot.streams) {
        this.drawStream(ctx, s);
      }

      // 5. Depth-sorted draw list (obstacles + players + bushes)
      const drawables = [];
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const tile = snapshot.grid[r][c];
          if (tile === TILE.EMPTY) continue;
          drawables.push({
            ySort: (r + 1) * TILE_SIZE,
            kind: 'tile',
            r,
            c,
            tile,
          });
        }
      }

      for (const p of snapshot.players) {
        if (!p.alive) continue;
        drawables.push({
          ySort: p.y + (p.inBush ? -10 : 12),
          kind: 'player',
          p,
        });
      }

      drawables.sort((a, b) => a.ySort - b.ySort);

      for (const d of drawables) {
        if (d.kind === 'tile') {
          const x = d.c * TILE_SIZE;
          const y = d.r * TILE_SIZE;
          if (d.tile === TILE.HOUSE_RED) this.drawHouse(ctx, x, y, '#ef4444', '#991b1b', '#b45309');
          else if (d.tile === TILE.HOUSE_YELLOW) this.drawHouse(ctx, x, y, '#f59e0b', '#b45309', '#0284c7');
          else if (d.tile === TILE.HOUSE_BLUE) this.drawHouse(ctx, x, y, '#3b82f6', '#1e40af', '#dc2626');
          else if (d.tile === TILE.TREE) this.drawTree(ctx, x, y);
          else if (d.tile === TILE.BLOCK_ORANGE) this.drawBlock(ctx, x, y, '#fb923c', '#ea580c', '#9a3412');
          else if (d.tile === TILE.BLOCK_RED) this.drawBlock(ctx, x, y, '#f87171', '#dc2626', '#7f1d1d');
          else if (d.tile === TILE.BOX) this.drawBox(ctx, x, y);
          else if (d.tile === TILE.BUSH) this.drawBush(ctx, x, y, 0.92);
        } else {
          const p = d.p;
          const isYou = p.id === myId;
          // If player is inside a bush, enemies see them subtly hidden; owner still sees clearly
          if (p.inBush && !isYou) ctx.save(), (ctx.globalAlpha = 0.25);
          this.drawCharacterSprite(ctx, p.charId, p.x, p.y, {
            dir: p.dir,
            moving: p.moving,
            walkPhase: p.walkPhase,
            trapped: p.trapped,
            trapTimer: p.trapTimer,
            isYou,
          });
          if (p.inBush && !isYou) ctx.restore();

          // Name tag above head (hide enemy tag in bush)
          if (!p.inBush || isYou) {
            const ch = CHARACTER_MAP[p.charId] || CHARACTER_MAP.bazzi;
            ctx.font = 'bold 11px "Noto Sans TC", sans-serif';
            const label = isYou ? `★ ${p.name}` : p.name;
            const tw = ctx.measureText(label).width;
            const tagX = Math.max(tw / 2 + 8, Math.min(BOARD_W - tw / 2 - 8, p.x));
            ctx.fillStyle = isYou ? 'rgba(15,23,42,0.78)' : 'rgba(15,23,42,0.58)';
            roundRect(ctx, tagX - tw / 2 - 6, p.y - 44, tw + 12, 16, 8);
            ctx.fill();
            ctx.fillStyle = isYou ? '#fde047' : '#ffffff';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(label, tagX, p.y - 36);
            // tiny pointer dot
            ctx.fillStyle = ch.tagColor;
            ctx.beginPath(); ctx.arc(p.x, p.y - 26, 2.5, 0, Math.PI * 2); ctx.fill();
          }
        }
      }

      // 6. Particles
      for (const pt of this.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 7. Countdown overlay
      if (snapshot.phase === 'countdown' && snapshot.countdown > 0) {
        const num = Math.ceil(snapshot.countdown);
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
        ctx.fillRect(0, 0, BOARD_W, BOARD_H);
        ctx.font = '900 96px "Noto Sans TC", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeStyle = '#0c4a6e';
        ctx.lineWidth = 10;
        ctx.strokeText(String(num), BOARD_W / 2, BOARD_H / 2);
        ctx.fillStyle = '#fde047';
        ctx.fillText(String(num), BOARD_W / 2, BOARD_H / 2);
        ctx.restore();
      }

      ctx.restore();
    }
  }

  root.VillageRenderer = VillageRenderer;
})(window);
