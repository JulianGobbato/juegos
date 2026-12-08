/**
 * Ready Set Bet - Controlador PeerJS, Sincronización en Vivo, UI TV/Celular y Audio
 */
(function () {
  'use strict';

  const CARDS = window.RSBCards;
  const ENGINE = window.RSBEngine;
  const PEER_PREFIX = 'rsb-turf-';

  // ============================================================================
  // SÍNTESIS DE AUDIO (Web Audio API)
  // ============================================================================
  const SoundEffects = {
    ctx: null,
    enabled: true,

    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    },

    toggle() {
      this.enabled = !this.enabled;
      const icon = document.getElementById('soundIcon');
      if (icon) icon.textContent = this.enabled ? '🔊' : '🔇';
      return this.enabled;
    },

    tone(freq, dur, type = 'sine', vol = 0.16, delay = 0) {
      if (!this.enabled) return;
      this.init();
      if (!this.ctx) return;
      try {
        const now = this.ctx.currentTime + delay;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(vol, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + dur + 0.02);
      } catch (e) {}
    },

    playJoin() {
      this.tone(523.25, 0.12, 'triangle', 0.14, 0);
      this.tone(659.25, 0.18, 'triangle', 0.14, 0.09);
    },

    playStartingBell() {
      for (let i = 0; i < 4; i++) {
        this.tone(1180, 0.1, 'triangle', 0.2, i * 0.09);
        this.tone(1760, 0.09, 'sine', 0.12, i * 0.09);
      }
    },

    playDiceRoll() {
      this.tone(240, 0.06, 'square', 0.08, 0);
      this.tone(310, 0.06, 'square', 0.08, 0.06);
      this.tone(280, 0.07, 'triangle', 0.1, 0.12);
    },

    playStreak() {
      this.tone(523.25, 0.12, 'triangle', 0.16, 0);
      this.tone(659.25, 0.12, 'triangle', 0.16, 0.07);
      this.tone(783.99, 0.14, 'triangle', 0.16, 0.14);
      this.tone(1046.5, 0.25, 'sine', 0.2, 0.21);
    },

    playChipPlaced() {
      this.tone(920, 0.05, 'sine', 0.14, 0);
      this.tone(1280, 0.06, 'triangle', 0.1, 0.03);
    },

    playNoMoreBets() {
      this.tone(330, 0.24, 'sawtooth', 0.18, 0);
      this.tone(261.6, 0.35, 'sawtooth', 0.2, 0.22);
    },

    playFinish() {
      this.tone(523.25, 0.14, 'triangle', 0.18, 0);
      this.tone(659.25, 0.14, 'triangle', 0.18, 0.12);
      this.tone(783.99, 0.18, 'triangle', 0.2, 0.24);
      this.tone(1046.5, 0.36, 'triangle', 0.22, 0.36);
    },

    playCashPayout() {
      this.tone(1318.5, 0.1, 'sine', 0.15, 0);
      this.tone(1760, 0.22, 'sine', 0.18, 0.08);
    },

    playVictory() {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, idx) => {
        this.tone(f, idx === 4 ? 0.5 : 0.16, 'triangle', 0.2, idx * 0.11);
      });
    }
  };

  // ============================================================================
  // CONFETI LIGERO
  // ============================================================================
  const Confetti = {
    canvas: null,
    ctx: null,
    particles: [],
    animId: null,
    stopTimer: null,

    init() {
      this.canvas = document.getElementById('confettiCanvas');
      if (!this.canvas) return;
      this.ctx = this.canvas.getContext('2d');
      const resize = () => {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
      };
      resize();
      window.addEventListener('resize', resize);
    },

    burst(durationMs = 3000) {
      if (!this.ctx || !this.canvas) return;
      const palette = ['#fbbf24', '#10b981', '#38bdf8', '#f43f5e', '#fb923c', '#ffffff'];
      this.particles = [];
      for (let i = 0; i < 85; i++) {
        this.particles.push({
          x: Math.random() * this.canvas.width,
          y: Math.random() * -this.canvas.height * 0.4,
          size: Math.random() * 8 + 5,
          color: palette[Math.floor(Math.random() * palette.length)],
          vx: Math.random() * 4 - 2,
          vy: Math.random() * 4 + 3,
          rot: Math.random() * 360,
          vRot: Math.random() * 8 - 4
        });
      }
      const tick = () => {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        let alive = false;
        this.particles.forEach(p => {
          p.x += p.vx;
          p.y += p.vy;
          p.rot += p.vRot;
          if (p.y < this.canvas.height) alive = true;
          this.ctx.save();
          this.ctx.translate(p.x, p.y);
          this.ctx.rotate((p.rot * Math.PI) / 180);
          this.ctx.fillStyle = p.color;
          this.ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
          this.ctx.restore();
        });
        if (alive) this.animId = requestAnimationFrame(tick);
        else this.stop();
      };
      cancelAnimationFrame(this.animId);
      clearTimeout(this.stopTimer);
      this.animId = requestAnimationFrame(tick);
      this.stopTimer = setTimeout(() => this.stop(), durationMs);
    },

    stop() {
      cancelAnimationFrame(this.animId);
      if (this.ctx && this.canvas) {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      }
    }
  };

  // ============================================================================
  // UTILIDADES
  // ============================================================================
  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function generarCodigoSala() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = '';
    for (let i = 0; i < 4; i++) {
      out += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return out;
  }

  function buildHorseSvgHtml(horse) {
    return `
      <svg viewBox="0 0 64 44" aria-hidden="true">
        <path d="M12 28 L4 34 L8 37 L16 31 L22 39 L26 37 L22 29 L38 28 L44 37 L48 35 L43 26 L51 20 L58 22 L60 17 L52 13 L47 6 L42 11 L39 16 L20 17 L11 14 L8 18 L15 22 Z" fill="${horse.hex}" stroke="#07110d" stroke-width="2.2" stroke-linejoin="round"/>
      </svg>
      <span class="horse-sprite-tag">${escapeHtml(horse.label)}</span>
    `;
  }

  function clearPeerResources() {
    if (PhoneClient.conn) {
      try { PhoneClient.conn.close(); } catch (e) {}
      PhoneClient.conn = null;
    }
    if (appMeta.peer && !appMeta.peer.destroyed) {
      try { appMeta.peer.destroy(); } catch (e) {}
      appMeta.peer = null;
    }
  }

  const appMeta = {
    mode: null, // 'TV' | 'PHONE'
    peer: null,
    roomCode: ''
  };

  let peerResilienceHost = null;
  let peerResilienceClient = null;

  // ============================================================================
  // CONTROLADOR TV (HOST AUTORITATIVO)
  // ============================================================================
  const TvHost = {
    state: null,
    connsByPlayerId: new Map(),
    rollTimer: null,
    vipDraftTimer: null,
    vipDraftRemaining: 25,
    vipAdvanceTimeout: null,
    peerRetryCount: 0,
    peerRetryTimer: null,
    _eventsBound: false,
    builtTrackForRace: 0,

    init() {
      appMeta.mode = 'TV';
      this.peerRetryCount = 0;
      this.state = ENGINE.createGameState();
      this.connsByPlayerId.clear();
      this.builtTrackForRace = 0;

      document.getElementById('screenLanding').classList.remove('active');
      document.getElementById('screenLanding').classList.add('d-none');
      document.getElementById('screenTv').classList.remove('d-none');
      document.getElementById('screenTv').classList.add('active');

      this.bindEvents();
      this.syncConfigButtonsUi();
      this.setupPeer();
    },

    setupPeer() {
      clearTimeout(this.peerRetryTimer);
      clearPeerResources();
      appMeta.roomCode = generarCodigoSala();
      const peerId = PEER_PREFIX + appMeta.roomCode;

      if (!peerResilienceHost && typeof PeerResilience !== 'undefined') {
        peerResilienceHost = PeerResilience.createHost({
          onPlayerSleepChange: (playerId, isAsleep) => {
            if (!TvHost.state) return;
            const p = TvHost.state.players.find(pl => pl.id === playerId);
            if (p) {
              p.isAsleep = isAsleep;
              TvHost.renderLobbyRoster();
              TvHost.renderTvPlayersStrip();
              if (TvHost.state.phase === 'vip_draft') {
                TvHost.renderVipDraftGrid();
              }
            }
          },
          getPhaseKey: () => {
            const s = TvHost.state;
            return s ? `${s.phase}_r${s.raceNumber}` : 'lobby_r0';
          }
        });
        peerResilienceHost.startSleepMonitor();
      }

      document.getElementById('headerRoomCode').textContent = appMeta.roomCode;
      document.getElementById('roomBadgeWrap').classList.remove('d-none');
      document.getElementById('tvRoomCode').textContent = appMeta.roomCode;
      this.renderQr();

      const peer = new Peer(peerId, { debug: 1 });
      appMeta.peer = peer;

      peer.on('open', () => {
        this.peerRetryCount = 0;
        this.showTvView('tvViewLobby');
        this.renderLobbyRoster();
      });

      peer.on('connection', (conn) => {
        this.attachClientConnection(conn);
      });

      peer.on('error', (err) => {
        console.error('Peer TV error:', err);
        if (err.type === 'unavailable-id') {
          this.peerRetryCount += 1;
          if (this.peerRetryCount <= 5) {
            this.peerRetryTimer = setTimeout(() => this.setupPeer(), 900);
          } else {
            const msg = document.getElementById('tvLobbyStatusMsg');
            if (msg) msg.textContent = '⚠️ No se pudo abrir la sala. Recargá la página.';
          }
        }
      });
    },

    renderQr() {
      const wrap = document.getElementById('tvQrContainer');
      if (!wrap) return;
      wrap.innerHTML = '';
      const url = new URL(window.location.href);
      url.searchParams.set('sala', appMeta.roomCode);
      const joinUrl = url.toString();
      const urlText = document.getElementById('tvJoinUrlText');
      if (urlText) urlText.textContent = joinUrl;

      if (window.QRCode) {
        new QRCode(wrap, {
          text: joinUrl,
          width: 190,
          height: 190,
          colorDark: '#07110d',
          colorLight: '#ffffff',
          correctLevel: QRCode.CorrectLevel.M
        });
      }
    },

    bindEvents() {
      if (this._eventsBound) return;
      this._eventsBound = true;

      document.querySelectorAll('.btn-tv-races').forEach(btn => {
        btn.addEventListener('click', () => {
          this.updateConfig({ totalRaces: parseInt(btn.dataset.races, 10) });
        });
      });
      document.querySelectorAll('.btn-tv-speed').forEach(btn => {
        btn.addEventListener('click', () => {
          this.updateConfig({ speed: btn.dataset.speed });
        });
      });
      document.querySelectorAll('.btn-tv-vip').forEach(btn => {
        btn.addEventListener('click', () => {
          this.updateConfig({ enableVip: btn.dataset.vip === '1' });
        });
      });
      document.querySelectorAll('.btn-tv-specials').forEach(btn => {
        btn.addEventListener('click', () => {
          this.updateConfig({ enableSpecials: btn.dataset.specials === '1' });
        });
      });

      document.getElementById('btnTvStartMatch')?.addEventListener('click', () => {
        this.beginRace(1);
      });

      document.getElementById('btnTvNextFromPayout')?.addEventListener('click', () => {
        this.advanceFromPayout();
      });

      document.getElementById('btnTvResolveVipNow')?.addEventListener('click', () => {
        this.finalizeVipDraft();
      });

      document.getElementById('btnTvRematch')?.addEventListener('click', () => {
        this.handleRematch();
      });
    },

    showTvView(viewId) {
      ['tvViewLobby', 'tvViewRace', 'tvViewPayout', 'tvViewVipDraft', 'tvViewFinal'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.toggle('d-none', id !== viewId);
      });
    },

    updateConfig(partial) {
      if (!this.state || this.state.phase !== 'lobby') return;
      if (partial.totalRaces === 3 || partial.totalRaces === 4) {
        this.state.config.totalRaces = partial.totalRaces;
      }
      if (partial.speed && ENGINE.SPEED_PRESETS[partial.speed]) {
        this.state.config.speed = partial.speed;
      }
      if (typeof partial.enableVip === 'boolean') {
        this.state.config.enableVip = partial.enableVip;
      }
      if (typeof partial.enableSpecials === 'boolean') {
        this.state.config.enableSpecials = partial.enableSpecials;
      }
      this.syncConfigButtonsUi();
      this.broadcast({ type: 'CONFIG_SYNC', config: this.state.config });
    },

    syncConfigButtonsUi() {
      if (!this.state) return;
      const cfg = this.state.config;
      document.querySelectorAll('.btn-tv-races').forEach(b => {
        b.classList.toggle('active', parseInt(b.dataset.races, 10) === cfg.totalRaces);
      });
      document.querySelectorAll('.btn-tv-speed').forEach(b => {
        b.classList.toggle('active', b.dataset.speed === cfg.speed);
      });
      document.querySelectorAll('.btn-tv-vip').forEach(b => {
        b.classList.toggle('active', (b.dataset.vip === '1') === cfg.enableVip);
      });
      document.querySelectorAll('.btn-tv-specials').forEach(b => {
        b.classList.toggle('active', (b.dataset.specials === '1') === cfg.enableSpecials);
      });
    },

    attachClientConnection(conn) {
      conn.on('data', (data) => {
        try {
          if (!data || !data.type) return;
          const pId = conn._playerId || data.playerId || (data.payload && data.payload.playerId);
          if (pId && peerResilienceHost) {
            if (peerResilienceHost.handleIncomingHostData(pId, conn, data)) return;
            if (data.type !== 'JOIN_GAME' && !peerResilienceHost.isConnectionActive(pId, conn)) return;
          }
          this.handleClientMessage(conn, data);
        } catch (err) {
          console.error('Error mensaje cliente en TV:', err);
        }
      });

      conn.on('close', () => {
        const pId = conn._playerId;
        if (!pId || !this.state) return;
        if (peerResilienceHost && !peerResilienceHost.isConnectionActive(pId, conn)) return;
        const player = this.state.players.find(p => p.id === pId);
        if (!player) return;

        if (this.state.phase === 'lobby') {
          const promoted = ENGINE.removeLobbyPlayer(this.state, pId);
          this.connsByPlayerId.delete(pId);
          if (peerResilienceHost) peerResilienceHost.removePlayer(pId);
          if (promoted) {
            const pConn = this.connsByPlayerId.get(promoted.id);
            this.sendToConn(pConn, { type: 'ASSIGNED_VIP' });
          }
          this.renderLobbyRoster();
          this.broadcastRoster();
        } else {
          // Regla anti-expulsión: nunca sacar de partida activa ni borrar fichas/dinero
          player.isAsleep = true;
          this.renderTvPlayersStrip();
          if (this.state.phase === 'vip_draft') {
            this.renderVipDraftGrid();
          }
        }
      });
    },

    sendToConn(conn, msg) {
      if (conn && conn.open) {
        try {
          conn.send(msg);
        } catch (e) {}
      }
    },

    broadcast(msg) {
      this.connsByPlayerId.forEach(conn => {
        this.sendToConn(conn, msg);
      });
    },

    handleClientMessage(conn, msg) {
      const senderId = conn._playerId || msg.playerId || (msg.payload && msg.payload.playerId) || null;
      const senderPlayer = senderId ? this.state.players.find(p => p.id === senderId) : null;
      const isVip = Boolean(senderPlayer && senderPlayer.isVip);

      switch (msg.type) {
        case 'JOIN_GAME':
          this.handleJoinGame(conn, msg.payload || msg);
          break;
        case 'PLACE_BET': {
          // Transacción síncrona y atómica autoritativa en Host
          const betReq = Object.assign({}, msg, { playerId: senderId || msg.playerId });
          const res = ENGINE.tryPlaceBet(this.state, betReq);
          if (res.ok) {
            this.sendToConn(conn, {
              type: 'BET_ACCEPTED',
              clientReqId: res.clientReqId,
              slotId: res.slotId,
              tokenId: res.tokenId,
              placedAtRedLineCount: res.placedAtRedLineCount,
              occupant: res.occupant
            });
            SoundEffects.playChipPlaced();
            this.updateTvSlotDom(res.slotId, res.occupant);
            this.renderTvPlayersStrip();
            this.broadcast({
              type: 'SLOT_CLAIMED',
              raceNumber: this.state.raceNumber,
              slotId: res.slotId,
              occupant: res.occupant
            });
          } else {
            this.sendToConn(conn, {
              type: 'BET_REJECTED',
              clientReqId: res.clientReqId,
              reason: res.reason,
              slotId: res.slotId,
              tokenId: res.tokenId,
              currentOccupant: res.currentOccupant || null
            });
          }
          break;
        }
        case 'VIP_SET_CONFIG':
          if (!isVip) return;
          this.updateConfig(msg.config || {});
          break;
        case 'VIP_START_MATCH':
          if (!isVip) return;
          this.beginRace(1);
          break;
        case 'VIP_NEXT_FROM_PAYOUT':
          if (!isVip) return;
          this.advanceFromPayout();
          break;
        case 'SELECT_VIP_CARD': {
          if (!senderId) return;
          const pickRes = ENGINE.selectVipCard(this.state, senderId, msg.cardId);
          if (pickRes.ok) {
            this.sendToConn(conn, {
              type: 'VIP_PICK_CONFIRMED',
              cardId: pickRes.cardId,
              player: senderPlayer
            });
            this.renderVipDraftGrid();
            if (pickRes.allChosen) {
              clearTimeout(this.vipAdvanceTimeout);
              this.vipAdvanceTimeout = setTimeout(() => {
                if (this.state && this.state.phase === 'vip_draft') {
                  this.finalizeVipDraft();
                }
              }, 850);
            }
          }
          break;
        }
        case 'VIP_REMATCH':
          if (!isVip) return;
          this.handleRematch();
          break;
        case 'PING':
          this.sendToConn(conn, { type: 'PONG', ts: msg.ts });
          break;
      }
    },

    handleJoinGame(conn, info) {
      const res = ENGINE.addOrReconnectPlayer(this.state, info);
      if (!res.ok) {
        this.sendToConn(conn, { type: 'JOIN_REJECTED', reason: res.reason });
        return;
      }

      const player = res.player;
      conn._playerId = player.id;
      this.connsByPlayerId.set(player.id, conn);
      if (peerResilienceHost) {
        peerResilienceHost.registerPlayerConnection(player.id, conn);
      }

      if (!res.reconnected) {
        SoundEffects.playJoin();
      }

      this.sendToConn(conn, {
        type: 'JOIN_ACCEPTED',
        playerId: player.id,
        name: player.name,
        colorId: player.colorId,
        color: player.color,
        textColor: player.textColor,
        isVip: player.isVip,
        roomCode: appMeta.roomCode,
        config: this.state.config
      });

      this.sendToConn(conn, this.buildFullSyncPayload(player));

      this.renderLobbyRoster();
      this.renderTvPlayersStrip();
      this.broadcastRoster();
      if (this.state.phase === 'vip_draft') {
        this.renderVipDraftGrid();
      }
    },

    buildFullSyncPayload(player) {
      const s = this.state;
      const vipEntry = s.vipChoicesByPlayer[player.id] || null;
      const vipOptions = vipEntry ? vipEntry.options.map(id => CARDS.VIP_BY_ID[id]).filter(Boolean) : [];
      const myPayout = s.lastPayoutSummary
        ? s.lastPayoutSummary.playerResults.find(r => r.playerId === player.id)
        : null;

      return {
        type: 'FULL_STATE_SYNC',
        payload: {
          phase: s.phase,
          raceNumber: s.raceNumber,
          config: s.config,
          bettingOpen: s.bettingOpen,
          redLineCount: s.redLineCount,
          totalRolls: s.totalRolls,
          lastRoll: s.lastRoll,
          horses: s.horses.map(h => ({ id: h.id, label: h.label, colorGroup: h.colorGroup, hex: h.hex, pos: h.pos, streakBonus: h.streakBonus })),
          slots: s.slots,
          propCards: s.propCards,
          exoticCards: s.exoticCards,
          myPlayer: {
            id: player.id,
            name: player.name,
            initials: player.initials,
            color: player.color,
            textColor: player.textColor,
            isVip: player.isVip,
            money: player.money,
            vipCards: (player.vipCards || []).map(id => CARDS.VIP_BY_ID[id]).filter(Boolean),
            tokens: player.tokens
          },
          myPayout,
          vipDraft: vipEntry ? {
            options: vipOptions,
            chosen: vipEntry.chosen,
            remainingSec: this.vipDraftRemaining
          } : null,
          yaEnvioEnEstaFase: vipEntry ? Boolean(vipEntry.chosen) : false,
          tournamentResult: s.phase === 'finished' ? ENGINE.finishTournament(s) : null,
          phaseKey: `${s.phase}_r${s.raceNumber}`
        }
      };
    },

    renderLobbyRoster() {
      const grid = document.getElementById('tvPlayerRoster');
      const countEl = document.getElementById('tvPlayerCount');
      const startBtn = document.getElementById('btnTvStartMatch');
      const statusMsg = document.getElementById('tvLobbyStatusMsg');
      if (!grid) return;

      const list = this.state.players;
      if (countEl) countEl.textContent = `${list.length} / 8 (Mín. 2)`;

      grid.innerHTML = '';
      list.forEach(p => {
        const card = document.createElement('div');
        card.className = 'lobby-player-card';
        card.style.borderColor = p.color;
        card.innerHTML = `
          <div class="lobby-avatar-chip" style="background:${p.color}; color:${p.textColor};">${escapeHtml(p.initials)}</div>
          <div class="lobby-player-info">
            <div class="lobby-player-name">${escapeHtml(p.name)} ${p.isVip ? '👑' : ''} ${p.isAsleep ? '💤' : ''}</div>
            <div class="lobby-player-sub">${p.isVip ? 'Anfitrión VIP' : 'Listo para apostar'}</div>
          </div>
        `;
        grid.appendChild(card);
      });

      if (list.length >= 2) {
        startBtn?.classList.remove('d-none');
        if (statusMsg) statusMsg.textContent = '¡Ventanillas listas! Tocá el botón o dejá que el VIP largue la Carrera 1.';
      } else {
        startBtn?.classList.add('d-none');
        if (statusMsg) statusMsg.textContent = `Esperando al menos 2 apostadores para abrir las gateras (${list.length}/2)...`;
      }
    },

    broadcastRoster() {
      const list = this.state.players.map(p => ({
        id: p.id,
        name: p.name,
        initials: p.initials,
        color: p.color,
        isVip: p.isVip
      }));
      this.broadcast({
        type: 'ROSTER_UPDATE',
        players: list,
        canStart: list.length >= 2,
        config: this.state.config
      });
    },

    beginRace(raceNum) {
      clearInterval(this.rollTimer);
      clearInterval(this.vipDraftTimer);
      clearTimeout(this.vipAdvanceTimeout);

      const res = ENGINE.startRace(this.state, raceNum);
      if (!res.ok) return;

      this.showTvView('tvViewRace');
      SoundEffects.playStartingBell();

      document.getElementById('tvRaceNumberBadge').textContent =
        `CARRERA ${this.state.raceNumber} DE ${this.state.config.totalRaces}`;
      document.getElementById('tvRollsCountBadge').textContent = 'Tiradas: 0';
      document.getElementById('tvDie1').textContent = '?';
      document.getElementById('tvDie2').textContent = '?';
      document.getElementById('tvDiceSum').textContent = '—';
      document.getElementById('tvStreakBadge').classList.add('d-none');

      const winLight = document.getElementById('tvWindowLight');
      winLight.className = 'window-traffic-light status-open';
      document.getElementById('tvWindowText').textContent = '🟢 VENTANILLA ABIERTA';
      document.getElementById('tvCommentaryBar').textContent =
        `🔔 ¡Se abren los portones de la Carrera ${this.state.raceNumber}! Hagan sus apuestas en vivo.`;

      this.buildRaceDomOnce();
      this.renderTvPlayersStrip();

      // Enviar estado completo de inicio de carrera personalizado a cada jugador
      this.state.players.forEach(p => {
        const conn = this.connsByPlayerId.get(p.id);
        this.sendToConn(conn, this.buildFullSyncPayload(p));
      });

      const intervalMs = ENGINE.SPEED_PRESETS[this.state.config.speed].ms;
      this.rollTimer = setInterval(() => {
        this.executeRaceTick();
      }, intervalMs);
    },

    buildRaceDomOnce() {
      // 1. Header columnas 0..15
      const headerRow = document.getElementById('tvTrackHeaderRow');
      if (headerRow) {
        let html = '<span class="track-col-num">PISTA</span>';
        for (let c = 0; c <= CARDS.TRACK_FINISH_POS; c++) {
          const cls = c === CARDS.TRACK_FINISH_POS ? 'is-finish' : (c >= CARDS.TRACK_RED_LINE_POS ? 'is-redzone' : '');
          html += `<span class="track-col-num ${cls}">${c === 0 ? 'S' : (c === 15 ? '🏁' : c)}</span>`;
        }
        headerRow.innerHTML = html;
      }

      // 2. 9 carriles × 16 casillas + nodos únicos de caballos SVG
      const lanesList = document.getElementById('tvTrackLanesList');
      if (lanesList) {
        lanesList.innerHTML = '';
        this.state.horses.forEach(h => {
          const lane = document.createElement('div');
          lane.className = 'track-lane';

          const dorsal = document.createElement('div');
          dorsal.className = 'lane-dorsal';
          const textColor = CARDS.HORSE_BY_ID[h.id].textDark;
          dorsal.innerHTML = `
            <span class="dorsal-badge" style="background:${h.hex}; color:${textColor};">${escapeHtml(h.label)}</span>
            <span class="dorsal-bonus">+${h.streakBonus}</span>
          `;

          const cellsArea = document.createElement('div');
          cellsArea.className = 'lane-cells-area';
          for (let c = 0; c <= CARDS.TRACK_FINISH_POS; c++) {
            const cell = document.createElement('div');
            cell.className = `lane-cell ${c === CARDS.TRACK_FINISH_POS ? 'is-finish' : ''}`;
            cellsArea.appendChild(cell);
          }

          const sprite = document.createElement('div');
          sprite.className = 'horse-sprite';
          sprite.id = `horseSprite_${h.id}`;
          sprite.style.left = `${(0.5 / 16) * 100}%`;
          sprite.innerHTML = buildHorseSvgHtml(h);
          cellsArea.appendChild(sprite);

          lane.appendChild(dorsal);
          lane.appendChild(cellsArea);
          lanesList.appendChild(lane);
        });
      }

      // 3. Matriz de Apuestas (9 × WIN/PLACE/SHOW A/B)
      const matrixEl = document.getElementById('tvBetMatrix');
      if (matrixEl) {
        matrixEl.innerHTML = '';
        CARDS.HORSES.forEach(h => {
          const row = document.createElement('div');
          row.className = 'matrix-row';

          const pill = document.createElement('div');
          pill.className = 'matrix-horse-pill';
          pill.style.background = h.hex;
          pill.style.color = h.textDark;
          pill.textContent = h.label;
          row.appendChild(pill);

          ['win', 'place', 'show'].forEach(tier => {
            const cell = document.createElement('div');
            cell.className = 'matrix-cell';
            ['A', 'B'].forEach(spot => {
              const slotId = `h_${h.id}_${tier}_${spot}`;
              const slot = this.state.slotsById[slotId];
              cell.appendChild(this.createTvSlotNode(slot));
            });
            row.appendChild(cell);
          });

          matrixEl.appendChild(row);
        });
      }

      // 4. Colores + Prop + Exóticas
      const colorsRow = document.getElementById('tvColorSlotsRow');
      if (colorsRow) {
        colorsRow.innerHTML = '';
        CARDS.COLOR_GROUPS.forEach(cg => {
          const card = document.createElement('div');
          card.className = 'tv-color-card';
          card.innerHTML = `<div class="tv-color-card-title" style="color:${cg.hex};">${escapeHtml(cg.title)}</div>`;
          const spotsWrap = document.createElement('div');
          spotsWrap.className = 'tv-color-spots';
          ['A', 'B'].forEach(sp => {
            const slot = this.state.slotsById[`color_${cg.colorGroup}_${sp}`];
            spotsWrap.appendChild(this.createTvSlotNode(slot));
          });
          card.appendChild(spotsWrap);
          colorsRow.appendChild(card);
        });
      }

      const specialsRow = document.getElementById('tvSpecialCardsRow');
      const specialsWrap = document.getElementById('tvSpecialsBoardWrap');
      if (specialsRow) {
        specialsRow.innerHTML = '';
        const combined = this.state.propCards.concat(this.state.exoticCards);
        specialsWrap.classList.toggle('d-none', false);
        combined.forEach(card => {
          const slot = this.state.slotsById[card.id];
          const el = document.createElement('div');
          el.className = `tv-special-card kind-${card.kind}`;
          el.innerHTML = `
            <div class="special-info">
              <div class="special-title">${card.kind === 'exotic' ? '🌟 ' : ''}${escapeHtml(card.title)}</div>
              <div class="special-desc">${escapeHtml(card.description)}</div>
            </div>
          `;
          el.appendChild(this.createTvSlotNode(slot));
          specialsRow.appendChild(el);
        });
      }
    },

    createTvSlotNode(slot) {
      const box = document.createElement('div');
      box.className = 'tv-slot-box';
      box.id = `tv_slot_${slot.slotId}`;
      box.innerHTML = `
        <span class="slot-odds">×${slot.mult}</span>
        <span class="slot-pen">-$${slot.penalty}</span>
      `;
      return box;
    },

    updateTvSlotDom(slotId, occupant) {
      const el = document.getElementById(`tv_slot_${slotId}`);
      if (!el || !occupant) return;
      el.classList.add('is-claimed');
      el.style.backgroundColor = occupant.color;
      el.style.color = occupant.textColor;
      el.innerHTML = `<span>${escapeHtml(occupant.initials)} ${escapeHtml(occupant.label)}</span>`;
    },

    renderTvPlayersStrip() {
      const strip = document.getElementById('tvPlayersStrip');
      if (!strip || !this.state) return;
      strip.innerHTML = '';

      this.state.players.forEach(p => {
        const chip = document.createElement('div');
        chip.className = 'player-live-chip';
        const dots = p.tokens.map(t => `<span class="tok-dot ${t.used ? '' : 'free'}" title="Ficha ${escapeHtml(t.label)}"></span>`).join('');
        chip.innerHTML = `
          <span class="chip-color-dot" style="background:${p.color};"></span>
          <span>${escapeHtml(p.name)} ${p.isAsleep ? '💤' : ''}</span>
          <span class="chip-money">$${p.money}</span>
          <span class="chip-tokens-dots">${dots}</span>
        `;
        strip.appendChild(chip);
      });
    },

    executeRaceTick() {
      if (!this.state || this.state.phase !== 'racing') return;

      const res = ENGINE.rollAndAdvance(this.state);
      if (!res.ok) return;
      const r = res.roll;

      // Dados y animaciones
      const d1 = document.getElementById('tvDie1');
      const d2 = document.getElementById('tvDie2');
      d1.classList.remove('rolling');
      d2.classList.remove('rolling');
      void d1.offsetWidth;
      d1.classList.add('rolling');
      d2.classList.add('rolling');
      d1.textContent = r.d1;
      d2.textContent = r.d2;

      document.getElementById('tvDiceSum').textContent = `${r.sum} → #${r.horseLabel}`;
      document.getElementById('tvRollsCountBadge').textContent = `Tiradas: ${this.state.totalRolls}`;

      const streakBadge = document.getElementById('tvStreakBadge');
      if (r.isStreakTriggered) {
        streakBadge.textContent = `🔥 ¡RACHA +${r.bonusApplied}!`;
        streakBadge.classList.remove('d-none');
        SoundEffects.playStreak();
      } else {
        streakBadge.classList.add('d-none');
        SoundEffects.playDiceRoll();
      }

      // Animar SOLO el nodo del caballo correspondiente sin tocar los demás carriles
      const sprite = document.getElementById(`horseSprite_${r.horseId}`);
      if (sprite) {
        const clamped = Math.min(CARDS.TRACK_FINISH_POS, r.newPos);
        sprite.style.left = `${((clamped + 0.5) / 16) * 100}%`;
        sprite.classList.remove('is-galloping');
        void sprite.offsetWidth;
        sprite.classList.add('is-galloping');
      }

      // Relator en vivo
      const commBar = document.getElementById('tvCommentaryBar');
      if (r.isStreakTriggered) {
        commBar.textContent = `🔥 ¡El ${r.horseLabel} mete racha (+${r.bonusApplied}) y salta a la casilla ${Math.min(15, r.newPos)}!`;
      } else {
        commBar.textContent = `🐎 Sale ${r.d1}+${r.d2}=${r.sum}: el caballo ${r.horseLabel} avanza a la casilla ${Math.min(15, r.newPos)}.`;
      }

      // Semáforo Línea Roja
      const winLight = document.getElementById('tvWindowLight');
      const winText = document.getElementById('tvWindowText');
      if (!r.bettingOpen) {
        winLight.className = 'window-traffic-light status-closed';
        winText.textContent = '🚫 ¡NO VA MÁS! VENTANILLA CERRADA';
        if (r.bettingJustClosed) {
          SoundEffects.playNoMoreBets();
          commBar.textContent = '🚫 ¡NO VA MÁS! Tres caballos cruzaron la Línea Roja. ¡Ventanilla cerrada!';
        }
      } else if (r.redLineCount === 2) {
        winLight.className = 'window-traffic-light status-warning';
        winText.textContent = '⚠️ ¡2/3 EN LÍNEA ROJA!';
      } else {
        winLight.className = 'window-traffic-light status-open';
        winText.textContent = r.redLineCount > 0 ? `🟢 ABIERTA (${r.redLineCount}/3)` : '🟢 VENTANILLA ABIERTA';
      }

      // Emitir delta liviano de carrera a celulares
      this.broadcast({
        type: 'RACE_TICK',
        raceNumber: this.state.raceNumber,
        horses: this.state.horses.map(h => ({ id: h.id, pos: h.pos })),
        roll: r,
        bettingOpen: this.state.bettingOpen,
        redLineCount: this.state.redLineCount,
        totalRolls: this.state.totalRolls
      });

      if (res.raceFinished) {
        clearInterval(this.rollTimer);
        this.rollTimer = null;
        SoundEffects.playFinish();
        commBar.textContent = `🏁 ¡LLEGADA A META! ¡Gana el caballo ${r.horseLabel}!`;
        setTimeout(() => {
          this.showPayoutScreen(res.payoutSummary);
        }, 1250);
      }
    },

    showPayoutScreen(summary) {
      if (!summary) return;
      this.showTvView('tvViewPayout');
      SoundEffects.playCashPayout();
      Confetti.burst(2800);

      document.getElementById('tvPayoutRaceBadge').textContent =
        `RESULTADO CARRERA ${summary.raceNumber} DE ${summary.totalRaces}`;

      // Podio oficial
      const podStrip = document.getElementById('tvPayoutPodiumStrip');
      podStrip.innerHTML = '';
      const rr = summary.raceResult;
      const addMedal = (medal, ids) => {
        ids.forEach(id => {
          const h = rr.byId[id];
          const pill = document.createElement('div');
          pill.className = 'podium-horse-pill';
          pill.style.borderColor = h.hex;
          pill.innerHTML = `<span>${medal}</span><span style="color:${h.hex};">Caballo ${escapeHtml(h.label)}</span>`;
          podStrip.appendChild(pill);
        });
      };
      addMedal('🥇 1.º', rr.firstIds);
      addMedal('🥈 2.º', rr.secondIds);
      if (rr.thirdIds.length > 0) addMedal('🥉 3.º', rr.thirdIds);

      // Tabla de pagos
      const tbody = document.getElementById('tvPayoutTableBody');
      tbody.innerHTML = '';
      summary.playerResults.forEach((pr, idx) => {
        const tr = document.createElement('tr');
        const netSign = pr.netDelta >= 0 ? `+$${pr.netDelta}` : `-$${Math.abs(pr.netDelta)}`;
        const netColor = pr.netDelta >= 0 ? '#6ee7b7' : '#fca5a5';
        tr.innerHTML = `
          <td><strong>#${idx + 1}</strong></td>
          <td>
            <span class="chip-color-dot d-inline-block me-2" style="background:${pr.color};"></span>
            <strong>${escapeHtml(pr.name)}</strong>
          </td>
          <td style="color:#6ee7b7; font-weight:700;">+$${pr.winnings}</td>
          <td style="color:#fca5a5; font-weight:700;">-$${pr.penalties}</td>
          <td style="color:${netColor}; font-weight:800;">${netSign}</td>
          <td style="color:#fde047; font-weight:900; font-size:1.15rem;">$${pr.endMoney}</td>
        `;
        tbody.appendChild(tr);
      });

      // Prop/Exotic
      const spPanel = document.getElementById('tvPayoutSpecialsPanel');
      const spList = document.getElementById('tvPayoutSpecialsList');
      spList.innerHTML = '';
      if (summary.specialOutcomes.length === 0) {
        spPanel.classList.add('d-none');
      } else {
        spPanel.classList.remove('d-none');
        summary.specialOutcomes.forEach(so => {
          const row = document.createElement('div');
          row.className = `payout-special-item ${so.won ? 'is-won' : ''}`;
          const claimText = so.claimedBy
            ? `<span class="badge" style="background:${so.claimedBy.color}; color:#07110d;">${escapeHtml(so.claimedBy.name)} (${so.claimedBy.value})</span>`
            : '<span class="small text-muted">Libre</span>';
          row.innerHTML = `
            <div>
              <div class="fw-bold">${so.won ? '✅' : '❌'} ${escapeHtml(so.title)}</div>
              <div class="small text-muted">${escapeHtml(so.description)}</div>
            </div>
            <div class="text-end">${claimText}</div>
          `;
          spList.appendChild(row);
        });
      }

      const nextBtn = document.getElementById('btnTvNextFromPayout');
      if (summary.isLastRace) {
        nextBtn.innerHTML = '<span>🏆 Ver Podio Final</span>';
      } else if (this.state.config.enableVip) {
        nextBtn.innerHTML = '<span>👑 Pasar al Club VIP</span>';
      } else {
        nextBtn.innerHTML = `<span>🔔 Largar Carrera ${this.state.raceNumber + 1}</span>`;
      }

      // Notificar resultado personalizado a cada celular
      this.state.players.forEach(p => {
        const myPayout = summary.playerResults.find(r => r.playerId === p.id);
        const conn = this.connsByPlayerId.get(p.id);
        this.sendToConn(conn, {
          type: 'RACE_PAYOUT',
          raceNumber: summary.raceNumber,
          isLastRace: summary.isLastRace,
          enableVip: this.state.config.enableVip,
          myPayout
        });
      });
    },

    advanceFromPayout() {
      if (!this.state || this.state.phase !== 'payout') return;
      if (this.state.raceNumber >= this.state.config.totalRaces) {
        this.showFinalTournamentPodium();
        return;
      }
      if (this.state.config.enableVip) {
        this.beginVipDraftPhase();
      } else {
        this.beginRace(this.state.raceNumber + 1);
      }
    },

    beginVipDraftPhase() {
      const res = ENGINE.startVipDraft(this.state);
      if (!res.ok) {
        this.beginRace(this.state.raceNumber + 1);
        return;
      }

      this.showTvView('tvViewVipDraft');
      this.vipDraftRemaining = 25;
      document.getElementById('tvVipTimerText').textContent = `${this.vipDraftRemaining}s`;
      this.renderVipDraftGrid();

      // Enviar sus 2 cartas secretas a cada celular
      this.state.players.forEach(p => {
        const entry = this.state.vipChoicesByPlayer[p.id];
        const opts = entry.options.map(id => CARDS.VIP_BY_ID[id]).filter(Boolean);
        const conn = this.connsByPlayerId.get(p.id);
        this.sendToConn(conn, {
          type: 'VIP_DRAFT_START',
          raceNumber: this.state.raceNumber,
          options: opts,
          remainingSec: this.vipDraftRemaining
        });
      });

      clearInterval(this.vipDraftTimer);
      this.vipDraftTimer = setInterval(() => {
        this.vipDraftRemaining -= 1;
        const timerEl = document.getElementById('tvVipTimerText');
        if (timerEl) timerEl.textContent = `${Math.max(0, this.vipDraftRemaining)}s`;
        this.broadcast({ type: 'VIP_DRAFT_TICK', remainingSec: Math.max(0, this.vipDraftRemaining) });

        if (this.vipDraftRemaining <= 0) {
          clearInterval(this.vipDraftTimer);
          this.vipDraftTimer = null;
          this.finalizeVipDraft();
        }
      }, 1000);
    },

    renderVipDraftGrid() {
      const grid = document.getElementById('tvVipStatusGrid');
      if (!grid || !this.state) return;
      grid.innerHTML = '';

      this.state.players.forEach(p => {
        const entry = this.state.vipChoicesByPlayer[p.id];
        const done = Boolean(entry && entry.chosen);
        const card = document.createElement('div');
        card.className = `vip-player-status-card ${done ? 'is-ready' : ''}`;
        card.innerHTML = `
          <div class="d-flex align-items-center gap-2">
            <span class="chip-color-dot" style="background:${p.color};"></span>
            <strong>${escapeHtml(p.name)} ${p.isAsleep ? '💤' : ''}</strong>
          </div>
          <span class="badge ${done ? 'bg-success' : 'bg-secondary'}">
            ${done ? '✅ Lista' : '⏳ Eligiendo'}
          </span>
        `;
        grid.appendChild(card);
      });
    },

    finalizeVipDraft() {
      if (!this.state || this.state.phase !== 'vip_draft') return;
      clearInterval(this.vipDraftTimer);
      clearTimeout(this.vipAdvanceTimeout);
      ENGINE.autoResolvePendingVipDrafts(this.state);
      this.beginRace(this.state.raceNumber + 1);
    },

    showFinalTournamentPodium() {
      clearInterval(this.rollTimer);
      clearInterval(this.vipDraftTimer);
      const summary = ENGINE.finishTournament(this.state);
      this.showTvView('tvViewFinal');
      SoundEffects.playVictory();
      Confetti.burst(5000);

      const champ = summary.standings[0];
      document.getElementById('tvFinalChampionTitle').textContent =
        champ ? `🏆 ¡CAMPEÓN: ${champ.name} ($${champ.money})!` : '🏆 ¡FIN DEL TORNEO!';

      const standingsEl = document.getElementById('tvFinalStandingsList');
      standingsEl.innerHTML = '';
      const medals = ['🥇', '🥈', '🥉'];
      summary.standings.forEach((st, idx) => {
        const vipNames = st.vipCards.map(c => c.icon).join(' ');
        const row = document.createElement('div');
        row.className = 'final-standing-row';
        row.innerHTML = `
          <div class="d-flex align-items-center gap-2">
            <span class="fs-5">${medals[idx] || `#${idx + 1}`}</span>
            <span class="chip-color-dot" style="background:${st.color};"></span>
            <strong>${escapeHtml(st.name)}</strong>
            <span class="small">${vipNames}</span>
          </div>
          <div style="color:#fde047; font-weight:900; font-size:1.25rem;">$${st.money}</div>
        `;
        standingsEl.appendChild(row);
      });

      const awardsEl = document.getElementById('tvFinalAwardsList');
      awardsEl.innerHTML = '';
      const addAward = (icon, title, body) => {
        const box = document.createElement('div');
        box.className = 'final-award-card';
        box.innerHTML = `
          <div class="fw-bold" style="color:var(--accent-gold-bright);">${icon} ${escapeHtml(title)}</div>
          <div class="small mt-1">${body}</div>
        `;
        awardsEl.appendChild(box);
      };

      if (summary.awards.bestSingle) {
        const a = summary.awards.bestSingle;
        addAward('💎', 'Mayor Acierto Único', `<strong>${escapeHtml(a.name)}</strong> cobró <strong>+$${a.value}</strong> en ${escapeHtml(a.detail)}`);
      }
      if (summary.awards.mostFines) {
        const a = summary.awards.mostFines;
        addAward('💸', 'Más Multas Pagadas', `<strong>${escapeHtml(a.name)}</strong> dejó <strong>-$${a.value}</strong> en la ventanilla`);
      }
      if (summary.awards.fastestTrigger) {
        const a = summary.awards.fastestTrigger;
        addAward('⚡', 'Más Rápido al Gatillo', `<strong>${escapeHtml(a.name)}</strong> promedió el puesto de disparo #${a.avgSeq.toFixed(1)}`);
      }

      this.broadcast({ type: 'TOURNAMENT_FINISHED', summary });
    },

    handleRematch() {
      if (!this.state) return;
      clearInterval(this.rollTimer);
      clearInterval(this.vipDraftTimer);
      ENGINE.resetForRematch(this.state);
      this.showTvView('tvViewLobby');
      this.syncConfigButtonsUi();
      this.renderLobbyRoster();
      this.broadcastRoster();
      this.state.players.forEach(p => {
        const conn = this.connsByPlayerId.get(p.id);
        this.sendToConn(conn, this.buildFullSyncPayload(p));
      });
    }
  };

  // ============================================================================
  // CONTROLADOR CELULAR (APUESTAS CONCURRENCIALES Y RECONEXIÓN SIN CORTES)
  // ============================================================================
  const PhoneClient = {
    conn: null,
    playerId: null,
    name: '',
    colorId: 'amber',
    color: '#f59e0b',
    textColor: '#090d16',
    isVip: false,
    _eventsBound: false,
    _toastTimer: null,

    clientState: {
      phase: 'join',
      raceNumber: 0,
      builtRaceNumber: -1,
      bettingOpen: false,
      redLineCount: 0,
      horses: [],
      slotsById: {},
      propCards: [],
      exoticCards: [],
      tokens: [],
      vipCards: [],
      money: 0,
      selectedTokenId: null,
      inFlightByToken: {},
      myBets: [],
      reqCounter: 0
    },

    init(preloadedRoom = '') {
      appMeta.mode = 'PHONE';
      document.getElementById('screenLanding').classList.remove('active');
      document.getElementById('screenLanding').classList.add('d-none');
      document.getElementById('screenPhone').classList.remove('d-none');
      document.getElementById('screenPhone').classList.add('active');

      this.renderColorPicker();
      this.bindEvents();

      const savedRoom = sessionStorage.getItem('rsb_room');
      const savedId = sessionStorage.getItem('rsb_player_id');
      const savedName = sessionStorage.getItem('rsb_name');
      const savedColorId = sessionStorage.getItem('rsb_color_id');

      if (savedId) this.playerId = savedId;

      const roomInput = document.getElementById('inputPhoneRoom');
      if (preloadedRoom) {
        if (roomInput) roomInput.value = preloadedRoom.toUpperCase();
      } else if (savedRoom && roomInput) {
        roomInput.value = savedRoom;
      }

      const nameInput = document.getElementById('inputPhoneName');
      if (savedName && nameInput) nameInput.value = savedName;

      if (savedColorId) this.setPickedColor(savedColorId);

      this.showPhoneView('phoneViewJoin');
    },

    renderColorPicker() {
      const wrap = document.getElementById('phoneColorPicker');
      if (!wrap) return;
      wrap.innerHTML = '';

      CARDS.PLAYER_COLORS.forEach((c, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `color-opt-btn ${idx === 0 ? 'active' : ''}`;
        btn.dataset.colorId = c.id;
        btn.style.backgroundColor = c.hex;
        btn.style.color = c.text;
        btn.setAttribute('role', 'radio');
        btn.setAttribute('aria-checked', idx === 0 ? 'true' : 'false');
        btn.textContent = c.name;
        btn.addEventListener('click', () => {
          this.setPickedColor(c.id);
        });
        wrap.appendChild(btn);
      });
    },

    setPickedColor(colorId) {
      const chosen = CARDS.PLAYER_COLORS.find(c => c.id === colorId) || CARDS.PLAYER_COLORS[0];
      this.colorId = chosen.id;
      this.color = chosen.hex;
      this.textColor = chosen.text;
      const hidden = document.getElementById('inputPhoneColorId');
      if (hidden) hidden.value = chosen.id;

      document.querySelectorAll('#phoneColorPicker .color-opt-btn').forEach(b => {
        const isSel = b.dataset.colorId === chosen.id;
        b.classList.toggle('active', isSel);
        b.setAttribute('aria-checked', isSel ? 'true' : 'false');
      });
    },

    bindEvents() {
      if (this._eventsBound) return;
      this._eventsBound = true;

      document.getElementById('btnPhoneJoin')?.addEventListener('click', () => {
        this.attemptJoin();
      });

      document.getElementById('btnChangeRoomPhone')?.addEventListener('click', () => {
        this.leaveRoomCleanly();
      });

      // Controles VIP lobby celular
      document.querySelectorAll('.btn-m-races').forEach(btn => {
        btn.addEventListener('click', () => {
          this.send({ type: 'VIP_SET_CONFIG', config: { totalRaces: parseInt(btn.dataset.races, 10) } });
        });
      });
      document.querySelectorAll('.btn-m-speed').forEach(btn => {
        btn.addEventListener('click', () => {
          this.send({ type: 'VIP_SET_CONFIG', config: { speed: btn.dataset.speed } });
        });
      });
      document.querySelectorAll('.btn-m-vip').forEach(btn => {
        btn.addEventListener('click', () => {
          this.send({ type: 'VIP_SET_CONFIG', config: { enableVip: btn.dataset.vip === '1' } });
        });
      });
      document.querySelectorAll('.btn-m-specials').forEach(btn => {
        btn.addEventListener('click', () => {
          this.send({ type: 'VIP_SET_CONFIG', config: { enableSpecials: btn.dataset.specials === '1' } });
        });
      });

      document.getElementById('btnPhoneVipStart')?.addEventListener('click', () => {
        this.send({ type: 'VIP_START_MATCH' });
      });

      document.getElementById('btnPhoneVipNextFromPayout')?.addEventListener('click', () => {
        this.send({ type: 'VIP_NEXT_FROM_PAYOUT' });
      });

      document.getElementById('btnPhoneVipRematch')?.addEventListener('click', () => {
        this.send({ type: 'VIP_REMATCH' });
      });

      // Pestañas accesibles (WAI-ARIA tabs + teclado)
      this.bindTabEvents();
    },

    bindTabEvents() {
      const tabMap = [
        { tab: document.getElementById('tabHorses'), panel: document.getElementById('panelHorses') },
        { tab: document.getElementById('tabSpecials'), panel: document.getElementById('panelSpecials') },
        { tab: document.getElementById('tabMyVip'), panel: document.getElementById('panelVip') }
      ];

      const activate = (idx) => {
        tabMap.forEach((item, i) => {
          const active = i === idx;
          if (item.tab) item.tab.setAttribute('aria-selected', active ? 'true' : 'false');
          if (item.panel) item.panel.hidden = !active;
        });
      };

      tabMap.forEach((item, idx) => {
        item.tab?.addEventListener('click', () => activate(idx));
        item.tab?.addEventListener('keydown', (e) => {
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            const next = (idx + 1) % tabMap.length;
            activate(next);
            tabMap[next].tab?.focus();
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            const prev = (idx - 1 + tabMap.length) % tabMap.length;
            activate(prev);
            tabMap[prev].tab?.focus();
          }
        });
      });
    },

    showPhoneView(viewId) {
      ['phoneViewJoin', 'phoneViewLobby', 'phoneViewRace', 'phoneViewPayout', 'phoneViewVipDraft', 'phoneViewFinal'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.toggle('d-none', id !== viewId);
      });
    },

    stripUrlRoomParam() {
      try {
        const u = new URL(window.location.href);
        if (u.searchParams.has('sala')) {
          u.searchParams.delete('sala');
          window.history.replaceState({}, '', u.toString());
        }
      } catch (e) {}
    },

    leaveRoomCleanly() {
      if (peerResilienceClient) peerResilienceClient.stop();
      sessionStorage.removeItem('rsb_room');
      appMeta.roomCode = '';
      this.stripUrlRoomParam();
      clearPeerResources();
      this.showPhoneView('phoneViewJoin');
    },

    attemptJoin() {
      const roomCode = (document.getElementById('inputPhoneRoom')?.value || '').trim().toUpperCase();
      const name = (document.getElementById('inputPhoneName')?.value || '').trim();
      const alertBox = document.getElementById('phoneJoinAlert');

      if (roomCode.length !== 4) {
        if (alertBox) {
          alertBox.textContent = 'Ingresá un código de sala de 4 letras.';
          alertBox.classList.remove('d-none');
        }
        return;
      }
      if (!name) {
        if (alertBox) {
          alertBox.textContent = 'Ingresá tu nombre o apodo.';
          alertBox.classList.remove('d-none');
        }
        return;
      }

      alertBox?.classList.add('d-none');
      appMeta.roomCode = roomCode;
      this.name = name;

      sessionStorage.setItem('rsb_room', roomCode);
      sessionStorage.setItem('rsb_name', name);
      sessionStorage.setItem('rsb_color_id', this.colorId);

      this.connectToTv(roomCode);
    },

    connectToTv(roomCode) {
      if (!roomCode) return;
      clearPeerResources();

      if (!peerResilienceClient && typeof PeerResilience !== 'undefined') {
        peerResilienceClient = PeerResilience.createClient({
          getConn: () => this.conn,
          getPeer: () => appMeta.peer,
          getRoomCode: () => appMeta.roomCode,
          onReconnect: () => {
            if (appMeta.roomCode) this.connectToTv(appMeta.roomCode);
          },
          onStateSync: (payload) => {
            this.applyFullStateSync(payload);
          }
        });
      }
      if (peerResilienceClient) peerResilienceClient.start();
      if (typeof PeerResilience !== 'undefined') PeerResilience.enableWakeLock();

      const peer = new Peer({ debug: 1 });
      appMeta.peer = peer;

      peer.on('open', () => {
        const conn = peer.connect(PEER_PREFIX + roomCode, { reliable: true });
        this.conn = conn;

        conn.on('open', () => {
          if (peerResilienceClient) peerResilienceClient.onConnected();
          const savedId = sessionStorage.getItem('rsb_player_id') || this.playerId;
          this.send({
            type: 'JOIN_GAME',
            payload: {
              playerId: savedId,
              name: this.name,
              colorId: this.colorId
            }
          });
        });

        conn.on('data', (data) => {
          try {
            this.handleTvMessage(data);
          } catch (err) {
            console.error('Error mensaje TV en celular:', err);
          }
        });

        conn.on('close', () => {
          if (this.conn !== conn) return;
          if (peerResilienceClient && appMeta.roomCode) {
            peerResilienceClient.checkConnectionInstantly();
          } else {
            this.handlePeerUnavailable(roomCode);
          }
        });

        conn.on('error', () => {
          if (this.conn !== conn) return;
          if (peerResilienceClient && appMeta.roomCode) {
            peerResilienceClient.checkConnectionInstantly();
          } else {
            this.handlePeerUnavailable(roomCode);
          }
        });
      });

      peer.on('error', (err) => {
        console.error('Peer Celular error:', err);
        if (err.type === 'peer-unavailable') {
          this.handlePeerUnavailable(roomCode);
        } else {
          const alertBox = document.getElementById('phoneJoinAlert');
          if (alertBox) {
            alertBox.textContent = 'Error de conexión con el servidor PeerJS. Reintentá.';
            alertBox.classList.remove('d-none');
          }
        }
      });
    },

    handlePeerUnavailable(roomCode) {
      if (peerResilienceClient) peerResilienceClient.stop();
      sessionStorage.removeItem('rsb_room');
      appMeta.roomCode = '';
      this.stripUrlRoomParam();
      clearPeerResources();
      this.showPhoneView('phoneViewJoin');

      const alertBox = document.getElementById('phoneJoinAlert');
      if (alertBox) {
        alertBox.innerHTML = `⚠️ La sala <strong>${escapeHtml(roomCode)}</strong> ya no existe o la TV cerró la mesa.`;
        alertBox.classList.remove('d-none');
      }
    },

    send(msg) {
      if (!this.conn || !this.conn.open || !msg) return;
      try {
        const pid = this.playerId || sessionStorage.getItem('rsb_player_id');
        const out = (pid && msg.type !== 'JOIN_GAME' && msg.type !== 'PING')
          ? Object.assign({}, msg, { playerId: pid })
          : msg;
        this.conn.send(out);
      } catch (e) {}
    },

    handleTvMessage(msg) {
      if (!msg || !msg.type) return;
      if (peerResilienceClient && peerResilienceClient.handleIncomingData(msg)) return;

      switch (msg.type) {
        case 'FULL_STATE_SYNC':
          this.applyFullStateSync(msg.payload || msg);
          break;
        case 'JOIN_ACCEPTED':
          this.playerId = msg.playerId;
          this.name = msg.name;
          this.colorId = msg.colorId;
          this.color = msg.color;
          this.textColor = msg.textColor;
          this.isVip = msg.isVip;

          sessionStorage.setItem('rsb_player_id', this.playerId);
          sessionStorage.setItem('rsb_color_id', this.colorId);

          document.getElementById('headerRoomCode').textContent = msg.roomCode;
          document.getElementById('roomBadgeWrap').classList.remove('d-none');
          document.getElementById('phoneLobbyRoom').textContent = msg.roomCode;
          document.getElementById('phoneLobbyName').textContent = this.name;
          const av = document.getElementById('phoneLobbyAvatar');
          av.textContent = (this.name.substring(0, 2) || 'J').toUpperCase();
          av.style.backgroundColor = this.color;
          av.style.color = this.textColor;

          this.syncVipVisibility();
          this.applyConfigSync(msg.config);
          break;
        case 'JOIN_REJECTED': {
          if (peerResilienceClient) peerResilienceClient.stop();
          clearPeerResources();
          appMeta.roomCode = '';
          this.showPhoneView('phoneViewJoin');
          const alertBox = document.getElementById('phoneJoinAlert');
          if (alertBox) {
            alertBox.textContent = msg.reason || 'Ingreso rechazado.';
            alertBox.classList.remove('d-none');
          }
          break;
        }
        case 'ASSIGNED_VIP':
          this.isVip = true;
          this.syncVipVisibility();
          break;
        case 'CONFIG_SYNC':
          this.applyConfigSync(msg.config);
          break;
        case 'ROSTER_UPDATE':
          this.renderLobbyRoster(msg);
          break;
        case 'RACE_TICK':
          this.onRaceTick(msg);
          break;
        case 'BET_ACCEPTED':
          this.onBetAccepted(msg);
          break;
        case 'BET_REJECTED':
          this.onBetRejected(msg);
          break;
        case 'SLOT_CLAIMED':
          this.onSlotClaimed(msg);
          break;
        case 'RACE_PAYOUT':
          this.renderPayoutView(msg);
          break;
        case 'VIP_DRAFT_START':
          this.renderVipDraftView(msg.options, null, msg.remainingSec);
          break;
        case 'VIP_DRAFT_TICK': {
          const el = document.getElementById('phoneVipDraftTimer');
          if (el) el.textContent = `⏳ ${msg.remainingSec}s para elegir`;
          break;
        }
        case 'VIP_PICK_CONFIRMED':
          if (msg.player) {
            this.clientState.money = msg.player.money;
            this.clientState.vipCards = (msg.player.vipCards || []).map(id => CARDS.VIP_BY_ID[id]).filter(Boolean);
          }
          document.getElementById('phoneVipOptionsList').classList.add('d-none');
          document.getElementById('phoneVipChosenMsg').classList.remove('d-none');
          break;
        case 'TOURNAMENT_FINISHED':
          this.renderFinalView(msg.summary);
          break;
      }
    },

    syncVipVisibility() {
      document.getElementById('phoneVipLobbyBox')?.classList.toggle('d-none', !this.isVip);
      document.getElementById('phoneWaitLobbyBox')?.classList.toggle('d-none', this.isVip);
      document.getElementById('phoneLobbyRole').textContent = this.isVip ? '👑 Anfitrión VIP' : 'Apostador en mesa';
    },

    applyConfigSync(cfg) {
      if (!cfg) return;
      document.querySelectorAll('.btn-m-races').forEach(b => {
        b.classList.toggle('active', parseInt(b.dataset.races, 10) === cfg.totalRaces);
      });
      document.querySelectorAll('.btn-m-speed').forEach(b => {
        b.classList.toggle('active', b.dataset.speed === cfg.speed);
      });
      document.querySelectorAll('.btn-m-vip').forEach(b => {
        b.classList.toggle('active', (b.dataset.vip === '1') === cfg.enableVip);
      });
      document.querySelectorAll('.btn-m-specials').forEach(b => {
        b.classList.toggle('active', (b.dataset.specials === '1') === cfg.enableSpecials);
      });
    },

    renderLobbyRoster(data) {
      const countEl = document.getElementById('phoneLobbyPlayersCount');
      const listEl = document.getElementById('phoneLobbyPlayersList');
      const btnStart = document.getElementById('btnPhoneVipStart');
      if (countEl) countEl.textContent = data.players.length;
      if (listEl) {
        listEl.innerHTML = '';
        data.players.forEach(p => {
          const pill = document.createElement('span');
          pill.className = 'phone-player-pill';
          pill.innerHTML = `
            <span class="chip-color-dot" style="background:${p.color};"></span>
            <span>${escapeHtml(p.name)} ${p.isVip ? '👑' : ''}</span>
          `;
          listEl.appendChild(pill);
        });
      }
      if (btnStart) {
        btnStart.disabled = !data.canStart;
        btnStart.innerHTML = data.canStart
          ? '<span>🔔 ¡Largar Carrera 1!</span>'
          : `<span>🔔 Esperando jugadores (${data.players.length}/2)</span>`;
      }
    },

    applyFullStateSync(data) {
      if (!data || !data.phase) return;
      const cs = this.clientState;
      cs.phase = data.phase;

      if (data.myPlayer) {
        this.isVip = data.myPlayer.isVip;
        this.color = data.myPlayer.color;
        this.textColor = data.myPlayer.textColor;
        cs.money = data.myPlayer.money;
        cs.tokens = data.myPlayer.tokens || [];
        cs.vipCards = data.myPlayer.vipCards || [];
        cs.inFlightByToken = {};
        this.syncVipVisibility();
      }

      if (data.phase === 'lobby') {
        cs.builtRaceNumber = -1;
        this.applyConfigSync(data.config);
        this.showPhoneView('phoneViewLobby');
        return;
      }

      if (data.phase === 'racing') {
        cs.raceNumber = data.raceNumber;
        cs.bettingOpen = data.bettingOpen;
        cs.redLineCount = data.redLineCount;
        cs.horses = data.horses || [];
        cs.propCards = data.propCards || [];
        cs.exoticCards = data.exoticCards || [];
        cs.slotsById = {};
        cs.myBets = [];
        (data.slots || []).forEach(sl => {
          cs.slotsById[sl.slotId] = sl;
          if (sl.occupiedBy && sl.occupiedBy.playerId === this.playerId) {
            cs.myBets.push({ slotId: sl.slotId, title: sl.title, label: sl.occupiedBy.label });
          }
        });

        this.showPhoneView('phoneViewRace');
        this.renderRaceHud();
        if (cs.builtRaceNumber !== cs.raceNumber) {
          this.buildRaceBoardOnce();
          cs.builtRaceNumber = cs.raceNumber;
        } else {
          // Sincronizar ocupantes y progreso en el DOM existente sin destruir scroll
          Object.values(cs.slotsById).forEach(sl => this.patchSlotInPlace(sl.slotId, sl.occupiedBy));
          cs.horses.forEach(h => {
            const bar = document.getElementById(`m_hprog_${h.id}`);
            if (bar) {
              bar.style.width = `${Math.min(100, Math.round((h.pos / CARDS.TRACK_FINISH_POS) * 100))}%`;
            }
          });
        }
        this.selectNextAvailableToken();
        this.renderTokenDock();
        this.renderMyVipAndBetsTab();
        this.updateMiniLeaders();
        return;
      }

      if (data.phase === 'payout') {
        this.renderPayoutView({
          raceNumber: data.raceNumber,
          isLastRace: data.config ? data.raceNumber >= data.config.totalRaces : false,
          enableVip: data.config ? data.config.enableVip : true,
          myPayout: data.myPayout
        });
        return;
      }

      if (data.phase === 'vip_draft' && data.vipDraft) {
        this.renderVipDraftView(data.vipDraft.options, data.vipDraft.chosen, data.vipDraft.remainingSec);
        return;
      }

      if (data.phase === 'finished' && data.tournamentResult) {
        this.renderFinalView(data.tournamentResult);
      }
    },

    renderRaceHud() {
      const cs = this.clientState;
      document.getElementById('phoneRaceColorDot').style.backgroundColor = this.color;
      document.getElementById('phoneRaceName').textContent = this.name;
      document.getElementById('phoneRaceBalance').textContent = `$${cs.money}`;

      const badge = document.getElementById('phoneWindowBadge');
      if (!cs.bettingOpen) {
        badge.className = 'hud-window-badge status-closed';
        badge.textContent = '🚫 CERRADA';
      } else if (cs.redLineCount === 2) {
        badge.className = 'hud-window-badge status-warning';
        badge.textContent = '⚠️ 2/3 LÍNEA';
      } else {
        badge.className = 'hud-window-badge status-open';
        badge.textContent = cs.redLineCount > 0 ? `🟢 ABIERTA (${cs.redLineCount}/3)` : '🟢 ABIERTA';
      }
    },

    updateMiniLeaders() {
      const el = document.getElementById('phoneMiniLeaders');
      if (!el || !this.clientState.horses.length) return;
      const top = this.clientState.horses.slice().sort((a, b) => b.pos - a.pos).slice(0, 3);
      const medals = ['🥇', '🥈', '🥉'];
      el.textContent = top.map((h, i) => `${medals[i]} ${h.label} (${Math.min(15, h.pos)})`).join('  ·  ');
    },

    buildRaceBoardOnce() {
      const cs = this.clientState;
      const horsesList = document.getElementById('phoneHorsesList');
      if (horsesList) {
        horsesList.innerHTML = '';
        CARDS.HORSES.forEach(h => {
          const hState = cs.horses.find(x => x.id === h.id) || { pos: 0 };
          const pct = Math.min(100, Math.round((hState.pos / CARDS.TRACK_FINISH_POS) * 100));

          const row = document.createElement('div');
          row.className = 'mobile-horse-row';

          const badgeCol = document.createElement('div');
          badgeCol.className = 'mobile-horse-badge-col';
          badgeCol.style.backgroundColor = h.hex;
          badgeCol.style.color = h.textDark;
          badgeCol.innerHTML = `
            <span class="mobile-horse-num">${escapeHtml(h.label)}</span>
            <div class="mobile-horse-prog-bg">
              <div class="mobile-horse-prog-fill" id="m_hprog_${h.id}" style="width:${pct}%;"></div>
            </div>
          `;
          row.appendChild(badgeCol);

          ['win', 'place', 'show'].forEach(tier => {
            const stack = document.createElement('div');
            stack.className = 'mobile-slot-stack';
            ['A', 'B'].forEach(sp => {
              const slotId = `h_${h.id}_${tier}_${sp}`;
              const slot = cs.slotsById[slotId];
              if (slot) stack.appendChild(this.createMobileSlotBtn(slot));
            });
            row.appendChild(stack);
          });

          horsesList.appendChild(row);
        });
      }

      // Colores + Especiales
      const colorsGrid = document.getElementById('phoneColorBetsGrid');
      if (colorsGrid) {
        colorsGrid.innerHTML = '';
        CARDS.COLOR_GROUPS.forEach(cg => {
          const card = document.createElement('div');
          card.className = 'mobile-color-card';
          card.innerHTML = `
            <div>
              <div class="fw-bold" style="color:${cg.hex}; font-size:0.9rem;">${escapeHtml(cg.title)}</div>
              <div class="small text-muted">${escapeHtml(cg.subtitle)}</div>
            </div>
          `;
          const spots = document.createElement('div');
          spots.className = 'mobile-color-spots';
          ['A', 'B'].forEach(sp => {
            const slot = cs.slotsById[`color_${cg.colorGroup}_${sp}`];
            if (slot) spots.appendChild(this.createMobileSlotBtn(slot));
          });
          card.appendChild(spots);
          colorsGrid.appendChild(card);
        });
      }

      const spList = document.getElementById('phoneSpecialCardsList');
      if (spList) {
        spList.innerHTML = '';
        const all = cs.propCards.concat(cs.exoticCards);
        if (all.length === 0) {
          spList.innerHTML = '<div class="text-muted small">Sin cartas Prop/Exóticas habilitadas en esta partida.</div>';
        } else {
          all.forEach(card => {
            const slot = cs.slotsById[card.id];
            if (!slot) return;
            const row = document.createElement('div');
            row.className = `mobile-special-card kind-${card.kind}`;
            row.innerHTML = `
              <div>
                <div class="fw-bold" style="font-size:0.92rem;">${card.kind === 'exotic' ? '🌟 ' : ''}${escapeHtml(card.title)}</div>
                <div class="small text-muted">${escapeHtml(card.description)}</div>
              </div>
            `;
            row.appendChild(this.createMobileSlotBtn(slot));
            spList.appendChild(row);
          });
        }
      }
    },

    createMobileSlotBtn(slot) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = `m_slot_${slot.slotId}`;
      btn.className = 'm-slot-btn';
      btn.dataset.slotId = slot.slotId;
      btn.addEventListener('click', () => {
        this.attemptPlaceBet(slot.slotId);
      });
      this.applySlotButtonContent(btn, slot, slot.occupiedBy);
      return btn;
    },

    applySlotButtonContent(btn, slot, occupant) {
      if (occupant) {
        btn.classList.add('is-taken');
        btn.disabled = true;
        btn.style.backgroundColor = occupant.color;
        btn.style.color = occupant.textColor;
        btn.innerHTML = `<span>${escapeHtml(occupant.initials)} ${escapeHtml(occupant.label)}</span>`;
      } else {
        btn.classList.remove('is-taken');
        btn.disabled = false;
        btn.style.backgroundColor = '';
        btn.style.color = '';
        btn.innerHTML = `
          <span class="m-slot-mult">×${slot.mult}</span>
          <span class="m-slot-pen">-$${slot.penalty}</span>
        `;
      }
    },

    patchSlotInPlace(slotId, occupant) {
      const slot = this.clientState.slotsById[slotId];
      if (!slot) return;
      slot.occupiedBy = occupant || null;
      const btn = document.getElementById(`m_slot_${slotId}`);
      if (btn) {
        this.applySlotButtonContent(btn, slot, occupant);
      }
    },

    selectNextAvailableToken() {
      const cs = this.clientState;
      const cur = cs.tokens.find(t => t.tokenId === cs.selectedTokenId && !t.used && !cs.inFlightByToken[t.tokenId]);
      if (cur) return cur.tokenId;
      const next = cs.tokens.find(t => !t.used && !cs.inFlightByToken[t.tokenId]);
      cs.selectedTokenId = next ? next.tokenId : null;
      return cs.selectedTokenId;
    },

    renderTokenDock() {
      const dock = document.getElementById('phoneTokenDock');
      if (!dock) return;
      const cs = this.clientState;
      const freeCount = cs.tokens.filter(t => !t.used).length;

      if (freeCount === 0) {
        dock.innerHTML = '<div class="dock-empty-msg">✅ ¡Todas tus fichas en juego! Mirá la TV</div>';
        return;
      }

      dock.innerHTML = '';
      cs.tokens.forEach(tok => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `chip-token-btn ${tok.tokenId === cs.selectedTokenId && !tok.used ? 'is-selected' : ''}`;
        btn.disabled = tok.used;
        btn.style.backgroundColor = this.color;
        btn.style.color = this.textColor;
        btn.textContent = tok.label;
        btn.title = tok.safe ? 'Ficha Segura (sin multa)' : `Ficha ${tok.label}`;
        btn.addEventListener('click', () => {
          if (tok.used) return;
          cs.selectedTokenId = tok.tokenId;
          this.renderTokenDock();
        });
        dock.appendChild(btn);
      });
    },

    renderMyVipAndBetsTab() {
      const cs = this.clientState;
      const vipEl = document.getElementById('phoneOwnedVipList');
      if (vipEl) {
        if (!cs.vipCards.length) {
          vipEl.innerHTML = '<div class="small text-muted">Aún no tenés cartas VIP. Se eligen entre carreras.</div>';
        } else {
          vipEl.innerHTML = cs.vipCards.map(c => `
            <div class="vip-mini-card">
              <div class="fw-bold">${c.icon} ${escapeHtml(c.name)} <span class="badge bg-warning text-dark">${escapeHtml(c.badge)}</span></div>
              <div class="small text-muted mt-1">${escapeHtml(c.description)}</div>
            </div>
          `).join('');
        }
      }

      const betsEl = document.getElementById('phoneMyBetsList');
      if (betsEl) {
        if (!cs.myBets.length) {
          betsEl.innerHTML = '<div class="small text-muted">Todavía no colocaste fichas en esta carrera.</div>';
        } else {
          betsEl.innerHTML = cs.myBets.map(b => `
            <div class="mybet-row d-flex justify-content-between align-items-center">
              <span>${escapeHtml(b.title)}</span>
              <span class="badge" style="background:${this.color}; color:${this.textColor};">Ficha ${escapeHtml(b.label)}</span>
            </div>
          `).join('');
        }
      }
    },

    attemptPlaceBet(slotId) {
      const cs = this.clientState;
      if (!cs.bettingOpen) {
        this.showToast('🚫 ¡Ventanilla cerrada! Ya pasaron 3 caballos.', 'err');
        return;
      }

      const slot = cs.slotsById[slotId];
      if (!slot || slot.occupiedBy) {
        this.showToast('⚡ Casilla ocupada.', 'err');
        return;
      }

      const tokenId = this.selectNextAvailableToken();
      if (!tokenId) {
        this.showToast('🪙 No te quedan fichas libres en esta carrera.', 'err');
        return;
      }

      // Bloqueo optimista local de ~150ms por ficha para evitar doble toque accidental
      if (cs.inFlightByToken[tokenId]) return;

      cs.reqCounter += 1;
      const reqId = `req_${this.playerId || 'c'}_${cs.reqCounter}`;
      cs.inFlightByToken[tokenId] = { reqId, ts: Date.now() };
      setTimeout(() => {
        if (cs.inFlightByToken[tokenId] && cs.inFlightByToken[tokenId].reqId === reqId) {
          delete cs.inFlightByToken[tokenId];
        }
      }, 2200);

      this.send({
        type: 'PLACE_BET',
        playerId: this.playerId,
        raceNumber: cs.raceNumber,
        phaseKey: `racing_r${cs.raceNumber}`,
        slotId,
        tokenId,
        clientReqId: reqId
      });
    },

    onBetAccepted(msg) {
      const cs = this.clientState;
      delete cs.inFlightByToken[msg.tokenId];

      const tok = cs.tokens.find(t => t.tokenId === msg.tokenId);
      if (tok) tok.used = true;

      this.patchSlotInPlace(msg.slotId, msg.occupant);
      const slot = cs.slotsById[msg.slotId];
      cs.myBets.push({
        slotId: msg.slotId,
        title: slot ? slot.title : msg.slotId,
        label: msg.occupant ? msg.occupant.label : ''
      });

      this.selectNextAvailableToken();
      this.renderTokenDock();
      this.renderMyVipAndBetsTab();

      if (navigator.vibrate) try { navigator.vibrate(25); } catch (e) {}
      SoundEffects.playChipPlaced();
      this.showToast(`✅ Ficha ${msg.occupant?.label || ''} en ${slot ? slot.title : msg.slotId}`, 'ok');
    },

    onBetRejected(msg) {
      const cs = this.clientState;
      if (msg.tokenId) delete cs.inFlightByToken[msg.tokenId];
      // Liberar también cualquier bloqueo que tuviera ese reqId
      Object.keys(cs.inFlightByToken).forEach(tid => {
        if (cs.inFlightByToken[tid].reqId === msg.clientReqId) {
          delete cs.inFlightByToken[tid];
        }
      });

      if (msg.currentOccupant && msg.slotId) {
        this.patchSlotInPlace(msg.slotId, msg.currentOccupant);
      }

      const btn = document.getElementById(`m_slot_${msg.slotId}`);
      if (btn) {
        btn.classList.remove('shake-error');
        void btn.offsetWidth;
        btn.classList.add('shake-error');
        setTimeout(() => btn.classList.remove('shake-error'), 460);
      }

      if (msg.reason === 'betting_closed') {
        cs.bettingOpen = false;
        this.renderRaceHud();
        this.showToast('🚫 ¡Ventanilla cerrada!', 'err');
      } else if (msg.reason === 'slot_taken' && msg.currentOccupant) {
        this.showToast(`⚡ ¡${msg.currentOccupant.name} te ganó de mano!`, 'err');
      } else {
        this.showToast('⚠️ No se pudo registrar esa ficha.', 'err');
      }

      this.selectNextAvailableToken();
      this.renderTokenDock();
      if (navigator.vibrate) try { navigator.vibrate([40, 30, 40]); } catch (e) {}
    },

    onSlotClaimed(msg) {
      if (msg.raceNumber !== this.clientState.raceNumber) return;
      this.patchSlotInPlace(msg.slotId, msg.occupant);
    },

    onRaceTick(msg) {
      const cs = this.clientState;
      if (msg.raceNumber !== cs.raceNumber) return;
      cs.horses = msg.horses || cs.horses;
      cs.bettingOpen = msg.bettingOpen;
      cs.redLineCount = msg.redLineCount;

      cs.horses.forEach(h => {
        const bar = document.getElementById(`m_hprog_${h.id}`);
        if (bar) {
          bar.style.width = `${Math.min(100, Math.round((h.pos / CARDS.TRACK_FINISH_POS) * 100))}%`;
        }
      });

      this.renderRaceHud();
      this.updateMiniLeaders();
    },

    showToast(text, kind = 'ok') {
      const el = document.getElementById('phoneToastBanner');
      if (!el) return;
      el.className = `phone-toast-banner is-${kind}`;
      el.textContent = text;
      el.classList.remove('d-none');
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => {
        el.classList.add('d-none');
      }, 1500);
    },

    renderPayoutView(data) {
      this.showPhoneView('phoneViewPayout');
      const mp = data.myPayout;
      if (mp) {
        this.clientState.money = mp.endMoney;
        document.getElementById('phonePayoutBadge').textContent = `CIERRE CARRERA ${data.raceNumber}`;
        const sign = mp.netDelta >= 0 ? `+$${mp.netDelta}` : `-$${Math.abs(mp.netDelta)}`;
        document.getElementById('phonePayoutNetTitle').textContent = `${sign} en esta carrera`;
        document.getElementById('phonePayoutNewBalance').textContent = `Saldo: $${mp.endMoney}`;

        const bdEl = document.getElementById('phonePayoutBetsBreakdown');
        const rows = [];
        mp.betDetails.forEach(b => {
          const dSign = b.delta >= 0 ? `+$${b.delta}` : `-$${Math.abs(b.delta)}`;
          rows.push(`
            <div class="payout-bet-row d-flex justify-content-between align-items-center">
              <span>${b.won ? '✅' : '❌'} ${escapeHtml(b.title)} [${escapeHtml(b.tokenLabel)}]</span>
              <strong style="color:${b.delta >= 0 ? '#6ee7b7' : '#fca5a5'};">${dSign}</strong>
            </div>
          `);
        });
        (mp.passiveNotes || []).forEach(n => {
          rows.push(`<div class="payout-bet-row" style="color:#fde047;">👑 ${escapeHtml(n)}</div>`);
        });
        bdEl.innerHTML = rows.length ? rows.join('') : '<div class="text-muted small">Sin apuestas registradas esta carrera.</div>';
      }

      const vipControls = document.getElementById('phoneVipPayoutControls');
      const waitMsg = document.getElementById('phoneWaitPayoutMsg');
      const vipBtn = document.getElementById('btnPhoneVipNextFromPayout');
      if (vipBtn) {
        if (data.isLastRace) vipBtn.innerHTML = '<span>🏆 Ver Podio Final</span>';
        else if (data.enableVip) vipBtn.innerHTML = '<span>👑 Pasar al Club VIP</span>';
        else vipBtn.innerHTML = '<span>🔔 Largar Siguiente Carrera</span>';
      }
      vipControls?.classList.toggle('d-none', !this.isVip);
      waitMsg?.classList.toggle('d-none', this.isVip);
    },

    renderVipDraftView(options, alreadyChosen, remainingSec) {
      this.showPhoneView('phoneViewVipDraft');
      const timerEl = document.getElementById('phoneVipDraftTimer');
      if (timerEl && typeof remainingSec === 'number') {
        timerEl.textContent = `⏳ ${remainingSec}s para elegir`;
      }

      const list = document.getElementById('phoneVipOptionsList');
      const doneMsg = document.getElementById('phoneVipChosenMsg');
      if (alreadyChosen) {
        list.classList.add('d-none');
        doneMsg.classList.remove('d-none');
        return;
      }

      list.classList.remove('d-none');
      doneMsg.classList.add('d-none');
      list.innerHTML = '';

      (options || []).forEach(card => {
        const box = document.createElement('div');
        box.className = 'vip-choice-card';
        box.innerHTML = `
          <div class="vip-choice-head">
            <span class="vip-choice-title">${card.icon} ${escapeHtml(card.name)}</span>
            <span class="vip-choice-badge">${escapeHtml(card.badge)}</span>
          </div>
          <p class="small text-secondary mb-2">${escapeHtml(card.description)}</p>
          <button type="button" class="btn-phone-gold btn-pick-vip" data-card-id="${escapeHtml(card.id)}">
            <span>✨ Elegir esta Carta VIP</span>
          </button>
        `;
        box.querySelector('.btn-pick-vip').addEventListener('click', () => {
          this.send({ type: 'SELECT_VIP_CARD', cardId: card.id });
        });
        list.appendChild(box);
      });
    },

    renderFinalView(summary) {
      this.showPhoneView('phoneViewFinal');
      const st = summary && summary.standings
        ? summary.standings.find(s => s.id === this.playerId)
        : null;
      if (st) {
        document.getElementById('phoneFinalRankTitle').textContent = `Puesto #${st.rank} de ${summary.standings.length}`;
        document.getElementById('phoneFinalMoney').textContent = `$${st.money}`;
        document.getElementById('phoneFinalSummaryText').textContent =
          `Aciertos totales: ${st.totalWins} • Multas pagadas: -$${st.totalPenaltiesPaid}`;
      }
      document.getElementById('btnPhoneVipRematch')?.classList.toggle('d-none', !this.isVip);
    }
  };

  // ============================================================================
  // HEADER, DIALOG Y ARRANQUE PRINCIPAL
  // ============================================================================
  function setupHeaderAndDialog() {
    document.getElementById('btnToggleSound')?.addEventListener('click', () => {
      SoundEffects.toggle();
    });

    const btnFs = document.getElementById('btnToggleFs');
    const fsIcon = document.getElementById('fsIcon');
    const isFs = () => !!(document.fullscreenElement || document.webkitFullscreenElement);

    btnFs?.addEventListener('click', () => {
      if (!isFs()) {
        const el = document.documentElement;
        if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
        else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
      } else {
        if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      }
    });
    const syncFs = () => {
      if (fsIcon) fsIcon.textContent = isFs() ? '🪟' : '📺';
    };
    document.addEventListener('fullscreenchange', syncFs);
    document.addEventListener('webkitfullscreenchange', syncFs);

    // Reglas <dialog> con fallback si falta command/closedBy
    const dialog = document.getElementById('rulesDialog');
    const btnRules = document.getElementById('btnToggleRules');
    if (dialog) {
      if (btnRules && !('commandForElement' in HTMLButtonElement.prototype)) {
        btnRules.addEventListener('click', () => {
          if (!dialog.open) dialog.showModal();
        });
      }
      dialog.addEventListener('close', () => {
        dialog.returnValue = '';
      });
      if (!('closedBy' in HTMLDialogElement.prototype)) {
        let pressedOutside = false;
        const isOutside = (e) => {
          const r = dialog.getBoundingClientRect();
          return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        };
        dialog.addEventListener('pointerdown', (e) => { pressedOutside = isOutside(e); });
        dialog.addEventListener('pointerup', (e) => {
          if (pressedOutside && isOutside(e)) dialog.close();
          pressedOutside = false;
        });
      }
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    Confetti.init();
    setupHeaderAndDialog();

    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('sala');

    if (roomParam) {
      const clean = roomParam.trim().toUpperCase();
      const stored = (sessionStorage.getItem('rsb_room') || '').trim().toUpperCase();
      if (clean !== stored) {
        sessionStorage.setItem('rsb_room', clean);
      }
      PhoneClient.init(clean);
      return;
    }

    document.getElementById('screenLanding')?.classList.add('active');

    document.getElementById('btnSelectTvMode')?.addEventListener('click', () => {
      SoundEffects.init();
      TvHost.init();
    });

    document.getElementById('btnSelectPhoneMode')?.addEventListener('click', (e) => {
      if (e.target.closest('#inputManualRoomCode, #btnManualJoinRoom')) return;
      SoundEffects.init();
      PhoneClient.init();
    });

    const manualInput = document.getElementById('inputManualRoomCode');
    const manualBtn = document.getElementById('btnManualJoinRoom');

    manualInput?.addEventListener('click', (e) => e.stopPropagation());
    manualInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        manualBtn?.click();
      }
    });

    manualBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      SoundEffects.init();
      const code = (manualInput?.value || '').trim().toUpperCase();
      if (code.length === 4) {
        sessionStorage.setItem('rsb_room', code);
        PhoneClient.init(code);
      } else {
        PhoneClient.init();
      }
    });
  });

})();
