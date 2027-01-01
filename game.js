/* ==========================================================================
   Tiến Lên Miền Nam 52 Lá — Online Multi-Device Room Engine, 4-Corner UI & AI
   ========================================================================== */

(function () {
  'use strict';

  const SoundFX = window.SoundFX || {
    enabled: true,
    tap() {},
    select() {},
    deal() {},
    playCard() {},
    playPig() {},
    chop() {},
    pass() {},
    yourTurn() {},
    lowCardAlert() {},
    playerJoin() {},
    emote() {},
    win() {}
  };

  const VisualFX = window.VisualFX || {
    init() {},
    playImpact() {},
    chopExplosion() {},
    victoryConfetti() {},
    shakeTable() {}
  };

  /* -------------------- Constants & 52-Card Deck -------------------- */
  const RANKS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];
  // Thứ tự chất Tiến Lên Miền Nam: Bích (♠) < Chuồn (♣) < Rô (♦) < Cơ (♥)
  const SUITS = [
    { index: 0, symbol: '♠', name: 'Bích', color: 'black' },
    { index: 1, symbol: '♣', name: 'Chuồn', color: 'black' },
    { index: 2, symbol: '♦', name: 'Rô', color: 'red' },
    { index: 3, symbol: '♥', name: 'Cơ', color: 'red' }
  ];

  const AVATAR_SVGS = [
    `<svg viewBox="0 0 48 48" fill="none">
      <circle cx="24" cy="19" r="9" fill="#fffbeb"/>
      <path d="M10 44C10 34.5 16 29 24 29C32 29 38 34.5 38 44" fill="#1e293b"/>
      <path d="M14 13L18 6L24 11L30 6L34 13H14Z" fill="#dc2626" stroke="#fffbeb" stroke-width="1.5"/>
    </svg>`,
    `<svg viewBox="0 0 48 48" fill="none">
      <path d="M12 24C12 13 17 8 24 8C31 8 36 13 36 24" fill="#1e1b4b"/>
      <circle cx="24" cy="20" r="8.5" fill="#ffe4e6"/>
      <path d="M11 44C11 35 16.5 30 24 30C31.5 30 37 35 37 44" fill="#fff1f2"/>
    </svg>`,
    `<svg viewBox="0 0 48 48" fill="none">
      <circle cx="24" cy="19" r="8.5" fill="#f0f9ff"/>
      <path d="M15 16C15 10.5 19 8 24 8C29 8 33 10.5 33 16" fill="#0f172a"/>
      <rect x="16.5" y="17" width="6" height="4" rx="1.5" stroke="#0f172a" stroke-width="1.6"/>
      <rect x="25.5" y="17" width="6" height="4" rx="1.5" stroke="#0f172a" stroke-width="1.6"/>
      <path d="M10 44C10 34.8 16 29.5 24 29.5C32 29.5 38 34.8 38 44" fill="#0f172a"/>
    </svg>`,
    `<svg viewBox="0 0 48 48" fill="none">
      <circle cx="24" cy="19.5" r="8.5" fill="#ecfdf5"/>
      <path d="M13 15C15 9.5 20 8 25 8C30 8 34 11 35 15H13Z" fill="#1e293b"/>
      <path d="M10 44C10 35 16 29.5 24 29.5C32 29.5 38 35 38 44" fill="#064e3b"/>
    </svg>`
  ];

  const AVATAR_FRAME_CLASSES = ['avatar-gold', 'avatar-coral', 'avatar-sapphire', 'avatar-mint'];

  function createDeck() {
    const deck = [];
    for (let r = 0; r < RANKS.length; r++) {
      for (let s = 0; s < SUITS.length; s++) {
        deck.push({
          id: `${RANKS[r]}_${SUITS[s].index}`,
          rank: r,
          rankLabel: RANKS[r],
          suit: s,
          suitSymbol: SUITS[s].symbol,
          suitName: SUITS[s].name,
          color: SUITS[s].color,
          power: r * 4 + s
        });
      }
    }
    return deck;
  }

  const CARD_BY_ID = Object.fromEntries(createDeck().map((c) => [c.id, c]));

  function hydrateCards(idsOrCards) {
    if (!idsOrCards) return [];
    return idsOrCards
      .map((item) => (typeof item === 'string' ? CARD_BY_ID[item] : CARD_BY_ID[item.id] || item))
      .filter(Boolean);
  }

  function shuffleDeck(deck) {
    const arr = deck.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
        const rand = new Uint32Array(1);
        crypto.getRandomValues(rand);
        const j = rand[0] % (i + 1);
        const tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
      } else {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
      }
    }
    return arr;
  }

  function sortByPower(cards) {
    return cards.slice().sort((a, b) => a.power - b.power);
  }

  function cardText(card) {
    return `${card.rankLabel}${card.suitSymbol}`;
  }

  function rankTitleFor(finishRank, activePlayerCount) {
    if (finishRank === 1) return 'NHẤT';
    if (activePlayerCount === 2) return 'BÉT';
    if (activePlayerCount === 3) return finishRank === 2 ? 'NHÌ' : 'BÉT';
    return ['NHẤT', 'NHÌ', 'BA', 'BÉT'][Math.min(3, finishRank - 1)];
  }

  /* -------------------- Combination Classifier -------------------- */
  function isConsecutiveStraight(sortedCards) {
    if (sortedCards.length < 3) return false;
    for (let i = 0; i < sortedCards.length; i++) {
      if (sortedCards[i].rank === 12) return false;
      if (i > 0 && sortedCards[i].rank !== sortedCards[i - 1].rank + 1) return false;
    }
    return true;
  }

  function isConsecutivePairs(sortedCards) {
    const n = sortedCards.length;
    if (n < 6 || n % 2 !== 0) return false;
    const pairCount = n / 2;
    for (let p = 0; p < pairCount; p++) {
      const c1 = sortedCards[p * 2];
      const c2 = sortedCards[p * 2 + 1];
      if (c1.rank !== c2.rank || c1.rank === 12) return false;
      if (p > 0 && c1.rank !== sortedCards[(p - 1) * 2].rank + 1) return false;
    }
    return true;
  }

  function classifyCombo(rawCards) {
    if (!rawCards || rawCards.length === 0) return null;
    const cards = sortByPower(rawCards);
    const n = cards.length;
    const highCard = cards[n - 1];

    if (n === 1) {
      const isPig = highCard.rank === 12;
      return {
        type: 'SINGLE',
        count: 1,
        rank: highCard.rank,
        cards,
        highCard,
        highPower: highCard.power,
        isPig,
        label: isPig ? `Heo ${highCard.suitName} (${cardText(highCard)})` : `Lẻ ${cardText(highCard)}`
      };
    }

    if (n === 2) {
      if (cards[0].rank === cards[1].rank) {
        const isPigPair = cards[0].rank === 12;
        return {
          type: 'PAIR',
          count: 2,
          rank: cards[0].rank,
          cards,
          highCard,
          highPower: highCard.power,
          isPigPair,
          label: isPigPair
            ? `Đôi Heo (${cardText(cards[0])} ${cardText(cards[1])})`
            : `Đôi ${highCard.rankLabel} (${cardText(highCard)})`
        };
      }
      return null;
    }

    if (n === 3) {
      if (cards[0].rank === cards[1].rank && cards[1].rank === cards[2].rank) {
        return {
          type: 'TRIPLE',
          count: 3,
          rank: cards[0].rank,
          cards,
          highCard,
          highPower: highCard.power,
          label: `Sám cô ${highCard.rankLabel}`
        };
      }
      if (isConsecutiveStraight(cards)) {
        return {
          type: 'STRAIGHT',
          count: 3,
          cards,
          highCard,
          highPower: highCard.power,
          label: `Sảnh 3 lá (${cards[0].rankLabel}→${cardText(highCard)})`
        };
      }
      return null;
    }

    if (n === 4) {
      if (
        cards[0].rank === cards[1].rank &&
        cards[1].rank === cards[2].rank &&
        cards[2].rank === cards[3].rank
      ) {
        return {
          type: 'QUAD',
          count: 4,
          rank: cards[0].rank,
          cards,
          highCard,
          highPower: highCard.power,
          isBomb: true,
          label: `Tứ Quý ${highCard.rankLabel}`
        };
      }
      if (isConsecutiveStraight(cards)) {
        return {
          type: 'STRAIGHT',
          count: 4,
          cards,
          highCard,
          highPower: highCard.power,
          label: `Sảnh 4 lá (${cards[0].rankLabel}→${cardText(highCard)})`
        };
      }
      return null;
    }

    if (isConsecutivePairs(cards)) {
      const pairCount = n / 2;
      if (pairCount === 3) {
        return {
          type: 'CONSEC_PAIRS_3',
          count: 6,
          pairCount: 3,
          cards,
          highCard,
          highPower: highCard.power,
          isBomb: true,
          label: `3 Đôi Thông (${cards[0].rankLabel}→${cardText(highCard)})`
        };
      }
      if (pairCount >= 4) {
        return {
          type: 'CONSEC_PAIRS_4',
          count: n,
          pairCount,
          cards,
          highCard,
          highPower: highCard.power,
          isBomb: true,
          bypassPassLock: true,
          label: `${pairCount} Đôi Thông (${cards[0].rankLabel}→${cardText(highCard)})`
        };
      }
    }

    if (isConsecutiveStraight(cards)) {
      return {
        type: 'STRAIGHT',
        count: n,
        cards,
        highCard,
        highPower: highCard.power,
        label: `Sảnh ${n} lá (${cards[0].rankLabel}→${cardText(highCard)})`
      };
    }

    return null;
  }

  /* -------------------- Chopping & Beating Evaluation -------------------- */
  // requiredCardPower: null (normal), 0 (must include 3♠), or lowest dealt card power
  function evaluatePlay(candidateCombo, tableCombo, playerPassedInTrick, requiredCardPower) {
    if (!candidateCombo) {
      return { ok: false, reason: 'Các lá đang chọn chưa tạo thành bộ hợp lệ.' };
    }

    if (typeof requiredCardPower === 'boolean') {
      requiredCardPower = requiredCardPower ? 0 : null;
    }

    if (requiredCardPower !== null && requiredCardPower !== undefined) {
      if (!candidateCombo.cards.some((c) => c.power === requiredCardPower)) {
        const reqCard = Object.values(CARD_BY_ID).find((c) => c.power === requiredCardPower);
        const reqTxt = reqCard ? cardText(reqCard) : '3♠';
        return { ok: false, reason: `Nước mở đầu ván 1 cần đánh kèm lá ${reqTxt}.` };
      }
    }

    if (!tableCombo) {
      return { ok: true, isChop: false };
    }

    const isFourConsec = candidateCombo.type === 'CONSEC_PAIRS_4';
    if (playerPassedInTrick && !isFourConsec) {
      return { ok: false, reason: 'Bạn đã Bỏ lượt vòng này (chỉ 4 Đôi Thông được chặt ngoài vòng).' };
    }

    if (tableCombo.type === 'SINGLE' && tableCombo.rank === 12) {
      if (
        candidateCombo.type === 'CONSEC_PAIRS_3' ||
        candidateCombo.type === 'QUAD' ||
        isFourConsec
      ) {
        return { ok: true, isChop: true, chopTarget: tableCombo };
      }
    }

    if (tableCombo.type === 'PAIR' && tableCombo.rank === 12) {
      if (candidateCombo.type === 'QUAD' || isFourConsec) {
        return { ok: true, isChop: true, chopTarget: tableCombo };
      }
    }

    if (tableCombo.type === 'CONSEC_PAIRS_3') {
      if (candidateCombo.type === 'CONSEC_PAIRS_3' && candidateCombo.highPower > tableCombo.highPower) {
        return { ok: true, isChop: true, chopTarget: tableCombo };
      }
      if (candidateCombo.type === 'QUAD' || isFourConsec) {
        return { ok: true, isChop: true, chopTarget: tableCombo };
      }
    }

    if (tableCombo.type === 'QUAD') {
      if (candidateCombo.type === 'QUAD' && candidateCombo.highPower > tableCombo.highPower) {
        return { ok: true, isChop: true, chopTarget: tableCombo };
      }
      if (isFourConsec) {
        return { ok: true, isChop: true, chopTarget: tableCombo };
      }
    }

    if (tableCombo.type === 'CONSEC_PAIRS_4') {
      if (
        isFourConsec &&
        (candidateCombo.pairCount > tableCombo.pairCount ||
          (candidateCombo.pairCount === tableCombo.pairCount &&
            candidateCombo.highPower > tableCombo.highPower))
      ) {
        return { ok: true, isChop: true, chopTarget: tableCombo };
      }
    }

    if (playerPassedInTrick) {
      return { ok: false, reason: '4 Đôi Thông chỉ chặt được Heo hoặc Hàng.' };
    }

    if (candidateCombo.type !== tableCombo.type) {
      return { ok: false, reason: `Cần đánh cùng loại với ${tableCombo.label}.` };
    }

    if (candidateCombo.type === 'STRAIGHT' && candidateCombo.count !== tableCombo.count) {
      return { ok: false, reason: `Cần đánh Sảnh đúng ${tableCombo.count} lá.` };
    }

    if (candidateCombo.highPower > tableCombo.highPower) {
      return { ok: true, isChop: false };
    }

    return {
      ok: false,
      reason: `${candidateCombo.label} nhỏ hơn ${tableCombo.label}.`
    };
  }

  /* -------------------- Tới Trắng & Penalties -------------------- */
  function checkInstantWin(hand, isFirstRound) {
    if (!hand || hand.length !== 13) return null;
    const rankCounts = new Array(13).fill(0);
    for (const c of hand) rankCounts[c.rank]++;

    if (rankCounts[12] === 4) return { title: 'TỚI TRẮNG — TỨ QUÝ HEO!', bonus: 60 };

    let hasAll3ToA = true;
    for (let r = 0; r <= 11; r++) {
      if (rankCounts[r] === 0) {
        hasAll3ToA = false;
        break;
      }
    }
    if (hasAll3ToA) return { title: 'TỚI TRẮNG — SẢNH RỒNG 12 LÁ!', bonus: 60 };

    let maxConsecPairs = 0;
    let curConsec = 0;
    for (let r = 0; r <= 11; r++) {
      if (rankCounts[r] >= 2) {
        curConsec++;
        if (curConsec > maxConsecPairs) maxConsecPairs = curConsec;
      } else {
        curConsec = 0;
      }
    }
    if (maxConsecPairs >= 6) return { title: 'TỚI TRẮNG — 6 ĐÔI THÔNG!', bonus: 60 };
    if (maxConsecPairs === 5) return { title: 'TỚI TRẮNG — 5 ĐÔI THÔNG!', bonus: 50 };

    let tripleCount = 0;
    for (let r = 0; r <= 12; r++) if (rankCounts[r] >= 3) tripleCount++;
    if (tripleCount >= 4) return { title: 'TỚI TRẮNG — 4 SÁM CÔ!', bonus: 50 };

    let totalPairs = 0;
    for (let r = 0; r <= 12; r++) totalPairs += Math.floor(rankCounts[r] / 2);
    if (totalPairs >= 6) return { title: 'TỚI TRẮNG — 6 ĐÔI!', bonus: 40 };

    if (isFirstRound && rankCounts[0] === 4) {
      return { title: 'TỚI TRẮNG — TỨ QUÝ 3 VÁN ĐẦU!', bonus: 40 };
    }
    return null;
  }

  function scoreComboValue(combo) {
    if (!combo) return 0;
    if (combo.type === 'SINGLE' && combo.rank === 12) {
      return combo.highCard.color === 'red' ? 20 : 10;
    }
    if (combo.type === 'PAIR' && combo.rank === 12) {
      return combo.cards.reduce((acc, c) => acc + (c.color === 'red' ? 20 : 10), 0);
    }
    if (combo.type === 'CONSEC_PAIRS_3') return 20;
    if (combo.type === 'QUAD') return 30;
    if (combo.type === 'CONSEC_PAIRS_4') return 40;
    return 0;
  }

  function analyzeDeadCards(hand) {
    const remaining = sortByPower(hand);
    const items = [];
    let penalty = 0;
    const usedIds = new Set();
    const byRank = new Map();

    for (const c of remaining) {
      if (!byRank.has(c.rank)) byRank.set(c.rank, []);
      byRank.get(c.rank).push(c);
    }

    const pigs = byRank.get(12) || [];
    for (const pig of pigs) {
      usedIds.add(pig.id);
      const pts = pig.color === 'red' ? 20 : 10;
      penalty += pts;
      items.push(`Thối Heo ${pig.suitName} (${cardText(pig)}): -${pts}đ`);
    }

    for (let r = 0; r <= 11; r++) {
      const group = byRank.get(r) || [];
      if (group.length === 4) {
        group.forEach((c) => usedIds.add(c.id));
        penalty += 30;
        items.push(`Thối Tứ Quý ${RANKS[r]}: -30đ`);
      }
    }

    const pairRanks = [];
    for (let r = 0; r <= 11; r++) {
      const avail = (byRank.get(r) || []).filter((c) => !usedIds.has(c.id));
      if (avail.length >= 2) pairRanks.push(r);
    }
    let idx = 0;
    while (idx < pairRanks.length) {
      let end = idx;
      while (end + 1 < pairRanks.length && pairRanks[end + 1] === pairRanks[end] + 1) end++;
      const runLen = end - idx + 1;
      if (runLen >= 4) {
        penalty += 40;
        items.push(`Thối 4 Đôi Thông (${RANKS[pairRanks[idx]]}→${RANKS[pairRanks[idx + 3]]}): -40đ`);
      } else if (runLen === 3) {
        penalty += 20;
        items.push(`Thối 3 Đôi Thông (${RANKS[pairRanks[idx]]}→${RANKS[pairRanks[end]]}): -20đ`);
      }
      idx = end + 1;
    }

    return { penalty, items };
  }

  /* -------------------- Combo Generation, Hints & Smart AI -------------------- */
  function generateAllCombos(hand) {
    const sorted = sortByPower(hand);
    const combos = [];
    const byRank = Array.from({ length: 13 }, () => []);
    for (const c of sorted) byRank[c.rank].push(c);

    for (const c of sorted) combos.push(classifyCombo([c]));

    for (let r = 0; r < 13; r++) {
      const g = byRank[r];
      if (g.length >= 2) {
        for (let i = 0; i < g.length; i++) {
          for (let j = i + 1; j < g.length; j++) {
            combos.push(classifyCombo([g[i], g[j]]));
          }
        }
      }
      if (g.length >= 3) {
        combos.push(classifyCombo([g[0], g[1], g[2]]));
        if (g.length === 4) {
          combos.push(classifyCombo([g[1], g[2], g[3]]));
          combos.push(classifyCombo(g));
        }
      }
    }

    for (let start = 0; start <= 9; start++) {
      if (byRank[start].length === 0) continue;
      const chainLow = [byRank[start][0]];
      const chainHigh = [byRank[start][byRank[start].length - 1]];
      for (let next = start + 1; next <= 11; next++) {
        if (byRank[next].length === 0) break;
        chainLow.push(byRank[next][0]);
        chainHigh.push(byRank[next][byRank[next].length - 1]);
        if (chainLow.length >= 3) {
          combos.push(classifyCombo(chainLow));
          if (chainHigh[chainHigh.length - 1].id !== chainLow[chainLow.length - 1].id) {
            combos.push(classifyCombo(chainLow.slice(0, -1).concat(chainHigh[chainHigh.length - 1])));
          }
        }
      }
    }

    for (let start = 0; start <= 9; start++) {
      const pairCards = [];
      for (let next = start; next <= 11; next++) {
        if (byRank[next].length < 2) break;
        const g = byRank[next];
        pairCards.push(g[0], g[g.length - 1]);
        const numPairs = pairCards.length / 2;
        if (numPairs === 3 || numPairs === 4) {
          combos.push(classifyCombo(pairCards.slice()));
        }
      }
    }

    const seen = new Set();
    const unique = [];
    for (const cb of combos) {
      if (!cb) continue;
      const key = cb.cards.map((c) => c.id).join(',');
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(cb);
      }
    }
    return unique;
  }

  function findValidPlays(hand, tableCombo, passedInTrick, requiredCardPower) {
    const all = generateAllCombos(hand);
    const valid = [];
    for (const cb of all) {
      const res = evaluatePlay(cb, tableCombo, passedInTrick, requiredCardPower);
      if (res.ok) valid.push({ combo: cb, isChop: !!res.isChop });
    }
    valid.sort((a, b) => {
      const bombA = a.combo.isBomb ? 1 : 0;
      const bombB = b.combo.isBomb ? 1 : 0;
      if (bombA !== bombB) return bombA - bombB;
      if (!tableCombo && a.combo.count !== b.combo.count) return b.combo.count - a.combo.count;
      return a.combo.highPower - b.combo.highPower;
    });
    return valid;
  }

  function sortHandGrouped(hand) {
    const remaining = sortByPower(hand);
    const grouped = [];
    const used = new Set();
    const byRank = Array.from({ length: 13 }, () => []);
    for (const c of remaining) byRank[c.rank].push(c);

    for (let r = 0; r < 13; r++) {
      if (byRank[r].length === 4) {
        for (const c of byRank[r]) {
          grouped.push(c);
          used.add(c.id);
        }
      }
    }

    let foundStraight = true;
    while (foundStraight) {
      foundStraight = false;
      let bestRun = [];
      for (let start = 0; start <= 9; start++) {
        const run = [];
        for (let r = start; r <= 11; r++) {
          const avail = byRank[r].filter((c) => !used.has(c.id));
          if (avail.length === 0) break;
          run.push(avail[0]);
        }
        if (run.length >= 3 && run.length > bestRun.length) bestRun = run;
      }
      if (bestRun.length >= 3) {
        foundStraight = true;
        for (const c of bestRun) {
          grouped.push(c);
          used.add(c.id);
        }
      }
    }

    for (let r = 0; r < 13; r++) {
      const avail = byRank[r].filter((c) => !used.has(c.id));
      if (avail.length >= 2) {
        for (const c of avail) {
          grouped.push(c);
          used.add(c.id);
        }
      }
    }

    for (const c of remaining) {
      if (!used.has(c.id)) grouped.push(c);
    }
    return grouped;
  }

  function chooseAiMove(hand, tableCombo, passedInTrick, requiredCardPower, opponentMinCards) {
    const valid = findValidPlays(hand, tableCombo, passedInTrick, requiredCardPower);
    if (valid.length === 0) return null;

    const bombCardIds = new Set();
    for (const cb of generateAllCombos(hand)) {
      if (cb.isBomb) cb.cards.forEach((c) => bombCardIds.add(c.id));
    }

    if (!tableCombo) {
      const instantOut = valid.find((v) => v.combo.count === hand.length);
      if (instantOut) return instantOut.combo;

      if (requiredCardPower !== null && requiredCardPower !== undefined) {
        const clean3 = valid.filter(
          (v) => !v.combo.isBomb && !v.combo.cards.some((c) => bombCardIds.has(c.id))
        );
        const pool = clean3.length > 0 ? clean3 : valid;
        pool.sort((a, b) => b.combo.count - a.combo.count || a.combo.highPower - b.combo.highPower);
        return pool[0].combo;
      }

      const nonBomb = valid.filter(
        (v) =>
          !v.combo.isBomb &&
          v.combo.rank !== 12 &&
          !v.combo.cards.some((c) => bombCardIds.has(c.id))
      );

      if (nonBomb.length > 0) {
        if (opponentMinCards === 1) {
          const multi = nonBomb.filter((v) => v.combo.count >= 2);
          if (multi.length > 0) {
            multi.sort((a, b) => a.combo.highPower - b.combo.highPower);
            return multi[0].combo;
          }
          return nonBomb[nonBomb.length - 1].combo;
        }
        nonBomb.sort(
          (a, b) =>
            a.combo.highPower - a.combo.count * 7 - (b.combo.highPower - b.combo.count * 7)
        );
        return nonBomb[0].combo;
      }
      return valid[0].combo;
    }

    const finishNow = valid.find((v) => v.combo.count === hand.length);
    if (finishNow) return finishNow.combo;

    const chopMove = valid.find((v) => v.isChop);
    if (chopMove) return chopMove.combo;

    const safeResponses = valid.filter(
      (v) => !v.combo.isBomb && !v.combo.cards.some((c) => bombCardIds.has(c.id))
    );
    const pool = safeResponses.length > 0 ? safeResponses : valid.filter((v) => !v.combo.isBomb);
    if (pool.length === 0) return null;

    const chosen = pool[0].combo;
    if (
      (chosen.isPig || chosen.isPigPair) &&
      tableCombo.highCard.rank < 9 &&
      hand.length > 5 &&
      opponentMinCards > 2
    ) {
      return null;
    }
    if (opponentMinCards === 1 && tableCombo.type === 'SINGLE' && pool.length > 1) {
      return pool[pool.length - 1].combo;
    }
    return chosen;
  }

  /* -------------------- Card DOM Element Rendering -------------------- */
  function courtSvgMarkup(rankLabel) {
    if (rankLabel === 'K') {
      return `
        <svg class="card-court-svg" viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path d="M10 46L14 20L26 32L32 14L38 32L50 20L54 46H10Z" stroke="currentColor" stroke-width="3.5" fill="currentColor" fill-opacity="0.16" stroke-linejoin="round"/>
          <rect x="12" y="49" width="40" height="5" rx="2.5" fill="currentColor"/>
          <circle cx="32" cy="12" r="3" fill="currentColor"/>
        </svg>`;
    }
    if (rankLabel === 'Q') {
      return `
        <svg class="card-court-svg" viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path d="M12 46L18 22L27 34L32 16L37 34L46 22L52 46H12Z" stroke="currentColor" stroke-width="3.2" fill="currentColor" fill-opacity="0.15" stroke-linejoin="round"/>
          <path d="M14 50H50" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>
          <circle cx="32" cy="13" r="3.2" fill="currentColor"/>
        </svg>`;
    }
    return `
      <svg class="card-court-svg" viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path d="M32 10L48 22V38C48 47 40.5 53 32 56C23.5 53 16 47 16 38V22L32 10Z" stroke="currentColor" stroke-width="3.4" fill="currentColor" fill-opacity="0.15" stroke-linejoin="round"/>
        <path d="M32 19V46M22 31H42" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>
      </svg>`;
  }

  function renderCardElement(card, options = {}) {
    const { isSelected = false, onTable = false, animateDealIdx = null } = options;
    const node = document.createElement('div');
    const isCourt = card.rank >= 8 && card.rank <= 10;
    const isPig = card.rank === 12;
    const classes = ['playing-card', card.color === 'red' ? 'is-red' : 'is-black'];
    if (isCourt) classes.push('is-court');
    if (isPig) classes.push('is-pig');
    if (isSelected) classes.push('is-selected');
    if (onTable) classes.push('card-on-table');
    if (animateDealIdx !== null) {
      classes.push('is-dealing');
      node.style.setProperty('--deal-idx', String(animateDealIdx));
    }

    node.className = classes.join(' ');
    node.dataset.cardId = card.id;
    if (!onTable) {
      node.setAttribute('role', 'button');
      node.setAttribute('tabindex', '0');
      node.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
      node.setAttribute('aria-label', `Lá ${card.rankLabel} ${card.suitName}`);
    }

    const rankClass = card.rankLabel === '10' ? 'card-rank is-ten' : 'card-rank';
    let centerHtml = `<span class="card-center-suit">${card.suitSymbol}</span>`;
    if (isCourt) {
      centerHtml = `
        <div class="card-court-emblem">
          ${courtSvgMarkup(card.rankLabel)}
          <span class="card-suit-small">${card.suitSymbol}</span>
        </div>`;
    } else if (isPig) {
      centerHtml = `
        <span class="card-center-suit">${card.suitSymbol}</span>
        <span class="card-pig-badge">HEO</span>`;
    }

    const spade3Badge =
      card.power === 0 && !onTable ? `<span class="card-3spade-tag">3♠</span>` : '';

    node.innerHTML = `
      ${spade3Badge}
      <div class="card-corner card-corner-top">
        <span class="${rankClass}">${card.rankLabel}</span>
        <span class="card-suit-small">${card.suitSymbol}</span>
      </div>
      <div class="card-center">${centerHtml}</div>
      <div class="card-corner card-corner-bottom">
        <span class="${rankClass}">${card.rankLabel}</span>
        <span class="card-suit-small">${card.suitSymbol}</span>
      </div>
    `;
    return node;
  }

  /* -------------------- Session Identity (Per-Tab for Easy Multi-Tab & Reconnect) -------------------- */
  function getOrCreatePlayerId() {
    try {
      let pid = sessionStorage.getItem('tlnm_pid');
      if (!pid) {
        pid = 'p_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
        sessionStorage.setItem('tlnm_pid', pid);
      }
      return pid;
    } catch (_e) {
      return 'p_' + Math.random().toString(36).slice(2, 11);
    }
  }

  function loadSavedProfile() {
    try {
      const name = sessionStorage.getItem('tlnm_pname') || '';
      const av = Number(sessionStorage.getItem('tlnm_pav') || 0);
      return { name, avatarIdx: av >= 0 && av <= 3 ? av : 0 };
    } catch (_e) {
      return { name: '', avatarIdx: 0 };
    }
  }

  function saveProfile(name, avatarIdx) {
    try {
      sessionStorage.setItem('tlnm_pname', name);
      sessionStorage.setItem('tlnm_pav', String(avatarIdx));
    } catch (_e) {}
  }

  /* -------------------- Main Game & Online Room State -------------------- */
  const myPlayerId = getOrCreatePlayerId();
  const savedProf = loadSavedProfile();

  const state = {
    players: [
      { seat: 0, name: 'Bạn', avatarIdx: 0, isAI: false, isEmpty: false, playerId: myPlayerId, hand: [], handCount: 13, score: 0, wins: 0, passedInTrick: false, finishRank: null, cardsPlayedCount: 0 },
      { seat: 1, name: 'Lan Đông', avatarIdx: 1, isAI: true, isEmpty: false, playerId: null, hand: [], handCount: 13, score: 0, wins: 0, passedInTrick: false, finishRank: null, cardsPlayedCount: 0 },
      { seat: 2, name: 'Minh Bắc', avatarIdx: 2, isAI: true, isEmpty: false, playerId: null, hand: [], handCount: 13, score: 0, wins: 0, passedInTrick: false, finishRank: null, cardsPlayedCount: 0 },
      { seat: 3, name: 'Tuấn Tây', avatarIdx: 3, isAI: true, isEmpty: false, playerId: null, hand: [], handCount: 13, score: 0, wins: 0, passedInTrick: false, finishRank: null, cardsPlayedCount: 0 }
    ],
    settings: {
      finishMode: 'traditional',
      mustPlay3SpadeFirstRound: true,
      fillBotsInOnline: true,
      aiDelayMs: 850,
      openAiCards: false,
      cardSize: 'large'
    },
    online: {
      active: false,
      isHost: false,
      roomCode: '',
      mesh: null,
      mySeat: 0,
      myAvatarIdx: savedProf.avatarIdx,
      myName: savedProf.name || 'Người chơi',
      connectedBrokers: 0,
      joinRetryTimer: null,
      hostStateSeq: 0,
      lastStateSeq: 0,
      hostHandSeq: 0,
      lastHandSeq: 0,
      eventCounter: 0,
      lastHandledEventId: 0
    },
    roundNumber: 1,
    lastWinnerSeat: null,
    currentTurn: 0,
    viewingSeat: 0,
    selectedIds: new Set(),
    sortGrouped: false,
    hintIndex: 0,
    animateNextHandDeal: false,
    tableCombo: null,
    tableOwnerSeat: null,
    lastPlayCorner: 'bl',
    previousCombo: null,
    requiredOpeningPower: null, // null or lowest card power (0 for 3♠)
    finishOrder: [],
    chopChainPot: 0,
    chopChainVictim: null,
    chopLogs: [],
    roundHistory: [],
    roundActive: false,
    aiTimer: null,
    bannerTimer: null,
    bubbleTimers: {}
  };

  /* -------------------- DOM References -------------------- */
  const el = {
    badgeMode: document.getElementById('badge-mode'),
    badgeRound: document.getElementById('badge-round'),
    badgeRuleMode: document.getElementById('badge-rule-mode'),
    btnOnlineRoom: document.getElementById('btn-online-room'),
    labelOnlineRoom: document.getElementById('label-online-room'),
    btnSoundHud: document.getElementById('btn-sound-hud'),
    iconSoundHud: document.getElementById('icon-sound-hud'),
    btnCardSize: document.getElementById('btn-card-size'),
    labelCardSize: document.getElementById('label-card-size'),
    btnSound: document.getElementById('btn-sound'),
    labelSound: document.getElementById('label-sound'),
    btnScoreboard: document.getElementById('btn-scoreboard'),
    btnRules: document.getElementById('btn-rules'),
    btnSetup: document.getElementById('btn-setup'),

    playDropZone: document.getElementById('play-drop-zone'),
    dropTargetPrompt: document.getElementById('drop-target-prompt'),
    turnBannerText: document.getElementById('turn-banner-text'),
    previousCombo: document.getElementById('previous-combo'),
    activeCombo: document.getElementById('active-combo'),
    emptyWatermark: document.getElementById('empty-table-watermark'),
    watermarkCaption: document.getElementById('watermark-caption'),
    comboCaptionText: document.getElementById('combo-caption-text'),
    eventBanner: document.getElementById('event-banner'),
    eventBannerTitle: document.getElementById('event-banner-title'),
    eventBannerSub: document.getElementById('event-banner-sub'),

    selectionFeedback: document.getElementById('selection-feedback'),
    selectionFeedbackText: document.getElementById('selection-feedback-text'),
    handDock: document.getElementById('hand-dock'),
    playerHand: document.getElementById('player-hand'),
    dragGhost: document.getElementById('drag-ghost'),

    btnEmote: document.getElementById('btn-emote'),
    emotePopover: document.getElementById('emote-popover'),
    btnPass: document.getElementById('btn-pass'),
    btnSort: document.getElementById('btn-sort'),
    btnHint: document.getElementById('btn-hint'),
    btnClear: document.getElementById('btn-clear'),
    btnPlay: document.getElementById('btn-play'),

    onlineModal: document.getElementById('online-modal'),
    onlineEntryView: document.getElementById('online-entry-view'),
    onlineLobbyView: document.getElementById('online-lobby-view'),
    inviteWelcomeBanner: document.getElementById('invite-welcome-banner'),
    inviteWelcomeTitle: document.getElementById('invite-welcome-title'),
    inputOnlineName: document.getElementById('input-online-name'),
    inputJoinCode: document.getElementById('input-join-code'),
    lobbyRoomCode: document.getElementById('lobby-room-code'),
    lobbyNetStatus: document.getElementById('lobby-net-status'),
    inputInviteUrl: document.getElementById('input-invite-url'),
    lobbySeatsGrid: document.getElementById('lobby-seats-grid'),
    hostLobbyControls: document.getElementById('host-lobby-controls'),
    guestLobbyHint: document.getElementById('guest-lobby-hint'),

    setupModal: document.getElementById('setup-modal'),
    roundModal: document.getElementById('round-modal'),
    guestNextRoundHint: document.getElementById('guest-next-round-hint'),
    btnNextRound: document.getElementById('btn-next-round'),
    scoreboardModal: document.getElementById('scoreboard-modal'),
    rulesModal: document.getElementById('rules-modal'),
    toastMsg: document.getElementById('toast-msg')
  };

  /* -------------------- 4-Corner Perspective Helpers -------------------- */
  function getCornerSeats(bottomLeftSeat) {
    return {
      bl: bottomLeftSeat,
      br: (bottomLeftSeat + 1) % 4,
      tr: (bottomLeftSeat + 2) % 4,
      tl: (bottomLeftSeat + 3) % 4
    };
  }

  function getCornerKeyForSeat(seatIdx) {
    const map = getCornerSeats(state.viewingSeat);
    for (const key of ['bl', 'br', 'tr', 'tl']) {
      if (map[key] === seatIdx) return key;
    }
    return 'bl';
  }

  function activeSeatList() {
    return state.players.filter((p) => !p.isEmpty);
  }

  function showToast(text) {
    el.toastMsg.textContent = text;
    el.toastMsg.hidden = false;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => {
      el.toastMsg.hidden = true;
    }, 2600);
  }

  function showEventBanner(title, subtitle, duration = 2200) {
    clearTimeout(state.bannerTimer);
    el.eventBannerTitle.textContent = title;
    el.eventBannerSub.textContent = subtitle || '';
    el.eventBanner.hidden = false;
    state.bannerTimer = setTimeout(() => {
      el.eventBanner.hidden = true;
    }, duration);
  }

  function showCornerEmoteBubble(seatIdx, text) {
    const cornerKey = getCornerKeyForSeat(seatIdx);
    const bubble = document.getElementById(`bubble-${cornerKey}`);
    if (!bubble) return;
    bubble.textContent = text;
    bubble.hidden = false;
    SoundFX.emote();
    clearTimeout(state.bubbleTimers[cornerKey]);
    state.bubbleTimers[cornerKey] = setTimeout(() => {
      bubble.hidden = true;
    }, 3000);
  }

  function formatPoints(pts) {
    return pts > 0 ? `+${pts} đ` : `${pts} đ`;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ==========================================================================
     ONLINE MULTIPLAYER PROTOCOL (Host-Authoritative + Private Hand Channels)
     ========================================================================== */

  function buildRoomInviteUrl(roomCode) {
    const base = window.location.origin + window.location.pathname;
    return `${base}?room=${encodeURIComponent(roomCode)}`;
  }

  function updateBrowserUrlRoom(roomCode) {
    try {
      const url = new URL(window.location.href);
      if (roomCode) url.searchParams.set('room', roomCode);
      else url.searchParams.delete('room');
      window.history.replaceState({}, '', url.toString());
    } catch (_e) {}
  }

  function createOnlineRoom() {
    if (!window.RoomNet) {
      showToast('Chưa tải được mô-đun kết nối phòng.');
      return;
    }
    const rawName = el.inputOnlineName.value.trim() || 'Chủ phòng';
    state.online.myName = rawName;
    saveProfile(rawName, state.online.myAvatarIdx);

    leaveOnlineRoom(true);

    const code = window.RoomNet.generateRoomCode();
    state.online.active = true;
    state.online.isHost = true;
    state.online.roomCode = code;
    state.online.mySeat = 0;
    state.viewingSeat = 0;
    state.roundNumber = 1;
    state.lastWinnerSeat = null;
    state.roundHistory = [];
    state.roundActive = false;
    clearTimeout(state.aiTimer);

    // Seat 0 = Host; Seats 1..3 waiting for friends (or filled with AI when starting)
    state.players = [
      { seat: 0, name: rawName, avatarIdx: state.online.myAvatarIdx, isAI: false, isEmpty: false, playerId: myPlayerId, hand: [], handCount: 0, score: 0, wins: 0, passedInTrick: false, finishRank: null, cardsPlayedCount: 0 },
      { seat: 1, name: 'Đang chờ bạn...', avatarIdx: 1, isAI: false, isEmpty: true, playerId: null, hand: [], handCount: 0, score: 0, wins: 0, passedInTrick: false, finishRank: null, cardsPlayedCount: 0 },
      { seat: 2, name: 'Đang chờ bạn...', avatarIdx: 2, isAI: false, isEmpty: true, playerId: null, hand: [], handCount: 0, score: 0, wins: 0, passedInTrick: false, finishRank: null, cardsPlayedCount: 0 },
      { seat: 3, name: 'Đang chờ bạn...', avatarIdx: 3, isAI: false, isEmpty: true, playerId: null, hand: [], handCount: 0, score: 0, wins: 0, passedInTrick: false, finishRank: null, cardsPlayedCount: 0 }
    ];

    connectMeshForRoom(code);
    updateBrowserUrlRoom(code);
    openLobbyView();
    SoundFX.playerJoin();
    showToast(`Đã tạo phòng #${code}! Hãy sao chép link gửi bạn bè.`);
    renderAll(false);
  }

  function joinOnlineRoom(rawCode) {
    const code = (rawCode || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length < 3) {
      showToast('Vui lòng nhập mã phòng hợp lệ!');
      return;
    }
    const rawName = el.inputOnlineName.value.trim() || `Bạn chơi ${Math.floor(10 + Math.random() * 89)}`;
    state.online.myName = rawName;
    saveProfile(rawName, state.online.myAvatarIdx);

    leaveOnlineRoom(true);

    state.online.active = true;
    state.online.isHost = false;
    state.online.roomCode = code;
    state.online.mySeat = -1; // Assigned by Host upon JOIN_ACK
    state.online.lastStateSeq = 0;
    state.online.lastHandSeq = 0;
    state.online.lastHandledEventId = 0;
    state.roundActive = false;
    clearTimeout(state.aiTimer);

    connectMeshForRoom(code);
    updateBrowserUrlRoom(code);
    openLobbyView();
    sendGuestJoinRequest();
    clearInterval(state.online.joinRetryTimer);
    state.online.joinRetryTimer = setInterval(() => {
      if (state.online.active && !state.online.isHost && state.online.mySeat < 0) {
        sendGuestJoinRequest();
      }
    }, 2200);
    renderAll(false);
  }

  function leaveOnlineRoom(silent = false) {
    clearInterval(state.online.joinRetryTimer);
    clearTimeout(state.aiTimer);
    if (state.online.mesh) {
      if (state.online.active && !state.online.isHost) {
        state.online.mesh.send('host', { type: 'LEAVE', playerId: myPlayerId });
      }
      state.online.mesh.close();
      state.online.mesh = null;
    }
    const wasOnline = state.online.active;
    state.online.active = false;
    state.online.isHost = false;
    state.online.roomCode = '';
    state.online.mySeat = 0;
    state.online.connectedBrokers = 0;
    updateBrowserUrlRoom(null);

    if (!silent && wasOnline) {
      // Restore offline 1 Human + 3 AI bots mode
      state.players = [
        { seat: 0, name: state.online.myName || 'Bạn', avatarIdx: state.online.myAvatarIdx, isAI: false, isEmpty: false, playerId: myPlayerId, hand: [], handCount: 13, score: 0, wins: 0, passedInTrick: false, finishRank: null, cardsPlayedCount: 0 },
        { seat: 1, name: 'Lan Đông', avatarIdx: 1, isAI: true, isEmpty: false, playerId: null, hand: [], handCount: 13, score: 0, wins: 0, passedInTrick: false, finishRank: null, cardsPlayedCount: 0 },
        { seat: 2, name: 'Minh Bắc', avatarIdx: 2, isAI: true, isEmpty: false, playerId: null, hand: [], handCount: 13, score: 0, wins: 0, passedInTrick: false, finishRank: null, cardsPlayedCount: 0 },
        { seat: 3, name: 'Tuấn Tây', avatarIdx: 3, isAI: true, isEmpty: false, playerId: null, hand: [], handCount: 13, score: 0, wins: 0, passedInTrick: false, finishRank: null, cardsPlayedCount: 0 }
      ];
      state.viewingSeat = 0;
      state.roundNumber = 1;
      state.lastWinnerSeat = null;
      el.onlineModal.hidden = true;
      showToast('Đã rời phòng Online, chuyển về bàn đấu với Máy AI.');
      startRound();
    }
  }

  function connectMeshForRoom(code) {
    const mesh = window.RoomNet.createMesh(code, myPlayerId, {
      onMessage: (channel, msg) => handleNetworkMessage(channel, msg),
      onStatus: (connectedCount, isReconnect) => {
        state.online.connectedBrokers = connectedCount;
        updateLobbyNetworkBadge();
        if (connectedCount > 0) {
          if (state.online.isHost) {
            broadcastRoomState(null);
            sendAllPrivateHands();
          } else {
            sendGuestJoinRequest();
            if (isReconnect && state.online.mySeat >= 0) {
              mesh.send('host', { type: 'SYNC_REQ', playerId: myPlayerId });
            }
          }
        }
      }
    });

    state.online.mesh = mesh;
    if (state.online.isHost) {
      mesh.subscribeChannel('host');
      mesh.subscribeChannel('emote');
    } else {
      mesh.subscribeChannel('state');
      mesh.subscribeChannel(`priv/${myPlayerId}`);
      mesh.subscribeChannel('emote');
    }
  }

  function sendGuestJoinRequest() {
    if (!state.online.mesh || state.online.isHost) return;
    state.online.mesh.send('host', {
      type: 'JOIN_REQ',
      playerId: myPlayerId,
      name: state.online.myName,
      avatarIdx: state.online.myAvatarIdx
    });
  }

  function serializePublicState(fxEvent = null) {
    let evPayload = null;
    if (fxEvent) {
      state.online.eventCounter += 1;
      evPayload = Object.assign({ id: state.online.eventCounter }, fxEvent);
    }
    state.online.hostStateSeq += 1;
    return {
      type: 'PUBLIC_STATE',
      stateSeq: state.online.hostStateSeq,
      roomCode: state.online.roomCode,
      roundNumber: state.roundNumber,
      roundActive: state.roundActive,
      currentTurn: state.currentTurn,
      tableOwnerSeat: state.tableOwnerSeat,
      tableComboIds: state.tableCombo ? state.tableCombo.cards.map((c) => c.id) : null,
      previousComboIds: state.previousCombo ? state.previousCombo.cards.map((c) => c.id) : null,
      requiredOpeningPower: state.requiredOpeningPower,
      settings: {
        finishMode: state.settings.finishMode,
        mustPlay3SpadeFirstRound: state.settings.mustPlay3SpadeFirstRound,
        fillBotsInOnline: state.settings.fillBotsInOnline
      },
      seats: state.players.map((p) => ({
        seat: p.seat,
        name: p.name,
        avatarIdx: p.avatarIdx,
        isAI: p.isAI,
        isEmpty: p.isEmpty,
        playerId: p.playerId,
        handCount: p.hand.length,
        score: p.score,
        wins: p.wins,
        passedInTrick: p.passedInTrick,
        finishRank: p.finishRank,
        revealedIds: !state.roundActive ? p.hand.map((c) => c.id) : null
      })),
      event: evPayload
    };
  }

  function broadcastRoomState(fxEvent = null) {
    if (!state.online.active || !state.online.isHost || !state.online.mesh) return;
    state.online.mesh.send('state', serializePublicState(fxEvent));
    renderLobbySeats();
  }

  function sendPrivateHandToSeat(seatIdx, extra = {}) {
    if (!state.online.active || !state.online.isHost || !state.online.mesh) return;
    const p = state.players[seatIdx];
    if (!p || p.isAI || p.isEmpty || !p.playerId || p.playerId === myPlayerId) return;
    state.online.hostHandSeq += 1;
    state.online.mesh.send(
      `priv/${p.playerId}`,
      Object.assign(
        {
          type: 'PRIV_HAND',
          handSeq: state.online.hostHandSeq,
          seat: p.seat,
          cardIds: p.hand.map((c) => c.id)
        },
        extra
      )
    );
  }

  function sendAllPrivateHands(extra = {}) {
    for (let s = 1; s < 4; s++) sendPrivateHandToSeat(s, extra);
  }

  function handleNetworkMessage(channel, msg) {
    if (!msg || !state.online.active) return;

    // 1. Emote broadcast across all 4 corners
    if (channel === 'emote' && msg.type === 'EMOTE') {
      if (typeof msg.seat === 'number' && msg.text) {
        showCornerEmoteBubble(msg.seat, msg.text);
      }
      return;
    }

    // 2. Host incoming client commands
    if (state.online.isHost && channel === 'host') {
      if (msg.type === 'JOIN_REQ' && msg.playerId) {
        handleHostJoinReq(msg);
      } else if (msg.type === 'SYNC_REQ' && msg.playerId) {
        const existing = state.players.find((p) => p.playerId === msg.playerId);
        if (existing) {
          sendPrivateHandToSeat(existing.seat);
          broadcastRoomState(null);
        }
      } else if (msg.type === 'LEAVE' && msg.playerId) {
        const p = state.players.find((x) => x.playerId === msg.playerId);
        if (p && p.seat !== 0) {
          const leftName = p.name;
          if (state.roundActive) {
            // Convert mid-round leaver to AI so the match never stalls!
            p.isAI = true;
            p.playerId = null;
            p.name = `${leftName} (Máy)`;
            showToast(`${leftName} đã rời phòng — Máy AI tiếp quản ghế.`);
            broadcastRoomState(null);
            if (state.currentTurn === p.seat) prepareTurn();
          } else {
            p.isEmpty = true;
            p.isAI = false;
            p.playerId = null;
            p.name = 'Đang chờ bạn...';
            p.hand = [];
            showToast(`${leftName} đã rời phòng.`);
            broadcastRoomState(null);
            renderAll(false);
          }
        }
      } else if (msg.type === 'ACTION_PLAY' && msg.playerId && Array.isArray(msg.cardIds)) {
        const p = state.players[state.currentTurn];
        if (state.roundActive && p && p.playerId === msg.playerId) {
          const idSet = new Set(msg.cardIds);
          const cards = p.hand.filter((c) => idSet.has(c.id));
          if (cards.length === msg.cardIds.length) {
            executePlayCards(p, cards);
          }
        }
      } else if (msg.type === 'ACTION_PASS' && msg.playerId) {
        const p = state.players[state.currentTurn];
        if (state.roundActive && p && p.playerId === msg.playerId) {
          executePass(p);
        }
      }
      return;
    }

    // 3. Guest incoming private hand or seat assignment
    if (!state.online.isHost && channel === `priv/${myPlayerId}`) {
      if (msg.type === 'ROOM_FULL') {
        showToast('Phòng này đã đủ 4 người chơi thật!');
        return;
      }
      if (msg.type === 'PRIV_HAND' && typeof msg.seat === 'number') {
        if (msg.handSeq && msg.handSeq <= state.online.lastHandSeq) return;
        if (msg.handSeq) state.online.lastHandSeq = msg.handSeq;

        const wasUnseated = state.online.mySeat < 0;
        state.online.mySeat = msg.seat;
        state.viewingSeat = msg.seat;
        clearInterval(state.online.joinRetryTimer);

        const newHand = sortByPower(hydrateCards(msg.cardIds || []));
        state.players[msg.seat].hand = state.sortGrouped ? sortHandGrouped(newHand) : newHand;
        state.players[msg.seat].handCount = newHand.length;
        if (msg.isDeal) state.animateNextHandDeal = true;

        const validSet = new Set(newHand.map((c) => c.id));
        for (const id of Array.from(state.selectedIds)) {
          if (!validSet.has(id)) state.selectedIds.delete(id);
        }

        if (wasUnseated) {
          SoundFX.playerJoin();
          showToast(`Đã vào Phòng #${state.online.roomCode} (Góc ${msg.seat + 1})!`);
        }
        renderLobbySeats();
        renderAll(!state.roundActive);
      }
      return;
    }

    // 4. Guest incoming public table state
    if (!state.online.isHost && channel === 'state' && msg.type === 'PUBLIC_STATE') {
      if (msg.stateSeq && msg.stateSeq <= state.online.lastStateSeq) return;
      if (msg.stateSeq) state.online.lastStateSeq = msg.stateSeq;
      applyGuestPublicState(msg);
    }
  }

  function handleHostJoinReq(msg) {
    // Reconnecting player?
    let target = state.players.find((p) => p.playerId === msg.playerId);
    let isNewJoin = false;

    if (!target) {
      // Find empty seat first, or AI seat if all empty slots were filled by bots
      target =
        state.players.find((p) => p.seat > 0 && p.isEmpty) ||
        state.players.find((p) => p.seat > 0 && p.isAI);
      if (!target) {
        state.online.mesh.send(`priv/${msg.playerId}`, { type: 'ROOM_FULL' });
        return;
      }
      isNewJoin = true;
    }

    target.playerId = msg.playerId;
    target.name = (msg.name || `Bạn góc ${target.seat + 1}`).slice(0, 16);
    target.avatarIdx = typeof msg.avatarIdx === 'number' ? msg.avatarIdx % 4 : target.seat;
    target.isAI = false;
    target.isEmpty = false;

    if (isNewJoin) {
      SoundFX.playerJoin();
      showToast(`🎉 ${target.name} vừa vào phòng (Góc ${target.seat + 1})!`);
    }

    sendPrivateHandToSeat(target.seat);
    broadcastRoomState(
      isNewJoin ? { kind: 'PLAYER_JOIN', seat: target.seat, name: target.name } : null
    );
    renderAll(!state.roundActive);
  }

  function applyGuestPublicState(msg) {
    const prevTurn = state.currentTurn;
    const wasRoundActive = state.roundActive;

    state.roundNumber = msg.roundNumber;
    state.roundActive = msg.roundActive;
    state.currentTurn = msg.currentTurn;
    state.tableOwnerSeat = msg.tableOwnerSeat;
    state.requiredOpeningPower = msg.requiredOpeningPower;

    if (msg.settings) {
      state.settings.finishMode = msg.settings.finishMode;
      state.settings.mustPlay3SpadeFirstRound = msg.settings.mustPlay3SpadeFirstRound;
      state.settings.fillBotsInOnline = msg.settings.fillBotsInOnline;
    }

    state.tableCombo = msg.tableComboIds ? classifyCombo(hydrateCards(msg.tableComboIds)) : null;
    state.previousCombo = msg.previousComboIds
      ? classifyCombo(hydrateCards(msg.previousComboIds))
      : null;

    if (Array.isArray(msg.seats)) {
      msg.seats.forEach((s) => {
        const localP = state.players[s.seat];
        localP.name = s.name;
        localP.avatarIdx = typeof s.avatarIdx === 'number' ? s.avatarIdx : s.seat;
        localP.isAI = s.isAI;
        localP.isEmpty = s.isEmpty;
        localP.playerId = s.playerId;
        localP.handCount = s.handCount;
        localP.score = s.score;
        localP.wins = s.wins;
        localP.passedInTrick = s.passedInTrick;
        localP.finishRank = s.finishRank;

        if (s.playerId === myPlayerId && state.online.mySeat !== s.seat) {
          state.online.mySeat = s.seat;
          state.viewingSeat = s.seat;
          clearInterval(state.online.joinRetryTimer);
        }
        if (s.seat !== state.online.mySeat && Array.isArray(s.revealedIds)) {
          localP.hand = hydrateCards(s.revealedIds);
        } else if (s.seat !== state.online.mySeat && state.roundActive) {
          localP.hand = [];
        }
      });
    }

    if (state.tableOwnerSeat !== null) {
      state.lastPlayCorner = getCornerKeyForSeat(state.tableOwnerSeat);
    }

    // Trigger synchronized audio & visual FX on Guest phone!
    if (msg.event && msg.event.id > state.online.lastHandledEventId) {
      state.online.lastHandledEventId = msg.event.id;
      const ev = msg.event;

      if (ev.kind === 'DEAL') {
        el.onlineModal.hidden = true;
        el.roundModal.hidden = true;
        state.selectedIds.clear();
        state.animateNextHandDeal = true;
        SoundFX.deal();
        showEventBanner(ev.title || `VÁN ${state.roundNumber}`, ev.sub || '');
      } else if (ev.kind === 'PLAY') {
        SoundFX.playCard(ev.count || 1, !!ev.isPig);
        VisualFX.playImpact(!!ev.isPig);
        if (ev.cardsLeft === 1) SoundFX.lowCardAlert();
        if (ev.finishedRankTitle) {
          if (ev.finishedRank === 1) {
            SoundFX.win();
            VisualFX.victoryConfetti();
          }
          showEventBanner(`VỀ ${ev.finishedRankTitle}!`, `${ev.playerName} đã hết bài!`);
        }
      } else if (ev.kind === 'CHOP') {
        SoundFX.chop();
        VisualFX.chopExplosion();
        showEventBanner(ev.title, ev.sub, 2600);
      } else if (ev.kind === 'PASS') {
        SoundFX.pass();
      } else if (ev.kind === 'TRICK_RESET') {
        showEventBanner('VÒNG MỚI', ev.reason, 1400);
      } else if (ev.kind === 'ROUND_SUMMARY') {
        SoundFX.win();
        VisualFX.victoryConfetti();
        state.chopLogs = ev.chopLogs || [];
        if (ev.historyEntry) {
          state.roundHistory.unshift(ev.historyEntry);
          if (state.roundHistory.length > 15) state.roundHistory.pop();
        }
        setTimeout(() => {
          openRoundSummaryModal(ev.headline, ev.deltas, ev.notes);
        }, 700);
      }
    }

    // Chime when turn rotates to THIS guest!
    if (
      state.roundActive &&
      state.online.mySeat >= 0 &&
      state.currentTurn === state.online.mySeat &&
      (prevTurn !== state.online.mySeat || !wasRoundActive)
    ) {
      SoundFX.yourTurn();
    }

    renderLobbySeats();
    renderAll(!state.roundActive);
  }

  /* -------------------- Dealing & Round Lifecycle (Offline + Online Host) -------------------- */
  function startRound() {
    if (state.online.active && !state.online.isHost) return;

    clearTimeout(state.aiTimer);
    state.selectedIds.clear();
    state.hintIndex = 0;
    state.tableCombo = null;
    state.tableOwnerSeat = null;
    state.previousCombo = null;
    state.finishOrder = [];
    state.chopChainPot = 0;
    state.chopChainVictim = null;
    state.chopLogs = [];
    el.roundModal.hidden = true;
    el.onlineModal.hidden = true;
    el.btnPlay.onclick = null;

    // Configure empty vs bot seats in Online Host mode
    if (state.online.active && state.online.isHost) {
      const botNames = ['Bạn Máy', 'Lan Máy', 'Minh Máy', 'Tuấn Máy'];
      for (let s = 1; s < 4; s++) {
        const p = state.players[s];
        const hasHuman = !p.isAI && !p.isEmpty && !!p.playerId;
        if (!hasHuman) {
          if (state.settings.fillBotsInOnline) {
            p.isAI = true;
            p.isEmpty = false;
            p.playerId = null;
            p.name = botNames[s];
            p.avatarIdx = s;
          } else {
            p.isAI = false;
            p.isEmpty = true;
            p.playerId = null;
            p.name = 'Ghế trống';
            p.hand = [];
            p.handCount = 0;
          }
        }
      }
      if (activeSeatList().length < 2) {
        // Need at least 2 players to play a card game — auto-add 1 AI bot if host is alone
        const p1 = state.players[1];
        p1.isAI = true;
        p1.isEmpty = false;
        p1.name = 'Lan Máy';
        showToast('Phòng mới có 1 người nên tự thêm 1 Máy AI đối kháng!');
      }
    }

    const activePlayers = activeSeatList();
    const deck = shuffleDeck(createDeck());
    activePlayers.forEach((p, idx) => {
      p.hand = sortByPower(deck.slice(idx * 13, (idx + 1) * 13));
      if (state.sortGrouped && !p.isAI && p.seat === state.viewingSeat) {
        p.hand = sortHandGrouped(p.hand);
      }
      p.handCount = p.hand.length;
      p.passedInTrick = false;
      p.finishRank = null;
      p.cardsPlayedCount = 0;
    });

    for (const p of state.players) {
      if (p.isEmpty) {
        p.hand = [];
        p.handCount = 0;
        p.passedInTrick = false;
        p.finishRank = null;
      }
    }

    // Determine opening player
    const isFirstRound =
      state.lastWinnerSeat === null || state.players[state.lastWinnerSeat].isEmpty;
    let starter = activePlayers[0].seat;
    state.requiredOpeningPower = null;

    if (isFirstRound) {
      let lowestPower = 999;
      for (const p of activePlayers) {
        for (const c of p.hand) {
          if (c.power < lowestPower) {
            lowestPower = c.power;
            starter = p.seat;
          }
        }
      }
      if (state.settings.mustPlay3SpadeFirstRound) {
        state.requiredOpeningPower = lowestPower;
      }
    } else {
      starter = state.lastWinnerSeat;
    }

    state.currentTurn = starter;
    state.roundActive = true;
    state.viewingSeat = state.online.active ? state.online.mySeat : 0;
    state.animateNextHandDeal = true;
    SoundFX.deal();

    // Send private hands to all online human guests first
    if (state.online.active && state.online.isHost) {
      sendAllPrivateHands({ isDeal: true });
    }

    // Check Instant Win (Tới Trắng)
    for (let offset = 0; offset < 4; offset++) {
      const seatIdx = (starter + offset) % 4;
      const p = state.players[seatIdx];
      if (p.isEmpty) continue;
      const instant = checkInstantWin(p.hand, isFirstRound);
      if (instant) {
        handleInstantWin(p, instant);
        return;
      }
    }

    const starterName = state.players[starter].name;
    const reqCard =
      state.requiredOpeningPower !== null
        ? Object.values(CARD_BY_ID).find((c) => c.power === state.requiredOpeningPower)
        : null;
    const subMsg = reqCard
      ? `${starterName} giữ ${cardText(reqCard)} đi trước`
      : `${starterName} mở vòng đầu`;

    showEventBanner(`VÁN ${state.roundNumber}`, subMsg);

    if (state.online.active && state.online.isHost) {
      broadcastRoomState({
        kind: 'DEAL',
        title: `VÁN ${state.roundNumber}`,
        sub: subMsg
      });
    }

    prepareTurn();
  }

  function handleInstantWin(winner, instant) {
    state.roundActive = false;
    SoundFX.win();
    VisualFX.victoryConfetti();
    showEventBanner(instant.title, `${winner.name} thắng Tới Trắng!`, 3400);

    const deltas = [0, 0, 0, 0];
    const notes = [[], [], [], []];
    const activePlayers = activeSeatList();

    winner.finishRank = 1;
    winner.wins += 1;

    let rIdx = 2;
    let totalWon = 0;
    for (let i = 1; i <= 3; i++) {
      const s = (winner.seat + i) % 4;
      const p = state.players[s];
      if (p.isEmpty) continue;
      p.finishRank = rIdx++;
      deltas[s] -= instant.bonus;
      totalWon += instant.bonus;
      notes[s].push(`Thua Tới Trắng (-${instant.bonus}đ)`);
    }
    deltas[winner.seat] += totalWon;
    notes[winner.seat].push(`${instant.title} (+${totalWon}đ)`);

    for (const p of activePlayers) p.score += deltas[p.seat];
    state.lastWinnerSeat = winner.seat;

    const headline = `${winner.name} ${instant.title}`;
    if (state.online.active && state.online.isHost) {
      broadcastRoomState({
        kind: 'ROUND_SUMMARY',
        headline,
        deltas,
        notes,
        chopLogs: []
      });
    }

    renderAll(true);
    setTimeout(() => {
      openRoundSummaryModal(headline, deltas, notes);
      state.roundNumber += 1;
    }, 1000);
  }

  function canPlayerActInCurrentTrick(player) {
    if (player.isEmpty || player.finishRank !== null || player.hand.length === 0) return false;
    if (!player.passedInTrick) return true;
    if (state.tableCombo) {
      return findValidPlays(player.hand, state.tableCombo, true, null).length > 0;
    }
    return false;
  }

  function settleActiveChopPot() {
    if (state.chopChainPot > 0 && state.tableOwnerSeat !== null && state.chopChainVictim !== null) {
      const winner = state.players[state.tableOwnerSeat];
      const victim = state.players[state.chopChainVictim];
      const pts = state.chopChainPot;
      winner.score += pts;
      victim.score -= pts;
      state.chopLogs.push(`${winner.name} ăn ${pts}đ chặt bài từ ${victim.name}.`);
    }
    state.chopChainPot = 0;
    state.chopChainVictim = null;
  }

  function resetTrickToSeat(leadSeat, reasonText) {
    settleActiveChopPot();
    state.tableCombo = null;
    state.tableOwnerSeat = null;
    state.previousCombo = null;
    for (const p of state.players) p.passedInTrick = false;
    state.currentTurn = leadSeat;
    if (reasonText) showEventBanner('VÒNG MỚI', reasonText, 1350);
    if (state.online.active && state.online.isHost) {
      broadcastRoomState({ kind: 'TRICK_RESET', reason: reasonText || 'Vòng mới tự do' });
    }
  }

  function advanceTurnAfterAction(pendingEvent) {
    const unfinished = state.players.filter((p) => !p.isEmpty && p.finishRank === null);
    if (
      (state.settings.finishMode === 'demla' && state.finishOrder.length >= 1) ||
      unfinished.length <= 1
    ) {
      if (pendingEvent && state.online.active && state.online.isHost) {
        broadcastRoomState(pendingEvent);
      }
      settleActiveChopPot();
      finishRound();
      return;
    }

    for (let step = 1; step <= 4; step++) {
      const candidateSeat = (state.currentTurn + step) % 4;
      const candPlayer = state.players[candidateSeat];

      if (candidateSeat === state.tableOwnerSeat) {
        if (!candPlayer.isEmpty && candPlayer.finishRank === null) {
          if (pendingEvent && state.online.active && state.online.isHost) {
            broadcastRoomState(pendingEvent);
          }
          resetTrickToSeat(candidateSeat, `${candPlayer.name} thắng vòng, ra bài tự do`);
          prepareTurn();
          return;
        } else {
          for (let h = 1; h <= 3; h++) {
            const nextAlive = (candidateSeat + h) % 4;
            if (!state.players[nextAlive].isEmpty && state.players[nextAlive].finishRank === null) {
              if (pendingEvent && state.online.active && state.online.isHost) {
                broadcastRoomState(pendingEvent);
              }
              resetTrickToSeat(
                nextAlive,
                `${state.players[nextAlive].name} hưởng sái vòng mới`
              );
              prepareTurn();
              return;
            }
          }
        }
      }

      if (canPlayerActInCurrentTrick(candPlayer)) {
        state.currentTurn = candidateSeat;
        if (state.online.active && state.online.isHost) {
          broadcastRoomState(pendingEvent);
        }
        prepareTurn();
        return;
      }
    }

    const fallbackSeat = unfinished[0].seat;
    resetTrickToSeat(fallbackSeat, `${state.players[fallbackSeat].name} mở vòng mới`);
    prepareTurn();
  }

  function prepareTurn() {
    if (!state.roundActive) return;
    state.hintIndex = 0;

    const activePlayer = state.players[state.currentTurn];
    if (!activePlayer.isAI && activePlayer.seat === state.viewingSeat) {
      SoundFX.yourTurn();
    }

    renderAll(false);

    if (activePlayer.isAI && (!state.online.active || state.online.isHost)) {
      clearTimeout(state.aiTimer);
      state.aiTimer = setTimeout(() => {
        executeAiTurn(activePlayer);
      }, state.settings.aiDelayMs);
    }
  }

  /* -------------------- Executing Plays & Passes -------------------- */
  function triggerPlayAction(cardsToPlay) {
    const viewer = state.players[state.viewingSeat];
    if (!state.roundActive || state.currentTurn !== viewer.seat) return;

    const combo = classifyCombo(cardsToPlay);
    const check = evaluatePlay(
      combo,
      state.tableCombo,
      viewer.passedInTrick,
      state.requiredOpeningPower
    );
    if (!check.ok) {
      showToast(check.reason);
      return;
    }

    // Online Guest sends play intent to Host
    if (state.online.active && !state.online.isHost) {
      state.selectedIds.clear();
      renderPlayerHandAndControls();
      state.online.mesh.send('host', {
        type: 'ACTION_PLAY',
        playerId: myPlayerId,
        cardIds: combo.cards.map((c) => c.id)
      });
      return;
    }

    executePlayCards(viewer, cardsToPlay);
  }

  function triggerPassAction() {
    const viewer = state.players[state.viewingSeat];
    if (!state.roundActive || state.currentTurn !== viewer.seat) return;
    if (!state.tableCombo) {
      showToast('Đang mở vòng mới, hãy chọn bài để đánh!');
      return;
    }

    if (state.online.active && !state.online.isHost) {
      state.selectedIds.clear();
      renderPlayerHandAndControls();
      state.online.mesh.send('host', {
        type: 'ACTION_PASS',
        playerId: myPlayerId
      });
      return;
    }

    executePass(viewer);
  }

  function executePlayCards(player, cardsToPlay) {
    if (!state.roundActive || player.seat !== state.currentTurn) return false;
    const combo = classifyCombo(cardsToPlay);
    const check = evaluatePlay(
      combo,
      state.tableCombo,
      player.passedInTrick,
      state.requiredOpeningPower
    );
    if (!check.ok) {
      if (player.seat === state.viewingSeat) showToast(check.reason);
      return false;
    }

    player.passedInTrick = false;
    const isPigMove = !!(combo.isPig || combo.isPigPair);
    let netEvent = null;

    if (check.isChop && check.chopTarget && state.tableOwnerSeat !== null) {
      const targetPts = scoreComboValue(check.chopTarget);
      state.chopChainPot += targetPts;
      state.chopChainVictim = state.tableOwnerSeat;
      const victimName = state.players[state.tableOwnerSeat].name;
      const title = `⚡ CHẶT! ${combo.label}`;
      const sub = `${player.name} chặt ${check.chopTarget.label} của ${victimName} (+${state.chopChainPot}đ)`;
      SoundFX.chop();
      VisualFX.chopExplosion();
      showEventBanner(title, sub, 2600);
      netEvent = { kind: 'CHOP', title, sub };
    } else {
      SoundFX.playCard(combo.count, isPigMove);
      VisualFX.playImpact(isPigMove);
      netEvent = {
        kind: 'PLAY',
        count: combo.count,
        isPig: isPigMove,
        playerName: player.name
      };
    }

    const removeSet = new Set(combo.cards.map((c) => c.id));
    player.hand = player.hand.filter((c) => !removeSet.has(c.id));
    player.handCount = player.hand.length;
    player.cardsPlayedCount += combo.cards.length;

    if (player.hand.length === 1) {
      SoundFX.lowCardAlert();
    }
    if (netEvent) netEvent.cardsLeft = player.hand.length;

    state.lastPlayCorner = getCornerKeyForSeat(player.seat);
    state.previousCombo = state.tableCombo;
    state.tableCombo = combo;
    state.tableOwnerSeat = player.seat;
    state.requiredOpeningPower = null;
    if (player.seat === state.viewingSeat) state.selectedIds.clear();

    if (state.online.active && state.online.isHost && !player.isAI && player.seat !== 0) {
      sendPrivateHandToSeat(player.seat);
    }

    const totalActive = activeSeatList().length;
    if (player.hand.length === 0) {
      state.finishOrder.push(player.seat);
      player.finishRank = state.finishOrder.length;
      const rTitle = rankTitleFor(player.finishRank, totalActive);
      if (netEvent) {
        netEvent.finishedRank = player.finishRank;
        netEvent.finishedRankTitle = rTitle;
      }
      if (player.finishRank === 1) {
        player.wins += 1;
        SoundFX.win();
        VisualFX.victoryConfetti();
        showEventBanner('👑 VỀ NHẤT!', `${player.name} hết bài đầu tiên!`, 2400);
      } else {
        showEventBanner(`VỀ ${rTitle}!`, `${player.name} đã hết bài`, 1600);
      }
    }

    advanceTurnAfterAction(netEvent);
    return true;
  }

  function executePass(player) {
    if (!state.roundActive || player.seat !== state.currentTurn || !state.tableCombo) return;
    player.passedInTrick = true;
    if (player.seat === state.viewingSeat) state.selectedIds.clear();
    SoundFX.pass();
    advanceTurnAfterAction({ kind: 'PASS', seat: player.seat });
  }

  function executeAiTurn(aiPlayer) {
    if (!state.roundActive || aiPlayer.seat !== state.currentTurn) return;
    const oppCounts = state.players
      .filter((p) => !p.isEmpty && p.seat !== aiPlayer.seat && p.finishRank === null)
      .map((p) => p.hand.length);
    const minOpp = oppCounts.length > 0 ? Math.min(...oppCounts) : 13;

    const chosen = chooseAiMove(
      aiPlayer.hand,
      state.tableCombo,
      aiPlayer.passedInTrick,
      state.requiredOpeningPower,
      minOpp
    );
    if (chosen) executePlayCards(aiPlayer, chosen.cards);
    else executePass(aiPlayer);
  }

  /* -------------------- End of Round Scoring -------------------- */
  function finishRound() {
    state.roundActive = false;
    clearTimeout(state.aiTimer);

    const deltas = [0, 0, 0, 0];
    const notes = [[], [], [], []];
    const activePlayers = activeSeatList();
    const activeCount = activePlayers.length;
    const firstSeat = state.finishOrder[0];
    state.lastWinnerSeat = firstSeat;

    if (state.settings.finishMode === 'demla') {
      notes[firstSeat].push('Về Nhất ăn tất');
      let rankCounter = 2;
      const losers = activePlayers
        .filter((p) => p.seat !== firstSeat)
        .sort((a, b) => a.hand.length - b.hand.length);

      for (const loser of losers) {
        loser.finishRank = rankCounter++;
        const isCong = loser.cardsPlayedCount === 0;
        const leafPts = loser.hand.length * 2 * (isCong ? 2 : 1);
        deltas[loser.seat] -= leafPts;
        deltas[firstSeat] += leafPts;
        notes[loser.seat].push(
          isCong ? `Phạt Cóng 13 lá (-${leafPts}đ)` : `Còn ${loser.hand.length} lá (-${leafPts}đ)`
        );
        const dead = analyzeDeadCards(loser.hand);
        if (dead.penalty > 0) {
          deltas[loser.seat] -= dead.penalty;
          deltas[firstSeat] += dead.penalty;
          notes[loser.seat].push(...dead.items);
        }
      }
    } else {
      for (const p of activePlayers) {
        if (p.finishRank === null) {
          state.finishOrder.push(p.seat);
          p.finishRank = state.finishOrder.length;
        }
      }
      const baseTable =
        activeCount === 2
          ? [20, -20]
          : activeCount === 3
            ? [20, 0, -20]
            : [20, 10, -10, -20];

      for (const p of activePlayers) {
        const b = baseTable[p.finishRank - 1] || 0;
        const rTitle = rankTitleFor(p.finishRank, activeCount);
        deltas[p.seat] += b;
        notes[p.seat].push(`Về ${rTitle} (${b >= 0 ? '+' + b : b}đ)`);

        const isCong = p.cardsPlayedCount === 0 && p.hand.length === 13;
        if (isCong) {
          deltas[p.seat] -= 20;
          deltas[firstSeat] += 20;
          notes[p.seat].push('Cóng nguyên 13 lá (-20đ)');
        }
        if (p.finishRank === activeCount || isCong) {
          const dead = analyzeDeadCards(p.hand);
          if (dead.penalty > 0) {
            deltas[p.seat] -= dead.penalty;
            deltas[firstSeat] += dead.penalty;
            notes[p.seat].push(...dead.items);
          }
        }
      }
    }

    for (const p of activePlayers) {
      p.score += deltas[p.seat];
      p.handCount = p.hand.length;
    }

    const winnerName = state.players[firstSeat].name;
    const historyEntry = {
      round: state.roundNumber,
      winner: winnerName,
      summary: activePlayers
        .slice()
        .sort((a, b) => a.finishRank - b.finishRank)
        .map(
          (p) =>
            `${rankTitleFor(p.finishRank, activeCount)}: ${p.name} (${deltas[p.seat] >= 0 ? '+' : ''}${deltas[p.seat]}đ)`
        )
        .join(' • ')
    };
    state.roundHistory.unshift(historyEntry);
    if (state.roundHistory.length > 15) state.roundHistory.pop();

    const headline = `Ván ${state.roundNumber} — ${winnerName} Về Nhất!`;

    SoundFX.win();
    VisualFX.victoryConfetti();

    if (state.online.active && state.online.isHost) {
      broadcastRoomState({
        kind: 'ROUND_SUMMARY',
        headline,
        deltas,
        notes,
        chopLogs: state.chopLogs.slice(),
        historyEntry
      });
    }

    renderAll(true);

    setTimeout(() => {
      openRoundSummaryModal(headline, deltas, notes);
      state.roundNumber += 1;
    }, 800);
  }

  function openRoundSummaryModal(headline, deltas, notes) {
    document.getElementById('round-headline').textContent = headline;
    const tbody = document.getElementById('round-results-tbody');
    tbody.innerHTML = '';

    const activePlayers = activeSeatList();
    const activeCount = activePlayers.length;
    const ordered = activePlayers
      .slice()
      .sort((a, b) => (a.finishRank || activeCount) - (b.finishRank || activeCount));

    for (const p of ordered) {
      const tr = document.createElement('tr');
      const rem = p.hand.length > 0 ? ` [Còn: ${p.hand.map(cardText).join(' ')}]` : ' [Hết bài]';
      const d = deltas[p.seat] || 0;
      const rTitle = rankTitleFor(p.finishRank || activeCount, activeCount);
      tr.innerHTML = `
        <td><strong>${rTitle}</strong></td>
        <td><strong>${escapeHtml(p.name)}</strong></td>
        <td>${escapeHtml((notes[p.seat] || []).join(' • ') + rem)}</td>
        <td class="${d >= 0 ? 'delta-pos' : 'delta-neg'}">${d >= 0 ? '+' + d : d} đ</td>
        <td><strong>${p.score >= 0 ? '+' + p.score : p.score} đ</strong></td>
      `;
      tbody.appendChild(tr);
    }

    const chopBox = document.getElementById('chop-log-box');
    const chopList = document.getElementById('chop-log-list');
    if (state.chopLogs.length > 0) {
      chopList.innerHTML = state.chopLogs.map((i) => `<li>${escapeHtml(i)}</li>`).join('');
      chopBox.hidden = false;
    } else {
      chopBox.hidden = true;
    }

    const isGuest = state.online.active && !state.online.isHost;
    el.btnNextRound.hidden = isGuest;
    el.guestNextRoundHint.hidden = !isGuest;
    el.roundModal.hidden = false;
  }

  /* -------------------- Rendering 4 Corners, Board & Hand -------------------- */
  function renderCorner(cornerKey, seatIdx, revealAll) {
    const p = state.players[seatIdx];
    const isTurn = state.roundActive && !p.isEmpty && state.currentTurn === seatIdx;
    const pod = document.getElementById(`pod-${cornerKey}`);
    const avFrame = document.getElementById(`avatar-${cornerKey}`);

    pod.classList.toggle('is-active-turn', isTurn);
    pod.classList.toggle('is-passed', !p.isEmpty && p.passedInTrick && p.finishRank === null);
    pod.classList.toggle('is-empty-seat', p.isEmpty);
    pod.classList.toggle('is-winner-glow', !p.isEmpty && p.finishRank === 1);

    const avIdx = (typeof p.avatarIdx === 'number' ? p.avatarIdx : seatIdx) % 4;
    avFrame.className = `avatar-frame ${AVATAR_FRAME_CLASSES[avIdx]}`;
    avFrame.innerHTML = AVATAR_SVGS[avIdx];

    document.getElementById(`name-${cornerKey}`).textContent = p.isEmpty
      ? state.online.active
        ? 'Chờ bạn vào...'
        : 'Ghế trống'
      : p.name;

    const roleEl = document.getElementById(`role-${cornerKey}`);
    if (p.isEmpty) {
      roleEl.textContent = 'Trống';
      roleEl.classList.remove('pod-role-human');
    } else if (cornerKey === 'bl' && !p.isAI) {
      roleEl.textContent = isTurn ? 'Đến lượt!' : 'Bạn';
      roleEl.classList.add('pod-role-human');
    } else {
      roleEl.textContent = p.isAI ? 'Máy' : 'Online';
      roleEl.classList.toggle('pod-role-human', !p.isAI);
    }

    const scoreEl = document.getElementById(`score-${cornerKey}`);
    scoreEl.textContent = p.isEmpty ? 'Bấm mời bạn' : formatPoints(p.score);
    scoreEl.classList.toggle('is-positive', !p.isEmpty && p.score > 0);
    scoreEl.classList.toggle('is-negative', !p.isEmpty && p.score < 0);

    const cCount = cornerKey === 'bl' ? p.hand.length : state.online.active && !state.online.isHost ? p.handCount : p.hand.length;
    const countEl = document.getElementById(`count-${cornerKey}`);

    if (cornerKey === 'bl') {
      countEl.textContent = `${p.hand.length} lá`;
    } else {
      const deckEl = document.getElementById(`deck-${cornerKey}`);
      const fanEl = document.getElementById(`fan-${cornerKey}`);
      fanEl.innerHTML = '';

      if (p.isEmpty) {
        deckEl.style.opacity = '0.2';
        countEl.textContent = '0';
        countEl.classList.remove('is-danger');
      } else {
        countEl.textContent = String(cCount);
        countEl.classList.toggle('is-danger', cCount > 0 && cCount <= 2);

        const showOpen =
          (revealAll && p.hand.length > 0) ||
          (!state.online.active && state.settings.openAiCards && p.isAI && p.hand.length > 0);

        if (cCount === 0 && !showOpen) {
          fanEl.className = 'mini-fan';
          deckEl.style.opacity = '0.35';
        } else if (showOpen) {
          deckEl.style.opacity = '1';
          fanEl.className = 'mini-fan is-open-hand';
          for (const c of p.hand) {
            const t = document.createElement('span');
            t.className = `mini-open-tag ${c.color === 'red' ? 'is-red' : 'is-black'}`;
            t.textContent = cardText(c);
            fanEl.appendChild(t);
          }
        } else {
          deckEl.style.opacity = '1';
          fanEl.className = 'mini-fan';
          const backs = Math.min(3, cCount);
          for (let i = 0; i < backs; i++) {
            const b = document.createElement('div');
            b.className = 'fan-back';
            fanEl.appendChild(b);
          }
        }
      }
    }

    const badgeEl = document.getElementById(`status-${cornerKey}`);
    badgeEl.className = 'pod-badge';
    const activeCount = Math.max(2, activeSeatList().length);
    if (!p.isEmpty && p.finishRank !== null) {
      badgeEl.textContent = rankTitleFor(p.finishRank, activeCount);
      badgeEl.classList.add(`status-rank-${Math.min(4, p.finishRank)}`);
      badgeEl.hidden = false;
    } else if (!p.isEmpty && p.passedInTrick) {
      badgeEl.textContent = 'Bỏ lượt';
      badgeEl.classList.add('status-pass');
      badgeEl.hidden = false;
    } else if (!p.isEmpty && cCount === 1 && state.roundActive) {
      badgeEl.textContent = '⚠️ Báo 1 lá!';
      badgeEl.classList.add('status-pass');
      badgeEl.hidden = false;
    } else {
      badgeEl.hidden = true;
    }
  }

  function renderCenterBoard() {
    if (state.online.active && !state.roundActive && state.roundNumber === 1 && !state.tableCombo) {
      el.turnBannerText.textContent = `🌐 Phòng Online #${state.online.roomCode} — Đang chờ chia bài`;
    } else if (!state.roundActive) {
      el.turnBannerText.textContent = 'Ván đấu đã kết thúc';
    } else {
      const activePlayer = state.players[state.currentTurn];
      const isYours = !activePlayer.isAI && activePlayer.seat === state.viewingSeat;
      el.turnBannerText.textContent = isYours
        ? `★ Lượt của BẠN (${activePlayer.name}) — Chọn bài để đánh!`
        : `⟳ Đang lượt: ${activePlayer.name}`;
    }

    el.previousCombo.innerHTML = '';
    if (state.previousCombo) {
      for (const c of state.previousCombo.cards) {
        el.previousCombo.appendChild(renderCardElement(c, { onTable: true }));
      }
    }

    el.activeCombo.innerHTML = '';
    el.activeCombo.classList.remove('is-pig-glow', 'is-bomb-glow');

    if (state.tableCombo) {
      el.emptyWatermark.hidden = true;
      el.activeCombo.dataset.from = state.lastPlayCorner || 'bl';
      if (state.tableCombo.isBomb) el.activeCombo.classList.add('is-bomb-glow');
      else if (state.tableCombo.isPig || state.tableCombo.isPigPair) {
        el.activeCombo.classList.add('is-pig-glow');
      }

      const boardW = el.playDropZone.clientWidth || 340;
      const sampleTableW = window.innerWidth <= 820 ? 68 : 88;
      const count = state.tableCombo.cards.length;
      let tOverlap = window.innerWidth <= 820 ? -20 : -24;
      if (count > 1) {
        const maxStep = Math.floor((boardW - 24 - sampleTableW) / (count - 1));
        const neededOverlap = maxStep - sampleTableW;
        if (neededOverlap < tOverlap) {
          tOverlap = Math.max(-sampleTableW + 18, neededOverlap);
        }
      }

      state.tableCombo.cards.forEach((c, idx) => {
        const node = renderCardElement(c, { onTable: true });
        if (idx > 0) node.style.marginLeft = `${tOverlap}px`;
        el.activeCombo.appendChild(node);
      });

      const ownerName =
        state.tableOwnerSeat !== null ? state.players[state.tableOwnerSeat].name : '';
      el.comboCaptionText.textContent = `${state.tableCombo.label} • ${ownerName}`;
    } else {
      el.emptyWatermark.hidden = false;
      const reqCard =
        state.requiredOpeningPower !== null
          ? Object.values(CARD_BY_ID).find((c) => c.power === state.requiredOpeningPower)
          : null;
      el.watermarkCaption.textContent = reqCard
        ? `Mở đầu ván 1 (kèm lá ${cardText(reqCard)}) — Chạm chọn hoặc kéo bài thả vào đây`
        : 'Vòng mới tự do — Chạm chọn bài hoặc kéo thả vào giữa bàn';
      el.comboCaptionText.textContent = state.roundActive
        ? `${state.players[state.currentTurn].name} được ra bộ bài bất kỳ`
        : state.online.active
          ? 'Bấm nút Phòng Online ở góc trên để mời thêm bạn hoặc chia ván mới'
          : 'Bấm "Chia Ván Mới" để chơi tiếp';
    }
  }

  function computeDynamicOverlap(cardCount, cardWidth, availWidth) {
    if (cardCount <= 1) return 0;
    const idealStep = Math.min(cardWidth * 0.58, (availWidth - cardWidth) / (cardCount - 1));
    const clampedStep = Math.max(21, idealStep);
    return Math.round(clampedStep - cardWidth);
  }

  function renderPlayerHandAndControls() {
    const viewSeat = state.viewingSeat >= 0 ? state.viewingSeat : 0;
    const viewer = state.players[viewSeat];
    el.playerHand.innerHTML = '';

    if (viewer && viewer.hand.length > 0) {
      const shouldAnimateDeal = state.animateNextHandDeal;
      state.animateNextHandDeal = false;
      const dockWidth = (el.handDock.clientWidth || window.innerWidth) - 16;
      const isNarrowPhone = window.innerWidth <= 560;
      const useTwoRows =
        isNarrowPhone && state.settings.cardSize === 'xlarge' && viewer.hand.length > 7;

      const cssCardW = isNarrowPhone
        ? state.settings.cardSize === 'medium'
          ? 76
          : state.settings.cardSize === 'xlarge'
            ? 92
            : 84
        : state.settings.cardSize === 'medium'
          ? 96
          : state.settings.cardSize === 'xlarge'
            ? 126
            : 112;

      let dealCounter = 0;
      if (useTwoRows) {
        const splitIdx = Math.ceil(viewer.hand.length / 2);
        const rows = [viewer.hand.slice(0, splitIdx), viewer.hand.slice(splitIdx)];
        rows.forEach((rowCards) => {
          const rowEl = document.createElement('div');
          rowEl.className = 'hand-row';
          const overlap = computeDynamicOverlap(rowCards.length, cssCardW, dockWidth);
          rowCards.forEach((card, idx) => {
            const node = renderCardElement(card, {
              isSelected: state.selectedIds.has(card.id),
              onTable: false,
              animateDealIdx: shouldAnimateDeal ? dealCounter++ : null
            });
            if (idx > 0) node.style.marginLeft = `${overlap}px`;
            rowEl.appendChild(node);
          });
          el.playerHand.appendChild(rowEl);
        });
      } else {
        const overlap = computeDynamicOverlap(viewer.hand.length, cssCardW, dockWidth);
        viewer.hand.forEach((card, idx) => {
          const node = renderCardElement(card, {
            isSelected: state.selectedIds.has(card.id),
            onTable: false,
            animateDealIdx: shouldAnimateDeal ? dealCounter++ : null
          });
          if (idx > 0) node.style.marginLeft = `${overlap}px`;
          el.playerHand.appendChild(node);
        });
      }
    }

    const isViewerTurn =
      state.roundActive &&
      viewer &&
      !viewer.isAI &&
      !viewer.isEmpty &&
      state.currentTurn === viewer.seat;

    const selectedCards = viewer ? viewer.hand.filter((c) => state.selectedIds.has(c.id)) : [];
    el.btnClear.disabled = selectedCards.length === 0;
    el.btnSort.disabled = !viewer || viewer.hand.length <= 1;
    el.btnHint.disabled = !isViewerTurn;
    el.btnPass.disabled = !isViewerTurn || state.tableCombo === null;

    el.selectionFeedback.className = 'selection-status';

    if (!state.roundActive) {
      if (state.online.active && !state.online.isHost) {
        el.selectionFeedbackText.textContent = `Phòng #${state.online.roomCode} • Chờ Chủ phòng chia bài`;
        el.btnPlay.disabled = true;
        el.btnPlay.textContent = 'Chờ Chia Bài';
        el.btnPlay.onclick = null;
      } else {
        el.selectionFeedbackText.textContent = 'Ván đã kết thúc — Sẵn sàng chia ván mới';
        el.btnPlay.disabled = false;
        el.btnPlay.textContent = 'Chia Ván Mới';
        el.btnPlay.onclick = () => {
          el.btnPlay.onclick = null;
          startRound();
        };
      }
      return;
    }

    el.btnPlay.onclick = null;

    if (!isViewerTurn) {
      const turnOwner = state.players[state.currentTurn];
      el.selectionFeedbackText.textContent =
        selectedCards.length > 0
          ? `Đã chọn sẵn ${selectedCards.length} lá • Chờ ${turnOwner.name}...`
          : `Chờ ${turnOwner.name} đánh • Chạm bài để chọn sẵn`;
      el.btnPlay.disabled = true;
      el.btnPlay.textContent = 'Đánh Bài';
      return;
    }

    if (selectedCards.length === 0) {
      const reqCard =
        state.requiredOpeningPower !== null
          ? Object.values(CARD_BY_ID).find((c) => c.power === state.requiredOpeningPower)
          : null;
      el.selectionFeedbackText.textContent = viewer.passedInTrick
        ? 'Có 4 Đôi Thông! Chọn để chặt ngoài vòng hoặc Bỏ Lượt'
        : reqCard
          ? `Lượt bạn: Chọn bộ có lá ${cardText(reqCard)} (hoặc bấm Gợi Ý)`
          : 'Lượt bạn: Chạm chọn bài rồi bấm Đánh (hoặc kéo lên bàn)';
      el.btnPlay.disabled = true;
      el.btnPlay.textContent = 'Đánh Bài';
      return;
    }

    const combo = classifyCombo(selectedCards);
    const check = evaluatePlay(
      combo,
      state.tableCombo,
      viewer.passedInTrick,
      state.requiredOpeningPower
    );

    if (check.ok) {
      el.selectionFeedback.classList.add('is-valid');
      el.selectionFeedbackText.textContent = check.isChop
        ? `⚡ CHẶT NGAY: ${combo.label}!`
        : `✓ Hợp lệ: ${combo.label}`;
      el.btnPlay.disabled = false;
      el.btnPlay.textContent = check.isChop
        ? `CHẶT (${combo.count})`
        : `Đánh (${combo.count} lá)`;
    } else {
      el.selectionFeedback.classList.add('is-invalid');
      el.selectionFeedbackText.textContent = check.reason;
      el.btnPlay.disabled = true;
      el.btnPlay.textContent = 'Đánh Bài';
    }
  }

  function renderHudBadges() {
    if (state.online.active) {
      const realCount = state.players.filter((p) => !p.isEmpty && !p.isAI).length;
      el.badgeMode.textContent = `Online #${state.online.roomCode} (${realCount} người)`;
      el.labelOnlineRoom.textContent = `Phòng #${state.online.roomCode}`;
      el.btnOnlineRoom.classList.add('is-live-room');
    } else {
      el.badgeMode.textContent = '1 Người + 3 Máy';
      el.labelOnlineRoom.textContent = 'Phòng Online';
      el.btnOnlineRoom.classList.remove('is-live-room');
    }

    el.badgeRound.textContent = `Ván ${state.roundNumber}`;
    el.badgeRuleMode.textContent =
      state.settings.finishMode === 'demla'
        ? 'Luật: Nhất Ăn Tất (Đếm lá)'
        : 'Luật: Nhất - Nhì - Ba - Bét';

    const modalBtn = document.getElementById('btn-open-cards-modal');
    const modalLbl = document.getElementById('label-open-cards-modal');
    if (modalBtn && modalLbl) {
      modalBtn.hidden = state.online.active;
      modalLbl.textContent = state.settings.openAiCards ? 'Bài máy: Mở' : 'Bài máy: Úp';
    }
  }

  function renderAll(revealAll = false) {
    renderHudBadges();
    const viewSeat = state.viewingSeat >= 0 ? state.viewingSeat : 0;
    const corners = getCornerSeats(viewSeat);
    renderCorner('bl', corners.bl, revealAll);
    renderCorner('br', corners.br, revealAll);
    renderCorner('tr', corners.tr, revealAll);
    renderCorner('tl', corners.tl, revealAll);
    renderCenterBoard();
    renderPlayerHandAndControls();
  }

  /* -------------------- Online Lobby Modal Rendering -------------------- */
  function openOnlineModal(prefillCode = '') {
    el.inputOnlineName.value = state.online.myName !== 'Người chơi' ? state.online.myName : '';
    syncAvatarPickerUI();

    if (state.online.active) {
      openLobbyView();
    } else {
      el.onlineEntryView.hidden = false;
      el.onlineLobbyView.hidden = true;
      if (prefillCode) {
        el.inputJoinCode.value = prefillCode;
        el.inviteWelcomeBanner.hidden = false;
        el.inviteWelcomeTitle.textContent = `🎉 Bạn được mời vào Phòng #${prefillCode}!`;
      } else {
        el.inviteWelcomeBanner.hidden = true;
      }
    }
    el.onlineModal.hidden = false;
  }

  function openLobbyView() {
    el.onlineEntryView.hidden = true;
    el.onlineLobbyView.hidden = false;
    el.lobbyRoomCode.textContent = state.online.roomCode;
    el.inputInviteUrl.value = buildRoomInviteUrl(state.online.roomCode);
    el.hostLobbyControls.hidden = !state.online.isHost;
    el.guestLobbyHint.hidden = state.online.isHost;
    updateLobbyNetworkBadge();
    renderLobbySeats();
    el.onlineModal.hidden = false;
  }

  function updateLobbyNetworkBadge() {
    if (!state.online.active) return;
    if (state.online.connectedBrokers > 0) {
      el.lobbyNetStatus.textContent = 'Trực tuyến sẵn sàng';
      el.lobbyNetStatus.style.color = '#86efac';
    } else {
      el.lobbyNetStatus.textContent = 'Đang kết nối máy chủ phòng...';
      el.lobbyNetStatus.style.color = '#fde047';
    }
  }

  function renderLobbySeats() {
    if (!state.online.active) return;
    const cornerLabels = ['Góc 1 (Chủ phòng)', 'Góc 2', 'Góc 3', 'Góc 4'];
    el.lobbySeatsGrid.innerHTML = '';

    state.players.forEach((p, idx) => {
      const tile = document.createElement('div');
      const hasHuman = !p.isEmpty && !p.isAI;
      tile.className = `lobby-seat-tile ${hasHuman ? 'is-occupied' : ''}`;
      const avIdx = (typeof p.avatarIdx === 'number' ? p.avatarIdx : idx) % 4;
      const isMe = p.playerId === myPlayerId;
      const statusTxt = hasHuman
        ? isMe
          ? '✓ Ghế của bạn (Online)'
          : '✓ Đã vào phòng (Online)'
        : p.isAI
          ? '🤖 Máy AI'
          : '⏳ Đang chờ bạn bấm link...';

      tile.innerHTML = `
        <div class="avatar-frame ${AVATAR_FRAME_CLASSES[avIdx]}">${AVATAR_SVGS[avIdx]}</div>
        <div class="seat-meta">
          <span class="seat-corner-tag">${cornerLabels[idx]}</span>
          <span class="seat-occupant">${escapeHtml(hasHuman || p.isAI ? p.name : 'Ghế trống')}</span>
          <span class="seat-sub">${statusTxt}</span>
        </div>
      `;
      el.lobbySeatsGrid.appendChild(tile);
    });
  }

  function syncAvatarPickerUI() {
    document.querySelectorAll('#online-avatar-picker .av-pick').forEach((btn) => {
      const idx = Number(btn.dataset.av);
      if (!btn.innerHTML) btn.innerHTML = AVATAR_SVGS[idx];
      btn.classList.toggle('active', idx === state.online.myAvatarIdx);
    });
  }

  /* ==========================================================================
     TACTILE CARD GESTURES: Tap, Horizontal Swipe-Select & Drag-to-Table Play
     ========================================================================== */

  const gesture = {
    active: false,
    pointerId: null,
    mode: 'idle',
    startX: 0,
    startY: 0,
    startCardId: null,
    swipeTargetState: true,
    swipeStep: 0,
    touchedInSwipe: new Set()
  };

  function getCardIdFromPoint(clientX, clientY) {
    const hit = document.elementFromPoint(clientX, clientY);
    if (!hit) return null;
    const cardEl = hit.closest('#player-hand .playing-card');
    return cardEl ? cardEl.dataset.cardId : null;
  }

  function buildDragGhost() {
    const viewer = state.players[state.viewingSeat];
    if (!viewer) return;
    const cards = viewer.hand.filter((c) => state.selectedIds.has(c.id));
    el.dragGhost.innerHTML = '';
    cards.forEach((c, idx) => {
      const node = renderCardElement(c, { onTable: true });
      if (idx > 0) node.style.marginLeft = '-28px';
      el.dragGhost.appendChild(node);
    });
    el.dragGhost.hidden = false;
  }

  function moveDragGhost(x, y) {
    el.dragGhost.style.left = `${x}px`;
    el.dragGhost.style.top = `${y}px`;
    const tableRect = el.playDropZone.getBoundingClientRect();
    const overTable =
      y <= tableRect.bottom + 36 &&
      y >= tableRect.top - 40 &&
      x >= tableRect.left - 20 &&
      x <= tableRect.right + 20;
    el.playDropZone.classList.toggle('is-drop-hover', overTable);
    el.dropTargetPrompt.hidden = !overTable;
    return overTable;
  }

  function cleanupDragGhost() {
    el.dragGhost.hidden = true;
    el.dragGhost.innerHTML = '';
    el.playDropZone.classList.remove('is-drop-hover');
    el.dropTargetPrompt.hidden = true;
  }

  el.handDock.addEventListener('pointerdown', (e) => {
    const cardEl = e.target.closest('#player-hand .playing-card');
    if (!cardEl) return;
    e.preventDefault();
    const cardId = cardEl.dataset.cardId;
    gesture.active = true;
    gesture.pointerId = e.pointerId;
    gesture.mode = 'pending';
    gesture.startX = e.clientX;
    gesture.startY = e.clientY;
    gesture.startCardId = cardId;
    gesture.swipeTargetState = !state.selectedIds.has(cardId);
    gesture.swipeStep = 0;
    gesture.touchedInSwipe.clear();

    if (el.handDock.setPointerCapture) {
      try { el.handDock.setPointerCapture(e.pointerId); } catch (_err) {}
    }
  });

  el.handDock.addEventListener('pointermove', (e) => {
    if (!gesture.active || e.pointerId !== gesture.pointerId) return;
    const dx = e.clientX - gesture.startX;
    const dy = e.clientY - gesture.startY;

    if (gesture.mode === 'pending') {
      if (dy < -30 && Math.abs(dy) > Math.abs(dx) * 1.15) {
        const viewer = state.players[state.viewingSeat];
        const canDragPlay =
          state.roundActive && viewer && !viewer.isAI && state.currentTurn === viewer.seat;
        if (canDragPlay) {
          if (!state.selectedIds.has(gesture.startCardId)) {
            state.selectedIds.add(gesture.startCardId);
            renderPlayerHandAndControls();
          }
          gesture.mode = 'drag';
          SoundFX.select(true, 2);
          buildDragGhost();
          moveDragGhost(e.clientX, e.clientY);
          return;
        }
      }
      if (Math.abs(dx) > 16) {
        gesture.mode = 'swipe';
        applySwipeOnCard(gesture.startCardId);
      }
    }

    if (gesture.mode === 'swipe') {
      const hitId = getCardIdFromPoint(e.clientX, e.clientY);
      if (hitId) applySwipeOnCard(hitId);
    } else if (gesture.mode === 'drag') {
      moveDragGhost(e.clientX, e.clientY);
    }
  });

  function applySwipeOnCard(cardId) {
    if (!cardId || gesture.touchedInSwipe.has(cardId)) return;
    gesture.touchedInSwipe.add(cardId);
    if (gesture.swipeTargetState) state.selectedIds.add(cardId);
    else state.selectedIds.delete(cardId);
    SoundFX.select(gesture.swipeTargetState, gesture.swipeStep++);
    renderPlayerHandAndControls();
  }

  function finishPointerGesture(e) {
    if (!gesture.active || e.pointerId !== gesture.pointerId) return;

    if (gesture.mode === 'pending' && gesture.startCardId) {
      const willSelect = !state.selectedIds.has(gesture.startCardId);
      if (willSelect) state.selectedIds.add(gesture.startCardId);
      else state.selectedIds.delete(gesture.startCardId);
      SoundFX.select(willSelect, 0);
      renderPlayerHandAndControls();
    } else if (gesture.mode === 'drag') {
      const droppedOnTable = moveDragGhost(e.clientX, e.clientY);
      cleanupDragGhost();
      if (droppedOnTable) {
        const viewer = state.players[state.viewingSeat];
        const selected = viewer ? viewer.hand.filter((c) => state.selectedIds.has(c.id)) : [];
        triggerPlayAction(selected);
      } else {
        renderPlayerHandAndControls();
      }
    }

    gesture.active = false;
    gesture.pointerId = null;
    gesture.mode = 'idle';
  }

  el.handDock.addEventListener('pointerup', finishPointerGesture);
  el.handDock.addEventListener('pointercancel', () => {
    cleanupDragGhost();
    gesture.active = false;
    gesture.pointerId = null;
    gesture.mode = 'idle';
  });

  el.playerHand.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      const cardEl = e.target.closest('.playing-card');
      if (!cardEl) return;
      e.preventDefault();
      const id = cardEl.dataset.cardId;
      const willSelect = !state.selectedIds.has(id);
      if (willSelect) state.selectedIds.add(id);
      else state.selectedIds.delete(id);
      SoundFX.select(willSelect, 0);
      renderPlayerHandAndControls();
    }
  });

  window.addEventListener('resize', () => {
    renderCenterBoard();
    renderPlayerHandAndControls();
  });

  /* -------------------- UI Event Bindings -------------------- */
  el.btnPlay.addEventListener('click', () => {
    if (!state.roundActive) return;
    const viewer = state.players[state.viewingSeat];
    const selected = viewer ? viewer.hand.filter((c) => state.selectedIds.has(c.id)) : [];
    triggerPlayAction(selected);
  });

  el.btnPass.addEventListener('click', () => {
    triggerPassAction();
  });

  el.btnClear.addEventListener('click', () => {
    SoundFX.select(false, 0);
    state.selectedIds.clear();
    renderPlayerHandAndControls();
  });

  el.btnSort.addEventListener('click', () => {
    SoundFX.deal();
    const viewer = state.players[state.viewingSeat];
    if (!viewer) return;
    state.sortGrouped = !state.sortGrouped;
    viewer.hand = state.sortGrouped ? sortHandGrouped(viewer.hand) : sortByPower(viewer.hand);
    showToast(state.sortGrouped ? 'Đã xếp gom theo Sảnh & Đôi' : 'Đã xếp từ nhỏ tới lớn (3 → 2)');
    renderPlayerHandAndControls();
  });

  el.btnHint.addEventListener('click', () => {
    const viewer = state.players[state.viewingSeat];
    if (!state.roundActive || !viewer || state.currentTurn !== viewer.seat) return;
    const valid = findValidPlays(
      viewer.hand,
      state.tableCombo,
      viewer.passedInTrick,
      state.requiredOpeningPower
    );
    if (valid.length === 0) {
      state.selectedIds.clear();
      SoundFX.pass();
      showToast('Không có bộ nào đỡ được — Hãy bấm Bỏ Lượt.');
      renderPlayerHandAndControls();
      return;
    }
    SoundFX.select(true, 3);
    const pick = valid[state.hintIndex % valid.length];
    state.hintIndex = (state.hintIndex + 1) % valid.length;
    state.selectedIds = new Set(pick.combo.cards.map((c) => c.id));
    renderPlayerHandAndControls();
  });

  /* Quick Emotes & Corner Chat Bubbles */
  el.btnEmote.addEventListener('click', (e) => {
    e.stopPropagation();
    SoundFX.tap();
    el.emotePopover.hidden = !el.emotePopover.hidden;
  });

  document.querySelectorAll('.emote-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      const text = btn.dataset.emote;
      el.emotePopover.hidden = true;
      const mySeat = state.viewingSeat >= 0 ? state.viewingSeat : 0;
      showCornerEmoteBubble(mySeat, text);
      if (state.online.active && state.online.mesh) {
        state.online.mesh.send('emote', { type: 'EMOTE', seat: mySeat, text });
      }
    });
  });

  document.addEventListener('click', (e) => {
    if (!el.emotePopover.hidden && !e.target.closest('.emote-wrap')) {
      el.emotePopover.hidden = true;
    }
  });

  /* Sound Toggle (Synchronized between Top HUD & Settings Modal) */
  function toggleSound() {
    SoundFX.enabled = !SoundFX.enabled;
    const icon = SoundFX.enabled ? '🔊' : '🔇';
    el.iconSoundHud.textContent = icon;
    el.btnSoundHud.setAttribute('aria-pressed', SoundFX.enabled ? 'true' : 'false');
    el.btnSound.setAttribute('aria-pressed', SoundFX.enabled ? 'true' : 'false');
    el.labelSound.textContent = SoundFX.enabled ? '🔊 Âm thanh: Bật' : '🔇 Âm thanh: Tắt';
    if (SoundFX.enabled) {
      SoundFX.unlock();
      SoundFX.yourTurn();
    }
    showToast(SoundFX.enabled ? '🔊 Đã bật âm thanh' : '🔇 Đã tắt âm thanh');
  }

  el.btnSoundHud.addEventListener('click', toggleSound);
  el.btnSound.addEventListener('click', toggleSound);

  el.btnCardSize.addEventListener('click', () => {
    const order = ['medium', 'large', 'xlarge'];
    const labels = { medium: 'Bài: Gọn', large: 'Bài: To', xlarge: 'Bài: Cực Đại' };
    const next = order[(order.indexOf(state.settings.cardSize) + 1) % order.length];
    state.settings.cardSize = next;
    document.body.dataset.cardSize = next;
    el.labelCardSize.textContent = labels[next];
    SoundFX.tap();
    renderPlayerHandAndControls();
  });

  /* Online Room Modal Events */
  el.btnOnlineRoom.addEventListener('click', () => {
    SoundFX.tap();
    openOnlineModal('');
  });

  document.querySelectorAll('.player-pod').forEach((pod) => {
    pod.addEventListener('click', () => {
      if (pod.classList.contains('is-empty-seat')) {
        SoundFX.tap();
        openOnlineModal('');
      }
    });
  });

  document.querySelectorAll('#online-avatar-picker .av-pick').forEach((btn) => {
    btn.addEventListener('click', () => {
      SoundFX.tap();
      state.online.myAvatarIdx = Number(btn.dataset.av) || 0;
      syncAvatarPickerUI();
    });
  });

  document.getElementById('btn-create-room').addEventListener('click', () => {
    createOnlineRoom();
  });

  document.getElementById('btn-join-room').addEventListener('click', () => {
    joinOnlineRoom(el.inputJoinCode.value);
  });

  el.inputJoinCode.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') joinOnlineRoom(el.inputJoinCode.value);
  });

  document.getElementById('btn-copy-room-link').addEventListener('click', async () => {
    const inviteUrl = buildRoomInviteUrl(state.online.roomCode);
    SoundFX.tap();
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Vào Phòng Tiến Lên Miền Nam #${state.online.roomCode}`,
          text: `Bấm vào link này để vào bàn Tiến Lên Miền Nam phòng #${state.online.roomCode} cùng chơi nhé:`,
          url: inviteUrl
        });
        return;
      } catch (_e) {}
    }
    try {
      await navigator.clipboard.writeText(inviteUrl);
      showToast(`Đã sao chép link phòng #${state.online.roomCode}! Gửi ngay cho bạn bè.`);
    } catch (_err) {
      el.inputInviteUrl.select();
      showToast(`Link phòng: ${inviteUrl}`);
    }
  });

  document.getElementById('btn-start-online-match').addEventListener('click', () => {
    if (!state.online.active || !state.online.isHost) return;
    state.settings.fillBotsInOnline =
      document.getElementById('online-fill-bots').value === 'yes';
    state.settings.finishMode = document.getElementById('online-finish-mode').value;
    state.settings.mustPlay3SpadeFirstRound =
      document.getElementById('online-first-3spade').value === 'yes';
    startRound();
  });

  document.getElementById('btn-leave-room').addEventListener('click', () => {
    leaveOnlineRoom(false);
  });

  document.getElementById('btn-close-online').addEventListener('click', () => {
    el.onlineModal.hidden = true;
  });
  document.getElementById('btn-hide-lobby-host').addEventListener('click', () => {
    el.onlineModal.hidden = true;
  });
  document.getElementById('btn-hide-lobby-guest').addEventListener('click', () => {
    el.onlineModal.hidden = true;
  });

  /* Offline Setup Modal */
  const openModalBtn = document.getElementById('btn-open-cards-modal');
  if (openModalBtn) {
    openModalBtn.addEventListener('click', () => {
      if (state.online.active) return;
      state.settings.openAiCards = !state.settings.openAiCards;
      SoundFX.tap();
      renderAll(false);
    });
  }

  document.getElementById('btn-switch-to-online').addEventListener('click', () => {
    el.setupModal.hidden = true;
    openOnlineModal('');
  });

  el.btnSetup.addEventListener('click', () => {
    SoundFX.tap();
    if (state.online.active) {
      openOnlineModal('');
      return;
    }
    state.players.forEach((p, idx) => {
      const inp = document.getElementById(`input-name-${idx}`);
      if (inp) inp.value = p.name;
    });
    document.getElementById('select-finish-mode').value = state.settings.finishMode;
    document.getElementById('select-first-3spade').value = state.settings.mustPlay3SpadeFirstRound
      ? 'yes'
      : 'no';
    document.getElementById('select-ai-speed').value = String(state.settings.aiDelayMs);
    el.setupModal.hidden = false;
  });

  document.getElementById('btn-close-setup').addEventListener('click', () => {
    el.setupModal.hidden = true;
  });
  document.getElementById('btn-cancel-setup').addEventListener('click', () => {
    el.setupModal.hidden = true;
  });

  document.getElementById('btn-apply-setup').addEventListener('click', () => {
    if (state.online.active) leaveOnlineRoom(true);
    for (let i = 0; i < 4; i++) {
      const rawName = document.getElementById(`input-name-${i}`).value.trim();
      state.players[i].name = rawName || (i === 0 ? 'Bạn' : `Máy ${i}`);
      state.players[i].isAI = i !== 0;
      state.players[i].isEmpty = false;
      state.players[i].score = 0;
      state.players[i].wins = 0;
    }
    state.settings.finishMode = document.getElementById('select-finish-mode').value;
    state.settings.mustPlay3SpadeFirstRound =
      document.getElementById('select-first-3spade').value === 'yes';
    state.settings.aiDelayMs = Number(document.getElementById('select-ai-speed').value) || 850;
    state.viewingSeat = 0;
    state.roundNumber = 1;
    state.lastWinnerSeat = null;
    state.roundHistory = [];
    el.setupModal.hidden = true;
    startRound();
  });

  /* Round Summary, Scoreboard & Rules Modals */
  document.getElementById('btn-close-round').addEventListener('click', () => {
    el.roundModal.hidden = true;
  });
  document.getElementById('btn-inspect-table').addEventListener('click', () => {
    el.roundModal.hidden = true;
    renderPlayerHandAndControls();
  });
  el.btnNextRound.addEventListener('click', () => {
    startRound();
  });

  function openScoreboard() {
    const tbody = document.getElementById('scoreboard-tbody');
    tbody.innerHTML = '';
    const ranked = activeSeatList()
      .slice()
      .sort((a, b) => b.score - a.score);
    ranked.forEach((p, idx) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>#${idx + 1}</td>
        <td><strong>${escapeHtml(p.name)}</strong> (${p.isAI ? 'Máy' : 'Người'})</td>
        <td>${p.wins} ván</td>
        <td class="${p.score >= 0 ? 'delta-pos' : 'delta-neg'}">${formatPoints(p.score)}</td>
      `;
      tbody.appendChild(tr);
    });

    const histEl = document.getElementById('history-list');
    histEl.innerHTML =
      state.roundHistory.length === 0
        ? '<li>Chưa có ván nào kết thúc.</li>'
        : state.roundHistory
            .map((h) => `<li><strong>Ván ${h.round}:</strong> ${escapeHtml(h.summary)}</li>`)
            .join('');
    el.scoreboardModal.hidden = false;
  }

  el.btnScoreboard.addEventListener('click', () => {
    SoundFX.tap();
    openScoreboard();
  });
  document.getElementById('btn-close-scoreboard').addEventListener('click', () => {
    el.scoreboardModal.hidden = true;
  });
  document.getElementById('btn-done-scoreboard').addEventListener('click', () => {
    el.scoreboardModal.hidden = true;
  });
  document.getElementById('btn-reset-scores').addEventListener('click', () => {
    if (state.online.active && !state.online.isHost) {
      showToast('Chỉ Chủ phòng mới có thể đặt lại điểm bàn Online.');
      return;
    }
    state.players.forEach((p) => {
      p.score = 0;
      p.wins = 0;
    });
    state.roundHistory = [];
    if (state.online.active && state.online.isHost) broadcastRoomState(null);
    openScoreboard();
    renderAll(false);
    showToast('Đã đặt lại điểm về 0.');
  });

  el.btnRules.addEventListener('click', () => {
    SoundFX.tap();
    el.rulesModal.hidden = false;
  });
  document.getElementById('btn-close-rules').addEventListener('click', () => {
    el.rulesModal.hidden = true;
  });
  document.getElementById('btn-got-rules').addEventListener('click', () => {
    el.rulesModal.hidden = true;
  });

  if (typeof window !== 'undefined') {
    window.TienLenEngine = {
      createDeck,
      classifyCombo,
      evaluatePlay,
      checkInstantWin,
      analyzeDeadCards,
      findValidPlays,
      chooseAiMove
    };
  }

  if ('serviceWorker' in navigator) {
    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!refreshing) {
        refreshing = true;
        window.location.reload();
      }
    });
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('./sw.js', { updateViaCache: 'none' })
        .then((reg) => reg.update().catch(() => {}))
        .catch(() => {});
    });
  }

  /* -------------------- Boot: Auto-Detect ?room=XXXXX Invite Link! -------------------- */
  VisualFX.init();
  syncAvatarPickerUI();

  let initialRoomParam = '';
  try {
    const params = new URLSearchParams(window.location.search);
    initialRoomParam = (params.get('room') || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  } catch (_e) {}

  startRound();

  if (initialRoomParam.length >= 3) {
    // Automatically open the Online Join modal when user opens a shared ?room=XXXXX link!
    openOnlineModal(initialRoomParam);
  }
})();
