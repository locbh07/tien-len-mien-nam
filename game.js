/* ==========================================================================
   Tiến Lên Miền Nam 52 Lá — 4-Corner Table UI, Touch/Drag Card Control & AI
   ========================================================================== */

(function () {
  'use strict';

  /* -------------------- Constants & 52-Card Deck -------------------- */
  const RANKS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];
  // Thứ tự chất Tiến Lên Miền Nam: Bích (♠) < Chuồn (♣) < Rô (♦) < Cơ (♥)
  const SUITS = [
    { index: 0, symbol: '♠', name: 'Bích', color: 'black' },
    { index: 1, symbol: '♣', name: 'Chuồn', color: 'black' },
    { index: 2, symbol: '♦', name: 'Rô', color: 'red' },
    { index: 3, symbol: '♥', name: 'Cơ', color: 'red' }
  ];

  const RANK_TITLES = ['NHẤT', 'NHÌ', 'BA', 'BÉT'];

  // 4 Illustrated Character Avatars (Crisp Vector Portraits for the 4 Corners)
  const AVATAR_SVGS = [
    // Seat 0: Crowned Champion
    `<svg viewBox="0 0 48 48" fill="none">
      <circle cx="24" cy="19" r="9" fill="#fffbeb"/>
      <path d="M10 44C10 34.5 16 29 24 29C32 29 38 34.5 38 44" fill="#1e293b"/>
      <path d="M14 13L18 6L24 11L30 6L34 13H14Z" fill="#dc2626" stroke="#fffbeb" stroke-width="1.5"/>
    </svg>`,
    // Seat 1: Stylish Lady (Lan Đông)
    `<svg viewBox="0 0 48 48" fill="none">
      <path d="M12 24C12 13 17 8 24 8C31 8 36 13 36 24" fill="#1e1b4b"/>
      <circle cx="24" cy="20" r="8.5" fill="#ffe4e6"/>
      <path d="M11 44C11 35 16.5 30 24 30C31.5 30 37 35 37 44" fill="#fff1f2"/>
    </svg>`,
    // Seat 2: Strategist (Minh Bắc)
    `<svg viewBox="0 0 48 48" fill="none">
      <circle cx="24" cy="19" r="8.5" fill="#f0f9ff"/>
      <path d="M15 16C15 10.5 19 8 24 8C29 8 33 10.5 33 16" fill="#0f172a"/>
      <rect x="16.5" y="17" width="6" height="4" rx="1.5" stroke="#0f172a" stroke-width="1.6"/>
      <rect x="25.5" y="17" width="6" height="4" rx="1.5" stroke="#0f172a" stroke-width="1.6"/>
      <path d="M10 44C10 34.8 16 29.5 24 29.5C32 29.5 38 34.8 38 44" fill="#0f172a"/>
    </svg>`,
    // Seat 3: Cool Maverick (Tuấn Tây)
    `<svg viewBox="0 0 48 48" fill="none">
      <circle cx="24" cy="19.5" r="8.5" fill="#ecfdf5"/>
      <path d="M13 15C15 9.5 20 8 25 8C30 8 34 11 35 15H13Z" fill="#1e293b"/>
      <path d="M10 44C10 35 16 29.5 24 29.5C32 29.5 38 35 38 44" fill="#064e3b"/>
    </svg>`
  ];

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
          power: r * 4 + s // 0 = 3♠ ... 51 = 2♥
        });
      }
    }
    return deck;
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

  /* -------------------- Combination Classifier -------------------- */
  function isConsecutiveStraight(sortedCards) {
    if (sortedCards.length < 3) return false;
    for (let i = 0; i < sortedCards.length; i++) {
      if (sortedCards[i].rank === 12) return false; // Không có Heo (2) trong sảnh
      if (i > 0 && sortedCards[i].rank !== sortedCards[i - 1].rank + 1) {
        return false;
      }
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
  function evaluatePlay(candidateCombo, tableCombo, playerPassedInTrick, mustHave3Spade) {
    if (!candidateCombo) {
      return { ok: false, reason: 'Các lá đang chọn chưa tạo thành bộ hợp lệ.' };
    }

    if (mustHave3Spade) {
      if (!candidateCombo.cards.some((c) => c.power === 0)) {
        return { ok: false, reason: 'Nước đầu ván 1 cần đánh kèm lá 3♠.' };
      }
    }

    if (!tableCombo) {
      return { ok: true, isChop: false };
    }

    const isFourConsec = candidateCombo.type === 'CONSEC_PAIRS_4';
    if (playerPassedInTrick && !isFourConsec) {
      return { ok: false, reason: 'Bạn đã Bỏ lượt ở vòng này (chỉ 4 Đôi Thông được chặt ngoài vòng).' };
    }

    // 1. Chặt Heo lẻ
    if (tableCombo.type === 'SINGLE' && tableCombo.rank === 12) {
      if (
        candidateCombo.type === 'CONSEC_PAIRS_3' ||
        candidateCombo.type === 'QUAD' ||
        isFourConsec
      ) {
        return { ok: true, isChop: true, chopTarget: tableCombo };
      }
    }

    // 2. Chặt Đôi Heo
    if (tableCombo.type === 'PAIR' && tableCombo.rank === 12) {
      if (candidateCombo.type === 'QUAD' || isFourConsec) {
        return { ok: true, isChop: true, chopTarget: tableCombo };
      }
    }

    // 3. Chặt 3 Đôi Thông
    if (tableCombo.type === 'CONSEC_PAIRS_3') {
      if (candidateCombo.type === 'CONSEC_PAIRS_3' && candidateCombo.highPower > tableCombo.highPower) {
        return { ok: true, isChop: true, chopTarget: tableCombo };
      }
      if (candidateCombo.type === 'QUAD' || isFourConsec) {
        return { ok: true, isChop: true, chopTarget: tableCombo };
      }
    }

    // 4. Chặt Tứ Quý
    if (tableCombo.type === 'QUAD') {
      if (candidateCombo.type === 'QUAD' && candidateCombo.highPower > tableCombo.highPower) {
        return { ok: true, isChop: true, chopTarget: tableCombo };
      }
      if (isFourConsec) {
        return { ok: true, isChop: true, chopTarget: tableCombo };
      }
    }

    // 5. Chặt đè 4 Đôi Thông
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

  /* -------------------- Tới Trắng (Instant Win) -------------------- */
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

  /* -------------------- Penalties (Chặt & Thối) -------------------- */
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

  function findValidPlays(hand, tableCombo, passedInTrick, mustHave3Spade) {
    const all = generateAllCombos(hand);
    const valid = [];
    for (const cb of all) {
      const res = evaluatePlay(cb, tableCombo, passedInTrick, mustHave3Spade);
      if (res.ok) valid.push({ combo: cb, isChop: !!res.isChop });
    }
    valid.sort((a, b) => {
      const bombA = a.combo.isBomb ? 1 : 0;
      const bombB = b.combo.isBomb ? 1 : 0;
      if (bombA !== bombB) return bombA - bombB;
      if (!tableCombo && a.combo.count !== b.combo.count) {
        return b.combo.count - a.combo.count;
      }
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

  function chooseAiMove(hand, tableCombo, passedInTrick, mustHave3Spade, opponentMinCards) {
    const valid = findValidPlays(hand, tableCombo, passedInTrick, mustHave3Spade);
    if (valid.length === 0) return null;

    const bombCardIds = new Set();
    for (const cb of generateAllCombos(hand)) {
      if (cb.isBomb) cb.cards.forEach((c) => bombCardIds.add(c.id));
    }

    if (!tableCombo) {
      const instantOut = valid.find((v) => v.combo.count === hand.length);
      if (instantOut) return instantOut.combo;

      if (mustHave3Spade) {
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

  /* -------------------- Web Audio Sound Effects -------------------- */
  const SoundFX = {
    enabled: true,
    ctx: null,
    ensure() {
      if (!this.enabled) return null;
      if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        this.ctx = new Ctx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    },
    tone(freq, duration, type = 'triangle', gainVal = 0.08, delay = 0) {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    },
    tap() { this.tone(560, 0.045, 'sine', 0.055); },
    playCard() {
      this.tone(330, 0.065, 'triangle', 0.1);
      this.tone(660, 0.055, 'sine', 0.05, 0.02);
    },
    pass() { this.tone(220, 0.085, 'sine', 0.06); },
    chop() {
      this.tone(260, 0.12, 'sawtooth', 0.11, 0);
      this.tone(392, 0.14, 'triangle', 0.12, 0.08);
      this.tone(587, 0.24, 'triangle', 0.14, 0.16);
    },
    win() {
      [523.25, 659.25, 783.99, 1046.5].forEach((n, idx) =>
        this.tone(n, 0.22, 'triangle', 0.11, idx * 0.09)
      );
    }
  };

  /* -------------------- Card Element Rendering -------------------- */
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
    const { isSelected = false, onTable = false } = options;
    const el = document.createElement('div');
    const isCourt = card.rank >= 8 && card.rank <= 10;
    const isPig = card.rank === 12;
    const classes = ['playing-card', card.color === 'red' ? 'is-red' : 'is-black'];
    if (isCourt) classes.push('is-court');
    if (isPig) classes.push('is-pig');
    if (isSelected) classes.push('is-selected');
    if (onTable) classes.push('card-on-table');

    el.className = classes.join(' ');
    el.dataset.cardId = card.id;
    if (!onTable) {
      el.setAttribute('role', 'button');
      el.setAttribute('tabindex', '0');
      el.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
      el.setAttribute('aria-label', `Lá ${card.rankLabel} ${card.suitName}`);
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

    el.innerHTML = `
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
    return el;
  }

  /* -------------------- Game State (4 Corner Seats) -------------------- */
  // Counter-clockwise around the 4 corners:
  // Seat 0 -> Góc Dưới-Trái (bl)
  // Seat 1 -> Góc Dưới-Phải (br)
  // Seat 2 -> Góc Trên-Phải (tr)
  // Seat 3 -> Góc Trên-Trái (tl)
  const state = {
    players: [
      { seat: 0, name: 'Bạn (Nam)', isAI: false, hand: [], score: 0, wins: 0, passedInTrick: false, finishRank: null, cardsPlayedCount: 0 },
      { seat: 1, name: 'Lan Đông', isAI: true, hand: [], score: 0, wins: 0, passedInTrick: false, finishRank: null, cardsPlayedCount: 0 },
      { seat: 2, name: 'Minh Bắc', isAI: true, hand: [], score: 0, wins: 0, passedInTrick: false, finishRank: null, cardsPlayedCount: 0 },
      { seat: 3, name: 'Tuấn Tây', isAI: true, hand: [], score: 0, wins: 0, passedInTrick: false, finishRank: null, cardsPlayedCount: 0 }
    ],
    settings: {
      finishMode: 'traditional',
      mustPlay3SpadeFirstRound: true,
      aiDelayMs: 850,
      openAiCards: false,
      cardSize: 'large' // 'medium' | 'large' | 'xlarge'
    },
    roundNumber: 1,
    lastWinnerSeat: null,
    currentTurn: 0,
    viewingSeat: 0,
    curtainPendingSeat: null,
    selectedIds: new Set(),
    sortGrouped: false,
    hintIndex: 0,
    tableCombo: null,
    tableOwnerSeat: null,
    lastPlayCorner: 'bl',
    previousCombo: null,
    mustHave3SpadeNow: false,
    finishOrder: [],
    chopChainPot: 0,
    chopChainVictim: null,
    chopLogs: [],
    roundHistory: [],
    roundActive: false,
    aiTimer: null,
    bannerTimer: null
  };

  /* -------------------- DOM References -------------------- */
  const el = {
    badgeMode: document.getElementById('badge-mode'),
    badgeRound: document.getElementById('badge-round'),
    badgeRuleMode: document.getElementById('badge-rule-mode'),
    btnCardSize: document.getElementById('btn-card-size'),
    labelCardSize: document.getElementById('label-card-size'),
    btnOpenCards: document.getElementById('btn-open-cards'),
    labelOpenCards: document.getElementById('label-open-cards'),
    btnSound: document.getElementById('btn-sound'),
    labelSound: document.getElementById('label-sound'),
    btnScoreboard: document.getElementById('btn-scoreboard'),
    btnRules: document.getElementById('btn-rules'),
    btnShareLink: document.getElementById('btn-share-link'),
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

    btnPass: document.getElementById('btn-pass'),
    btnSort: document.getElementById('btn-sort'),
    btnHint: document.getElementById('btn-hint'),
    btnClear: document.getElementById('btn-clear'),
    btnPlay: document.getElementById('btn-play'),

    privacyCurtain: document.getElementById('privacy-curtain'),
    curtainPlayerTitle: document.getElementById('curtain-player-title'),
    curtainTableSummary: document.getElementById('curtain-table-summary'),
    btnRevealHand: document.getElementById('btn-reveal-hand'),

    setupModal: document.getElementById('setup-modal'),
    roundModal: document.getElementById('round-modal'),
    scoreboardModal: document.getElementById('scoreboard-modal'),
    rulesModal: document.getElementById('rules-modal'),
    toastMsg: document.getElementById('toast-msg')
  };

  /* -------------------- 4-Corner Seat Mapping -------------------- */
  function getCornerSeats(bottomLeftSeat) {
    // Counter-clockwise around the 4 corners:
    // bl (Dưới-Trái) -> br (Dưới-Phải) -> tr (Trên-Phải) -> tl (Trên-Trái)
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

  function countHumanPlayers() {
    return state.players.filter((p) => !p.isAI).length;
  }

  function isMultiHumanMode() {
    return countHumanPlayers() > 1;
  }

  function firstHumanSeat() {
    const h = state.players.find((p) => !p.isAI);
    return h ? h.seat : 0;
  }

  function showToast(text) {
    el.toastMsg.textContent = text;
    el.toastMsg.hidden = false;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => {
      el.toastMsg.hidden = true;
    }, 2400);
  }

  function showEventBanner(title, subtitle, duration = 2100) {
    clearTimeout(state.bannerTimer);
    el.eventBannerTitle.textContent = title;
    el.eventBannerSub.textContent = subtitle || '';
    el.eventBanner.hidden = false;
    state.bannerTimer = setTimeout(() => {
      el.eventBanner.hidden = true;
    }, duration);
  }

  function formatPoints(pts) {
    return pts > 0 ? `+${pts} đ` : `${pts} đ`;
  }

  /* -------------------- Dealing & Round Lifecycle -------------------- */
  function startRound() {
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
    state.curtainPendingSeat = null;
    el.privacyCurtain.hidden = true;
    el.roundModal.hidden = true;
    el.btnPlay.onclick = null;

    const deck = shuffleDeck(createDeck());
    for (let s = 0; s < 4; s++) {
      const p = state.players[s];
      p.hand = sortByPower(deck.slice(s * 13, (s + 1) * 13));
      if (state.sortGrouped && !p.isAI) p.hand = sortHandGrouped(p.hand);
      p.passedInTrick = false;
      p.finishRank = null;
      p.cardsPlayedCount = 0;
    }

    const isFirstRound = state.lastWinnerSeat === null;
    let starter = 0;
    if (isFirstRound) {
      const holder3 = state.players.find((p) => p.hand.some((c) => c.power === 0));
      starter = holder3 ? holder3.seat : 0;
      state.mustHave3SpadeNow = state.settings.mustPlay3SpadeFirstRound;
    } else {
      starter = state.lastWinnerSeat;
      state.mustHave3SpadeNow = false;
    }

    state.currentTurn = starter;
    state.roundActive = true;
    state.viewingSeat =
      isMultiHumanMode() && !state.players[starter].isAI ? starter : firstHumanSeat();

    // Kiểm tra Tới Trắng
    for (let offset = 0; offset < 4; offset++) {
      const seatIdx = (starter + offset) % 4;
      const p = state.players[seatIdx];
      const instant = checkInstantWin(p.hand, isFirstRound);
      if (instant) {
        handleInstantWin(p, instant);
        return;
      }
    }

    const starterName = state.players[starter].name;
    showEventBanner(
      `VÁN ${state.roundNumber}`,
      isFirstRound && state.mustHave3SpadeNow
        ? `${starterName} có 3♠ đi trước`
        : `${starterName} mở vòng đầu`
    );

    prepareTurn(true);
  }

  function handleInstantWin(winner, instant) {
    state.roundActive = false;
    SoundFX.win();
    showEventBanner(instant.title, `${winner.name} thắng Tới Trắng!`, 3400);

    const deltas = [0, 0, 0, 0];
    const notes = [[], [], [], []];
    winner.finishRank = 1;
    winner.wins += 1;
    notes[winner.seat].push(`${instant.title} (+${instant.bonus * 3}đ)`);

    let rIdx = 2;
    for (let i = 1; i <= 3; i++) {
      const s = (winner.seat + i) % 4;
      state.players[s].finishRank = rIdx++;
      deltas[s] -= instant.bonus;
      deltas[winner.seat] += instant.bonus;
      notes[s].push(`Thua Tới Trắng (-${instant.bonus}đ)`);
    }

    for (let s = 0; s < 4; s++) state.players[s].score += deltas[s];
    state.lastWinnerSeat = winner.seat;

    renderAll(true);
    setTimeout(() => {
      openRoundSummaryModal(`${winner.name} ${instant.title}`, deltas, notes);
      state.roundNumber += 1;
    }, 1050);
  }

  function canPlayerActInCurrentTrick(player) {
    if (player.finishRank !== null || player.hand.length === 0) return false;
    if (!player.passedInTrick) return true;
    if (state.tableCombo) {
      return findValidPlays(player.hand, state.tableCombo, true, false).length > 0;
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
    if (reasonText) showEventBanner('VÒNG MỚI', reasonText, 1300);
  }

  function advanceTurnAfterAction() {
    const unfinished = state.players.filter((p) => p.finishRank === null);
    if (
      (state.settings.finishMode === 'demla' && state.finishOrder.length >= 1) ||
      unfinished.length <= 1
    ) {
      settleActiveChopPot();
      finishRound();
      return;
    }

    for (let step = 1; step <= 4; step++) {
      const candidateSeat = (state.currentTurn + step) % 4;

      if (candidateSeat === state.tableOwnerSeat) {
        const owner = state.players[candidateSeat];
        if (owner.finishRank === null) {
          resetTrickToSeat(candidateSeat, `${owner.name} thắng vòng, ra bài tự do`);
          prepareTurn(false);
          return;
        } else {
          for (let h = 1; h <= 3; h++) {
            const nextAlive = (candidateSeat + h) % 4;
            if (state.players[nextAlive].finishRank === null) {
              resetTrickToSeat(nextAlive, `${state.players[nextAlive].name} hưởng sái vòng mới`);
              prepareTurn(false);
              return;
            }
          }
        }
      }

      const candPlayer = state.players[candidateSeat];
      if (canPlayerActInCurrentTrick(candPlayer)) {
        state.currentTurn = candidateSeat;
        prepareTurn(false);
        return;
      }
    }

    const fallbackSeat = unfinished[0].seat;
    resetTrickToSeat(fallbackSeat, `${state.players[fallbackSeat].name} mở vòng mới`);
    prepareTurn(false);
  }

  function prepareTurn(isRoundStart) {
    if (!state.roundActive) return;
    state.selectedIds.clear();
    state.hintIndex = 0;

    const activePlayer = state.players[state.currentTurn];
    if (activePlayer.isAI) {
      renderAll(false);
      state.aiTimer = setTimeout(() => {
        executeAiTurn(activePlayer);
      }, state.settings.aiDelayMs);
      return;
    }

    const needCurtain =
      isMultiHumanMode() && (state.viewingSeat !== activePlayer.seat || isRoundStart);
    state.viewingSeat = activePlayer.seat;

    if (needCurtain) {
      state.curtainPendingSeat = activePlayer.seat;
      el.curtainPlayerTitle.textContent = `Đến lượt của ${activePlayer.name}`;
      el.curtainTableSummary.textContent = state.tableCombo
        ? `Bài trên bàn: ${state.tableCombo.label} (của ${state.players[state.tableOwnerSeat].name})`
        : 'Bàn trống — Bạn được quyền ra bộ bài bất kỳ!';
      el.privacyCurtain.hidden = false;
      renderAll(false);
    } else {
      state.curtainPendingSeat = null;
      el.privacyCurtain.hidden = true;
      renderAll(false);
    }
  }

  function executePlayCards(player, cardsToPlay) {
    if (!state.roundActive || player.seat !== state.currentTurn) return false;
    const combo = classifyCombo(cardsToPlay);
    const check = evaluatePlay(
      combo,
      state.tableCombo,
      player.passedInTrick,
      state.mustHave3SpadeNow
    );
    if (!check.ok) {
      showToast(check.reason);
      return false;
    }

    player.passedInTrick = false;

    if (check.isChop && check.chopTarget && state.tableOwnerSeat !== null) {
      const targetPts = scoreComboValue(check.chopTarget);
      state.chopChainPot += targetPts;
      state.chopChainVictim = state.tableOwnerSeat;
      const victimName = state.players[state.tableOwnerSeat].name;
      SoundFX.chop();
      showEventBanner(
        `CHẶT! ${combo.label}`,
        `${player.name} chặt ${check.chopTarget.label} của ${victimName} (+${state.chopChainPot}đ)`,
        2400
      );
    } else {
      SoundFX.playCard();
    }

    const removeSet = new Set(combo.cards.map((c) => c.id));
    player.hand = player.hand.filter((c) => !removeSet.has(c.id));
    player.cardsPlayedCount += combo.cards.length;

    state.lastPlayCorner = getCornerKeyForSeat(player.seat);
    state.previousCombo = state.tableCombo;
    state.tableCombo = combo;
    state.tableOwnerSeat = player.seat;
    state.mustHave3SpadeNow = false;
    state.selectedIds.clear();

    if (player.hand.length === 0) {
      state.finishOrder.push(player.seat);
      player.finishRank = state.finishOrder.length;
      if (player.finishRank === 1) {
        player.wins += 1;
        SoundFX.win();
        showEventBanner('VỀ NHẤT!', `${player.name} hết bài đầu tiên!`, 2300);
      } else {
        showEventBanner(`VỀ ${RANK_TITLES[player.finishRank - 1]}!`, `${player.name} đã hết bài`, 1600);
      }
    }

    advanceTurnAfterAction();
    return true;
  }

  function executePass(player) {
    if (!state.roundActive || player.seat !== state.currentTurn) return;
    if (!state.tableCombo) {
      showToast('Đang mở vòng mới, hãy chọn bài để đánh!');
      return;
    }
    player.passedInTrick = true;
    state.selectedIds.clear();
    SoundFX.pass();
    advanceTurnAfterAction();
  }

  function executeAiTurn(aiPlayer) {
    if (!state.roundActive || aiPlayer.seat !== state.currentTurn) return;
    const oppCounts = state.players
      .filter((p) => p.seat !== aiPlayer.seat && p.finishRank === null)
      .map((p) => p.hand.length);
    const minOpp = oppCounts.length > 0 ? Math.min(...oppCounts) : 13;

    const chosen = chooseAiMove(
      aiPlayer.hand,
      state.tableCombo,
      aiPlayer.passedInTrick,
      state.mustHave3SpadeNow,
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
    const firstSeat = state.finishOrder[0];
    state.lastWinnerSeat = firstSeat;

    if (state.settings.finishMode === 'demla') {
      notes[firstSeat].push('Về Nhất ăn tất');
      let rankCounter = 2;
      const losers = state.players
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
      for (const p of state.players) {
        if (p.finishRank === null) {
          state.finishOrder.push(p.seat);
          p.finishRank = state.finishOrder.length;
        }
      }
      const basePts = [20, 10, -10, -20];
      for (const p of state.players) {
        const b = basePts[p.finishRank - 1] || 0;
        deltas[p.seat] += b;
        notes[p.seat].push(`Về ${RANK_TITLES[p.finishRank - 1]} (${b > 0 ? '+' + b : b}đ)`);
        const isCong = p.cardsPlayedCount === 0 && p.hand.length === 13;
        if (isCong) {
          deltas[p.seat] -= 20;
          deltas[firstSeat] += 20;
          notes[p.seat].push('Cóng nguyên 13 lá (-20đ)');
        }
        if (p.finishRank === 4 || isCong) {
          const dead = analyzeDeadCards(p.hand);
          if (dead.penalty > 0) {
            deltas[p.seat] -= dead.penalty;
            deltas[firstSeat] += dead.penalty;
            notes[p.seat].push(...dead.items);
          }
        }
      }
    }

    for (let s = 0; s < 4; s++) state.players[s].score += deltas[s];

    const winnerName = state.players[firstSeat].name;
    state.roundHistory.unshift({
      round: state.roundNumber,
      winner: winnerName,
      summary: state.players
        .slice()
        .sort((a, b) => a.finishRank - b.finishRank)
        .map((p) => `${RANK_TITLES[p.finishRank - 1]}: ${p.name} (${deltas[p.seat] >= 0 ? '+' : ''}${deltas[p.seat]}đ)`)
        .join(' • ')
    });
    if (state.roundHistory.length > 15) state.roundHistory.pop();

    SoundFX.win();
    renderAll(true);

    setTimeout(() => {
      openRoundSummaryModal(`Ván ${state.roundNumber} — ${winnerName} Về Nhất!`, deltas, notes);
      state.roundNumber += 1;
    }, 850);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function openRoundSummaryModal(headline, deltas, notes) {
    document.getElementById('round-headline').textContent = headline;
    const tbody = document.getElementById('round-results-tbody');
    tbody.innerHTML = '';

    const ordered = state.players.slice().sort((a, b) => (a.finishRank || 4) - (b.finishRank || 4));
    for (const p of ordered) {
      const tr = document.createElement('tr');
      const rem = p.hand.length > 0 ? ` [Còn: ${p.hand.map(cardText).join(' ')}]` : ' [Hết bài]';
      const d = deltas[p.seat];
      tr.innerHTML = `
        <td><strong>${RANK_TITLES[(p.finishRank || 4) - 1]}</strong></td>
        <td><strong>${escapeHtml(p.name)}</strong></td>
        <td>${escapeHtml(notes[p.seat].join(' • ') + rem)}</td>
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
    el.roundModal.hidden = false;
  }

  /* -------------------- Rendering the 4 Corners & Dynamic Hand Fit -------------------- */
  function renderCorner(cornerKey, seatIdx, revealAll) {
    const p = state.players[seatIdx];
    const isTurn = state.roundActive && state.currentTurn === seatIdx;
    const pod = document.getElementById(`pod-${cornerKey}`);

    pod.classList.toggle('is-active-turn', isTurn);
    pod.classList.toggle('is-passed', p.passedInTrick && p.finishRank === null);

    document.getElementById(`avatar-${cornerKey}`).innerHTML = AVATAR_SVGS[seatIdx % 4];
    document.getElementById(`name-${cornerKey}`).textContent = p.name;

    const roleEl = document.getElementById(`role-${cornerKey}`);
    if (cornerKey === 'bl' && !p.isAI) {
      roleEl.textContent = isTurn ? 'Đến lượt!' : 'Người';
    } else {
      roleEl.textContent = p.isAI ? 'Máy' : 'Người';
    }
    roleEl.classList.toggle('pod-role-human', !p.isAI);

    const scoreEl = document.getElementById(`score-${cornerKey}`);
    scoreEl.textContent = formatPoints(p.score);
    scoreEl.classList.toggle('is-positive', p.score > 0);
    scoreEl.classList.toggle('is-negative', p.score < 0);

    const countEl = document.getElementById(`count-${cornerKey}`);
    if (cornerKey === 'bl') {
      countEl.textContent = `${p.hand.length} lá`;
    } else {
      countEl.textContent = String(p.hand.length);
      countEl.classList.toggle('is-danger', p.hand.length > 0 && p.hand.length <= 2);

      const fanEl = document.getElementById(`fan-${cornerKey}`);
      const deckEl = document.getElementById(`deck-${cornerKey}`);
      fanEl.innerHTML = '';
      const showOpen = revealAll || (!isMultiHumanMode() && state.settings.openAiCards && p.isAI);

      if (p.hand.length === 0) {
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
        const backs = Math.min(3, p.hand.length);
        for (let i = 0; i < backs; i++) {
          const b = document.createElement('div');
          b.className = 'fan-back';
          fanEl.appendChild(b);
        }
      }
    }

    const badgeEl = document.getElementById(`status-${cornerKey}`);
    badgeEl.className = 'pod-badge';
    if (p.finishRank !== null) {
      badgeEl.textContent = RANK_TITLES[p.finishRank - 1];
      badgeEl.classList.add(`status-rank-${p.finishRank}`);
      badgeEl.hidden = false;
    } else if (p.passedInTrick) {
      badgeEl.textContent = 'Bỏ lượt';
      badgeEl.classList.add('status-pass');
      badgeEl.hidden = false;
    } else {
      badgeEl.hidden = true;
    }
  }

  function renderCenterBoard() {
    const activePlayer = state.players[state.currentTurn];
    const isYourTurn =
      state.roundActive &&
      !activePlayer.isAI &&
      activePlayer.seat === state.viewingSeat &&
      state.curtainPendingSeat === null;

    if (!state.roundActive) {
      el.turnBannerText.textContent = 'Ván đấu đã kết thúc';
    } else if (isYourTurn) {
      el.turnBannerText.textContent = `★ Lượt của ${activePlayer.name} — Hãy chọn bài để đánh`;
    } else {
      el.turnBannerText.textContent = `⟳ Đang lượt: ${activePlayer.name}`;
    }

    el.previousCombo.innerHTML = '';
    if (state.previousCombo) {
      for (const c of state.previousCombo.cards) {
        el.previousCombo.appendChild(renderCardElement(c, { onTable: true }));
      }
    }

    el.activeCombo.innerHTML = '';
    if (state.tableCombo) {
      el.emptyWatermark.hidden = true;
      el.activeCombo.dataset.from = state.lastPlayCorner || 'bl';
      // Compute table overlap so long straights (8-12 cards) always fit inside the table width!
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
      el.watermarkCaption.textContent = state.mustHave3SpadeNow
        ? 'Mở đầu ván 1 (cần kèm lá 3♠) — Chạm chọn hoặc kéo bài thả vào đây'
        : 'Vòng mới tự do — Chạm chọn bài hoặc kéo thả vào giữa bàn';
      el.comboCaptionText.textContent = state.roundActive
        ? `${activePlayer.name} được quyền ra bộ bài bất kỳ`
        : 'Bấm "Chia Ván Mới" để tiếp tục';
    }
  }

  function computeDynamicOverlap(cardCount, cardWidth, availWidth) {
    if (cardCount <= 1) return 0;
    // Allow generous visibility when few cards remain, and exact fit when 13 cards are held
    const idealStep = Math.min(cardWidth * 0.58, (availWidth - cardWidth) / (cardCount - 1));
    const clampedStep = Math.max(21, idealStep);
    return Math.round(clampedStep - cardWidth);
  }

  function renderPlayerHandAndControls() {
    const viewer = state.players[state.viewingSeat];
    const hideForCurtain = state.curtainPendingSeat !== null;
    el.playerHand.innerHTML = '';

    if (!hideForCurtain && viewer.hand.length > 0) {
      const dockWidth = (el.handDock.clientWidth || window.innerWidth) - 16;
      const isNarrowPhone = window.innerWidth <= 560;
      const useTwoRows =
        isNarrowPhone && state.settings.cardSize === 'xlarge' && viewer.hand.length > 7;

      // Measure current CSS card width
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
              onTable: false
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
            onTable: false
          });
          if (idx > 0) node.style.marginLeft = `${overlap}px`;
          el.playerHand.appendChild(node);
        });
      }
    }

    const isViewerTurn =
      state.roundActive &&
      !viewer.isAI &&
      state.currentTurn === viewer.seat &&
      !hideForCurtain;

    const selectedCards = viewer.hand.filter((c) => state.selectedIds.has(c.id));
    el.btnClear.disabled = selectedCards.length === 0;
    el.btnSort.disabled = viewer.hand.length <= 1 || hideForCurtain;
    el.btnHint.disabled = !isViewerTurn;
    el.btnPass.disabled = !isViewerTurn || state.tableCombo === null;

    el.selectionFeedback.className = 'selection-status';

    if (!state.roundActive) {
      el.selectionFeedbackText.textContent = 'Ván bài đã kết thúc — Sẵn sàng chia ván tiếp theo';
      el.btnPlay.disabled = false;
      el.btnPlay.textContent = 'Chia Ván Mới';
      el.btnPlay.onclick = () => {
        el.btnPlay.onclick = null;
        startRound();
      };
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
      el.selectionFeedbackText.textContent = viewer.passedInTrick
        ? 'Có 4 Đôi Thông! Chọn để chặt ngoài vòng hoặc Bỏ Lượt'
        : state.mustHave3SpadeNow
          ? 'Lượt bạn: Chạm chọn bộ có lá 3♠ (hoặc bấm Gợi Ý)'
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
      state.mustHave3SpadeNow
    );

    if (check.ok) {
      el.selectionFeedback.classList.add('is-valid');
      el.selectionFeedbackText.textContent = check.isChop
        ? `🔥 CHẶT NGAY: ${combo.label} (Kéo lên bàn hoặc bấm Đánh)`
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
    const humans = countHumanPlayers();
    el.badgeMode.textContent =
      humans === 1
        ? '1 Người + 3 Máy'
        : humans === 4
          ? '4 Người Chung Máy'
          : `${humans} Người + ${4 - humans} Máy`;
    el.badgeRound.textContent = `Ván ${state.roundNumber}`;
    el.badgeRuleMode.textContent =
      state.settings.finishMode === 'demla'
        ? 'Luật: Nhất Ăn Tất (Đếm lá)'
        : 'Luật: Nhất - Nhì - Ba - Bét';

    el.btnOpenCards.hidden = isMultiHumanMode();
    const openTxt = state.settings.openAiCards ? 'Bài máy: Mở' : 'Bài máy: Úp';
    el.labelOpenCards.textContent = openTxt;
    const modalBtn = document.getElementById('btn-open-cards-modal');
    const modalLbl = document.getElementById('label-open-cards-modal');
    if (modalBtn && modalLbl) {
      modalBtn.hidden = isMultiHumanMode();
      modalLbl.textContent = openTxt;
    }
  }

  function renderAll(revealAll = false) {
    renderHudBadges();
    const corners = getCornerSeats(state.viewingSeat);
    renderCorner('bl', corners.bl, revealAll);
    renderCorner('br', corners.br, revealAll);
    renderCorner('tr', corners.tr, revealAll);
    renderCorner('tl', corners.tl, revealAll);
    renderCenterBoard();
    renderPlayerHandAndControls();
  }

  /* ==========================================================================
     TACTILE CARD GESTURES: Tap, Horizontal Swipe-Select & Drag-to-Table Play!
     ========================================================================== */

  const gesture = {
    active: false,
    pointerId: null,
    mode: 'idle', // 'pending' | 'swipe' | 'drag'
    startX: 0,
    startY: 0,
    startCardId: null,
    swipeTargetState: true,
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
    if (state.curtainPendingSeat !== null) return;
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
      // Kéo thẳng lên trên (> 30px) -> Chuyển sang chế độ Kéo Thả bài lên bàn!
      if (dy < -30 && Math.abs(dy) > Math.abs(dx) * 1.15) {
        const viewer = state.players[state.viewingSeat];
        const canDragPlay =
          state.roundActive && !viewer.isAI && state.currentTurn === viewer.seat;
        if (canDragPlay) {
          if (!state.selectedIds.has(gesture.startCardId)) {
            state.selectedIds.add(gesture.startCardId);
            renderPlayerHandAndControls();
          }
          gesture.mode = 'drag';
          SoundFX.tap();
          buildDragGhost();
          moveDragGhost(e.clientX, e.clientY);
          return;
        }
      }
      // Lướt ngang (> 16px) -> Chuyển sang chế độ Vuốt chọn nhiều lá bài!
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
    SoundFX.tap();
    renderPlayerHandAndControls();
  }

  function finishPointerGesture(e) {
    if (!gesture.active || e.pointerId !== gesture.pointerId) return;

    if (gesture.mode === 'pending' && gesture.startCardId) {
      // Chạm đơn (Tap / Click) -> Bật/tắt chọn chính xác cây bài đó!
      SoundFX.tap();
      if (state.selectedIds.has(gesture.startCardId)) {
        state.selectedIds.delete(gesture.startCardId);
      } else {
        state.selectedIds.add(gesture.startCardId);
      }
      renderPlayerHandAndControls();
    } else if (gesture.mode === 'drag') {
      const droppedOnTable = moveDragGhost(e.clientX, e.clientY);
      cleanupDragGhost();
      if (droppedOnTable) {
        const viewer = state.players[state.viewingSeat];
        const selected = viewer.hand.filter((c) => state.selectedIds.has(c.id));
        executePlayCards(viewer, selected);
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

  // Keyboard accessibility on cards
  el.playerHand.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      const cardEl = e.target.closest('.playing-card');
      if (!cardEl) return;
      e.preventDefault();
      const id = cardEl.dataset.cardId;
      SoundFX.tap();
      if (state.selectedIds.has(id)) state.selectedIds.delete(id);
      else state.selectedIds.add(id);
      renderPlayerHandAndControls();
    }
  });

  // Re-fit card overlap cleanly on orientation change / window resize
  window.addEventListener('resize', () => {
    renderCenterBoard();
    renderPlayerHandAndControls();
  });

  /* -------------------- Button Controls -------------------- */
  el.btnPlay.addEventListener('click', () => {
    if (!state.roundActive) return;
    const viewer = state.players[state.viewingSeat];
    const selected = viewer.hand.filter((c) => state.selectedIds.has(c.id));
    executePlayCards(viewer, selected);
  });

  el.btnPass.addEventListener('click', () => {
    executePass(state.players[state.viewingSeat]);
  });

  el.btnClear.addEventListener('click', () => {
    SoundFX.tap();
    state.selectedIds.clear();
    renderPlayerHandAndControls();
  });

  el.btnSort.addEventListener('click', () => {
    SoundFX.tap();
    const viewer = state.players[state.viewingSeat];
    state.sortGrouped = !state.sortGrouped;
    viewer.hand = state.sortGrouped ? sortHandGrouped(viewer.hand) : sortByPower(viewer.hand);
    showToast(state.sortGrouped ? 'Đã xếp gom theo Sảnh & Đôi' : 'Đã xếp từ nhỏ tới lớn (3 → 2)');
    renderPlayerHandAndControls();
  });

  el.btnHint.addEventListener('click', () => {
    const viewer = state.players[state.viewingSeat];
    if (!state.roundActive || state.currentTurn !== viewer.seat) return;
    const valid = findValidPlays(
      viewer.hand,
      state.tableCombo,
      viewer.passedInTrick,
      state.mustHave3SpadeNow
    );
    if (valid.length === 0) {
      state.selectedIds.clear();
      showToast('Không có bộ nào đỡ được — Hãy bấm Bỏ Lượt.');
      renderPlayerHandAndControls();
      return;
    }
    SoundFX.tap();
    const pick = valid[state.hintIndex % valid.length];
    state.hintIndex = (state.hintIndex + 1) % valid.length;
    state.selectedIds = new Set(pick.combo.cards.map((c) => c.id));
    renderPlayerHandAndControls();
  });

  el.btnRevealHand.addEventListener('click', () => {
    SoundFX.tap();
    state.curtainPendingSeat = null;
    el.privacyCurtain.hidden = true;
    renderAll(false);
  });

  /* HUD Toolbar */
  el.btnCardSize.addEventListener('click', () => {
    const order = ['medium', 'large', 'xlarge'];
    const labels = { medium: 'Bài: Gọn', large: 'Bài: To', xlarge: 'Bài: Cực Đại' };
    const next = order[(order.indexOf(state.settings.cardSize) + 1) % order.length];
    state.settings.cardSize = next;
    document.body.dataset.cardSize = next;
    el.labelCardSize.textContent = labels[next];
    SoundFX.tap();
    renderPlayerHandAndControls();
    showToast(
      next === 'xlarge' && window.innerWidth <= 560
        ? 'Cỡ bài Cực Đại (tách 2 hàng to rõ trên điện thoại)'
        : `Đã đổi ${labels[next]}`
    );
  });

  function toggleOpenAiCards() {
    if (isMultiHumanMode()) return;
    state.settings.openAiCards = !state.settings.openAiCards;
    SoundFX.tap();
    renderAll(false);
  }

  el.btnOpenCards.addEventListener('click', toggleOpenAiCards);
  const openModalBtn = document.getElementById('btn-open-cards-modal');
  if (openModalBtn) openModalBtn.addEventListener('click', toggleOpenAiCards);

  el.btnSound.addEventListener('click', () => {
    SoundFX.enabled = !SoundFX.enabled;
    el.btnSound.setAttribute('aria-pressed', SoundFX.enabled ? 'true' : 'false');
    el.labelSound.textContent = SoundFX.enabled ? 'Âm thanh: Bật' : 'Âm thanh: Tắt';
    if (SoundFX.enabled) SoundFX.tap();
  });

  el.btnShareLink.addEventListener('click', async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Tiến Lên Miền Nam 52 Lá — Bàn 4 Góc',
          text: 'Vào chơi Tiến Lên Miền Nam 52 lá (bàn 4 góc, lá bài to rõ):',
          url
        });
        return;
      } catch (_err) {}
    }
    try {
      await navigator.clipboard.writeText(url);
      showToast('Đã sao chép link! Gửi ngay cho bạn bè cùng mở.');
    } catch (_e) {
      showToast(`Link: ${url}`);
    }
  });

  /* Setup Modal */
  function applyPresetToForm(preset) {
    document.querySelectorAll('.preset-card').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.preset === preset);
    });
    if (preset === 'solo') {
      [
        ['Bạn (Nam)', 'human'],
        ['Lan Đông', 'ai'],
        ['Minh Bắc', 'ai'],
        ['Tuấn Tây', 'ai']
      ].forEach(([n, t], i) => {
        document.getElementById(`input-name-${i}`).value = n;
        document.getElementById(`select-type-${i}`).value = t;
      });
    } else if (preset === 'passplay') {
      [
        ['Người chơi 1', 'human'],
        ['Người chơi 2', 'human'],
        ['Người chơi 3', 'human'],
        ['Người chơi 4', 'human']
      ].forEach(([n, t], i) => {
        document.getElementById(`input-name-${i}`).value = n;
        document.getElementById(`select-type-${i}`).value = t;
      });
    }
  }

  document.querySelectorAll('.preset-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      SoundFX.tap();
      applyPresetToForm(btn.dataset.preset);
    });
  });

  el.btnSetup.addEventListener('click', () => {
    SoundFX.tap();
    state.players.forEach((p, idx) => {
      document.getElementById(`input-name-${idx}`).value = p.name;
      document.getElementById(`select-type-${idx}`).value = p.isAI ? 'ai' : 'human';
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
    const types = [0, 1, 2, 3].map((i) => document.getElementById(`select-type-${i}`).value);
    if (!types.includes('human')) {
      types[0] = 'human';
      document.getElementById('select-type-0').value = 'human';
    }
    for (let i = 0; i < 4; i++) {
      const rawName = document.getElementById(`input-name-${i}`).value.trim();
      state.players[i].name = rawName || `Góc ${i + 1}`;
      state.players[i].isAI = types[i] === 'ai';
      state.players[i].score = 0;
      state.players[i].wins = 0;
    }
    state.settings.finishMode = document.getElementById('select-finish-mode').value;
    state.settings.mustPlay3SpadeFirstRound =
      document.getElementById('select-first-3spade').value === 'yes';
    state.settings.aiDelayMs = Number(document.getElementById('select-ai-speed').value) || 850;
    if (isMultiHumanMode()) state.settings.openAiCards = false;

    state.roundNumber = 1;
    state.lastWinnerSeat = null;
    state.roundHistory = [];
    el.setupModal.hidden = true;
    SoundFX.tap();
    startRound();
  });

  /* Round & Scoreboard & Rules Modals */
  document.getElementById('btn-close-round').addEventListener('click', () => {
    el.roundModal.hidden = true;
  });
  document.getElementById('btn-inspect-table').addEventListener('click', () => {
    el.roundModal.hidden = true;
    renderPlayerHandAndControls();
  });
  document.getElementById('btn-next-round').addEventListener('click', () => {
    SoundFX.tap();
    startRound();
  });

  function openScoreboard() {
    const tbody = document.getElementById('scoreboard-tbody');
    tbody.innerHTML = '';
    const ranked = state.players.slice().sort((a, b) => b.score - a.score);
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
    state.players.forEach((p) => {
      p.score = 0;
      p.wins = 0;
    });
    state.roundHistory = [];
    openScoreboard();
    renderAll(false);
    showToast('Đã xóa điểm về 0.');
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

  startRound();
})();
