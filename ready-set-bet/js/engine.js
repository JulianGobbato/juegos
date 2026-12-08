/**
 * Ready Set Bet - Motor Autoritativo de Carrera, Transacciones Atómicas y Liquidación
 * Funciona en Browser (Host TV) y en Node.js para verificación unitaria y de concurrencia.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    const cards = require('./cards-data.js');
    module.exports = factory(cards);
  } else {
    root.RSBEngine = factory(root.RSBCards);
  }
})(typeof self !== 'undefined' ? self : this, function (CARDS) {
  'use strict';

  const SPEED_PRESETS = {
    relaxed: { id: 'relaxed', label: '🐢 Relajado (3.2s)', ms: 3200 },
    classic: { id: 'classic', label: '🏇 Clásico (2.4s)', ms: 2400 },
    frenetic: { id: 'frenetic', label: '🔥 Frenético (1.8s)', ms: 1800 }
  };

  const BASE_TOKENS = [
    { suffix: '2', value: 2, label: '2' },
    { suffix: '3a', value: 3, label: '3' },
    { suffix: '3b', value: 3, label: '3' },
    { suffix: '4', value: 4, label: '4' },
    { suffix: '5', value: 5, label: '5' }
  ];

  function buildTokensForPlayer(player) {
    const tokens = BASE_TOKENS.map(t => ({
      tokenId: `${player.id}_tok_${t.suffix}`,
      value: t.value,
      label: t.label,
      used: false,
      safe: false,
      starBonus: 0,
      extraRiskPenalty: 0,
      isVipToken: false
    }));

    (player.vipCards || []).forEach((cardId, idx) => {
      const card = CARDS.VIP_BY_ID[cardId];
      if (card && card.category === 'token' && card.tokenSpec) {
        const spec = card.tokenSpec;
        tokens.push({
          tokenId: `${player.id}_viptok_${idx}_${card.id}`,
          value: spec.value,
          label: spec.label,
          used: false,
          safe: Boolean(spec.safe),
          starBonus: spec.starBonus || 0,
          extraRiskPenalty: spec.extraRiskPenalty || 0,
          isVipToken: true
        });
      }
    });

    return tokens;
  }

  function createGameState(configOverrides = {}) {
    return {
      phase: 'lobby', // 'lobby' | 'racing' | 'payout' | 'vip_draft' | 'finished'
      raceNumber: 0,
      config: {
        totalRaces: configOverrides.totalRaces === 3 ? 3 : 4,
        speed: SPEED_PRESETS[configOverrides.speed] ? configOverrides.speed : 'classic',
        enableVip: configOverrides.enableVip !== false,
        enableSpecials: configOverrides.enableSpecials !== false
      },
      players: [],
      horses: [],
      slots: [],
      slotsById: {},
      propCards: [],
      exoticCards: [],
      bettingOpen: false,
      redLineCount: 0,
      streakHorseId: null,
      bonusStreaksCount: 0,
      totalRolls: 0,
      lastRoll: null,
      lastRaceResult: null,
      lastPayoutSummary: null,
      vipChoicesByPlayer: {}, // { playerId: { options: [id1, id2], chosen: cardId|null } }
      vipDeckOrder: [],
      usedPropIds: [],
      usedExoticIds: []
    };
  }

  function getInitials(name) {
    const clean = (name || 'J').trim().toUpperCase();
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).substring(0, 3);
    }
    return clean.substring(0, 3) || 'JUG';
  }

  function addOrReconnectPlayer(state, info) {
    const cleanName = (info.name || 'Jugador').trim().substring(0, 14) || 'Jugador';
    const lower = cleanName.toLowerCase();
    const existing = state.players.find(
      p => (info.playerId && p.id === info.playerId) || (p.name.toLowerCase() === lower)
    );

    if (existing) {
      existing.isAsleep = false;
      if (info.colorId) {
        const chosenColor = CARDS.PLAYER_COLORS.find(c => c.id === info.colorId);
        const colorTaken = chosenColor && state.players.some(o => o.id !== existing.id && o.colorId === chosenColor.id);
        if (chosenColor && !colorTaken) {
          existing.colorId = chosenColor.id;
          existing.color = chosenColor.hex;
          existing.textColor = chosenColor.text;
        }
      }
      return { ok: true, player: existing, reconnected: true };
    }

    if (state.players.length >= 8) {
      return { ok: false, reason: 'La mesa está completa (máximo 8 jugadores).' };
    }

    if (state.phase !== 'lobby') {
      return { ok: false, reason: 'La carrera ya comenzó en esta sala.' };
    }

    const usedColors = new Set(state.players.map(p => p.colorId));
    let colorObj = info.colorId ? CARDS.PLAYER_COLORS.find(c => c.id === info.colorId) : null;
    if (!colorObj || usedColors.has(colorObj.id)) {
      colorObj = CARDS.PLAYER_COLORS.find(c => !usedColors.has(c.id)) || CARDS.PLAYER_COLORS[state.players.length % CARDS.PLAYER_COLORS.length];
    }

    const player = {
      id: info.playerId || ('rsb_' + Math.random().toString(36).substring(2, 9)),
      name: cleanName,
      initials: getInitials(cleanName),
      colorId: colorObj.id,
      color: colorObj.hex,
      textColor: colorObj.text,
      isVip: state.players.length === 0,
      isAsleep: false,
      money: 0,
      vipCards: [],
      tokens: [],
      stats: {
        biggestSingleWin: 0,
        totalWins: 0,
        totalBets: 0,
        totalPenaltiesPaid: 0,
        fastestBetOrderSum: 0,
        fastestBetsCount: 0,
        bestBetLabel: ''
      }
    };
    player.tokens = buildTokensForPlayer(player);
    state.players.push(player);
    return { ok: true, player, reconnected: false };
  }

  function removeLobbyPlayer(state, playerId) {
    if (state.phase !== 'lobby') return null;
    const idx = state.players.findIndex(p => p.id === playerId);
    if (idx === -1) return null;
    const wasVip = state.players[idx].isVip;
    state.players.splice(idx, 1);
    if (wasVip && state.players.length > 0) {
      state.players[0].isVip = true;
      return state.players[0];
    }
    return null;
  }

  function createSlotsForRace(state) {
    const slots = [];
    const horseTiers = ['win', 'place', 'show'];

    // 1. Apuestas por Caballo (9 caballos * 3 tiers * 2 spots = 54 casillas)
    CARDS.HORSES.forEach(horse => {
      horseTiers.forEach(tier => {
        ['A', 'B'].forEach(spot => {
          const cfg = horse.odds[tier][spot];
          const tierLabel = tier === 'win' ? '1.º' : (tier === 'place' ? '1-2' : '1-3');
          slots.push({
            slotId: `h_${horse.id}_${tier}_${spot}`,
            category: 'horse',
            horseId: horse.id,
            horseLabel: horse.label,
            colorGroup: horse.colorGroup,
            tier,
            spot,
            title: `Caballo ${horse.label} (${tierLabel})`,
            mult: cfg.mult,
            penalty: cfg.penalty,
            occupiedBy: null,
            betOrderSeq: 0
          });
        });
      });
    });

    // 2. Apuestas por Color Ganador (3 colores * 2 spots = 6 casillas)
    CARDS.COLOR_GROUPS.forEach(cg => {
      ['A', 'B'].forEach(spot => {
        const cfg = cg.spots[spot];
        slots.push({
          slotId: `color_${cg.colorGroup}_${spot}`,
          category: 'color',
          colorGroup: cg.colorGroup,
          spot,
          title: cg.title,
          mult: cfg.mult,
          penalty: cfg.penalty,
          occupiedBy: null,
          betOrderSeq: 0
        });
      });
    });

    // 3. Cartas Especiales (4 Prop Bets + 2 Exotic Finish) si están activas
    let propCards = [];
    let exoticCards = [];
    if (state.config.enableSpecials) {
      let availProps = CARDS.PROP_BETS.filter(c => !state.usedPropIds.includes(c.id));
      if (availProps.length < 4) {
        state.usedPropIds = [];
        availProps = CARDS.PROP_BETS.slice();
      }
      propCards = CARDS.shuffleCopy(availProps).slice(0, 4);
      propCards.forEach(c => {
        state.usedPropIds.push(c.id);
        slots.push({
          slotId: c.id,
          category: 'prop',
          cardId: c.id,
          title: c.title,
          description: c.description,
          mult: c.mult,
          penalty: c.penalty,
          occupiedBy: null,
          betOrderSeq: 0
        });
      });

      let availExotics = CARDS.EXOTIC_FINISHES.filter(c => !state.usedExoticIds.includes(c.id));
      if (availExotics.length < 2) {
        state.usedExoticIds = [];
        availExotics = CARDS.EXOTIC_FINISHES.slice();
      }
      exoticCards = CARDS.shuffleCopy(availExotics).slice(0, 2);
      exoticCards.forEach(c => {
        state.usedExoticIds.push(c.id);
        slots.push({
          slotId: c.id,
          category: 'exotic',
          cardId: c.id,
          title: c.title,
          description: c.description,
          mult: c.mult,
          penalty: c.penalty,
          occupiedBy: null,
          betOrderSeq: 0
        });
      });
    }

    const slotsById = {};
    slots.forEach(s => { slotsById[s.slotId] = s; });

    state.propCards = propCards.map(c => ({
      id: c.id,
      kind: c.kind,
      title: c.title,
      description: c.description,
      mult: c.mult,
      penalty: c.penalty
    }));
    state.exoticCards = exoticCards.map(c => ({
      id: c.id,
      kind: c.kind,
      title: c.title,
      description: c.description,
      mult: c.mult,
      penalty: c.penalty
    }));
    state.slots = slots;
    state.slotsById = slotsById;
  }

  function startRace(state, raceNumOverride = null) {
    if (state.players.length < 2) {
      return { ok: false, reason: 'Se necesitan al menos 2 jugadores.' };
    }
    state.raceNumber = raceNumOverride || (state.raceNumber + 1);
    state.phase = 'racing';
    state.bettingOpen = true;
    state.redLineCount = 0;
    state.streakHorseId = null;
    state.bonusStreaksCount = 0;
    state.totalRolls = 0;
    state.lastRoll = null;
    state.lastRaceResult = null;
    state.lastPayoutSummary = null;
    state.betSequence = 0;

    state.horses = CARDS.HORSES.map(h => ({
      id: h.id,
      label: h.label,
      sums: h.sums.slice(),
      colorGroup: h.colorGroup,
      colorName: h.colorName,
      hex: h.hex,
      streakBonus: h.streakBonus,
      pos: 0,
      rollsCount: 0,
      bonusMoves: 0
    }));

    state.players.forEach(p => {
      p.tokens = buildTokensForPlayer(p);
    });

    createSlotsForRace(state);
    return { ok: true, raceNumber: state.raceNumber };
  }

  /**
   * Transacción atómica y síncrona en el Host autoritativo.
   */
  function tryPlaceBet(state, payload) {
    if (!payload || typeof payload !== 'object') {
      return { ok: false, reason: 'invalid_payload' };
    }

    if (state.phase !== 'racing' || state.bettingOpen !== true) {
      return {
        ok: false,
        reason: 'betting_closed',
        slotId: payload.slotId,
        clientReqId: payload.clientReqId
      };
    }

    if (payload.raceNumber !== state.raceNumber) {
      return {
        ok: false,
        reason: 'stale_race',
        slotId: payload.slotId,
        clientReqId: payload.clientReqId
      };
    }

    const player = state.players.find(p => p.id === payload.playerId);
    if (!player) {
      return { ok: false, reason: 'unknown_player', clientReqId: payload.clientReqId };
    }

    const token = player.tokens.find(t => t.tokenId === payload.tokenId);
    if (!token || token.used) {
      return {
        ok: false,
        reason: 'token_used',
        slotId: payload.slotId,
        tokenId: payload.tokenId,
        clientReqId: payload.clientReqId
      };
    }

    const slot = state.slotsById[payload.slotId];
    if (!slot) {
      return {
        ok: false,
        reason: 'unknown_slot',
        slotId: payload.slotId,
        clientReqId: payload.clientReqId
      };
    }

    if (slot.occupiedBy !== null) {
      return {
        ok: false,
        reason: 'slot_taken',
        slotId: payload.slotId,
        tokenId: payload.tokenId,
        currentOccupant: slot.occupiedBy,
        clientReqId: payload.clientReqId
      };
    }

    // Escritura atómica en el mismo tick síncrono
    state.betSequence = (state.betSequence || 0) + 1;
    const occupant = {
      playerId: player.id,
      name: player.name,
      color: player.color,
      textColor: player.textColor,
      initials: player.initials,
      tokenId: token.tokenId,
      value: token.value,
      label: token.label,
      isSafe: Boolean(token.safe),
      starBonus: token.starBonus || 0,
      extraRiskPenalty: token.extraRiskPenalty || 0,
      placedAtRedLineCount: state.redLineCount,
      placedAtRoll: state.totalRolls,
      seq: state.betSequence
    };

    slot.occupiedBy = occupant;
    slot.betOrderSeq = state.betSequence;
    token.used = true;

    player.stats.totalBets += 1;
    player.stats.fastestBetOrderSum += state.betSequence;
    player.stats.fastestBetsCount += 1;

    return {
      ok: true,
      slotId: slot.slotId,
      tokenId: token.tokenId,
      occupant,
      placedAtRedLineCount: state.redLineCount,
      clientReqId: payload.clientReqId
    };
  }

  function computeRaceStandings(horses, bonusStreaksCount = 0, totalRolls = 0) {
    const sortedDesc = horses.slice().sort((a, b) => b.pos - a.pos);
    const firstPos = sortedDesc[0] ? sortedDesc[0].pos : 0;
    const firstIds = sortedDesc.filter(h => h.pos === firstPos).map(h => h.id);

    const remainingAfterFirst = sortedDesc.filter(h => !firstIds.includes(h.id));
    let secondPos = 0;
    let secondIds = [];
    let thirdPos = null;
    let thirdIds = [];

    if (remainingAfterFirst.length > 0) {
      secondPos = remainingAfterFirst[0].pos;
      secondIds = remainingAfterFirst.filter(h => h.pos === secondPos).map(h => h.id);

      // Si hubo 1 único 2.º puesto, los empatados en la siguiente posición son 3.º.
      // Si 2+ empataron en 2.º (o más en 1.º/2.º combinados), cubren el podio y no hay 3.º.
      if (firstIds.length === 1 && secondIds.length === 1) {
        const remainingAfterSecond = remainingAfterFirst.filter(h => !secondIds.includes(h.id));
        if (remainingAfterSecond.length > 0) {
          thirdPos = remainingAfterSecond[0].pos;
          thirdIds = remainingAfterSecond.filter(h => h.pos === thirdPos).map(h => h.id);
        }
      }
    }

    const byId = {};
    horses.forEach(h => { byId[h.id] = h; });

    const pastRedLineIds = horses
      .filter(h => h.pos >= CARDS.TRACK_RED_LINE_POS)
      .map(h => h.id);

    return {
      horses: horses.map(h => Object.assign({}, h)),
      byId,
      firstIds,
      secondIds,
      thirdIds,
      placeIds: firstIds.concat(secondIds),
      showIds: firstIds.concat(secondIds, thirdIds),
      firstPos,
      secondPos,
      thirdPos,
      redLineCount: pastRedLineIds.length,
      pastRedLineIds,
      bonusStreaksCount,
      totalRolls
    };
  }

  function rollAndAdvance(state, fixedDice = null) {
    if (state.phase !== 'racing') {
      return { ok: false, reason: 'not_racing' };
    }

    const d1 = fixedDice ? fixedDice[0] : (Math.floor(Math.random() * 6) + 1);
    const d2 = fixedDice ? fixedDice[1] : (Math.floor(Math.random() * 6) + 1);
    const sum = d1 + d2;

    const horse = state.horses.find(h => h.sums.includes(sum));
    if (!horse) return { ok: false, reason: 'invalid_dice' };

    state.totalRolls += 1;
    const prevPos = horse.pos;
    let steps = 1;
    let bonusApplied = 0;
    let isStreakMatch = false;

    if (state.streakHorseId === horse.id) {
      isStreakMatch = true;
      bonusApplied = horse.streakBonus;
      steps = 1 + bonusApplied;
      // Reglamento oficial: tras aplicar el bono consecutivo se resetea la racha
      state.streakHorseId = null;
      if (bonusApplied > 0) {
        state.bonusStreaksCount += 1;
        horse.bonusMoves += 1;
      }
    } else {
      state.streakHorseId = horse.id;
    }

    horse.pos = prevPos + steps;
    horse.rollsCount += 1;

    const newRedLineCount = state.horses.filter(h => h.pos >= CARDS.TRACK_RED_LINE_POS).length;
    state.redLineCount = newRedLineCount;

    const raceFinished = horse.pos >= CARDS.TRACK_FINISH_POS;
    const wasBettingOpen = state.bettingOpen;
    let bettingJustClosed = false;

    if (state.bettingOpen && (newRedLineCount >= 3 || raceFinished)) {
      state.bettingOpen = false;
      bettingJustClosed = wasBettingOpen;
    }

    const rollInfo = {
      d1,
      d2,
      sum,
      horseId: horse.id,
      horseLabel: horse.label,
      colorGroup: horse.colorGroup,
      hex: horse.hex,
      prevPos,
      newPos: horse.pos,
      steps,
      bonusApplied,
      isStreakTriggered: bonusApplied > 0,
      isStreakMatch,
      redLineCount: state.redLineCount,
      bettingOpen: state.bettingOpen,
      bettingJustClosed,
      raceFinished
    };
    state.lastRoll = rollInfo;

    let payoutSummary = null;
    if (raceFinished) {
      payoutSummary = settleRace(state);
    }

    return {
      ok: true,
      roll: rollInfo,
      raceFinished,
      payoutSummary
    };
  }

  function evaluateSlotWin(slot, raceResult) {
    if (slot.category === 'horse') {
      if (slot.tier === 'win') return raceResult.firstIds.includes(slot.horseId);
      if (slot.tier === 'place') return raceResult.placeIds.includes(slot.horseId);
      if (slot.tier === 'show') return raceResult.showIds.includes(slot.horseId);
      return false;
    }

    if (slot.category === 'color') {
      return raceResult.firstIds.some(id => raceResult.byId[id].colorGroup === slot.colorGroup);
    }

    if (slot.category === 'prop') {
      const card = CARDS.PROP_BY_ID[slot.cardId];
      return card ? Boolean(card.evaluate(raceResult)) : false;
    }

    if (slot.category === 'exotic') {
      const card = CARDS.EXOTIC_BY_ID[slot.cardId];
      return card ? Boolean(card.evaluate(raceResult)) : false;
    }

    return false;
  }

  function settleRace(state) {
    const raceResult = computeRaceStandings(
      state.horses,
      state.bonusStreaksCount,
      state.totalRolls
    );
    state.lastRaceResult = raceResult;
    state.phase = 'payout';
    state.bettingOpen = false;

    const evaluatedSlots = state.slots.map(slot => {
      const won = evaluateSlotWin(slot, raceResult);
      return {
        slotId: slot.slotId,
        category: slot.category,
        won,
        slot
      };
    });

    const specialOutcomes = evaluatedSlots
      .filter(es => es.category === 'prop' || es.category === 'exotic')
      .map(es => ({
        slotId: es.slot.slotId,
        kind: es.category,
        title: es.slot.title,
        description: es.slot.description,
        mult: es.slot.mult,
        penalty: es.slot.penalty,
        won: es.won,
        claimedBy: es.slot.occupiedBy ? {
          name: es.slot.occupiedBy.name,
          color: es.slot.occupiedBy.color,
          initials: es.slot.occupiedBy.initials,
          value: es.slot.occupiedBy.value
        } : null
      }));

    const playerResults = state.players.map(player => {
      const vipSet = new Set(player.vipCards || []);
      const hasSeguroVip = vipSet.has('vip_pass_seguro');
      const hasRenta = vipSet.has('vip_pass_renta');
      const hasLongshot = vipSet.has('vip_pass_longshot');
      const hasSpecials = vipSet.has('vip_pass_specials');
      const hasPodium = vipSet.has('vip_pass_podium');
      const hasHawk = vipSet.has('vip_pass_hawk');
      const hasAdrenalina = vipSet.has('vip_pass_adrenalina');
      const hasDoubleSafe = vipSet.has('vip_pass_double_safe');
      const hasFan7 = vipSet.has('vip_pass_fan7');

      const playerBets = evaluatedSlots.filter(
        es => es.slot.occupiedBy && es.slot.occupiedBy.playerId === player.id
      );

      let winnings = 0;
      let rawPenalties = [];
      const betDetails = [];

      playerBets.forEach(({ slot, won }) => {
        const occ = slot.occupiedBy;
        if (won) {
          let effectiveMult = slot.mult;
          let bonusCash = occ.starBonus || 0;
          const reasons = [];

          if (occ.starBonus) reasons.push(`Estrella +$${occ.starBonus}`);
          if (hasHawk && occ.value === 5) {
            effectiveMult += 1;
            reasons.push('Ojo de Halcón (+1x)');
          }
          if (hasLongshot && slot.category === 'horse' && slot.colorGroup === 'blue') {
            bonusCash += 4;
            reasons.push('Longshot +$4');
          }
          if (hasSpecials && (slot.category === 'prop' || slot.category === 'exotic')) {
            bonusCash += 3;
            reasons.push('Especialista +$3');
          }
          if (hasPodium && slot.category === 'horse' && (slot.tier === 'place' || slot.tier === 'show')) {
            bonusCash += 2;
            reasons.push('Rey del Podio +$2');
          }
          if (hasAdrenalina && occ.placedAtRedLineCount >= 2) {
            bonusCash += 3;
            reasons.push('Adrenalina +$3');
          }

          const amount = (occ.value * effectiveMult) + bonusCash;
          winnings += amount;
          player.stats.totalWins += 1;
          if (amount > player.stats.biggestSingleWin) {
            player.stats.biggestSingleWin = amount;
            player.stats.bestBetLabel = `${slot.title} (${occ.label})`;
          }

          betDetails.push({
            slotId: slot.slotId,
            title: slot.title,
            tokenLabel: occ.label,
            tokenValue: occ.value,
            won: true,
            delta: amount,
            notes: reasons
          });
        } else {
          // Apuesta perdida: multa de casilla + riesgo VIP (si no es segura)
          let penalty = slot.penalty + (occ.extraRiskPenalty || 0);
          const notes = [];
          if (occ.isSafe) {
            penalty = 0;
            notes.push('Ficha Segura $0');
          } else {
            if (occ.extraRiskPenalty) notes.push(`Alto Riesgo +-$${occ.extraRiskPenalty}`);
            if (hasDoubleSafe && penalty > 0) {
              penalty = Math.max(0, penalty - 1);
              notes.push('Doblete Seguro -$1 multa');
            }
          }
          rawPenalties.push({
            slotId: slot.slotId,
            title: slot.title,
            tokenLabel: occ.label,
            tokenValue: occ.value,
            penalty,
            notes
          });
        }
      });

      // Aplicar Seguro VIP a la multa más alta si hay multas pendientes
      if (hasSeguroVip) {
        let bestIdx = -1;
        let maxPen = 0;
        rawPenalties.forEach((item, idx) => {
          if (item.penalty > maxPen) {
            maxPen = item.penalty;
            bestIdx = idx;
          }
        });
        if (bestIdx !== -1) {
          rawPenalties[bestIdx].penalty = 0;
          rawPenalties[bestIdx].notes.push('Anulada por Seguro VIP');
        }
      }

      let penalties = 0;
      rawPenalties.forEach(item => {
        penalties += item.penalty;
        betDetails.push({
          slotId: item.slotId,
          title: item.title,
          tokenLabel: item.tokenLabel,
          tokenValue: item.tokenValue,
          won: false,
          delta: -item.penalty,
          notes: item.notes
        });
      });

      let passiveIncome = 0;
      const passiveNotes = [];
      if (hasRenta) {
        passiveIncome += 3;
        passiveNotes.push('Renta Fija +$3');
      }
      if (hasFan7 && raceResult.firstIds.includes('7')) {
        passiveIncome += 4;
        passiveNotes.push('Fanático del 7 +$4');
      }

      const startMoney = player.money;
      const rawEndMoney = startMoney + winnings + passiveIncome - penalties;
      const endMoney = Math.max(0, rawEndMoney);
      const effectiveNet = endMoney - startMoney;

      player.money = endMoney;
      player.stats.totalPenaltiesPaid += penalties;

      return {
        playerId: player.id,
        name: player.name,
        initials: player.initials,
        color: player.color,
        startMoney,
        winnings: winnings + passiveIncome,
        penalties,
        netDelta: effectiveNet,
        endMoney,
        passiveNotes,
        betDetails
      };
    });

    playerResults.sort((a, b) => b.endMoney - a.endMoney || b.netDelta - a.netDelta);

    const summary = {
      raceNumber: state.raceNumber,
      totalRaces: state.config.totalRaces,
      isLastRace: state.raceNumber >= state.config.totalRaces,
      raceResult,
      specialOutcomes,
      playerResults
    };
    state.lastPayoutSummary = summary;
    return summary;
  }

  function startVipDraft(state) {
    if (!state.config.enableVip || state.raceNumber >= state.config.totalRaces) {
      return { ok: false, skipToNext: true };
    }
    state.phase = 'vip_draft';
    state.vipChoicesByPlayer = {};

    const ownedGlobal = new Set();
    state.players.forEach(p => (p.vipCards || []).forEach(c => ownedGlobal.add(c)));

    let pool = CARDS.shuffleCopy(CARDS.VIP_CARDS.filter(c => !ownedGlobal.has(c.id)));
    if (pool.length < state.players.length * 2) {
      // Si hay muchos jugadores en rondas tardías, completar con cartas no repetidas para ese jugador
      pool = CARDS.shuffleCopy(CARDS.VIP_CARDS);
    }

    let cursor = 0;
    state.players.forEach(p => {
      const pOwned = new Set(p.vipCards || []);
      let opts = [];
      for (let guard = 0; guard < pool.length * 2 && opts.length < 2; guard++) {
        const candidate = pool[cursor % pool.length];
        cursor++;
        if (!pOwned.has(candidate.id) && !opts.some(o => o.id === candidate.id)) {
          opts.push(candidate);
        }
      }
      // Respaldo extremo por seguridad
      if (opts.length < 2) {
        CARDS.VIP_CARDS.forEach(c => {
          if (opts.length < 2 && !opts.some(o => o.id === c.id)) opts.push(c);
        });
      }
      state.vipChoicesByPlayer[p.id] = {
        options: opts.map(c => c.id),
        chosen: null
      };
    });

    return { ok: true, choices: state.vipChoicesByPlayer };
  }

  function selectVipCard(state, playerId, cardId) {
    if (state.phase !== 'vip_draft') {
      return { ok: false, reason: 'not_in_vip_draft' };
    }
    const entry = state.vipChoicesByPlayer[playerId];
    const player = state.players.find(p => p.id === playerId);
    if (!entry || !player) return { ok: false, reason: 'invalid_player' };
    if (entry.chosen) return { ok: true, alreadyChosen: true, cardId: entry.chosen };

    const pickedId = entry.options.includes(cardId) ? cardId : entry.options[0];
    entry.chosen = pickedId;

    if (!player.vipCards.includes(pickedId)) {
      player.vipCards.push(pickedId);
      const card = CARDS.VIP_BY_ID[pickedId];
      if (card && card.category === 'instant' && pickedId === 'vip_pass_cash7') {
        player.money += 7;
      }
      player.tokens = buildTokensForPlayer(player);
    }

    const allChosen = state.players.every(
      p => state.vipChoicesByPlayer[p.id] && state.vipChoicesByPlayer[p.id].chosen
    );

    return { ok: true, cardId: pickedId, allChosen };
  }

  function autoResolvePendingVipDrafts(state) {
    if (state.phase !== 'vip_draft') return;
    state.players.forEach(p => {
      const entry = state.vipChoicesByPlayer[p.id];
      if (entry && !entry.chosen && entry.options.length > 0) {
        selectVipCard(state, p.id, entry.options[0]);
      }
    });
  }

  function finishTournament(state) {
    state.phase = 'finished';
    const sorted = state.players.slice().sort(
      (a, b) => b.money - a.money || b.stats.totalWins - a.stats.totalWins
    );

    // Calcular premios divertidos
    let bestSingle = null;
    let mostFines = null;
    let fastestTrigger = null;

    state.players.forEach(p => {
      if (p.stats.biggestSingleWin > 0 && (!bestSingle || p.stats.biggestSingleWin > bestSingle.value)) {
        bestSingle = { name: p.name, color: p.color, value: p.stats.biggestSingleWin, detail: p.stats.bestBetLabel };
      }
      if (!mostFines || p.stats.totalPenaltiesPaid > mostFines.value) {
        mostFines = { name: p.name, color: p.color, value: p.stats.totalPenaltiesPaid };
      }
      if (p.stats.fastestBetsCount > 0) {
        const avgSeq = p.stats.fastestBetOrderSum / p.stats.fastestBetsCount;
        if (!fastestTrigger || avgSeq < fastestTrigger.avgSeq) {
          fastestTrigger = { name: p.name, color: p.color, avgSeq };
        }
      }
    });

    return {
      standings: sorted.map((p, idx) => ({
        rank: idx + 1,
        id: p.id,
        name: p.name,
        initials: p.initials,
        color: p.color,
        money: p.money,
        vipCards: (p.vipCards || []).map(id => CARDS.VIP_BY_ID[id]).filter(Boolean),
        totalWins: p.stats.totalWins,
        totalPenaltiesPaid: p.stats.totalPenaltiesPaid
      })),
      awards: {
        bestSingle,
        mostFines: (mostFines && mostFines.value > 0) ? mostFines : null,
        fastestTrigger
      }
    };
  }

  function resetForRematch(state) {
    state.phase = 'lobby';
    state.raceNumber = 0;
    state.horses = [];
    state.slots = [];
    state.slotsById = {};
    state.propCards = [];
    state.exoticCards = [];
    state.bettingOpen = false;
    state.redLineCount = 0;
    state.streakHorseId = null;
    state.bonusStreaksCount = 0;
    state.totalRolls = 0;
    state.lastRoll = null;
    state.lastRaceResult = null;
    state.lastPayoutSummary = null;
    state.vipChoicesByPlayer = {};
    state.usedPropIds = [];
    state.usedExoticIds = [];

    state.players.forEach(p => {
      p.money = 0;
      p.vipCards = [];
      p.tokens = buildTokensForPlayer(p);
      p.stats = {
        biggestSingleWin: 0,
        totalWins: 0,
        totalBets: 0,
        totalPenaltiesPaid: 0,
        fastestBetOrderSum: 0,
        fastestBetsCount: 0,
        bestBetLabel: ''
      };
    });
  }

  return {
    SPEED_PRESETS,
    BASE_TOKENS,
    buildTokensForPlayer,
    createGameState,
    addOrReconnectPlayer,
    removeLobbyPlayer,
    startRace,
    tryPlaceBet,
    rollAndAdvance,
    computeRaceStandings,
    evaluateSlotWin,
    settleRace,
    startVipDraft,
    selectVipCard,
    autoResolvePendingVipDrafts,
    finishTournament,
    resetForRematch
  };
});
