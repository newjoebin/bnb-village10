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

          if (type === 2 || type === 3) {
            // Classic Village 10 gray asphalt street
            fctx.fillStyle = (r + c) % 2 === 0 ? '#9ca3af' : '#94a3b8';
            fctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
            // subtle asphalt speckles
            fctx.fillStyle = 'rgba(255,255,255,0.08)';
            fctx.fillRect(x + 6, y + 10, 4, 2);
            fctx.fillRect(x + 28, y + 26, 5, 2);
            fctx.fillStyle = 'rgba(30,41,59,0.08)';
            fctx.fillRect(x + 18, y + 40, 4, 2);
            fctx.fillRect(x + 38, y + 12, 3, 2);

            if (type === 3) {
              // Crisp white zebra crosswalk stripes
              fctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
              if (r === 4 || r === 8) {
                fctx.fillRect(x + 9, y + 6, TILE_SIZE - 18, 9);
                fctx.fillRect(x + 9, y + 22, TILE_SIZE - 18, 9);
                fctx.fillRect(x + 9, y + 38, TILE_SIZE - 18, 8);
              } else {
                fctx.fillRect(x + 6, y + 9, 9, TILE_SIZE - 18);
                fctx.fillRect(x + 22, y + 9, 9, TILE_SIZE - 18);
                fctx.fillRect(x + 38, y + 9, 8, TILE_SIZE - 18);
              }
            }
          } else if (type === 4) {
            // Light gray stone sidewalk curb bordering the road
            fctx.fillStyle = (r + c) % 2 === 0 ? '#e5e7eb' : '#d8dee6';
            fctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
            fctx.strokeStyle = 'rgba(100, 116, 139, 0.28)';
            fctx.lineWidth = 1.5;
            fctx.strokeRect(x + 1, y + 1, TILE_SIZE - 2, TILE_SIZE - 2);
            fctx.fillStyle = 'rgba(255,255,255,0.45)';
            fctx.fillRect(x + 3, y + 3, TILE_SIZE - 6, 4);
          } else {
            // Classic bright sunny Village 10 emerald lawn
            fctx.fillStyle = type === 0 ? '#82c91e' : '#74b816';
            fctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
            // tiny grass blades & occasional daisies
            fctx.fillStyle = type === 0 ? '#6ca814' : '#5e9610';
            if ((r * 7 + c * 11) % 3 === 0) {
              fctx.fillRect(x + 10, y + 15, 3, 6);
              fctx.fillRect(x + 14, y + 12, 2.5, 9);
              fctx.fillRect(x + 35, y + 34, 3, 6);
            }
            if ((r * 5 + c * 13) % 7 === 0) {
              fctx.fillStyle = '#fff9db';
              fctx.beginPath(); fctx.arc(x + 38, y + 16, 2.6, 0, Math.PI * 2); fctx.fill();
              fctx.fillStyle = '#facc15';
              fctx.beginPath(); fctx.arc(x + 38, y + 16, 1.1, 0, Math.PI * 2); fctx.fill();
            }
          }
        }
      }

      // Dashed white lane divider down middle of horizontal and vertical roads
      fctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      for (let c = 0; c < COLS; c++) {
        if (c >= 5 && c <= 9) continue;
        fctx.fillRect(c * TILE_SIZE + 10, 6 * TILE_SIZE + TILE_SIZE / 2 - 2.5, 32, 5);
      }
      for (let r = 0; r < ROWS; r++) {
        if (r >= 4 && r <= 8) continue;
        fctx.fillRect(7 * TILE_SIZE + TILE_SIZE / 2 - 2.5, r * TILE_SIZE + 10, 5, 32);
      }

      // Center square diamond marker in middle intersection
      const midX = 7 * TILE_SIZE + TILE_SIZE / 2;
      const midY = 6 * TILE_SIZE + TILE_SIZE / 2;
      fctx.strokeStyle = 'rgba(255,255,255,0.5)';
      fctx.lineWidth = 3;
      fctx.beginPath();
      fctx.arc(midX, midY, 18, 0, Math.PI * 2);
      fctx.stroke();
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
          this.spawnBurst(ev.x, ev.y, '#fef08a', 10, 110);
        }
      }
    }

    drawHouse(ctx, x, y, roofColor, roofMid, roofDark, doorColor) {
      // grounded drop shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
      roundRect(ctx, x + 4, y + TILE_SIZE - 9, TILE_SIZE - 6, 10, 5);
      ctx.fill();

      // white stucco cottage walls
      ctx.fillStyle = '#fffaf0';
      roundRect(ctx, x + 4, y + 18, TILE_SIZE - 8, TILE_SIZE - 22, 4);
      ctx.fill();
      ctx.strokeStyle = '#9ca3af';
      ctx.lineWidth = 2;
      ctx.stroke();

      // baseboard shadow
      ctx.fillStyle = '#e5e7eb';
      ctx.fillRect(x + 5, y + TILE_SIZE - 9, TILE_SIZE - 10, 4);

      // arched wooden door + brass knob
      ctx.fillStyle = doorColor;
      roundRect(ctx, x + 19, y + 29, 14, 18, 5);
      ctx.fill();
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.arc(x + 29.5, y + 38.5, 1.8, 0, Math.PI * 2); ctx.fill();

      // glowing mullioned windows
      for (const wx of [8, 36]) {
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(x + wx, y + 28, 8, 8);
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(x + wx, y + 28, 8, 8);
        ctx.beginPath();
        ctx.moveTo(x + wx + 4, y + 28); ctx.lineTo(x + wx + 4, y + 36);
        ctx.moveTo(x + wx, y + 32); ctx.lineTo(x + wx + 8, y + 32);
        ctx.stroke();
      }

      // chimney
      ctx.fillStyle = '#9a3412';
      ctx.fillRect(x + TILE_SIZE - 17, y - 5, 8, 14);
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + TILE_SIZE - 17, y - 5, 8, 14);
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(x + TILE_SIZE - 18.5, y - 6, 11, 3.5);

      // 2.5D pitched tiled roof
      ctx.fillStyle = roofColor;
      ctx.beginPath();
      ctx.moveTo(x - 1, y + 23);
      ctx.lineTo(x + 8, y + 1);
      ctx.lineTo(x + TILE_SIZE - 8, y + 1);
      ctx.lineTo(x + TILE_SIZE + 1, y + 23);
      ctx.closePath();
      ctx.fill();

      // roof shingle horizontal bands
      ctx.fillStyle = roofMid;
      ctx.fillRect(x + 5, y + 8, TILE_SIZE - 10, 4.5);
      ctx.fillRect(x + 2, y + 15, TILE_SIZE - 4, 4.5);

      // roof dark outline
      ctx.strokeStyle = roofDark;
      ctx.lineWidth = 2.4;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(x - 1, y + 23);
      ctx.lineTo(x + 8, y + 1);
      ctx.lineTo(x + TILE_SIZE - 8, y + 1);
      ctx.lineTo(x + TILE_SIZE + 1, y + 23);
      ctx.closePath();
      ctx.stroke();

      // glossy roof ridge highlight
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x + 10, y + 4);
      ctx.lineTo(x + TILE_SIZE - 10, y + 4);
      ctx.stroke();
    }

    drawTree(ctx, x, y) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.beginPath();
      ctx.ellipse(x + TILE_SIZE / 2, y + TILE_SIZE - 6, 19, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // bark trunk
      ctx.fillStyle = '#8b5a2b';
      roundRect(ctx, x + 20, y + 27, 12, 19, 3);
      ctx.fill();
      ctx.strokeStyle = '#4a2c11';
      ctx.lineWidth = 2;
      ctx.stroke();

      // layered classic rounded green canopy
      const puff = (cx, cy, r, fill, stroke) => {
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        if (stroke) {
          ctx.strokeStyle = stroke;
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      };
      puff(x + 26, y + 15, 20.5, '#15803d', '#14532d');
      puff(x + 14, y + 22, 12.5, '#15803d', '#14532d');
      puff(x + 38, y + 22, 12.5, '#15803d', '#14532d');
      // inner bright crown
      puff(x + 26, y + 14, 17, '#22c55e');
      puff(x + 16, y + 20, 9.5, '#22c55e');
      puff(x + 36, y + 20, 9.5, '#22c55e');
      puff(x + 21, y + 9, 9.5, '#4ade80');
      puff(x + 20, y + 7, 4.5, '#86efac');

      // tiny bright red apples
      for (const [ax, ay] of [[15, 19], [35, 14], [27, 24]]) {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.arc(x + ax, y + ay, 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fca5a5';
        ctx.beginPath(); ctx.arc(x + ax - 1, y + ay - 1, 1.1, 0, Math.PI * 2); ctx.fill();
      }
    }

    drawBlock(ctx, x, y, topColor, frontColor, mortarColor, borderColor) {
      // grounded shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      roundRect(ctx, x + 4, y + TILE_SIZE - 6, TILE_SIZE - 6, 7, 3);
      ctx.fill();

      // front brick wall face (lower 3D bevel)
      ctx.fillStyle = frontColor;
      roundRect(ctx, x + 2, y + 4, TILE_SIZE - 4, TILE_SIZE - 7, 5);
      ctx.fill();

      // top raised bevel face
      ctx.fillStyle = topColor;
      roundRect(ctx, x + 2, y + 1, TILE_SIZE - 4, TILE_SIZE - 16, 5);
      ctx.fill();

      // crisp classic brick mortar pattern on top & front
      ctx.strokeStyle = mortarColor;
      ctx.lineWidth = 2;
      // top row divider
      ctx.beginPath();
      ctx.moveTo(x + 4, y + 14); ctx.lineTo(x + TILE_SIZE - 4, y + 14);
      ctx.moveTo(x + 4, y + 26); ctx.lineTo(x + TILE_SIZE - 4, y + 26);
      // vertical joints
      ctx.moveTo(x + 26, y + 2); ctx.lineTo(x + 26, y + 14);
      ctx.moveTo(x + 15, y + 14); ctx.lineTo(x + 15, y + 26);
      ctx.moveTo(x + 37, y + 14); ctx.lineTo(x + 37, y + 26);
      ctx.moveTo(x + 26, y + 26); ctx.lineTo(x + 26, y + 37);
      // front edge divider
      ctx.moveTo(x + 2, y + 37); ctx.lineTo(x + TILE_SIZE - 2, y + 37);
      ctx.stroke();

      // glossy bevel highlights on top bricks
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(x + 6, y + 4, 17, 4);
      ctx.fillRect(x + 29, y + 4, 17, 4);
      ctx.fillRect(x + 18, y + 17, 16, 3.5);

      // crisp dark border outline
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 2.2;
      roundRect(ctx, x + 2, y + 1, TILE_SIZE - 4, TILE_SIZE - 4, 5);
      ctx.stroke();
    }

    drawBox(ctx, x, y) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
      roundRect(ctx, x + 4, y + TILE_SIZE - 6, TILE_SIZE - 6, 7, 3);
      ctx.fill();

      // crate outer frame
      ctx.fillStyle = '#b45309';
      roundRect(ctx, x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4, 5);
      ctx.fill();

      // inner lighter wood planks
      ctx.fillStyle = '#eab308';
      ctx.fillRect(x + 8, y + 8, TILE_SIZE - 16, TILE_SIZE - 16);
      ctx.fillStyle = '#ca8a04';
      ctx.fillRect(x + 8, y + 18, TILE_SIZE - 16, 2);
      ctx.fillRect(x + 8, y + 28, TILE_SIZE - 16, 2);
      ctx.fillRect(x + 8, y + 38, TILE_SIZE - 16, 2);

      // diagonal brace beam
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(x + 10, y + TILE_SIZE - 10);
      ctx.lineTo(x + TILE_SIZE - 10, y + 10);
      ctx.stroke();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x + 10, y + TILE_SIZE - 10);
      ctx.lineTo(x + TILE_SIZE - 10, y + 10);
      ctx.stroke();

      // crisp frame outlines
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 2.2;
      roundRect(ctx, x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4, 5);
      ctx.stroke();
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 8, y + 8, TILE_SIZE - 16, TILE_SIZE - 16);

      // corner metal rivets
      ctx.fillStyle = '#fef3c7';
      for (const [nx, ny] of [[6, 6], [TILE_SIZE - 6, 6], [6, TILE_SIZE - 6], [TILE_SIZE - 6, TILE_SIZE - 6]]) {
        ctx.beginPath(); ctx.arc(x + nx, y + ny, 2, 0, Math.PI * 2); ctx.fill();
      }
    }

    drawBush(ctx, x, y, alpha = 1) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
      ctx.beginPath();
      ctx.ellipse(x + TILE_SIZE / 2, y + TILE_SIZE - 7, 22, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();

      const puff = (cx, cy, r, col, stroke) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        if (stroke) {
          ctx.strokeStyle = stroke;
          ctx.lineWidth = 1.8;
          ctx.stroke();
        }
      };
      puff(x + 15, y + 29, 13, '#15803d', '#14532d');
      puff(x + 37, y + 29, 13, '#15803d', '#14532d');
      puff(x + 26, y + 22, 16.5, '#16a34a', '#14532d');
      puff(x + 20, y + 19, 10, '#4ade80');
      puff(x + 33, y + 24, 9, '#22c55e');

      // tiny blossoms
      ctx.fillStyle = '#fef08a';
      ctx.beginPath(); ctx.arc(x + 18, y + 26, 2.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f9a8d4';
      ctx.beginPath(); ctx.arc(x + 33, y + 19, 2.8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    drawItem(ctx, item, now) {
      const cx = item.col * TILE_SIZE + TILE_SIZE / 2;
      const bob = Math.sin(now * 5.2 + item.id) * 3.5;
      const cy = item.row * TILE_SIZE + TILE_SIZE / 2 + bob;

      // floating ground shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
      ctx.beginPath();
      ctx.ellipse(cx, item.row * TILE_SIZE + TILE_SIZE - 8, 13 - bob * 0.3, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // soft glowing aura ring
      const auraColor =
        item.type === ITEM.BUBBLE ? 'rgba(56, 189, 248, 0.38)' :
        item.type === ITEM.POTION ? 'rgba(14, 165, 233, 0.35)' :
        item.type === ITEM.SUPER_POTION ? 'rgba(239, 68, 68, 0.45)' :
        item.type === ITEM.SKATE ? 'rgba(249, 115, 22, 0.35)' :
        'rgba(250, 204, 21, 0.42)';
      ctx.fillStyle = auraColor;
      ctx.beginPath();
      ctx.arc(cx, cy, 19 + Math.sin(now * 6 + item.id) * 1.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(cx, cy);

      if (item.type === ITEM.BUBBLE) {
        // Classic BnB glossy blue water balloon with tied knot on top
        ctx.fillStyle = '#0284c7';
        ctx.beginPath();
        ctx.moveTo(-4, -13); ctx.lineTo(4, -13); ctx.lineTo(2, -9); ctx.lineTo(-2, -9); ctx.closePath();
        ctx.fill();
        const grad = ctx.createRadialGradient(-4, -4, 2, 0, 1, 13);
        grad.addColorStop(0, '#e0f2fe');
        grad.addColorStop(0.4, '#38bdf8');
        grad.addColorStop(1, '#0369a1');
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(0, 1, 12.5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#0c4a6e'; ctx.lineWidth = 2; ctx.stroke();
        // crescent shine
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.beginPath(); ctx.ellipse(-4.5, -3.5, 4, 2.2, -0.7, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(-1, -7.5, 1.5, 0, Math.PI * 2); ctx.fill();
      } else if (item.type === ITEM.POTION || item.type === ITEM.SUPER_POTION) {
        // Classic BnB blue/red glass water range potion flask
        const isSuper = item.type === ITEM.SUPER_POTION;
        // glass neck
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(-4, -13, 8, 9);
        ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 1.8; ctx.strokeRect(-4, -13, 8, 9);
        // cork stopper
        ctx.fillStyle = isSuper ? '#facc15' : '#b45309';
        roundRect(ctx, -5, -16, 10, 4.5, 2);
        ctx.fill();
        ctx.strokeStyle = '#451a03'; ctx.lineWidth = 1.4; ctx.stroke();
        // glass bulb
        const pGrad = ctx.createRadialGradient(-4, 0, 2, 0, 4, 12);
        if (isSuper) {
          pGrad.addColorStop(0, '#fecaca');
          pGrad.addColorStop(0.4, '#ef4444');
          pGrad.addColorStop(1, '#991b1b');
        } else {
          pGrad.addColorStop(0, '#bae6fd');
          pGrad.addColorStop(0.45, '#0ea5e9');
          pGrad.addColorStop(1, '#0369a1');
        }
        ctx.fillStyle = pGrad;
        ctx.beginPath(); ctx.arc(0, 4, 11.5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2; ctx.stroke();
        // glass shine
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath(); ctx.ellipse(-4.5, 1, 3, 5, 0.35, 0, Math.PI * 2); ctx.fill();
        if (isSuper) {
          // glowing "M" badge on super potion
          ctx.fillStyle = '#fef08a';
          ctx.font = '900 10px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('MAX', 0, 5);
        }
      } else if (item.type === ITEM.SKATE) {
        // Classic BnB red-and-white roller skate with two wheels!
        // wheels
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(-6, 10.5, 3.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(7, 10.5, 3.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // sole plate
        ctx.fillStyle = '#334155';
        roundRect(ctx, -12, 4.5, 25, 4, 2);
        ctx.fill();
        // white boot body
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(-11, 5);
        ctx.lineTo(-11, -11);
        ctx.lineTo(-1, -11);
        ctx.lineTo(1, -2);
        ctx.lineTo(11, -1);
        ctx.quadraticCurveTo(14, 1, 13, 5);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2; ctx.stroke();
        // iconic red racing stripe
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(-10, -10, 8, 5);
        ctx.fillRect(-9, 1, 20, 3);
        // laces
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-1, -7); ctx.lineTo(2, -7);
        ctx.moveTo(0, -4); ctx.lineTo(3, -4);
        ctx.stroke();
      } else if (item.type === ITEM.NEEDLE) {
        // Classic BnB shiny golden-ring needle tilted diagonally
        ctx.rotate(-Math.PI / 4);
        // metallic silver shaft tapering to a sharp point
        ctx.fillStyle = '#cbd5e1';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-9, -2.5);
        ctx.lineTo(14, 0);
        ctx.lineTo(-9, 2.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // golden eye handle
        ctx.fillStyle = '#facc15';
        ctx.beginPath(); ctx.arc(-10, 0, 5.5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#78350f';
        ctx.beginPath(); ctx.arc(-10, 0, 2, 0, Math.PI * 2); ctx.fill();
        // sharp glint sparkle
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(12, -2, 2, 0, Math.PI * 2); ctx.fill();
      }

      ctx.restore();
    }

    drawBalloon(ctx, b, now) {
      const cx = b.col * TILE_SIZE + TILE_SIZE / 2;
      const cy = b.row * TILE_SIZE + TILE_SIZE / 2 + 2;
      const urgency = 1 - Math.max(0, b.timer / b.maxTimer);
      const pulseFreq = 6 + urgency * 14;
      const scaleX = 1 + Math.sin(now * pulseFreq) * (0.065 + urgency * 0.065);
      const scaleY = 1 - Math.sin(now * pulseFreq) * (0.055 + urgency * 0.055);

      ctx.save();
      ctx.translate(cx, cy);

      ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
      ctx.beginPath();
      ctx.ellipse(0, 16, 15, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.scale(scaleX, scaleY);

      // little balloon knot on top
      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.moveTo(-4, -19); ctx.lineTo(4, -19); ctx.lineTo(2.5, -14); ctx.lineTo(-2.5, -14); ctx.closePath();
      ctx.fill();

      const grad = ctx.createRadialGradient(-6, -7, 3, 0, 0, 20);
      if (urgency > 0.72 && Math.sin(now * 28) > 0) {
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.42, '#7dd3fc');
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
      ctx.strokeStyle = '#0c4a6e';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.beginPath();
      ctx.ellipse(-7, -7, 5.5, 3.2, -0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-2, -12, 2.1, 0, Math.PI * 2);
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
      const footSwing = moving ? Math.sin(walkPhase) * 4.5 : 0;

      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);

      if (!trapped) {
        ctx.fillStyle = isYou ? 'rgba(250, 204, 21, 0.65)' : 'rgba(15, 23, 42, 0.24)';
        ctx.beginPath();
        ctx.ellipse(0, 17, isYou ? 17.5 : 14, 6, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      const bodyY = trapped ? -4 + Math.sin(performance.now() * 0.008) * 3 : -bob;
      ctx.save();
      ctx.translate(0, bodyY);

      // Cute chunky BnB shoes
      const shoeColor =
        charId === 'bazzi' ? '#2563eb' :
        charId === 'dao' ? '#1d4ed8' :
        charId === 'marid' ? '#db2777' : '#16a34a';
      ctx.fillStyle = shoeColor;
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(-6.2, 14 + footSwing * 0.5, 5.8, 4.2, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(6.2, 14 - footSwing * 0.5, 5.8, 4.2, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();

      // Torso (iconic outfits)
      ctx.fillStyle =
        charId === 'bazzi' ? '#ffffff' :
        charId === 'dao' ? '#2563eb' :
        charId === 'marid' ? '#ec4899' : '#facc15';
      roundRect(ctx, -11, 2, 22, 13, 6);
      ctx.fill();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Outfit details
      if (charId === 'bazzi') {
        // Red stripes on Bazzi's white shirt
        ctx.fillStyle = '#e53935';
        ctx.fillRect(-10, 4, 20, 4);
      } else if (charId === 'dao') {
        // White collar/button detail
        ctx.fillStyle = '#dbeafe';
        ctx.fillRect(-4, 3, 8, 5);
      } else if (charId === 'marid') {
        // Cute white heart/collar
        ctx.fillStyle = '#fce7f3';
        ctx.beginPath(); ctx.arc(0, 5, 3.5, 0, Math.PI * 2); ctx.fill();
      } else {
        // Green stripes on Cappi's tunic
        ctx.fillStyle = '#16a34a';
        ctx.fillRect(-10, 7, 20, 3.5);
      }

      // Little hands
      ctx.fillStyle = ch.skin;
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(-12, 7 - footSwing * 0.35, 3.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(12, 7 + footSwing * 0.35, 3.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      // Big round chibi BnB head
      ctx.fillStyle = ch.skin;
      ctx.beginPath();
      ctx.arc(0, -6.5, 14.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Character-specific iconic headgear!
      if (charId === 'bazzi') {
        // Classic Bazzi: Smooth rounded red helmet/hood with BOLD vertical white stripe (NO cap brim!)
        ctx.fillStyle = '#e53935';
        ctx.beginPath();
        ctx.arc(0, -8.5, 15.2, Math.PI * 0.98, Math.PI * 0.02, false);
        ctx.quadraticCurveTo(10, -14, 0, -14);
        ctx.quadraticCurveTo(-10, -14, -15.1, -8);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2; ctx.stroke();
        // Iconic white center stripe
        ctx.fillStyle = '#ffffff';
        roundRect(ctx, -3.5, -23.5, 7, 11.5, 3);
        ctx.fill();
        ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 1.2; ctx.stroke();
      } else if (charId === 'dao') {
        // Classic Dao: Iconic deep-blue rounded beanie hood with fluffy white trim!
        ctx.fillStyle = '#2563eb';
        ctx.beginPath();
        ctx.arc(0, -9, 15.4, Math.PI * 0.95, Math.PI * 0.05, false);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2; ctx.stroke();
        // White rounded forehead puff trim
        ctx.fillStyle = '#f8fafc';
        roundRect(ctx, -14, -13.5, 28, 6.2, 3);
        ctx.fill();
        ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 1.6; ctx.stroke();
      } else if (charId === 'marid') {
        // Classic Marid: Sky-blue twin pigtail puffs + pink hood + top ribbon!
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.9;
        ctx.beginPath(); ctx.arc(-15, -9, 6.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(15, -9, 6.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // hair ties
        ctx.fillStyle = '#ec4899';
        ctx.beginPath(); ctx.arc(-11, -11, 3, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(11, -11, 3, 0, Math.PI * 2); ctx.fill();
        // pink rounded hood
        ctx.fillStyle = '#ec4899';
        ctx.beginPath();
        ctx.arc(0, -9, 15.2, Math.PI * 0.97, Math.PI * 0.03, false);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2; ctx.stroke();
        // cute top bow
        ctx.fillStyle = '#fce7f3';
        ctx.beginPath();
        ctx.ellipse(-4.5, -23, 5, 3.2, -0.3, 0, Math.PI * 2);
        ctx.ellipse(4.5, -23, 5, 3.2, 0.3, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#db2777';
        ctx.beginPath(); ctx.arc(0, -23, 2.5, 0, Math.PI * 2); ctx.fill();
      } else {
        // Classic Cappi: Yellow-gold rounded cap + tall green scallion leaf tuft!
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(0, -9, 15.2, Math.PI * 0.98, Math.PI * 0.02, false);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2; ctx.stroke();
        // white onion/band accent
        ctx.fillStyle = '#fef3c7';
        roundRect(ctx, -12, -13, 24, 4.5, 2);
        ctx.fill();
        // iconic bright green double leaf / scallion sprout
        ctx.fillStyle = '#22c55e';
        ctx.strokeStyle = '#14532d';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(-4.5, -26, 6.5, 3.6, -0.55, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(5, -25.5, 6, 3.3, 0.5, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
      }

      // Expressive face (hidden when facing up)
      if (dir !== 'up') {
        const ox = dir === 'left' ? -3.5 : dir === 'right' ? 3.5 : 0;
        if (trapped) {
          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = 2.1;
          ctx.beginPath();
          ctx.moveTo(-7.5 + ox, -5.5); ctx.lineTo(-3 + ox, -3.5); ctx.lineTo(-7.5 + ox, -1.5);
          ctx.moveTo(7.5 + ox, -5.5); ctx.lineTo(3 + ox, -3.5); ctx.lineTo(7.5 + ox, -1.5);
          ctx.stroke();
          ctx.fillStyle = '#ef4444';
          ctx.beginPath(); ctx.arc(ox, 1.5, 3, 0, Math.PI * 2); ctx.fill();
        } else {
          if (charId === 'dao') {
            // Dao's signature calm/sleepy big cute half-lidded eyes
            ctx.fillStyle = '#1e293b';
            ctx.beginPath();
            ctx.arc(-5.2 + ox, -4, 2.8, 0, Math.PI * 2);
            ctx.arc(5.2 + ox, -4, 2.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = ch.skin;
            ctx.fillRect(-9 + ox, -7.2, 18, 2.8);
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(-5.8 + ox, -3.8, 1, 0, Math.PI * 2);
            ctx.arc(4.6 + ox, -3.8, 1, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = '#1e293b';
            ctx.beginPath();
            ctx.ellipse(-5.2 + ox, -4, 2.5, 3.4, 0, 0, Math.PI * 2);
            ctx.ellipse(5.2 + ox, -4, 2.5, 3.4, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(-5.9 + ox, -5.4, 1.15, 0, Math.PI * 2);
            ctx.arc(4.5 + ox, -5.4, 1.15, 0, Math.PI * 2);
            ctx.fill();
          }
          // rosy cheeks
          ctx.fillStyle = 'rgba(244, 114, 182, 0.5)';
          ctx.beginPath();
          ctx.ellipse(-9.2 + ox, -0.5, 3.1, 1.9, 0, 0, Math.PI * 2);
          ctx.ellipse(9.2 + ox, -0.5, 3.1, 1.9, 0, 0, Math.PI * 2);
          ctx.fill();
          // cheerful smile
          ctx.strokeStyle = '#7c2d12';
          ctx.lineWidth = 1.7;
          ctx.beginPath();
          ctx.arc(ox, -0.5, 3.2, 0.15, Math.PI - 0.15);
          ctx.stroke();
        }
      }

      // Giant translucent bubble when trapped
      if (trapped) {
        const warn = trapTimer < 1.8 && Math.sin(performance.now() * 0.025) > 0;
        const bGrad = ctx.createRadialGradient(-9, -14, 4, 0, -2, 27);
        bGrad.addColorStop(0, 'rgba(255,255,255,0.72)');
        bGrad.addColorStop(0.6, warn ? 'rgba(248,113,113,0.48)' : 'rgba(56,189,248,0.46)');
        bGrad.addColorStop(1, warn ? 'rgba(220,38,38,0.74)' : 'rgba(2,132,199,0.72)');
        ctx.fillStyle = bGrad;
        ctx.beginPath();
        ctx.arc(0, -2, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = warn ? '#ef4444' : '#0284c7';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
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

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 260 * dt;
        p.life -= dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }

      this.shake = Math.max(0, this.shake - dt * 28);
      const sx = this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0;
      const sy = this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0;

      ctx.save();
      ctx.clearRect(0, 0, BOARD_W, BOARD_H);
      ctx.translate(sx, sy);

      // 1. Pre-rendered classic Village 10 floor
      ctx.drawImage(this.floorCanvas, 0, 0);

      if (!snapshot) {
        ctx.restore();
        return;
      }

      // 2. Classic BnB power-up items
      for (const item of snapshot.items) {
        this.drawItem(ctx, item, now);
      }

      // 3. Water balloons
      for (const b of snapshot.balloons) {
        this.drawBalloon(ctx, b, now);
      }

      // 4. Water streams
      for (const s of snapshot.streams) {
        this.drawStream(ctx, s);
      }

      // 5. Depth-sorted obstacles & players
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
          if (d.tile === TILE.HOUSE_RED) this.drawHouse(ctx, x, y, '#ef4444', '#dc2626', '#7f1d1d', '#92400e');
          else if (d.tile === TILE.HOUSE_YELLOW) this.drawHouse(ctx, x, y, '#facc15', '#eab308', '#854d0e', '#0369a1');
          else if (d.tile === TILE.HOUSE_BLUE) this.drawHouse(ctx, x, y, '#3b82f6', '#2563eb', '#1e3a8a', '#b91c1c');
          else if (d.tile === TILE.TREE) this.drawTree(ctx, x, y);
          else if (d.tile === TILE.BLOCK_ORANGE) this.drawBlock(ctx, x, y, '#fb923c', '#c2410c', '#9a3412', '#7c2d12');
          else if (d.tile === TILE.BLOCK_RED) this.drawBlock(ctx, x, y, '#f87171', '#b91c1c', '#7f1d1d', '#450a0a');
          else if (d.tile === TILE.BOX) this.drawBox(ctx, x, y);
          else if (d.tile === TILE.BUSH) this.drawBush(ctx, x, y, 0.94);
        } else {
          const p = d.p;
          const isYou = p.id === myId;
          if (p.inBush && !isYou) ctx.save(), (ctx.globalAlpha = 0.22);
          this.drawCharacterSprite(ctx, p.charId, p.x, p.y, {
            dir: p.dir,
            moving: p.moving,
            walkPhase: p.walkPhase,
            trapped: p.trapped,
            trapTimer: p.trapTimer,
            isYou,
          });
          if (p.inBush && !isYou) ctx.restore();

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
            ctx.fillStyle = ch.tagColor;
            ctx.beginPath(); ctx.arc(tagX, p.y - 26, 2.5, 0, Math.PI * 2); ctx.fill();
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
