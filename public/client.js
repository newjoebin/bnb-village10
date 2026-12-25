(function () {
  'use strict';

  const C = window.BNBConstants;
  const Sim = window.BNBSimulation;
  const Audio = window.BNBAudio;
  const { CHARACTERS, CHARACTER_MAP, GAME_CONFIG } = C;

  // DOM helpers
  const $ = (id) => document.getElementById(id);

  const views = {
    lobby: $('view-lobby'),
    room: $('view-room'),
    game: $('view-game'),
  };

  const els = {
    toast: $('toast'),
    connDot: $('conn-dot'),
    connText: $('conn-text'),
    btnMute: $('btn-mute'),
    inputName: $('input-name'),
    inputRoomCode: $('input-room-code'),
    btnQuickJoin: $('btn-quick-join'),
    btnCreateRoom: $('btn-create-room'),
    btnJoinCode: $('btn-join-code'),
    btnLocalSolo: $('btn-local-solo'),
    btnLocalDuo: $('btn-local-duo'),
    btnRefreshRooms: $('btn-refresh-rooms'),
    roomList: $('room-list'),
    lobbyCharShowcase: $('lobby-char-showcase'),
    roomTitle: $('room-title'),
    roomCodeDisplay: $('room-code-display'),
    btnCopyCode: $('btn-copy-code'),
    seatsGrid: $('seats-grid'),
    charPicker: $('char-picker'),
    btnLeaveRoom: $('btn-leave-room'),
    btnAddBot: $('btn-add-bot'),
    btnStartGame: $('btn-start-game'),
    modeChip: $('mode-chip'),
    gameTimer: $('game-timer'),
    btnFullscreen: $('btn-fullscreen'),
    btnGameExit: $('btn-game-exit'),
    canvas: $('game-canvas'),
    touchControls: $('touch-controls'),
    touchDpad: $('touch-dpad'),
    hudPlayers: $('hud-players'),
    duoHint: $('duo-hint'),
    resultOverlay: $('result-overlay'),
    resultTitle: $('result-title'),
    resultSub: $('result-sub'),
    resultTable: $('result-table'),
    btnResultRematch: $('btn-result-rematch'),
    btnResultLobby: $('btn-result-lobby'),
  };

  const renderer = new window.VillageRenderer(els.canvas);

  // App state
  let ws = null;
  let connected = false;
  let myId = null;
  let currentRoom = null;
  let mode = 'online'; // 'online' | 'local-solo' | 'local-duo'
  let localSim = null;
  let localAcc = 0;
  let latestSnapshot = null;
  let endShown = false;
  let lastFrameTime = performance.now();
  let lastSentInput = '';

  const p1Input = { up: false, down: false, left: false, right: false, bomb: false, needle: false };
  const p2Input = { up: false, down: false, left: false, right: false, bomb: false, needle: false };

  let toastTimer = null;
  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2600);
  }

  function showView(name) {
    Object.values(views).forEach((v) => v.classList.remove('active'));
    views[name].classList.add('active');
    document.body.classList.toggle('is-playing', name === 'game');
    if (name === 'game') {
      renderer.resize();
    } else if (document.body.classList.contains('is-fullscreen')) {
      exitFullscreenMode();
    }
  }

  function formatTimer(sec) {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function drawCharPreview(canvas, charId, scale = 1.15) {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    renderer.drawCharacterSprite(ctx, charId, canvas.width / 2, canvas.height * 0.62, {
      dir: 'down',
      scale,
    });
  }

  function renderLobbyShowcase() {
    els.lobbyCharShowcase.innerHTML = '';
    for (const ch of CHARACTERS) {
      const card = document.createElement('div');
      card.className = 'char-mini-card';
      const cv = document.createElement('canvas');
      cv.width = 64;
      cv.height = 64;
      drawCharPreview(cv, ch.id, 1.15);
      card.appendChild(cv);
      const nameEl = document.createElement('div');
      nameEl.className = 'char-mini-name';
      nameEl.textContent = ch.name;
      nameEl.style.color = ch.primary;
      const descEl = document.createElement('div');
      descEl.className = 'char-mini-desc';
      descEl.textContent = ch.desc;
      card.appendChild(nameEl);
      card.appendChild(descEl);
      els.lobbyCharShowcase.appendChild(card);
    }
  }

  // =========================================================================
  // WebSocket Networking
  // =========================================================================
  function wsSend(payload) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }

  function setConnStatus(isOnline, text) {
    connected = isOnline;
    els.connDot.className = `status-dot ${isOnline ? 'online' : 'offline'}`;
    els.connText.textContent = text;
  }

  function connectWS() {
    const isHttp = window.location.protocol === 'http:' || window.location.protocol === 'https:';
    if (!isHttp) {
      setConnStatus(false, '本機離線模式');
      return;
    }
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}`;

    try {
      ws = new WebSocket(url);
    } catch {
      setConnStatus(false, '本機離線模式');
      return;
    }

    ws.addEventListener('open', () => {
      setConnStatus(true, '伺服器已連線');
      const saved = els.inputName.value.trim();
      if (saved) wsSend({ type: 'set_name', name: saved });
    });

    ws.addEventListener('message', (ev) => {
      let msg;
      try {
        msg = JSON.parse(ev.data);
      } catch {
        return;
      }
      handleServerMessage(msg);
    });

    ws.addEventListener('close', () => {
      setConnStatus(false, '未連線（可使用本機模式）');
      ws = null;
      setTimeout(() => {
        if (!ws && isHttp) connectWS();
      }, 3500);
    });

    ws.addEventListener('error', () => {
      setConnStatus(false, '連線失敗（可使用本機模式）');
    });
  }

  function handleServerMessage(msg) {
    switch (msg.type) {
      case 'welcome':
        myId = msg.id;
        if (!els.inputName.value.trim()) {
          els.inputName.value = localStorage.getItem('bnb_name') || msg.name;
        }
        renderRoomList(msg.rooms || []);
        break;

      case 'room_list':
        renderRoomList(msg.rooms || []);
        break;

      case 'joined_room':
        mode = 'online';
        currentRoom = msg.room;
        myId = msg.you;
        renderRoomView();
        showView('room');
        break;

      case 'room_update':
        currentRoom = msg.room;
        if (views.room.classList.contains('active')) {
          renderRoomView();
        }
        break;

      case 'left_room':
        currentRoom = null;
        renderRoomList(msg.rooms || []);
        els.resultOverlay.classList.remove('show');
        showView('lobby');
        break;

      case 'game_start':
        mode = 'online';
        currentRoom = msg.room;
        latestSnapshot = msg.snapshot;
        endShown = false;
        els.resultOverlay.classList.remove('show');
        els.modeChip.textContent = `房號 ${currentRoom.code}`;
        els.duoHint.style.display = 'none';
        resetInputs();
        updateHud(latestSnapshot);
        showView('game');
        break;

      case 'state':
        if (mode !== 'online') return;
        latestSnapshot = msg.snapshot;
        if (msg.events && msg.events.length > 0) {
          handleGameEvents(msg.events);
        }
        updateHud(latestSnapshot);
        if (latestSnapshot.phase === 'ended' && !endShown) {
          endShown = true;
          setTimeout(() => showResultModal(latestSnapshot), 450);
        }
        break;

      case 'returned_lobby':
        currentRoom = msg.room;
        latestSnapshot = null;
        els.resultOverlay.classList.remove('show');
        renderRoomView();
        showView('room');
        break;

      case 'error':
        showToast(msg.message || '發生錯誤');
        break;
    }
  }

  function renderRoomList(rooms) {
    els.roomList.innerHTML = '';
    if (!rooms || rooms.length === 0) {
      els.roomList.innerHTML = '<div class="empty-hint">目前還沒有等待中的房間，建立一間叫朋友一起來吧！</div>';
      return;
    }
    for (const r of rooms) {
      const item = document.createElement('div');
      item.className = 'room-item';
      const meta = document.createElement('div');
      meta.className = 'room-item-meta';
      const name = document.createElement('div');
      name.className = 'room-item-name';
      name.textContent = `${r.name} (${r.code})`;
      const sub = document.createElement('div');
      sub.className = 'room-item-sub';
      sub.textContent = `${r.map}・${r.occupied}/${r.max} 人・${r.status === 'waiting' ? '等待中' : '對戰中'}`;
      meta.appendChild(name);
      meta.appendChild(sub);

      const joinBtn = document.createElement('button');
      joinBtn.className = 'btn btn-primary btn-sm';
      joinBtn.type = 'button';
      joinBtn.textContent = r.status === 'waiting' && r.occupied < r.max ? '加入' : '已滿/遊戲中';
      joinBtn.disabled = r.status !== 'waiting' || r.occupied >= r.max;
      joinBtn.addEventListener('click', () => {
        const pn = savePlayerName();
        wsSend({ type: 'join_room', code: r.code, playerName: pn });
      });

      item.appendChild(meta);
      item.appendChild(joinBtn);
      els.roomList.appendChild(item);
    }
  }

  function renderRoomView() {
    if (!currentRoom) return;
    const isHost = currentRoom.hostId === myId;
    els.roomTitle.textContent = currentRoom.name;
    els.roomCodeDisplay.textContent = currentRoom.code;

    els.seatsGrid.innerHTML = '';
    let myCharId = CHARACTERS[0].id;
    let occupiedCount = 0;
    let hasEmpty = false;

    for (const seat of currentRoom.seats) {
      const card = document.createElement('div');
      if (seat.empty) {
        hasEmpty = true;
        card.className = 'seat-card';
        card.innerHTML = `<div class="seat-badge">位置 ${seat.slot + 1}</div><div style="font-size:28px;opacity:0.35;margin:14px 0;">🪑</div><div class="seat-sub">等待玩家加入…</div>`;
        if (isHost) {
          const addBtn = document.createElement('button');
          addBtn.className = 'btn btn-ghost btn-sm';
          addBtn.type = 'button';
          addBtn.textContent = '＋ 加電腦';
          addBtn.style.marginTop = '8px';
          addBtn.addEventListener('click', () => wsSend({ type: 'add_bot' }));
          card.appendChild(addBtn);
        }
      } else {
        occupiedCount += 1;
        const isYou = seat.id === myId;
        if (isYou) myCharId = seat.charId;
        const ch = CHARACTER_MAP[seat.charId] || CHARACTERS[0];

        card.className = `seat-card occupied ${isYou ? 'you' : ''}`;

        const badge = document.createElement('div');
        badge.className = `seat-badge ${seat.id === currentRoom.hostId ? 'host' : seat.isBot ? 'bot' : ''}`;
        badge.textContent =
          seat.id === currentRoom.hostId ? '👑 房主' : seat.isBot ? '🤖 電腦' : `玩家 ${seat.slot + 1}`;
        card.appendChild(badge);

        const cv = document.createElement('canvas');
        cv.width = 72;
        cv.height = 72;
        drawCharPreview(cv, seat.charId, 1.3);
        card.appendChild(cv);

        const nm = document.createElement('div');
        nm.className = 'seat-name';
        nm.textContent = seat.name;
        card.appendChild(nm);

        const sub = document.createElement('div');
        sub.className = 'seat-sub';
        sub.textContent = `${ch.name}・${seat.wins || 0} 勝`;
        card.appendChild(sub);

        if (isHost && seat.isBot) {
          const rmBtn = document.createElement('button');
          rmBtn.className = 'btn btn-danger btn-sm';
          rmBtn.type = 'button';
          rmBtn.textContent = '移除';
          rmBtn.style.marginTop = '6px';
          rmBtn.addEventListener('click', () => wsSend({ type: 'remove_bot', slot: seat.slot }));
          card.appendChild(rmBtn);
        }
      }
      els.seatsGrid.appendChild(card);
    }

    // Character picker
    els.charPicker.innerHTML = '';
    for (const ch of CHARACTERS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `char-pick-btn ${myCharId === ch.id ? 'selected' : ''}`;

      const cv = document.createElement('canvas');
      cv.width = 56;
      cv.height = 56;
      drawCharPreview(cv, ch.id, 1.0);
      btn.appendChild(cv);

      const info = document.createElement('div');
      info.style.flex = '1';
      info.innerHTML = `
        <div style="font-size:15px;font-weight:900;color:${ch.primary};">${ch.name}</div>
        <div class="stat-bars">
          <div class="stat-row"><span>泡泡</span><div class="stat-track"><div class="stat-fill" style="width:${(ch.maxBubbles / 10) * 100}%;background:#38bdf8;"></div></div></div>
          <div class="stat-row"><span>水柱</span><div class="stat-track"><div class="stat-fill" style="width:${(ch.maxPower / 8) * 100}%;background:#22c55e;"></div></div></div>
          <div class="stat-row"><span>速度</span><div class="stat-track"><div class="stat-fill" style="width:${(ch.maxSpeed / 9) * 100}%;background:#f97316;"></div></div></div>
        </div>
      `;
      btn.appendChild(info);
      btn.addEventListener('click', () => {
        wsSend({ type: 'select_char', charId: ch.id });
      });
      els.charPicker.appendChild(btn);
    }

    els.btnAddBot.style.display = isHost ? 'inline-flex' : 'none';
    els.btnAddBot.disabled = !hasEmpty;
    els.btnStartGame.style.display = isHost ? 'inline-flex' : 'none';
    els.btnStartGame.disabled = occupiedCount < 2;
  }

  // =========================================================================
  // Local Offline Mode (1P vs 3 Bots OR 2P + 2 Bots)
  // =========================================================================
  function startLocalGame(isDuo) {
    mode = isDuo ? 'local-duo' : 'local-solo';
    myId = 'local_p1';
    const playerName = savePlayerName() || '玩家 1';

    const configs = isDuo
      ? [
          { id: 'local_p1', name: playerName, charId: 'bazzi', slot: 0, isBot: false },
          { id: 'local_p2', name: '玩家 2', charId: 'dao', slot: 1, isBot: false },
          { id: 'bot_1', name: '電腦・痞子妹', charId: 'marid', slot: 2, isBot: true },
          { id: 'bot_2', name: '電腦・蔥頭', charId: 'cappi', slot: 3, isBot: true },
        ]
      : [
          { id: 'local_p1', name: playerName, charId: 'bazzi', slot: 0, isBot: false },
          { id: 'bot_1', name: '電腦・睏寶', charId: 'dao', slot: 1, isBot: true },
          { id: 'bot_2', name: '電腦・痞子妹', charId: 'marid', slot: 2, isBot: true },
          { id: 'bot_3', name: '電腦・蔥頭', charId: 'cappi', slot: 3, isBot: true },
        ];

    localSim = Sim.createSimulation(configs);
    localAcc = 0;
    latestSnapshot = localSim.getSnapshot();
    endShown = false;
    els.modeChip.textContent = isDuo ? '雙人同機' : '單人練習';
    els.duoHint.style.display = isDuo ? 'block' : 'none';
    els.resultOverlay.classList.remove('show');
    resetInputs();
    updateHud(latestSnapshot);
    showView('game');
  }

  // =========================================================================
  // Events, Audio & HUD
  // =========================================================================
  function handleGameEvents(events) {
    renderer.triggerEvents(events);
    for (const ev of events) {
      if (ev.type === 'place') Audio.playPlace();
      else if (ev.type === 'explode') Audio.playExplode();
      else if (ev.type === 'pickup') Audio.playPickup();
      else if (ev.type === 'trap') Audio.playTrap();
      else if (ev.type === 'needle') Audio.playNeedle();
      else if (ev.type === 'pop') Audio.playPop();
      else if (ev.type === 'push') Audio.playPush();
      else if (ev.type === 'countdown') Audio.playCountdown(ev.value);
      else if (ev.type === 'start') Audio.playStart();
      else if (ev.type === 'win') Audio.playWin();
      else if (ev.type === 'draw') Audio.playDraw();
    }
  }

  function updateHud(snap) {
    if (!snap) return;
    els.gameTimer.textContent = formatTimer(snap.timeLeft);

    els.hudPlayers.innerHTML = '';
    for (const p of snap.players) {
      const ch = CHARACTER_MAP[p.charId] || CHARACTERS[0];
      const isYou = p.id === myId;
      const card = document.createElement('div');
      card.className = `hud-player-card ${isYou ? 'you' : ''} ${!p.alive ? 'ko' : p.trapped ? 'trapped' : ''}`;

      const stateLabel = !p.alive ? '淘汰' : p.trapped ? '泡泡中！' : '存活';
      const stateCls = !p.alive ? 'ko' : p.trapped ? 'trapped' : '';

      card.innerHTML = `
        <div class="hud-player-top">
          <div class="hud-name" style="color:${ch.primary};">${isYou ? '★ ' : ''}${p.name}</div>
          <span class="hud-state ${stateCls}">${stateLabel}</span>
        </div>
        <div class="hud-stats-row">
          <div class="hud-stat" title="水球數量">🫧 ${p.bubblesMax}</div>
          <div class="hud-stat" title="水柱長度">💧 ${p.power}</div>
          <div class="hud-stat" title="移動速度">👟 ${p.speed}</div>
          <div class="hud-stat" title="自救針">📍 ${p.needles}</div>
        </div>
      `;
      els.hudPlayers.appendChild(card);
    }
  }

  function showResultModal(snap) {
    if (snap.isDraw) {
      els.resultTitle.textContent = '🤝 平手！';
      els.resultSub.textContent = '旗鼓相當，再來一局分高下！';
    } else if (snap.winnerId === myId) {
      els.resultTitle.textContent = '🏆 恭喜獲勝！';
      els.resultSub.textContent = `${snap.winnerName} 稱霸村莊 10！`;
    } else {
      els.resultTitle.textContent = '🎉 對戰結束';
      els.resultSub.textContent = `贏家是 ${snap.winnerName}！`;
    }

    const sorted = snap.players.slice().sort((a, b) => {
      if (a.id === snap.winnerId) return -1;
      if (b.id === snap.winnerId) return 1;
      return b.kills - a.kills;
    });

    els.resultTable.innerHTML = '';
    for (const p of sorted) {
      const ch = CHARACTER_MAP[p.charId] || CHARACTERS[0];
      const row = document.createElement('div');
      row.className = `result-row ${p.id === snap.winnerId ? 'winner' : ''}`;
      row.innerHTML = `
        <span style="color:${ch.primary};">${p.id === snap.winnerId ? '👑 ' : ''}${p.name}（${ch.name}）</span>
        <span>擊破 ${p.kills}</span>
      `;
      els.resultTable.appendChild(row);
    }

    const isOnlineHost = mode === 'online' && currentRoom && currentRoom.hostId === myId;
    els.btnResultRematch.style.display = mode !== 'online' || isOnlineHost ? 'inline-flex' : 'none';
    els.btnResultLobby.textContent = mode === 'online' ? (isOnlineHost ? '返回房間' : '離開房間') : '返回大廳';
    els.resultOverlay.classList.add('show');
  }

  // =========================================================================
  // Inputs
  // =========================================================================
  function resetInputs() {
    for (const k of Object.keys(p1Input)) {
      p1Input[k] = false;
      p2Input[k] = false;
    }
    lastSentInput = '';
  }

  function handleKey(e, down) {
    if (!views.game.classList.contains('active')) return;
    const code = e.code;

    if (mode === 'local-duo') {
      // P1: WASD + Space + ShiftLeft/Digit1
      if (code === 'KeyW') p1Input.up = down;
      if (code === 'KeyS') p1Input.down = down;
      if (code === 'KeyA') p1Input.left = down;
      if (code === 'KeyD') p1Input.right = down;
      if (code === 'Space') { p1Input.bomb = down; e.preventDefault(); }
      if (code === 'ShiftLeft' || code === 'Digit1' || code === 'KeyQ') p1Input.needle = down;

      // P2: Arrows + Enter + KeyK/Slash
      if (code === 'ArrowUp') { p2Input.up = down; e.preventDefault(); }
      if (code === 'ArrowDown') { p2Input.down = down; e.preventDefault(); }
      if (code === 'ArrowLeft') { p2Input.left = down; e.preventDefault(); }
      if (code === 'ArrowRight') { p2Input.right = down; e.preventDefault(); }
      if (code === 'Enter') { p2Input.bomb = down; e.preventDefault(); }
      if (code === 'KeyK' || code === 'Slash' || code === 'ShiftRight') p2Input.needle = down;
    } else {
      // Single player controls: WASD or Arrow keys
      if (code === 'KeyW' || code === 'ArrowUp') { p1Input.up = down; e.preventDefault(); }
      if (code === 'KeyS' || code === 'ArrowDown') { p1Input.down = down; e.preventDefault(); }
      if (code === 'KeyA' || code === 'ArrowLeft') { p1Input.left = down; e.preventDefault(); }
      if (code === 'KeyD' || code === 'ArrowRight') { p1Input.right = down; e.preventDefault(); }
      if (code === 'Space' || code === 'Enter') { p1Input.bomb = down; e.preventDefault(); }
      if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'Digit1' || code === 'KeyE') {
        p1Input.needle = down;
      }
    }
  }

  window.addEventListener('keydown', (e) => handleKey(e, true));
  window.addEventListener('keyup', (e) => handleKey(e, false));
  window.addEventListener('blur', resetInputs);

  // Prevent long-press copy/paste / context menu on game controls & canvas
  ['contextmenu', 'selectstart'].forEach((evtName) => {
    if (els.touchControls) {
      els.touchControls.addEventListener(evtName, (e) => e.preventDefault());
    }
    els.canvas.addEventListener(evtName, (e) => e.preventDefault());
  });

  // Detect touch device
  if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
    document.body.classList.add('has-touch');
  }

  // Multi-touch D-pad with slide-across steering (never triggers text selection!)
  const dpadBtns = Array.from(document.querySelectorAll('.touch-btn'));
  function setDpadDir(activeDir) {
    p1Input.up = activeDir === 'up';
    p1Input.down = activeDir === 'down';
    p1Input.left = activeDir === 'left';
    p1Input.right = activeDir === 'right';
    for (const btn of dpadBtns) {
      btn.classList.toggle('pressed', btn.dataset.dir === activeDir);
    }
  }

  function dirFromPoint(clientX, clientY) {
    const el = document.elementFromPoint(clientX, clientY);
    const btn = el && el.closest ? el.closest('.touch-btn') : null;
    if (btn && btn.dataset.dir) return btn.dataset.dir;
    if (!els.touchDpad) return null;
    const rect = els.touchDpad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    if (Math.hypot(dx, dy) < 12) return null;
    if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
    return dy > 0 ? 'down' : 'up';
  }

  let dpadTouchId = null;
  if (els.touchDpad) {
    els.touchDpad.addEventListener('touchstart', (e) => {
      e.preventDefault();
      Audio.ensure();
      const t = e.changedTouches[0];
      if (!t) return;
      dpadTouchId = t.identifier;
      setDpadDir(dirFromPoint(t.clientX, t.clientY));
    }, { passive: false });

    els.touchDpad.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === dpadTouchId) {
          setDpadDir(dirFromPoint(t.clientX, t.clientY));
          break;
        }
      }
    }, { passive: false });

    const endDpadTouch = (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === dpadTouchId) {
          dpadTouchId = null;
          setDpadDir(null);
          break;
        }
      }
    };
    els.touchDpad.addEventListener('touchend', endDpadTouch, { passive: false });
    els.touchDpad.addEventListener('touchcancel', endDpadTouch, { passive: false });

    // Mouse fallback for desktop preview testing
    dpadBtns.forEach((btn) => {
      const dir = btn.dataset.dir;
      btn.addEventListener('mousedown', (e) => { e.preventDefault(); setDpadDir(dir); });
      btn.addEventListener('mouseup', () => setDpadDir(null));
      btn.addEventListener('mouseleave', () => setDpadDir(null));
    });
  }

  const bindTouchAction = (id, key) => {
    const el = $(id);
    if (!el) return;
    const press = (e) => {
      e.preventDefault();
      Audio.ensure();
      p1Input[key] = true;
      el.classList.add('pressed');
    };
    const release = (e) => {
      if (e) e.preventDefault();
      p1Input[key] = false;
      el.classList.remove('pressed');
    };
    el.addEventListener('touchstart', press, { passive: false });
    el.addEventListener('touchend', release, { passive: false });
    el.addEventListener('touchcancel', release, { passive: false });
    el.addEventListener('mousedown', press);
    el.addEventListener('mouseup', release);
    el.addEventListener('mouseleave', release);
  };
  bindTouchAction('touch-bomb', 'bomb');
  bindTouchAction('touch-needle', 'needle');

  // Landscape Fullscreen Mode (with graceful fallback for iOS Safari)
  function updateFsButton() {
    if (!els.btnFullscreen) return;
    const active = document.body.classList.contains('is-fullscreen');
    const lbl = els.btnFullscreen.querySelector('.fs-label');
    if (lbl) lbl.textContent = active ? '退出全螢幕' : '橫向全螢幕';
  }

  function exitFullscreenMode() {
    document.body.classList.remove('is-fullscreen');
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    try { screen.orientation?.unlock?.(); } catch {}
    updateFsButton();
    renderer.resize();
  }

  if (els.btnFullscreen) {
    els.btnFullscreen.addEventListener('click', () => {
      const entering = !document.body.classList.contains('is-fullscreen');
      if (entering) {
        document.body.classList.add('is-fullscreen');
        const target = document.documentElement;
        if (target.requestFullscreen) {
          target.requestFullscreen()
            .then(() => {
              try { screen.orientation?.lock?.('landscape').catch(() => {}); } catch {}
            })
            .catch(() => {});
        } else if (target.webkitRequestFullscreen) {
          try { target.webkitRequestFullscreen(); } catch {}
        }
        updateFsButton();
        setTimeout(() => renderer.resize(), 120);
      } else {
        exitFullscreenMode();
      }
    });
  }

  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && document.body.classList.contains('is-fullscreen')) {
      document.body.classList.remove('is-fullscreen');
      updateFsButton();
      renderer.resize();
    }
  });

  // =========================================================================
  // UI Button Wiring
  // =========================================================================
  function savePlayerName() {
    const val = els.inputName.value.trim().slice(0, 14);
    if (val) localStorage.setItem('bnb_name', val);
    return val;
  }

  els.btnMute.addEventListener('click', () => {
    const muted = Audio.toggleMute();
    els.btnMute.textContent = muted ? '🔇 音效關' : '🔊 音效開';
  });

  els.btnQuickJoin.addEventListener('click', () => {
    Audio.ensure();
    if (!connected) {
      showToast('尚未連上伺服器，已為你開啟本機 1P 對戰模式！');
      startLocalGame(false);
      return;
    }
    wsSend({ type: 'quick_join', playerName: savePlayerName() });
  });

  els.btnCreateRoom.addEventListener('click', () => {
    Audio.ensure();
    if (!connected) {
      showToast('目前未連上伺服器，請先啟動 server.js 或玩本機模式');
      return;
    }
    wsSend({ type: 'create_room', playerName: savePlayerName() });
  });

  els.btnJoinCode.addEventListener('click', () => {
    Audio.ensure();
    const code = els.inputRoomCode.value.trim().toUpperCase();
    if (!code) {
      showToast('請輸入房間代碼！');
      return;
    }
    if (!connected) {
      showToast('目前未連上伺服器');
      return;
    }
    wsSend({ type: 'join_room', code, playerName: savePlayerName() });
  });

  els.btnRefreshRooms.addEventListener('click', () => {
    if (connected) wsSend({ type: 'list_rooms' });
    else showToast('目前未連上伺服器');
  });

  els.btnLocalSolo.addEventListener('click', () => {
    Audio.ensure();
    startLocalGame(false);
  });

  els.btnLocalDuo.addEventListener('click', () => {
    Audio.ensure();
    startLocalGame(true);
  });

  els.btnCopyCode.addEventListener('click', () => {
    if (!currentRoom) return;
    navigator.clipboard?.writeText(currentRoom.code).catch(() => {});
    showToast(`已複製房號：${currentRoom.code}`);
  });

  els.btnLeaveRoom.addEventListener('click', () => {
    wsSend({ type: 'leave_room' });
  });

  els.btnAddBot.addEventListener('click', () => {
    wsSend({ type: 'add_bot' });
  });

  els.btnStartGame.addEventListener('click', () => {
    Audio.ensure();
    wsSend({ type: 'start_game' });
  });

  els.btnGameExit.addEventListener('click', () => {
    els.resultOverlay.classList.remove('show');
    if (mode === 'online') {
      wsSend({ type: 'leave_room' });
    } else {
      localSim = null;
      latestSnapshot = null;
      showView('lobby');
    }
  });

  els.btnResultRematch.addEventListener('click', () => {
    Audio.ensure();
    els.resultOverlay.classList.remove('show');
    if (mode === 'online') {
      wsSend({ type: 'start_game' });
    } else {
      startLocalGame(mode === 'local-duo');
    }
  });

  els.btnResultLobby.addEventListener('click', () => {
    els.resultOverlay.classList.remove('show');
    if (mode === 'online') {
      if (currentRoom && currentRoom.hostId === myId) {
        wsSend({ type: 'return_lobby' });
      } else {
        wsSend({ type: 'leave_room' });
      }
    } else {
      localSim = null;
      latestSnapshot = null;
      showView('lobby');
    }
  });

  // =========================================================================
  // Main Render / Local Sim Loop
  // =========================================================================
  function loop(now) {
    const dt = Math.min((now - lastFrameTime) / 1000, 0.05);
    lastFrameTime = now;

    if (views.game.classList.contains('active')) {
      if (mode === 'online') {
        const serialized = JSON.stringify(p1Input);
        if (serialized !== lastSentInput) {
          lastSentInput = serialized;
          wsSend({ type: 'input', input: p1Input });
        }
      } else if (localSim) {
        localSim.setPlayerInput('local_p1', p1Input);
        if (mode === 'local-duo') {
          localSim.setPlayerInput('local_p2', p2Input);
        }
        const fixedDt = 1 / GAME_CONFIG.TICK_RATE;
        localAcc += dt;
        while (localAcc >= fixedDt) {
          localSim.step(fixedDt);
          localAcc -= fixedDt;
        }
        const evs = localSim.drainEvents();
        if (evs.length > 0) handleGameEvents(evs);
        latestSnapshot = localSim.getSnapshot();
        updateHud(latestSnapshot);
        if (latestSnapshot.phase === 'ended' && !endShown) {
          endShown = true;
          setTimeout(() => showResultModal(latestSnapshot), 450);
        }
      }

      renderer.render(latestSnapshot, myId, dt);
    }

    requestAnimationFrame(loop);
  }

  // Init
  const savedName = localStorage.getItem('bnb_name');
  if (savedName) els.inputName.value = savedName;
  renderLobbyShowcase();
  connectWS();
  requestAnimationFrame(loop);
})();
