/**
 * Ready Set Bet - Catálogo Oficial de Caballos, Cartas Prop Bet, Exotic Finish y Club VIP
 * Todas las evaluaciones son 100% deterministas.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.RSBCards = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const TRACK_FINISH_POS = 15;
  const TRACK_RED_LINE_POS = 11; // Después de casilla 10 (11 o superior)

  const HORSES = [
    {
      id: '2-3',
      label: '2/3',
      sums: [2, 3],
      colorGroup: 'blue',
      colorName: 'Azul',
      hex: '#38bdf8',
      textDark: '#031522',
      streakBonus: 3,
      odds: {
        win: { A: { mult: 9, penalty: 0 }, B: { mult: 8, penalty: 1 } },
        place: { A: { mult: 5, penalty: 0 }, B: { mult: 4, penalty: 1 } },
        show: { A: { mult: 4, penalty: 1 }, B: { mult: 3, penalty: 2 } }
      }
    },
    {
      id: '4',
      label: '4',
      sums: [4],
      colorGroup: 'blue',
      colorName: 'Azul',
      hex: '#38bdf8',
      textDark: '#031522',
      streakBonus: 3,
      odds: {
        win: { A: { mult: 7, penalty: 0 }, B: { mult: 6, penalty: 1 } },
        place: { A: { mult: 4, penalty: 0 }, B: { mult: 3, penalty: 1 } },
        show: { A: { mult: 3, penalty: 1 }, B: { mult: 2, penalty: 2 } }
      }
    },
    {
      id: '5',
      label: '5',
      sums: [5],
      colorGroup: 'orange',
      colorName: 'Naranja',
      hex: '#fb923c',
      textDark: '#230d02',
      streakBonus: 2,
      odds: {
        win: { A: { mult: 5, penalty: 0 }, B: { mult: 5, penalty: 1 } },
        place: { A: { mult: 3, penalty: 0 }, B: { mult: 3, penalty: 1 } },
        show: { A: { mult: 2, penalty: 0 }, B: { mult: 2, penalty: 2 } }
      }
    },
    {
      id: '6',
      label: '6',
      sums: [6],
      colorGroup: 'red',
      colorName: 'Rojo',
      hex: '#f87171',
      textDark: '#240505',
      streakBonus: 1,
      odds: {
        win: { A: { mult: 4, penalty: 0 }, B: { mult: 4, penalty: 2 } },
        place: { A: { mult: 2, penalty: 0 }, B: { mult: 2, penalty: 2 } },
        show: { A: { mult: 2, penalty: 1 }, B: { mult: 1, penalty: 1 } }
      }
    },
    {
      id: '7',
      label: '7',
      sums: [7],
      colorGroup: 'gold',
      colorName: 'Negro/Dorado',
      hex: '#fbbf24',
      textDark: '#1a1202',
      streakBonus: 0,
      odds: {
        win: { A: { mult: 3, penalty: 0 }, B: { mult: 3, penalty: 2 } },
        place: { A: { mult: 2, penalty: 0 }, B: { mult: 2, penalty: 2 } },
        show: { A: { mult: 1, penalty: 0 }, B: { mult: 1, penalty: 2 } }
      }
    },
    {
      id: '8',
      label: '8',
      sums: [8],
      colorGroup: 'red',
      colorName: 'Rojo',
      hex: '#f87171',
      textDark: '#240505',
      streakBonus: 1,
      odds: {
        win: { A: { mult: 4, penalty: 0 }, B: { mult: 4, penalty: 2 } },
        place: { A: { mult: 2, penalty: 0 }, B: { mult: 2, penalty: 2 } },
        show: { A: { mult: 2, penalty: 1 }, B: { mult: 1, penalty: 1 } }
      }
    },
    {
      id: '9',
      label: '9',
      sums: [9],
      colorGroup: 'orange',
      colorName: 'Naranja',
      hex: '#fb923c',
      textDark: '#230d02',
      streakBonus: 2,
      odds: {
        win: { A: { mult: 5, penalty: 0 }, B: { mult: 5, penalty: 1 } },
        place: { A: { mult: 3, penalty: 0 }, B: { mult: 3, penalty: 1 } },
        show: { A: { mult: 2, penalty: 0 }, B: { mult: 2, penalty: 2 } }
      }
    },
    {
      id: '10',
      label: '10',
      sums: [10],
      colorGroup: 'blue',
      colorName: 'Azul',
      hex: '#38bdf8',
      textDark: '#031522',
      streakBonus: 3,
      odds: {
        win: { A: { mult: 7, penalty: 0 }, B: { mult: 6, penalty: 1 } },
        place: { A: { mult: 4, penalty: 0 }, B: { mult: 3, penalty: 1 } },
        show: { A: { mult: 3, penalty: 1 }, B: { mult: 2, penalty: 2 } }
      }
    },
    {
      id: '11-12',
      label: '11/12',
      sums: [11, 12],
      colorGroup: 'blue',
      colorName: 'Azul',
      hex: '#38bdf8',
      textDark: '#031522',
      streakBonus: 3,
      odds: {
        win: { A: { mult: 9, penalty: 0 }, B: { mult: 8, penalty: 1 } },
        place: { A: { mult: 5, penalty: 0 }, B: { mult: 4, penalty: 1 } },
        show: { A: { mult: 4, penalty: 1 }, B: { mult: 3, penalty: 2 } }
      }
    }
  ];

  const COLOR_GROUPS = [
    {
      colorGroup: 'blue',
      title: 'Gana un Azul',
      subtitle: 'Caballos 2/3, 4, 10 u 11/12 (1.º)',
      hex: '#38bdf8',
      spots: {
        A: { mult: 4, penalty: 0 },
        B: { mult: 3, penalty: 1 }
      }
    },
    {
      colorGroup: 'orange',
      title: 'Gana un Naranja',
      subtitle: 'Caballos 5 o 9 (1.º)',
      hex: '#fb923c',
      spots: {
        A: { mult: 4, penalty: 0 },
        B: { mult: 3, penalty: 1 }
      }
    },
    {
      colorGroup: 'red',
      title: 'Gana un Rojo',
      subtitle: 'Caballos 6 o 8 (1.º)',
      hex: '#f87171',
      spots: {
        A: { mult: 3, penalty: 0 },
        B: { mult: 2, penalty: 1 }
      }
    }
  ];

  // =========================================================================
  // 18 CARTAS PROP BET (APUESTAS DE PROPOSICIÓN)
  // =========================================================================
  const PROP_BETS = [
    {
      id: 'prop_6_beats_8',
      kind: 'prop',
      title: 'Duelo Rojo: 6 > 8',
      description: 'El 6 termina delante del 8',
      mult: 2,
      penalty: 1,
      evaluate: (r) => r.byId['6'].pos > r.byId['8'].pos
    },
    {
      id: 'prop_8_beats_6',
      kind: 'prop',
      title: 'Duelo Rojo: 8 > 6',
      description: 'El 8 termina delante del 6',
      mult: 2,
      penalty: 1,
      evaluate: (r) => r.byId['8'].pos > r.byId['6'].pos
    },
    {
      id: 'prop_5_beats_9',
      kind: 'prop',
      title: 'Duelo Naranja: 5 > 9',
      description: 'El 5 termina delante del 9',
      mult: 2,
      penalty: 1,
      evaluate: (r) => r.byId['5'].pos > r.byId['9'].pos
    },
    {
      id: 'prop_9_beats_5',
      kind: 'prop',
      title: 'Duelo Naranja: 9 > 5',
      description: 'El 9 termina delante del 5',
      mult: 2,
      penalty: 1,
      evaluate: (r) => r.byId['9'].pos > r.byId['5'].pos
    },
    {
      id: 'prop_4_beats_10',
      kind: 'prop',
      title: 'Duelo Azul: 4 > 10',
      description: 'El 4 termina delante del 10',
      mult: 3,
      penalty: 1,
      evaluate: (r) => r.byId['4'].pos > r.byId['10'].pos
    },
    {
      id: 'prop_10_beats_4',
      kind: 'prop',
      title: 'Duelo Azul: 10 > 4',
      description: 'El 10 termina delante del 4',
      mult: 3,
      penalty: 1,
      evaluate: (r) => r.byId['10'].pos > r.byId['4'].pos
    },
    {
      id: 'prop_7_beats_6_and_8',
      kind: 'prop',
      title: 'Rey del Centro',
      description: 'El 7 le gana tanto al 6 como al 8',
      mult: 3,
      penalty: 1,
      evaluate: (r) => r.byId['7'].pos > r.byId['6'].pos && r.byId['7'].pos > r.byId['8'].pos
    },
    {
      id: 'prop_blue_in_podium',
      kind: 'prop',
      title: 'Azul al Podio',
      description: 'Al menos un Azul entra al Podio',
      mult: 3,
      penalty: 1,
      evaluate: (r) => r.showIds.some(id => r.byId[id].colorGroup === 'blue')
    },
    {
      id: 'prop_no_blue_in_podium',
      kind: 'prop',
      title: 'Podio sin Azules',
      description: 'Ningún Azul entra al Podio',
      mult: 3,
      penalty: 1,
      evaluate: (r) => !r.showIds.some(id => r.byId[id].colorGroup === 'blue')
    },
    {
      id: 'prop_orange_in_podium',
      kind: 'prop',
      title: 'Ola Naranja',
      description: 'Un Naranja (5 o 9) entra al Podio',
      mult: 2,
      penalty: 1,
      evaluate: (r) => r.showIds.some(id => r.byId[id].colorGroup === 'orange')
    },
    {
      id: 'prop_both_red_9plus',
      kind: 'prop',
      title: 'Rojos en Zona Alta',
      description: 'El 6 y el 8 llegan ambos a casilla 9+',
      mult: 3,
      penalty: 1,
      evaluate: (r) => r.byId['6'].pos >= 9 && r.byId['8'].pos >= 9
    },
    {
      id: 'prop_two_streaks',
      kind: 'prop',
      title: 'Fiebre de Rachas',
      description: 'Ocurren 2+ rachas de bono en la carrera',
      mult: 3,
      penalty: 1,
      evaluate: (r) => r.bonusStreaksCount >= 2
    },
    {
      id: 'prop_win_by_2_plus',
      kind: 'prop',
      title: 'Despegue Claro',
      description: 'El ganador saca 2+ casillas al 2.º',
      mult: 3,
      penalty: 1,
      evaluate: (r) => (r.firstPos - r.secondPos) >= 2
    },
    {
      id: 'prop_extremes_redline',
      kind: 'prop',
      title: 'Extremos al Frente',
      description: 'El 2/3 o el 11/12 cruza la Línea Roja',
      mult: 4,
      penalty: 1,
      evaluate: (r) => r.byId['2-3'].pos >= TRACK_RED_LINE_POS || r.byId['11-12'].pos >= TRACK_RED_LINE_POS
    },
    {
      id: 'prop_seven_not_win',
      kind: 'prop',
      title: 'Sin Favorito en la Cima',
      description: 'El caballo 7 NO sale 1.º',
      mult: 2,
      penalty: 1,
      evaluate: (r) => !r.firstIds.includes('7')
    },
    {
      id: 'prop_tight_finish',
      kind: 'prop',
      title: 'Presión en la Meta',
      description: 'El 2.º puesto queda en casilla 13 o 14',
      mult: 2,
      penalty: 1,
      evaluate: (r) => r.secondPos >= 13
    },
    {
      id: 'prop_4_or_10_podium',
      kind: 'prop',
      title: 'Punta Azul Media',
      description: 'El 4 o el 10 terminan en el Podio',
      mult: 3,
      penalty: 1,
      evaluate: (r) => r.showIds.includes('4') || r.showIds.includes('10')
    },
    {
      id: 'prop_high_trumps_low',
      kind: 'prop',
      title: 'Altos Arriba',
      description: 'Suma (8+9+10) supera a (4+5+6) en pista',
      mult: 2,
      penalty: 1,
      evaluate: (r) =>
        (r.byId['8'].pos + r.byId['9'].pos + r.byId['10'].pos) >
        (r.byId['4'].pos + r.byId['5'].pos + r.byId['6'].pos)
    }
  ];

  // =========================================================================
  // 8 CARTAS EXOTIC FINISH (FINALES EXÓTICOS)
  // =========================================================================
  const EXOTIC_FINISHES = [
    {
      id: 'exotic_photo_finish',
      kind: 'exotic',
      title: 'Final de Foto',
      description: 'El 2.º puesto queda exactamente en casilla 14',
      mult: 5,
      penalty: 2,
      evaluate: (r) => r.secondPos === 14
    },
    {
      id: 'exotic_blowout',
      kind: 'exotic',
      title: 'Paliza',
      description: 'El ganador saca 4+ casillas al 2.º',
      mult: 6,
      penalty: 2,
      evaluate: (r) => (r.firstPos - r.secondPos) >= 4
    },
    {
      id: 'exotic_no_seven_podium',
      kind: 'exotic',
      title: 'Podio sin el 7',
      description: 'El caballo 7 queda fuera del Podio (1.º–3.º)',
      mult: 3,
      penalty: 1,
      evaluate: (r) => !r.showIds.includes('7')
    },
    {
      id: 'exotic_podium_tie',
      kind: 'exotic',
      title: 'Podio Empatado',
      description: 'Hay empate en el 2.º o en el 3.º puesto',
      mult: 5,
      penalty: 2,
      evaluate: (r) => r.secondIds.length >= 2 || r.thirdIds.length >= 2
    },
    {
      id: 'exotic_blue_wins_bonus',
      kind: 'exotic',
      title: 'Batacazo con Bono',
      description: 'Un Azul gana la carrera con al menos 1 bono',
      mult: 6,
      penalty: 2,
      evaluate: (r) => r.firstIds.some(id => r.byId[id].colorGroup === 'blue' && r.byId[id].bonusMoves > 0)
    },
    {
      id: 'exotic_blue_and_red_podium',
      kind: 'exotic',
      title: 'Bicolor en Podio',
      description: 'Podio con al menos un Azul y un Rojo',
      mult: 4,
      penalty: 1,
      evaluate: (r) =>
        r.showIds.some(id => r.byId[id].colorGroup === 'blue') &&
        r.showIds.some(id => r.byId[id].colorGroup === 'red')
    },
    {
      id: 'exotic_five_redline',
      kind: 'exotic',
      title: 'Estampida en Línea Roja',
      description: '5 o más caballos cruzan la Línea Roja (11+)',
      mult: 4,
      penalty: 1,
      evaluate: (r) => r.redLineCount >= 5
    },
    {
      id: 'exotic_straggler',
      kind: 'exotic',
      title: 'Rezagado Extremo',
      description: 'Al menos un caballo termina en casilla 0, 1 o 2',
      mult: 5,
      penalty: 2,
      evaluate: (r) => r.horses.some(h => h.pos <= 2)
    }
  ];

  // =========================================================================
  // 16 CARTAS DEL CLUB VIP (FICHAS BONUS Y PASIVAS)
  // =========================================================================
  const VIP_CARDS = [
    // Fichas Bonus
    {
      id: 'vip_tok_2',
      name: 'Ficha Extra [2]',
      icon: '🪙',
      category: 'token',
      badge: '+1 Ficha [2]',
      description: 'Sumás una ficha adicional de valor 2 en cada carrera restante.',
      tokenSpec: { value: 2, label: '2', safe: false, starBonus: 0, extraRiskPenalty: 0 }
    },
    {
      id: 'vip_tok_3',
      name: 'Ficha Extra [3]',
      icon: '🪙',
      category: 'token',
      badge: '+1 Ficha [3]',
      description: 'Sumás una ficha adicional de valor 3 en cada carrera restante.',
      tokenSpec: { value: 3, label: '3', safe: false, starBonus: 0, extraRiskPenalty: 0 }
    },
    {
      id: 'vip_tok_safe3',
      name: 'Ficha Segura [3🛡️]',
      icon: '🛡️',
      category: 'token',
      badge: 'Ficha 3 Sin Multa',
      description: 'Sumás una ficha de valor 3 protegida: si perdés la apuesta, nunca pagás penalización.',
      tokenSpec: { value: 3, label: '3🛡️', safe: true, starBonus: 0, extraRiskPenalty: 0 }
    },
    {
      id: 'vip_tok_star5',
      name: 'Ficha Estrella [5★]',
      icon: '⭐',
      category: 'token',
      badge: 'Ficha 5 (+$2 si gana)',
      description: 'Sumás una ficha de valor 5 que otorga +$2 adicionales cada vez que acierta.',
      tokenSpec: { value: 5, label: '5★', safe: false, starBonus: 2, extraRiskPenalty: 0 }
    },
    {
      id: 'vip_tok_risk6',
      name: 'Ficha Alto Riesgo [6⚡]',
      icon: '⚡',
      category: 'token',
      badge: 'Ficha 6 (-$2 extra)',
      description: 'Sumás una ficha gigante de valor 6. Si pierde, pagás -$2 adicionales a la multa.',
      tokenSpec: { value: 6, label: '6⚡', safe: false, starBonus: 0, extraRiskPenalty: 2 }
    },
    {
      id: 'vip_tok_wild4',
      name: 'Ficha Comodín [4]',
      icon: '💠',
      category: 'token',
      badge: '+1 Ficha [4]',
      description: 'Sumás una versátil ficha adicional de valor 4 para todas las carreras.',
      tokenSpec: { value: 4, label: '4', safe: false, starBonus: 0, extraRiskPenalty: 0 }
    },
    // Habilidades Pasivas
    {
      id: 'vip_pass_seguro',
      name: 'Seguro VIP',
      icon: '☂️',
      category: 'passive',
      badge: '1.ª Multa Anulada',
      description: 'En cada carrera se anula automáticamente tu primera penalización por apuesta perdida.'
    },
    {
      id: 'vip_pass_renta',
      name: 'Renta Fija',
      icon: '🏦',
      category: 'passive',
      badge: '+$3 / Carrera',
      description: 'Cobrás +$3 garantizados al cierre de cada carrera, pase lo que pase en la pista.'
    },
    {
      id: 'vip_pass_longshot',
      name: 'Cazador de Longshots',
      icon: '🔭',
      category: 'passive',
      badge: '+$4 por Azul',
      description: 'Ganás +$4 extra por cada apuesta ganada directamente a un caballo Azul (2/3, 4, 10 u 11/12).'
    },
    {
      id: 'vip_pass_specials',
      name: 'Especialista en Especiales',
      icon: '🎯',
      category: 'passive',
      badge: '+$3 Prop/Exotic',
      description: 'Ganás +$3 extra por cada apuesta ganada en cartas Prop Bet o Exotic Finish.'
    },
    {
      id: 'vip_pass_podium',
      name: 'Rey del Podio',
      icon: '🏅',
      category: 'passive',
      badge: '+$2 PLACE/SHOW',
      description: 'Ganás +$2 extra por cada apuesta PLACE (1-2) o SHOW (1-3) que resulte ganadora.'
    },
    {
      id: 'vip_pass_hawk',
      name: 'Ojo de Halcón',
      icon: '🦅',
      category: 'passive',
      badge: '+1 Mult. Ficha 5',
      description: 'Tus fichas ganadoras de valor 5 suman +1 al multiplicador de la casilla (+$5 extra).'
    },
    {
      id: 'vip_pass_adrenalina',
      name: 'Adrenalina',
      icon: '🔥',
      category: 'passive',
      badge: '+$3 al Límite',
      description: 'Ganás +$3 extra por cada apuesta ganada hecha cuando ya había 2 caballos en la Línea Roja.'
    },
    {
      id: 'vip_pass_cash7',
      name: 'Bono de Efectivo',
      icon: '💵',
      category: 'instant',
      badge: '+$7 Instantáneos',
      description: 'Recibís +$7 en efectivo inmediatamente al elegir esta carta para impulsar tu bankroll.'
    },
    {
      id: 'vip_pass_double_safe',
      name: 'Doblete Seguro',
      icon: '🧱',
      category: 'passive',
      badge: '-$1 a Toda Multa',
      description: 'Todas tus penalizaciones por apuestas perdidas se reducen en $1 (mínimo $0).'
    },
    {
      id: 'vip_pass_fan7',
      name: 'Fanático del 7',
      icon: '🍀',
      category: 'passive',
      badge: '+$4 si Gana el 7',
      description: 'Si el caballo 7 gana la carrera (1.º puesto), cobrás +$4 adicionales al cierre.'
    }
  ];

  const PLAYER_COLORS = [
    { id: 'amber', name: 'Dorado', hex: '#f59e0b', text: '#090d16' },
    { id: 'cyan', name: 'Celeste', hex: '#06b6d4', text: '#041418' },
    { id: 'rose', name: 'Rosa', hex: '#f43f5e', text: '#ffffff' },
    { id: 'emerald', name: 'Esmeralda', hex: '#10b981', text: '#031710' },
    { id: 'violet', name: 'Violeta', hex: '#a855f7', text: '#ffffff' },
    { id: 'orange', name: 'Naranja', hex: '#fb923c', text: '#1c0a02' },
    { id: 'lime', name: 'Lima', hex: '#84cc16', text: '#0f1a03' },
    { id: 'sky', name: 'Cielo', hex: '#38bdf8', text: '#041421' }
  ];

  const PROP_BY_ID = Object.fromEntries(PROP_BETS.map(c => [c.id, c]));
  const EXOTIC_BY_ID = Object.fromEntries(EXOTIC_FINISHES.map(c => [c.id, c]));
  const VIP_BY_ID = Object.fromEntries(VIP_CARDS.map(c => [c.id, c]));
  const HORSE_BY_ID = Object.fromEntries(HORSES.map(h => [h.id, h]));

  function shuffleCopy(list) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  return {
    TRACK_FINISH_POS,
    TRACK_RED_LINE_POS,
    HORSES,
    HORSE_BY_ID,
    COLOR_GROUPS,
    PROP_BETS,
    PROP_BY_ID,
    EXOTIC_FINISHES,
    EXOTIC_BY_ID,
    VIP_CARDS,
    VIP_BY_ID,
    PLAYER_COLORS,
    shuffleCopy
  };
});
