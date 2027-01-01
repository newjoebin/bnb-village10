(function (root) {
  'use strict';

  const C = root.BNBConstants;
  const { COLS, ROWS, TILE_SIZE, TILE, ITEM, CHARACTER_MAP, VILLAGE10_FLOOR } = C;

  const BOARD_W = COLS * TILE_SIZE;
  const BOARD_H = ROWS * TILE_SIZE;
  const OUTLINE_CHAR = '#2b1d14';

  function roundRect(ctx, x, y, w, h, r) {
    let tl, tr, br, bl;
    if (Array.isArray(r)) {
      [tl, tr, br, bl] = r;
    } else {
      tl = tr = br = bl = r;
    }
    ctx.beginPath();
    ctx.moveTo(x + tl, y);
    ctx.lineTo(x + w - tr, y);
    if (tr > 0) ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
    else ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h - br);
    if (br > 0) ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
    else ctx.lineTo(x + w, y + h);
    ctx.lineTo(x + bl, y + h);
    if (bl > 0) ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
    else ctx.lineTo(x, y + h);
    ctx.lineTo(x, y + tl);
    if (tl > 0) ctx.quadraticCurveTo(x, y, x + tl, y);
    else ctx.lineTo(x, y);
    ctx.closePath();
  }

  function drawClover(ctx, cx, cy) {
    ctx.fillStyle = '#FFFBEB';
    for (const [dx, dy] of [[0, -2.1], [2.1, 0], [0, 2.1], [-2.1, 0]]) {
      ctx.beginPath();
      ctx.arc(cx + dx, cy + dy, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(cx, cy, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawGrassTuft(ctx, x, y, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 2.5, y - 5);
    ctx.moveTo(x, y);
    ctx.lineTo(x + 0.5, y - 6);
    ctx.moveTo(x, y);
    ctx.lineTo(x + 3.2, y - 4.5);
    ctx.stroke();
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
      const isRoad = (rr, cc) => {
        if (rr < 0 || rr >= ROWS || cc < 0 || cc >= COLS) return false;
        const t = VILLAGE10_FLOOR[rr][cc];
        return t === 2 || t === 3;
      };

      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const x = c * TILE_SIZE;
          const y = r * TILE_SIZE;
          const type = VILLAGE10_FLOOR[r][c];

          if (type === 2 || type === 3) {
            // Smooth cool-gray asphalt road
            fctx.fillStyle = type === 3 ? '#8E97A2' : (r + c) % 2 === 0 ? '#949DA8' : '#8C95A0';
            fctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);

            // Sparse micro-speckles
            fctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
            fctx.fillRect(x + 8, y + 11, 3, 2);
            fctx.fillRect(x + 34, y + 29, 4, 2);
            fctx.fillStyle = 'rgba(15, 23, 42, 0.07)';
            fctx.fillRect(x + 19, y + 39, 4, 2);
            fctx.fillRect(x + 40, y + 14, 3, 2);

            if (type === 3) {
              // Crisp rounded white zebra crosswalk bars with 1px drop shadow
              const horizontal = r === 4 || r === 8;
              for (const offset of [7, 21.5, 36]) {
                if (horizontal) {
                  fctx.fillStyle = '#64748B';
                  roundRect(fctx, x + 9, y + offset + 1, 34, 9, 2);
                  fctx.fill();
                  fctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
                  roundRect(fctx, x + 9, y + offset, 34, 9, 2);
                  fctx.fill();
                } else {
                  fctx.fillStyle = '#64748B';
                  roundRect(fctx, x + offset, y + 10, 9, 34, 2);
                  fctx.fill();
                  fctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
                  roundRect(fctx, x + offset, y + 9, 9, 34, 2);
                  fctx.fill();
                }
              }
            }
          } else if (type === 4) {
            // Stone sidewalk slab with 2.5D curb lips bordering road tiles
            fctx.fillStyle = (r + c) % 2 === 0 ? '#E5E7EB' : '#DCE2EA';
            fctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);

            // Inner top-left highlight & mortar border
            fctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
            fctx.fillRect(x + 2, y + 2, TILE_SIZE - 4, 2);
            fctx.fillRect(x + 2, y + 2, 2, TILE_SIZE - 4);
            fctx.strokeStyle = '#CBD5E1';
            fctx.lineWidth = 1.5;
            fctx.strokeRect(x + 0.75, y + 0.75, TILE_SIZE - 1.5, TILE_SIZE - 1.5);

            // 4px darker 2.5D curb lip along edges bordering road
            fctx.fillStyle = '#94A3B8';
            if (isRoad(r + 1, c)) fctx.fillRect(x, y + TILE_SIZE - 4, TILE_SIZE, 4);
            if (isRoad(r - 1, c)) fctx.fillRect(x, y, TILE_SIZE, 4);
            if (isRoad(r, c + 1)) fctx.fillRect(x + TILE_SIZE - 4, y, 4, TILE_SIZE);
            if (isRoad(r, c - 1)) fctx.fillRect(x, y, 4, TILE_SIZE);
          } else {
            // Vibrant spring-green checkerboard grass
            const isLight = type === 0;
            fctx.fillStyle = isLight ? '#86D638' : '#74C628';
            fctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);

            // Inner top-left highlight & subtle bottom-right bevel
            fctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
            fctx.fillRect(x, y, TILE_SIZE, 1.5);
            fctx.fillRect(x, y, 1.5, TILE_SIZE);
            fctx.fillStyle = 'rgba(0, 0, 0, 0.06)';
            fctx.fillRect(x, y + TILE_SIZE - 1, TILE_SIZE, 1);
            fctx.fillRect(x + TILE_SIZE - 1, y, 1, TILE_SIZE);

            const tuftColor = isLight ? '#58A618' : '#4E9414';
            const hash = (r * 7 + c * 11) % 6;
            if (hash === 0 || hash === 2 || hash === 4) {
              drawGrassTuft(fctx, x + 13, y + 20, tuftColor);
              drawGrassTuft(fctx, x + 37, y + 39, tuftColor);
            }
            if ((r * 5 + c * 13) % 7 === 0) {
              drawClover(fctx, x + 38, y + 15);
            } else if ((r * 9 + c * 3) % 11 === 0) {
              drawClover(fctx, x + 16, y + 38);
            }
          }
        }
      }

      // Crisp white dashed lane dividers down middle of horizontal and vertical roads
      fctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      for (let c = 0; c < COLS; c++) {
        if (c >= 5 && c <= 9) continue;
        roundRect(fctx, c * TILE_SIZE + 11, 6 * TILE_SIZE + TILE_SIZE / 2 - 2.5, 30, 5, 2);
        fctx.fill();
      }
      for (let r = 0; r < ROWS; r++) {
        if (r >= 4 && r <= 8) continue;
        roundRect(fctx, 7 * TILE_SIZE + TILE_SIZE / 2 - 2.5, r * TILE_SIZE + 11, 5, 30, 2);
        fctx.fill();
      }

      // Center intersection subtle ring marker
      const midX = 7 * TILE_SIZE + TILE_SIZE / 2;
      const midY = 6 * TILE_SIZE + TILE_SIZE / 2;
      fctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      fctx.lineWidth = 3;
      fctx.beginPath();
      fctx.arc(midX, midY, 17, 0, Math.PI * 2);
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
            const color =
              b.tile === TILE.BUSH ? '#4ADE80' :
              b.tile === TILE.BOX ? '#D97706' :
              b.tile === TILE.BLOCK_RED ? '#F87171' : '#FB923C';
            this.spawnBurst(cx, cy, color, 8, 120);
          }
          this.spawnBurst(ev.col * TILE_SIZE + TILE_SIZE / 2, ev.row * TILE_SIZE + TILE_SIZE / 2, '#60A5FA', 10, 140);
        } else if (ev.type === 'pop') {
          this.shake = Math.min(12, this.shake + 7);
          this.spawnBurst(ev.x, ev.y, '#38BDF8', 18, 190);
          this.spawnBurst(ev.x, ev.y, '#FFFFFF', 10, 130);
        } else if (ev.type === 'needle') {
          this.spawnBurst(ev.x, ev.y, '#FACC15', 14, 140);
        } else if (ev.type === 'pickup') {
          this.spawnBurst(ev.x, ev.y, '#FEF08A', 10, 110);
        }
      }
    }

    drawHouse(ctx, x, y, roofMain, roofBand, roofRidge, roofOutline, doorColor) {
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      // Base shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
      roundRect(ctx, x + 3, y + 43, 46, 10, 5);
      ctx.fill();

      // Chimney (behind roof overhang)
      ctx.fillStyle = '#B45309';
      ctx.fillRect(x + 34, y - 18, 9, 14);
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(x + 34, y - 18, 9, 14);
      ctx.fillStyle = '#7C2D12';
      roundRect(ctx, x + 32.5, y - 20, 12, 4, 1.5);
      ctx.fill();
      ctx.stroke();

      // Cream stucco front wall
      ctx.fillStyle = '#FFF8E7';
      roundRect(ctx, x + 4, y + 16, 44, 32, 3);
      ctx.fill();
      ctx.fillStyle = '#E6DCC8';
      ctx.fillRect(x + 5, y + 43, 42, 4);
      ctx.strokeStyle = '#6B5B4B';
      ctx.lineWidth = 2;
      roundRect(ctx, x + 4, y + 16, 44, 32, 3);
      ctx.stroke();

      // Arched wooden door + brass knob
      ctx.fillStyle = doorColor;
      roundRect(ctx, x + 19, y + 27, 14, 21, [6, 6, 0, 0]);
      ctx.fill();
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(x + 29.5, y + 38, 1.8, 0, Math.PI * 2);
      ctx.fill();

      // Glowing windows with cross-mullions & flower sills
      for (const wx of [8, 36]) {
        ctx.fillStyle = '#FEF08A';
        ctx.fillRect(x + wx, y + 25, 8, 9);
        ctx.strokeStyle = '#78350F';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + wx, y + 25, 8, 9);
        ctx.beginPath();
        ctx.moveTo(x + wx + 4, y + 25);
        ctx.lineTo(x + wx + 4, y + 34);
        ctx.moveTo(x + wx, y + 29.5);
        ctx.lineTo(x + wx + 8, y + 29.5);
        ctx.stroke();

        // Flower sill
        ctx.fillStyle = '#22C55E';
        roundRect(ctx, x + wx - 1, y + 34, 10, 3, 1);
        ctx.fill();
        ctx.fillStyle = '#F472B6';
        ctx.beginPath();
        ctx.arc(x + wx + 2, y + 35, 1.3, 0, Math.PI * 2);
        ctx.arc(x + wx + 6, y + 35, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Overhanging 2.5D pitched roof
      ctx.beginPath();
      ctx.moveTo(x - 1, y + 19);
      ctx.lineTo(x + 7, y - 13);
      ctx.lineTo(x + 45, y - 13);
      ctx.lineTo(x + 53, y + 19);
      ctx.closePath();
      ctx.fillStyle = roofMain;
      ctx.fill();

      // Scalloped clay shingle bands clipped to roof
      ctx.save();
      ctx.clip();
      ctx.fillStyle = roofBand;
      for (const rowY of [-3, 8]) {
        for (let sx = x - 2; sx <= x + 52; sx += 9) {
          ctx.beginPath();
          ctx.arc(sx + 4.5, y + rowY, 5, 0, Math.PI, false);
          ctx.fill();
        }
      }
      // Roof ridge highlight
      ctx.strokeStyle = roofRidge;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + 8, y - 11);
      ctx.lineTo(x + 44, y - 11);
      ctx.stroke();
      ctx.restore();

      // Roof outline
      ctx.strokeStyle = roofOutline;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x - 1, y + 19);
      ctx.lineTo(x + 7, y - 13);
      ctx.lineTo(x + 45, y - 13);
      ctx.lineTo(x + 53, y + 19);
      ctx.closePath();
      ctx.stroke();

      ctx.restore();
    }

    drawTree(ctx, x, y) {
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      // Shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.beginPath();
      ctx.ellipse(x + 26, y + 46, 20, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Tapered split-shaded trunk
      ctx.beginPath();
      ctx.moveTo(x + 21, y + 22);
      ctx.lineTo(x + 31, y + 22);
      ctx.lineTo(x + 33, y + 46);
      ctx.lineTo(x + 19, y + 46);
      ctx.closePath();
      ctx.fillStyle = '#8B5A2B';
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(x + 26, y + 22);
      ctx.lineTo(x + 31, y + 22);
      ctx.lineTo(x + 33, y + 46);
      ctx.lineTo(x + 26, y + 46);
      ctx.closePath();
      ctx.fillStyle = '#6B421E';
      ctx.fill();

      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 21, y + 22);
      ctx.lineTo(x + 31, y + 22);
      ctx.lineTo(x + 33, y + 46);
      ctx.lineTo(x + 19, y + 46);
      ctx.closePath();
      ctx.stroke();

      // Layered leafy canopy overhanging upward
      const puff = (cx, cy, r, fill, stroke) => {
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        if (stroke) {
          ctx.strokeStyle = stroke;
          ctx.lineWidth = 2.2;
          ctx.stroke();
        }
      };

      puff(x + 13, y + 17, 13, '#15803D', '#14532D');
      puff(x + 39, y + 17, 13, '#15803D', '#14532D');
      puff(x + 26, y + 8, 21, '#15803D', '#14532D');

      // Inner mid-green puffs shifted -2px up
      puff(x + 14, y + 15, 10.5, '#22C55E');
      puff(x + 38, y + 15, 10.5, '#22C55E');
      puff(x + 26, y + 6, 17.5, '#22C55E');

      // Crown highlights
      puff(x + 21, y + 1, 11, '#4ADE80');
      puff(x + 19, y - 2, 5, '#86EFAC');

      // 3 glossy red apples
      for (const [ax, ay] of [[15, 13], [36, 9], [27, 20]]) {
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.arc(x + ax, y + ay, 3.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#7F1D1D';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(x + ax - 1, y + ay - 1, 1, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    drawBlock(ctx, x, y, variant) {
      const isOrange = variant === 'orange';
      const topColor = isOrange ? '#FB923C' : '#F87171';
      const frontColor = isOrange ? '#EA580C' : '#DC2626';
      const bevelHighlight = isOrange ? '#FED7AA' : '#FECACA';
      const mortar = isOrange ? '#C2410C' : '#B91C1C';
      const outline = isOrange ? '#7C2D12' : '#7F1D1D';

      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      // Ground shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      roundRect(ctx, x + 3, y + 45, 46, 7, 3);
      ctx.fill();

      // 2.5D front face (y+22..y+50)
      ctx.fillStyle = frontColor;
      roundRect(ctx, x + 2, y + 22, 48, 28, 5);
      ctx.fill();

      // 2.5D top face (y-6..y+28)
      ctx.fillStyle = topColor;
      roundRect(ctx, x + 2, y - 6, 48, 34, 5);
      ctx.fill();

      // Top-edge rim highlight
      ctx.fillStyle = bevelHighlight;
      roundRect(ctx, x + 5, y - 4, 42, 2.5, 1.5);
      ctx.fill();

      if (isOrange) {
        // 2x2 raised rounded-square studs on top face
        for (const [sx, sy] of [[6, -1], [28, -1], [6, 13], [28, 13]]) {
          ctx.fillStyle = mortar;
          roundRect(ctx, x + sx, y + sy + 1.5, 18, 11.5, 3);
          ctx.fill();
          ctx.fillStyle = topColor;
          roundRect(ctx, x + sx, y + sy, 18, 11, 3);
          ctx.fill();
          ctx.fillStyle = bevelHighlight;
          ctx.fillRect(x + sx + 2, y + sy + 1, 14, 2);
        }
        // Front face panel grooves
        ctx.strokeStyle = mortar;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 2, y + 28);
        ctx.lineTo(x + 50, y + 28);
        ctx.moveTo(x + 18, y + 28);
        ctx.lineTo(x + 18, y + 49);
        ctx.moveTo(x + 34, y + 28);
        ctx.lineTo(x + 34, y + 49);
        ctx.stroke();
      } else {
        // Staggered brick-and-mortar grid across top & front faces
        ctx.strokeStyle = mortar;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 2, y + 5);
        ctx.lineTo(x + 50, y + 5);
        ctx.moveTo(x + 2, y + 16);
        ctx.lineTo(x + 50, y + 16);
        ctx.moveTo(x + 2, y + 28);
        ctx.lineTo(x + 50, y + 28);
        ctx.moveTo(x + 2, y + 39);
        ctx.lineTo(x + 50, y + 39);
        // Staggered vertical mortar joints
        ctx.moveTo(x + 26, y - 5);
        ctx.lineTo(x + 26, y + 5);
        ctx.moveTo(x + 14, y + 5);
        ctx.lineTo(x + 14, y + 16);
        ctx.moveTo(x + 38, y + 5);
        ctx.lineTo(x + 38, y + 16);
        ctx.moveTo(x + 26, y + 16);
        ctx.lineTo(x + 26, y + 28);
        ctx.moveTo(x + 16, y + 28);
        ctx.lineTo(x + 16, y + 39);
        ctx.moveTo(x + 36, y + 28);
        ctx.lineTo(x + 36, y + 39);
        ctx.moveTo(x + 26, y + 39);
        ctx.lineTo(x + 26, y + 49);
        ctx.stroke();

        // Glossy top-left brick highlights
        ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.fillRect(x + 6, y - 2, 16, 3);
        ctx.fillRect(x + 29, y - 2, 16, 3);
        ctx.fillRect(x + 17, y + 8, 17, 3);
      }

      // Crisp outer outline
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.2;
      roundRect(ctx, x + 2, y - 6, 48, 56, 5);
      ctx.stroke();

      ctx.restore();
    }

    drawBox(ctx, x, y) {
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      // Shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
      roundRect(ctx, x + 3, y + 45, 46, 7, 3);
      ctx.fill();

      // 2.5D front face
      ctx.fillStyle = '#D97706';
      roundRect(ctx, x + 2, y + 24, 48, 26, 5);
      ctx.fill();

      // 2.5D top face
      ctx.fillStyle = '#FBBF24';
      roundRect(ctx, x + 2, y - 6, 48, 34, 5);
      ctx.fill();

      // Inner recessed top panel
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(x + 7, y - 1, 38, 24);
      ctx.fillStyle = '#92400E';
      ctx.fillRect(x + 7, y + 6, 38, 1.5);
      ctx.fillRect(x + 7, y + 15, 38, 1.5);

      // Thick diagonal cross-brace
      ctx.strokeStyle = '#B45309';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(x + 9, y + 21);
      ctx.lineTo(x + 43, y + 1);
      ctx.stroke();
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 9, y + 20);
      ctx.lineTo(x + 43, y);
      ctx.stroke();

      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 7, y - 1, 38, 24);

      // 4 corner rivets
      ctx.fillStyle = '#FEF3C7';
      for (const [rx, ry] of [[5, -3], [47, -3], [5, 25], [47, 25]]) {
        ctx.beginPath();
        ctx.arc(x + rx, y + ry, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }

      // Front face recessed plank strip
      ctx.fillStyle = '#B45309';
      ctx.fillRect(x + 7, y + 30, 38, 15);
      ctx.fillStyle = '#78350F';
      ctx.fillRect(x + 19, y + 30, 1.5, 15);
      ctx.fillRect(x + 33, y + 30, 1.5, 15);
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(x + 7, y + 30, 38, 15);

      // Outer outline
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 2.2;
      roundRect(ctx, x + 2, y - 6, 48, 56, 5);
      ctx.stroke();

      ctx.restore();
    }

    drawBush(ctx, x, y, alpha = 1) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
      ctx.beginPath();
      ctx.ellipse(x + 26, y + 45, 21, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      const puff = (cx, cy, r, col, stroke) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        if (stroke) {
          ctx.strokeStyle = stroke;
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      };

      puff(x + 14, y + 30, 13, '#15803D', '#14532D');
      puff(x + 38, y + 30, 13, '#15803D', '#14532D');
      puff(x + 26, y + 22, 17, '#16A34A', '#14532D');
      puff(x + 32, y + 27, 11, '#22C55E');
      puff(x + 21, y + 18, 10.5, '#4ADE80');

      // 3 small 4-petal blossoms
      for (const [bx, by, petal] of [[15, 26, '#FEF08A'], [35, 20, '#F472B6'], [26, 33, '#FEF08A']]) {
        ctx.fillStyle = petal;
        for (const [dx, dy] of [[0, -1.8], [1.8, 0], [0, 1.8], [-1.8, 0]]) {
          ctx.beginPath();
          ctx.arc(x + bx + dx, y + by + dy, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(x + bx, y + by, 1, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    drawItem(ctx, item, now) {
      const cx = item.col * TILE_SIZE + TILE_SIZE / 2;
      const bob = Math.sin(now * 5 + item.id) * 3.5;
      const cy = item.row * TILE_SIZE + TILE_SIZE / 2 + bob;

      // Ground shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
      ctx.beginPath();
      ctx.ellipse(cx, item.row * TILE_SIZE + TILE_SIZE - 8, 13 - bob * 0.3, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Soft radial aura ring
      const auraColor =
        item.type === ITEM.BUBBLE ? 'rgba(56, 189, 248, 0.35)' :
        item.type === ITEM.POTION ? 'rgba(14, 165, 233, 0.35)' :
        item.type === ITEM.SUPER_POTION ? 'rgba(239, 68, 68, 0.42)' :
        item.type === ITEM.SKATE ? 'rgba(239, 68, 68, 0.32)' :
        'rgba(250, 204, 21, 0.4)';
      ctx.fillStyle = auraColor;
      ctx.beginPath();
      ctx.arc(cx, cy, 19 + Math.sin(now * 6 + item.id) * 1.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      if (item.type === ITEM.BUBBLE) {
        // Pinched top knot
        ctx.fillStyle = '#0284C7';
        ctx.strokeStyle = '#0C4A6E';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-4, -14);
        ctx.lineTo(4, -14);
        ctx.lineTo(2, -10);
        ctx.lineTo(-2, -10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        const grad = ctx.createRadialGradient(-4, -4, 2, 0, 1, 13);
        grad.addColorStop(0, '#E0F2FE');
        grad.addColorStop(0.45, '#38BDF8');
        grad.addColorStop(1, '#0284C7');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 1, 12.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0C4A6E';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.beginPath();
        ctx.ellipse(-4.5, -3.5, 4, 2.2, -0.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(-1, -7.5, 1.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (item.type === ITEM.POTION || item.type === ITEM.SUPER_POTION) {
        const isSuper = item.type === ITEM.SUPER_POTION;
        // Clear glass neck
        ctx.fillStyle = '#E0F2FE';
        ctx.fillRect(-4, -13, 8, 9);
        ctx.strokeStyle = isSuper ? '#450A0A' : '#1E293B';
        ctx.lineWidth = 1.8;
        ctx.strokeRect(-4, -13, 8, 9);

        // Cork / Gold crown stopper
        ctx.fillStyle = isSuper ? '#FACC15' : '#B45309';
        roundRect(ctx, -5.5, -16.5, 11, 4.5, 2);
        ctx.fill();
        ctx.strokeStyle = isSuper ? '#78350F' : '#451A03';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Bulb
        const pGrad = ctx.createRadialGradient(-4, 0, 2, 0, 4, 12);
        if (isSuper) {
          pGrad.addColorStop(0, '#FECACA');
          pGrad.addColorStop(0.45, '#EF4444');
          pGrad.addColorStop(1, '#991B1B');
        } else {
          pGrad.addColorStop(0, '#BAE6FD');
          pGrad.addColorStop(0.45, '#0EA5E9');
          pGrad.addColorStop(1, '#0369A1');
        }
        ctx.fillStyle = pGrad;
        ctx.beginPath();
        ctx.arc(0, 4, 11.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isSuper ? '#450A0A' : '#1E293B';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Wavy meniscus line inside potion
        ctx.strokeStyle = isSuper ? '#FCA5A5' : '#7DD3FC';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-8, 1);
        ctx.quadraticCurveTo(-3, -1, 0, 1);
        ctx.quadraticCurveTo(4, 3, 8, 1);
        ctx.stroke();

        // Vertical glass shine
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.beginPath();
        ctx.ellipse(-5, 1.5, 2.6, 4.8, 0.3, 0, Math.PI * 2);
        ctx.fill();

        if (isSuper) {
          ctx.fillStyle = '#FACC15';
          ctx.font = '900 9px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('MAX', 0, 6);

          // Animated golden sparkle dots
          const sp = Math.sin(now * 8 + item.id) * 1.5;
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.arc(-11, -7 + sp, 1.8, 0, Math.PI * 2);
          ctx.arc(11, -4 - sp, 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (item.type === ITEM.SKATE) {
        // Two golden-yellow wheels
        ctx.fillStyle = '#FACC15';
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(-6, 10.5, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(7, 10.5, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Dark slate chassis
        ctx.fillStyle = '#334155';
        roundRect(ctx, -12, 4.5, 25, 4, 2);
        ctx.fill();
        ctx.stroke();

        // White boot body
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.moveTo(-11, 5);
        ctx.lineTo(-11, -11);
        ctx.lineTo(-1, -11);
        ctx.lineTo(1, -2);
        ctx.lineTo(11, -1);
        ctx.quadraticCurveTo(14, 1, 13, 5);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Red cuff & racing stripe
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(-10, -10, 8, 5);
        ctx.fillRect(-9, 1, 20, 3);

        // Red laces
        ctx.strokeStyle = '#DC2626';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-1, -7);
        ctx.lineTo(2, -7);
        ctx.moveTo(0, -4);
        ctx.lineTo(3, -4);
        ctx.stroke();
      } else if (item.type === ITEM.NEEDLE) {
        ctx.rotate(-Math.PI / 4);
        // Silver shaft
        const nGrad = ctx.createLinearGradient(-9, -3, -9, 3);
        nGrad.addColorStop(0, '#F8FAFC');
        nGrad.addColorStop(1, '#94A3B8');
        ctx.fillStyle = nGrad;
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-9, -2.5);
        ctx.lineTo(14, 0);
        ctx.lineTo(-9, 2.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Golden ring handle
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(-10, 0, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#92400E';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#78350F';
        ctx.beginPath();
        ctx.arc(-10, 0, 2, 0, Math.PI * 2);
        ctx.fill();

        // 4-point white star glint at tip
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.moveTo(13, -5);
        ctx.lineTo(14, -1.5);
        ctx.lineTo(17.5, -0.5);
        ctx.lineTo(14, 0.5);
        ctx.lineTo(13, 4);
        ctx.lineTo(12, 0.5);
        ctx.lineTo(8.5, -0.5);
        ctx.lineTo(12, -1.5);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    }

    drawBalloon(ctx, b, now) {
      const cx = b.col * TILE_SIZE + TILE_SIZE / 2;
      const cy = b.row * TILE_SIZE + TILE_SIZE / 2 + 2;
      const urgency = 1 - Math.max(0, b.timer / b.maxTimer);
      const freq = 6 + urgency * 15;
      const scaleX = 1 + Math.sin(now * freq) * (0.07 + urgency * 0.07);
      const scaleY = 1 - Math.sin(now * freq) * (0.06 + urgency * 0.06);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      // Ground shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
      ctx.beginPath();
      ctx.ellipse(0, 17, 16, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.scale(scaleX, scaleY);

      // Tied top knot (pinched neck + flared lip)
      ctx.fillStyle = '#38BDF8';
      ctx.strokeStyle = '#0C4A6E';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-5, -21);
      ctx.lineTo(5, -21);
      ctx.lineTo(2.5, -16);
      ctx.lineTo(-2.5, -16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0284C7';
      ctx.fillRect(-2.5, -17, 5, 3);

      // Plump pear-shaped water bomb body
      const flash = urgency > 0.72 && Math.sin(now * 28) > 0;
      const grad = ctx.createRadialGradient(-6, -7, 2.5, 0, 1, 20);
      if (flash) {
        grad.addColorStop(0, '#FFFFFF');
        grad.addColorStop(0.45, '#BAE6FD');
        grad.addColorStop(1, '#0369A1');
      } else {
        grad.addColorStop(0, '#FFFFFF');
        grad.addColorStop(0.18, '#E0F2FE');
        grad.addColorStop(0.5, '#38BDF8');
        grad.addColorStop(0.85, '#0284C7');
        grad.addColorStop(1, '#0369A1');
      }

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, -17.5);
      ctx.bezierCurveTo(13, -17.5, 19.5, -7, 19, 4);
      ctx.bezierCurveTo(18.5, 14, 10, 18.5, 0, 18.5);
      ctx.bezierCurveTo(-10, 18.5, -18.5, 14, -19, 4);
      ctx.bezierCurveTo(-19.5, -7, -13, -17.5, 0, -17.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#0C4A6E';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Upper-left crescent highlight + dot
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.beginPath();
      ctx.ellipse(-6.5, -7, 5.5, 3, -0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-1.5, -12, 2.1, 0, Math.PI * 2);
      ctx.fill();

      // Bottom-right translucent caustic arc
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(2, 3, 12.5, 0.25, 1.35);
      ctx.stroke();

      ctx.restore();
    }

    drawStream(ctx, stream, now) {
      const alpha = Math.min(1, stream.timer / (stream.maxTimer * 0.45));
      const coreW = 6 + Math.sin(now * 30) * 2;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      for (const t of stream.tiles) {
        const x = t.col * TILE_SIZE;
        const y = t.row * TILE_SIZE;
        const cx = x + TILE_SIZE / 2;
        const cy = y + TILE_SIZE / 2;

        if (t.kind === 'center') {
          // 8-point starburst splash
          ctx.fillStyle = '#0EA5E9';
          ctx.strokeStyle = '#0369A1';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          for (let i = 0; i < 16; i++) {
            const ang = (Math.PI * i) / 8;
            const rad = i % 2 === 0 ? 26 : 18;
            const px = cx + Math.cos(ang) * rad;
            const py = cy + Math.sin(ang) * rad;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#7DD3FC';
          ctx.beginPath();
          ctx.arc(cx, cy, 14, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(cx, cy, 7, 0, Math.PI * 2);
          ctx.fill();
        } else if (t.kind === 'h') {
          ctx.fillStyle = '#0EA5E9';
          ctx.fillRect(x, y + 8, TILE_SIZE, 36);
          ctx.strokeStyle = '#0369A1';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x, y + 8);
          ctx.lineTo(x + TILE_SIZE, y + 8);
          ctx.moveTo(x, y + 44);
          ctx.lineTo(x + TILE_SIZE, y + 44);
          ctx.stroke();

          ctx.fillStyle = '#38BDF8';
          ctx.fillRect(x, y + 15, TILE_SIZE, 22);
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(x, cy - coreW / 2, TILE_SIZE, coreW);
        } else if (t.kind === 'v') {
          ctx.fillStyle = '#0EA5E9';
          ctx.fillRect(x + 8, y, 36, TILE_SIZE);
          ctx.strokeStyle = '#0369A1';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x + 8, y);
          ctx.lineTo(x + 8, y + TILE_SIZE);
          ctx.moveTo(x + 44, y);
          ctx.lineTo(x + 44, y + TILE_SIZE);
          ctx.stroke();

          ctx.fillStyle = '#38BDF8';
          ctx.fillRect(x + 15, y, 22, TILE_SIZE);
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(cx - coreW / 2, y, coreW, TILE_SIZE);
        } else {
          // Flared bulbous end-cap + flying droplets
          ctx.save();
          ctx.translate(cx, cy);
          const rot =
            t.kind === 'right' ? 0 :
            t.kind === 'down' ? Math.PI / 2 :
            t.kind === 'left' ? Math.PI : -Math.PI / 2;
          ctx.rotate(rot);

          // Connecting arm from -26..0
          ctx.fillStyle = '#0EA5E9';
          ctx.beginPath();
          ctx.moveTo(-26, -18);
          ctx.lineTo(0, -20);
          ctx.arc(0, 0, 20, -Math.PI / 2, Math.PI / 2, false);
          ctx.lineTo(-26, 18);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#0369A1';
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.fillStyle = '#38BDF8';
          ctx.beginPath();
          ctx.moveTo(-26, -11);
          ctx.lineTo(0, -12);
          ctx.arc(0, 0, 12, -Math.PI / 2, Math.PI / 2, false);
          ctx.lineTo(-26, 11);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#E0F2FE';
          ctx.beginPath();
          ctx.arc(2, 0, 6.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillRect(-26, -coreW / 2, 26, coreW);

          // Flying water droplets
          ctx.fillStyle = '#38BDF8';
          ctx.strokeStyle = '#0369A1';
          ctx.lineWidth = 1.4;
          for (const [dx, dy, dr] of [[22, -7, 2.5], [24, 5, 2.3], [17, 13, 2]]) {
            ctx.beginPath();
            ctx.arc(dx, dy, dr, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          ctx.restore();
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

      const t = performance.now() / 1000;
      const bob = moving ? Math.abs(Math.sin(walkPhase)) * 3.5 : Math.sin(t * 4) * 1.0;
      const sx = moving ? 1 + Math.sin(walkPhase * 2) * 0.04 : 1;
      const sy = moving ? 1 - Math.sin(walkPhase * 2) * 0.04 : 1;
      const swing = moving ? Math.sin(walkPhase) * 4.5 : 0;
      const sideDir = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
      const isBack = dir === 'up';
      const faceOx = sideDir * 4;

      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      // Ground drop shadow or player golden ring
      if (!trapped) {
        ctx.fillStyle = isYou ? 'rgba(250, 204, 21, 0.65)' : 'rgba(20, 12, 8, 0.28)';
        ctx.beginPath();
        ctx.ellipse(0, 17, isYou ? 16.5 : 14, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      const bodyY = trapped ? -3 + Math.sin(t * 5) * 2.5 : -bob;
      ctx.save();
      ctx.translate(0, bodyY);
      if (!trapped) ctx.scale(sx, sy);

      // Feet / Shoes
      const shoeFill =
        charId === 'bazzi' ? '#FFFFFF' :
        charId === 'dao' ? '#1D4ED8' :
        charId === 'marid' ? '#DB2777' : '#15803D';
      const shoeAccent =
        charId === 'bazzi' ? '#EF4444' :
        charId === 'dao' ? '#FFFFFF' :
        charId === 'marid' ? '#FCE7F3' : '#FACC15';

      const kick = trapped ? Math.sin(t * 16) * 4.5 : 0;
      const leftFootX = sideDir !== 0 ? -3 + swing : -6;
      const rightFootX = sideDir !== 0 ? 3 - swing : 6;
      const leftFootY = 14.5 + (sideDir === 0 ? swing * 0.65 : 0) + kick;
      const rightFootY = 14.5 - (sideDir === 0 ? swing * 0.65 : 0) - kick;

      for (const [fx, fy] of [[leftFootX, leftFootY], [rightFootX, rightFootY]]) {
        ctx.fillStyle = shoeFill;
        ctx.beginPath();
        ctx.ellipse(fx, fy, 5.5, 3.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = shoeAccent;
        ctx.beginPath();
        ctx.ellipse(fx + sideDir * 1.5, fy - 0.5, 2.5, 1.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = OUTLINE_CHAR;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(fx, fy, 5.5, 3.8, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Bazzi's heart backpack when facing up (drawn behind torso? No, on back = in front of torso when facing up)
      // Torso (slightly chubbier for Cappi)
      const torsoW = charId === 'cappi' ? 23 : 21;
      const torsoX = -torsoW / 2;
      const torsoBase =
        charId === 'bazzi' ? '#E53935' :
        charId === 'dao' ? '#2563EB' :
        charId === 'marid' ? '#EC4899' : '#16A34A';
      const torsoShade =
        charId === 'bazzi' ? '#B71C1C' :
        charId === 'dao' ? '#1D4ED8' :
        charId === 'marid' ? '#BE185D' : '#15803D';

      ctx.fillStyle = torsoBase;
      roundRect(ctx, torsoX, 3, torsoW, 12, 5.5);
      ctx.fill();

      // Cel-shaded bottom-right shadow on torso
      ctx.save();
      roundRect(ctx, torsoX, 3, torsoW, 12, 5.5);
      ctx.clip();
      ctx.fillStyle = torsoShade;
      ctx.fillRect(torsoX, 11, torsoW, 5);

      if (charId === 'bazzi') {
        if (!isBack) {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(-1.5 + faceOx * 0.4, 3, 3, 8);
        }
      } else if (charId === 'dao') {
        // Waist belt & gold buckle
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(torsoX, 9.5, torsoW, 2.8);
        if (!isBack) {
          ctx.fillStyle = '#FACC15';
          roundRect(ctx, -3 + faceOx * 0.5, 9, 6, 3.8, 1);
          ctx.fill();
        }
      } else if (charId === 'marid') {
        // White Peter Pan collar
        if (!isBack) {
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.ellipse(-4 + faceOx * 0.4, 4.5, 4.5, 2.5, 0.2, 0, Math.PI * 2);
          ctx.ellipse(4 + faceOx * 0.4, 4.5, 4.5, 2.5, -0.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#38BDF8';
          ctx.beginPath();
          ctx.arc(faceOx * 0.4, 6, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Cappi green/gold tunic stripe
        ctx.fillStyle = '#FACC15';
        ctx.fillRect(torsoX, 8, torsoW, 3.2);
      }
      ctx.restore();

      ctx.strokeStyle = OUTLINE_CHAR;
      ctx.lineWidth = 2.2;
      roundRect(ctx, torsoX, 3, torsoW, 12, 5.5);
      ctx.stroke();

      // Bazzi's cute heart backpack on back when facing up
      if (charId === 'bazzi' && isBack) {
        ctx.fillStyle = '#FF8A80';
        ctx.strokeStyle = OUTLINE_CHAR;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, 12.5);
        ctx.bezierCurveTo(-6, 8.5, -6, 3.5, 0, 6);
        ctx.bezierCurveTo(6, 3.5, 6, 8.5, 0, 12.5);
        ctx.fill();
        ctx.stroke();
      }

      // Arms / Hands (flailing upward when trapped)
      const handFill = (charId === 'bazzi' || charId === 'dao') ? '#FFFFFF' : ch.skin;
      const flail = trapped ? Math.sin(t * 14) * 4 : 0;
      const leftHandY = trapped ? -2 + flail : 8 - swing * 0.5;
      const rightHandY = trapped ? -2 - flail : 8 + swing * 0.5;
      const handX = torsoW / 2 + 1.5;

      for (const [hx, hy] of [[-handX, leftHandY], [handX, rightHandY]]) {
        ctx.fillStyle = handFill;
        ctx.strokeStyle = OUTLINE_CHAR;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(hx, hy, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // === HEAD & ICONIC HEADGEAR ===
      if (charId === 'bazzi') {
        // Bazzi: Red bear-shaped hood with two rounded ears + cream face opening + sleepy eyes
        for (const [ex, ey] of [[-10.5 + sideDir * 2, -19.5], [10.5 + sideDir * 2, -19.5]]) {
          ctx.fillStyle = '#E53935';
          ctx.beginPath();
          ctx.arc(ex, ey, 4.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = OUTLINE_CHAR;
          ctx.lineWidth = 2.2;
          ctx.stroke();
          if (!isBack) {
            ctx.fillStyle = '#FF8A80';
            ctx.beginPath();
            ctx.arc(ex, ey, 2, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Main red hood
        ctx.fillStyle = '#E53935';
        ctx.beginPath();
        ctx.arc(0, -7.5, 14.8, 0, Math.PI * 2);
        ctx.fill();

        // Cel-shading on hood
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, -7.5, 14.8, 0, Math.PI * 2);
        ctx.clip();
        ctx.fillStyle = '#B71C1C';
        ctx.beginPath();
        ctx.arc(4, -3, 14.8, 0, Math.PI * 2);
        ctx.globalCompositeOperation = 'source-atop';
        ctx.restore();

        // Glossy pill highlight
        ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.beginPath();
        ctx.ellipse(-6, -16, 4.5, 2.2, -0.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = OUTLINE_CHAR;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, -7.5, 14.8, 0, Math.PI * 2);
        ctx.stroke();

        if (!isBack) {
          // Cream/skin face opening
          ctx.fillStyle = ch.skin;
          ctx.beginPath();
          ctx.ellipse(faceOx * 0.85, -6, 11.2, 10.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = OUTLINE_CHAR;
          ctx.lineWidth = 1.6;
          ctx.stroke();

          // Tiny brown bangs peeking
          ctx.fillStyle = '#5D4037';
          ctx.beginPath();
          ctx.moveTo(-4 + faceOx, -15.5);
          ctx.lineTo(-1 + faceOx, -12.5);
          ctx.lineTo(1.5 + faceOx, -15.5);
          ctx.lineTo(3.5 + faceOx, -12.5);
          ctx.lineTo(5.5 + faceOx, -15.5);
          ctx.closePath();
          ctx.fill();
        }
      } else if (charId === 'dao') {
        // Dao: Blue rounded hero helmet + white/sky-blue visor + spiky bangs + determined eyes
        // Side ear-caps
        for (const ex of [-14.2, 14.2]) {
          ctx.fillStyle = '#F8FAFC';
          ctx.strokeStyle = OUTLINE_CHAR;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(ex, -7, 3.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // Skin face base
        ctx.fillStyle = ch.skin;
        ctx.beginPath();
        ctx.arc(0, -7, 14.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = OUTLINE_CHAR;
        ctx.lineWidth = 2.4;
        ctx.stroke();

        // Blue helmet dome
        ctx.fillStyle = '#2563EB';
        ctx.beginPath();
        if (isBack) {
          ctx.arc(0, -7.5, 15, 0, Math.PI * 2);
        } else {
          ctx.arc(0, -8.5, 15, Math.PI * 0.96, Math.PI * 0.04, false);
          ctx.closePath();
        }
        ctx.fill();
        ctx.strokeStyle = OUTLINE_CHAR;
        ctx.lineWidth = 2.4;
        ctx.stroke();

        // Glossy helmet highlight
        ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
        ctx.beginPath();
        ctx.ellipse(-5.5, -17, 5, 2.3, -0.5, 0, Math.PI * 2);
        ctx.fill();

        if (isBack) {
          // White center stripe on back of helmet
          ctx.fillStyle = '#F8FAFC';
          roundRect(ctx, -2.5, -22, 5, 16, 2);
          ctx.fill();
        } else {
          // Curved white/sky-blue forehead visor band
          ctx.fillStyle = '#F8FAFC';
          roundRect(ctx, -13.5 + faceOx * 0.4, -14, 27, 5.5, 2.8);
          ctx.fill();
          ctx.fillStyle = '#BAE6FD';
          ctx.fillRect(-11 + faceOx * 0.4, -11, 22, 1.8);
          ctx.strokeStyle = OUTLINE_CHAR;
          ctx.lineWidth = 1.6;
          roundRect(ctx, -13.5 + faceOx * 0.4, -14, 27, 5.5, 2.8);
          ctx.stroke();

          // Spiky hair bangs under visor
          ctx.fillStyle = '#38BDF8';
          ctx.beginPath();
          ctx.moveTo(-8 + faceOx, -8.5);
          ctx.lineTo(-5 + faceOx, -5.5);
          ctx.lineTo(-2 + faceOx, -8.5);
          ctx.lineTo(1 + faceOx, -5.5);
          ctx.lineTo(4 + faceOx, -8.5);
          ctx.lineTo(7 + faceOx, -5.5);
          ctx.lineTo(9 + faceOx, -8.5);
          ctx.closePath();
          ctx.fill();
        }
      } else if (charId === 'marid') {
        // Marid: Pink hair + iconic twin dumpling buns + white/sky-blue ribbons
        const drawBun = (bx, by) => {
          ctx.fillStyle = '#EC4899';
          ctx.beginPath();
          ctx.arc(bx, by, 6.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.35)';
          ctx.beginPath();
          ctx.arc(bx - 1.8, by - 2, 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = OUTLINE_CHAR;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(bx, by, 6.2, 0, Math.PI * 2);
          ctx.stroke();
        };

        // Far bun first if side-facing
        if (sideDir === 1) drawBun(-13.5, -10);
        else if (sideDir === -1) drawBun(13.5, -10);
        else {
          drawBun(-14.5, -10);
          drawBun(14.5, -10);
        }

        // Skin face base
        ctx.fillStyle = ch.skin;
        ctx.beginPath();
        ctx.arc(0, -6.5, 14.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = OUTLINE_CHAR;
        ctx.lineWidth = 2.4;
        ctx.stroke();

        // Pink hair cap
        ctx.fillStyle = '#EC4899';
        ctx.beginPath();
        if (isBack) {
          ctx.arc(0, -7, 14.6, 0, Math.PI * 2);
        } else {
          ctx.arc(0, -8, 14.6, Math.PI * 0.96, Math.PI * 0.04, false);
          ctx.quadraticCurveTo(8, -12, 0, -10.5);
          ctx.quadraticCurveTo(-8, -12, -14.5, -8);
          ctx.closePath();
        }
        ctx.fill();
        ctx.strokeStyle = OUTLINE_CHAR;
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // Glossy hair highlight
        ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.beginPath();
        ctx.ellipse(-5, -17, 4.5, 2, -0.4, 0, Math.PI * 2);
        ctx.fill();

        // Near bun on top when side-facing
        if (sideDir === 1) drawBun(13, -10);
        else if (sideDir === -1) drawBun(-13, -10);

        // Ribbon ties at bun bases
        ctx.fillStyle = '#38BDF8';
        ctx.strokeStyle = OUTLINE_CHAR;
        ctx.lineWidth = 1.4;
        for (const rx of [-11, 11]) {
          ctx.beginPath();
          ctx.arc(rx, -11, 2.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      } else {
        // Cappi: Cream-white onion cap + gold band + twin green scallion leaves
        // Twin green scallion leaves on top
        ctx.fillStyle = '#22C55E';
        ctx.strokeStyle = '#14532D';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(-4.2, -26.5, 6.2, 3.4, -0.65, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(4.8, -26, 5.8, 3.2, 0.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Slightly wider chubby face
        ctx.fillStyle = ch.skin;
        ctx.beginPath();
        ctx.ellipse(0, -6, 15, 13.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = OUTLINE_CHAR;
        ctx.lineWidth = 2.4;
        ctx.stroke();

        // Cream onion cap
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        if (isBack) {
          ctx.ellipse(0, -8, 15.4, 13.8, 0, 0, Math.PI * 2);
        } else {
          ctx.ellipse(0, -9.5, 15.4, 13, 0, Math.PI * 0.96, Math.PI * 0.04, false);
          ctx.closePath();
        }
        ctx.fill();
        ctx.strokeStyle = OUTLINE_CHAR;
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // Gold rim band
        ctx.fillStyle = '#F59E0B';
        roundRect(ctx, -14.5, -13, 29, 4.2, 2);
        ctx.fill();
        ctx.strokeStyle = OUTLINE_CHAR;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // === FACIAL EXPRESSIONS (when not facing up) ===
      if (!isBack) {
        if (trapped) {
          // >< squeezed panic eyes + O mouth
          ctx.strokeStyle = OUTLINE_CHAR;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(-8 + faceOx, -5.5);
          ctx.lineTo(-3.5 + faceOx, -3.5);
          ctx.lineTo(-8 + faceOx, -1.5);
          ctx.moveTo(8 + faceOx, -5.5);
          ctx.lineTo(3.5 + faceOx, -3.5);
          ctx.lineTo(8 + faceOx, -1.5);
          ctx.stroke();

          ctx.fillStyle = '#EF4444';
          ctx.strokeStyle = OUTLINE_CHAR;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(faceOx, 1.5, 2.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          if (charId === 'bazzi') {
            // Bazzi's iconic half-closed sleepy eyes
            ctx.fillStyle = '#1E1B18';
            ctx.beginPath();
            ctx.arc(-5 + faceOx, -4, 2.8, 0, Math.PI * 2);
            ctx.arc(5 + faceOx, -4, 2.8, 0, Math.PI * 2);
            ctx.fill();
            // Half-closed upper eyelids
            ctx.fillStyle = ch.skin;
            ctx.fillRect(-9 + faceOx, -7.5, 18, 3.2);
            ctx.strokeStyle = OUTLINE_CHAR;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(-8.2 + faceOx, -4.3);
            ctx.lineTo(-2 + faceOx, -4.3);
            ctx.moveTo(2 + faceOx, -4.3);
            ctx.lineTo(8.2 + faceOx, -4.3);
            ctx.stroke();
          } else {
            const eyeRx = charId === 'marid' ? 2.7 : 2.5;
            const eyeRy = charId === 'marid' ? 3.5 : 3.2;
            ctx.fillStyle = '#1E1B18';
            ctx.beginPath();
            ctx.ellipse(-5 + faceOx, -4, eyeRx, eyeRy, 0, 0, Math.PI * 2);
            ctx.ellipse(5 + faceOx, -4, eyeRx, eyeRy, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(-5.7 + faceOx, -5.2, 1.15, 0, Math.PI * 2);
            ctx.arc(4.3 + faceOx, -5.2, 1.15, 0, Math.PI * 2);
            ctx.fill();

            if (charId === 'marid') {
              // Sassy outer eyelash flick
              ctx.strokeStyle = OUTLINE_CHAR;
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.moveTo(-7.5 + faceOx, -6.5);
              ctx.lineTo(-9.5 + faceOx, -7.8);
              ctx.moveTo(7.5 + faceOx, -6.5);
              ctx.lineTo(9.5 + faceOx, -7.8);
              ctx.stroke();
            }
          }

          // Rosy cheeks
          ctx.fillStyle = charId === 'cappi' ? 'rgba(251, 146, 60, 0.55)' : 'rgba(244, 114, 182, 0.55)';
          ctx.beginPath();
          ctx.ellipse(-9 + faceOx, -0.2, 3.2, 1.9, 0, 0, Math.PI * 2);
          ctx.ellipse(9 + faceOx, -0.2, 3.2, 1.9, 0, 0, Math.PI * 2);
          ctx.fill();

          // Smile
          ctx.strokeStyle = '#7C2D12';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(faceOx, -0.5, 3, 0.15, Math.PI - 0.15);
          ctx.stroke();
        }
      }

      // === WATER-BUBBLE TRAP ===
      if (trapped) {
        const warn = trapTimer < 1.8 && Math.sin(t * 16) > 0;
        const wobX = 1 + Math.sin(t * 6) * 0.05;
        const wobY = 1 - Math.sin(t * 6) * 0.05;

        ctx.save();
        ctx.scale(wobX, wobY);
        const bGrad = ctx.createRadialGradient(-8, -12, 3, 0, -2, 25);
        bGrad.addColorStop(0, 'rgba(255, 255, 255, 0.65)');
        bGrad.addColorStop(0.55, warn ? 'rgba(248, 113, 113, 0.45)' : 'rgba(56, 189, 248, 0.42)');
        bGrad.addColorStop(1, warn ? 'rgba(220, 38, 38, 0.75)' : 'rgba(2, 132, 199, 0.72)');

        ctx.fillStyle = bGrad;
        ctx.beginPath();
        ctx.arc(0, -2, 25, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = warn ? '#EF4444' : '#0284C7';
        ctx.lineWidth = 2.4;
        ctx.stroke();

        // Glossy highlights
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.beginPath();
        ctx.ellipse(-10, -14, 6.5, 3.2, -0.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(9, 12, 3, 1.5, -0.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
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

      // 1. Pre-rendered Village 10 floor
      ctx.drawImage(this.floorCanvas, 0, 0);

      if (!snapshot) {
        ctx.restore();
        return;
      }

      // 2. Power-up items
      for (const item of snapshot.items) {
        this.drawItem(ctx, item, now);
      }

      // 3. Water balloons
      for (const b of snapshot.balloons) {
        this.drawBalloon(ctx, b, now);
      }

      // 4. Water streams
      for (const s of snapshot.streams) {
        this.drawStream(ctx, s, now);
      }

      // Track which bush tiles contain players for authentic hiding transparency
      const bushOccupancy = new Map();
      for (const p of snapshot.players) {
        if (!p.alive || !p.inBush) continue;
        const bc = Math.floor(p.x / TILE_SIZE);
        const br = Math.floor(p.y / TILE_SIZE);
        const key = `${br},${bc}`;
        const prev = bushOccupancy.get(key) || { hasAny: false, hasMe: false };
        prev.hasAny = true;
        if (p.id === myId) prev.hasMe = true;
        bushOccupancy.set(key, prev);
      }

      // 5. 2.5D Y-sorted obstacles & players (painter's order)
      const drawables = [];
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const tile = snapshot.grid[r][c];
          if (tile === TILE.EMPTY) continue;
          drawables.push({
            ySort: (r + 1) * TILE_SIZE + (tile === TILE.BUSH ? 6 : 0),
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
          ySort: p.y + 12,
          kind: 'player',
          p,
        });
      }

      drawables.sort((a, b) => a.ySort - b.ySort);

      for (const d of drawables) {
        if (d.kind === 'tile') {
          const x = d.c * TILE_SIZE;
          const y = d.r * TILE_SIZE;
          if (d.tile === TILE.HOUSE_RED) {
            this.drawHouse(ctx, x, y, '#EF4444', '#DC2626', '#FCA5A5', '#7F1D1D', '#9A3412');
          } else if (d.tile === TILE.HOUSE_YELLOW) {
            this.drawHouse(ctx, x, y, '#FACC15', '#EAB308', '#FEF9C3', '#78350F', '#B45309');
          } else if (d.tile === TILE.HOUSE_BLUE) {
            this.drawHouse(ctx, x, y, '#38BDF8', '#0284C7', '#BAE6FD', '#0C4A6E', '#1E40AF');
          } else if (d.tile === TILE.TREE) {
            this.drawTree(ctx, x, y);
          } else if (d.tile === TILE.BLOCK_ORANGE) {
            this.drawBlock(ctx, x, y, 'orange');
          } else if (d.tile === TILE.BLOCK_RED) {
            this.drawBlock(ctx, x, y, 'red');
          } else if (d.tile === TILE.BOX) {
            this.drawBox(ctx, x, y);
          } else if (d.tile === TILE.BUSH) {
            const occ = bushOccupancy.get(`${d.r},${d.c}`);
            const bushAlpha = occ && occ.hasMe ? 0.55 : occ && occ.hasAny ? 0.72 : 0.96;
            this.drawBush(ctx, x, y, bushAlpha);
          }
        } else {
          const p = d.p;
          const isYou = p.id === myId;
          if (p.inBush && !isYou) {
            ctx.save();
            ctx.globalAlpha = 0.22;
          }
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
            ctx.fillStyle = isYou ? 'rgba(15, 23, 42, 0.78)' : 'rgba(15, 23, 42, 0.58)';
            roundRect(ctx, tagX - tw / 2 - 6, p.y - 44, tw + 12, 16, 8);
            ctx.fill();
            ctx.fillStyle = isYou ? '#FDE047' : '#FFFFFF';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(label, tagX, p.y - 36);
            ctx.fillStyle = ch.tagColor;
            ctx.beginPath();
            ctx.arc(tagX, p.y - 26, 2.5, 0, Math.PI * 2);
            ctx.fill();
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
        ctx.strokeStyle = '#0C4A6E';
        ctx.lineWidth = 10;
        ctx.strokeText(String(num), BOARD_W / 2, BOARD_H / 2);
        ctx.fillStyle = '#FDE047';
        ctx.fillText(String(num), BOARD_W / 2, BOARD_H / 2);
        ctx.restore();
      }

      ctx.restore();
    }
  }

  root.VillageRenderer = VillageRenderer;
})(window);
