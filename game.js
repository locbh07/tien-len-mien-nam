/* ==========================================================================
   Tiến Lên Miền Nam 52 Lá — Online Room, 30s Mandatory Timer, Live Rename,
   Optimal Hand Partitioning & Precision Strategic Hint Engine
   ========================================================================== */

(function () {
  'use strict';

  const SoundFX = window.SoundFX || {
    enabled: true,
    unlock() {},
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
    tick() {},
    timeout() {},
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

  const FULL_DECK = createDeck();
  const CARD_BY_ID = Object.fromEntries(FULL_DECK.map((c) => [c.id, c]));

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
  function evaluatePlay(candidateCombo, tableCombo, playerPassedInTrick, requiredCardPower) {
    if (!candidateCombo) {
      return { ok: false, reason: 'Các lá đang chọn chưa tạo thành bộ hợp lệ.' };
    }

    if (typeof requiredCardPower === 'boolean') {
      requiredCardPower = requiredCardPower ? 0 : null;
    }

    if (requiredCardPower !== null && requiredCardPower !== undefined) {
      if (!candidateCombo.cards.some((c) => c.power === requiredCardPower)) {
        const reqCard = FULL_DECK.find((c) => c.power === requiredCardPower);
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

  /* ==========================================================================
     OPTIMAL HAND DECOMPOSITION & GRANDMASTER STRATEGIC HINT ENGINE
     ========================================================================== */

  function decomposeHandOptimal(hand) {
    const sorted = sortByPower(hand);
    const byRank = Array.from({ length: 13 }, () => []);
    for (const c of sorted) byRank[c.rank].push(c);

    const groups = [];
    const usedIds = new Set();

    // 1. Extract Bombs first: 4 Đôi Thông -> Tứ Quý -> 3 Đôi Thông
    // Check 4 Đôi Thông on 3..A
    let rScan = 0;
    while (rScan <= 8) {
      let run = 0;
      while (rScan + run <= 11 && byRank[rScan + run].filter((c) => !usedIds.has(c.id)).length >= 2) {
        run++;
      }
      if (run >= 4) {
        const bCards = [];
        for (let k = 0; k < 4; k++) {
          const avail = byRank[rScan + k].filter((c) => !usedIds.has(c.id));
          const pick = k === 3 ? [avail[0], avail[avail.length - 1]] : [avail[0], avail[1]];
          pick.forEach((c) => {
            usedIds.add(c.id);
            bCards.push(c);
          });
        }
        groups.push({ role: 'bomb', cards: sortByPower(bCards), combo: classifyCombo(bCards) });
        continue;
      }
      rScan += Math.max(1, run);
    }

    // Check Tứ Quý (3..2)
    for (let r = 0; r <= 12; r++) {
      const avail = byRank[r].filter((c) => !usedIds.has(c.id));
      if (avail.length === 4) {
        avail.forEach((c) => usedIds.add(c.id));
        groups.push({ role: 'bomb', cards: avail.slice(), combo: classifyCombo(avail) });
      }
    }

    // Check 3 Đôi Thông on remaining 3..A
    rScan = 0;
    while (rScan <= 9) {
      let run = 0;
      while (rScan + run <= 11 && byRank[rScan + run].filter((c) => !usedIds.has(c.id)).length >= 2) {
        run++;
      }
      if (run >= 3) {
        const bCards = [];
        for (let k = 0; k < 3; k++) {
          const avail = byRank[rScan + k].filter((c) => !usedIds.has(c.id));
          const pick = k === 2 ? [avail[0], avail[avail.length - 1]] : [avail[0], avail[1]];
          pick.forEach((c) => {
            usedIds.add(c.id);
            bCards.push(c);
          });
        }
        groups.push({ role: 'bomb', cards: sortByPower(bCards), combo: classifyCombo(bCards) });
        continue;
      }
      rScan += Math.max(1, run);
    }

    // 2. Separate Pigs (2s) that are not in Tứ Quý Heo
    const remPigs = byRank[12].filter((c) => !usedIds.has(c.id));
    if (remPigs.length >= 2) {
      // Group pair/triple of 2s or individual boss pigs
      if (remPigs.length === 3) {
        groups.push({ role: 'pig', cards: remPigs.slice(), combo: classifyCombo(remPigs) });
      } else if (remPigs.length === 2) {
        groups.push({ role: 'pig', cards: remPigs.slice(), combo: classifyCombo(remPigs) });
      }
      remPigs.forEach((c) => usedIds.add(c.id));
    } else if (remPigs.length === 1) {
      usedIds.add(remPigs[0].id);
      groups.push({ role: 'pig', cards: [remPigs[0]], combo: classifyCombo(remPigs) });
    }

    // 3. Exact Backtracking DP on remaining ranks 0..11 to minimize trash singles!
    const pool = Array.from({ length: 12 }, (_, r) =>
      byRank[r].filter((c) => !usedIds.has(c.id))
    );
    const counts = pool.map((arr) => arr.length);

    let bestCost = Infinity;
    let bestPlan = [];

    function search(curPlan, trashCount, comboCards) {
      // Cost minimizes trash singles heavily, then rewards multi-card combos
      const optimisticCost = trashCount * 100 - (comboCards + 12) * 3;
      if (optimisticCost >= bestCost) return;

      let r = -1;
      for (let i = 0; i < 12; i++) {
        if (counts[i] > 0) {
          r = i;
          break;
        }
      }

      if (r === -1) {
        const finalCost = trashCount * 100 - comboCards * 3 + curPlan.length * 2;
        if (finalCost < bestCost) {
          bestCost = finalCost;
          bestPlan = curPlan.slice();
        }
        return;
      }

      // Option A: Straights starting at r (try longest down to 3)
      let maxLen = 0;
      while (r + maxLen < 12 && counts[r + maxLen] > 0) maxLen++;
      if (maxLen >= 3) {
        for (let len = maxLen; len >= 3; len--) {
          for (let k = 0; k < len; k++) counts[r + k]--;
          curPlan.push({ kind: 'straight', start: r, len });
          search(curPlan, trashCount, comboCards + len);
          curPlan.pop();
          for (let k = 0; k < len; k++) counts[r + k]++;
        }
      }

      // Option B: Triple at r
      if (counts[r] >= 3) {
        counts[r] -= 3;
        curPlan.push({ kind: 'triple', rank: r });
        search(curPlan, trashCount, comboCards + 3);
        curPlan.pop();
        counts[r] += 3;
      }

      // Option C: Pair at r
      if (counts[r] >= 2) {
        counts[r] -= 2;
        curPlan.push({ kind: 'pair', rank: r });
        search(curPlan, trashCount, comboCards + 2);
        curPlan.pop();
        counts[r] += 2;
      }

      // Option D: Trash Single at r
      counts[r] -= 1;
      curPlan.push({ kind: 'trash', rank: r });
      search(curPlan, trashCount + 1, comboCards);
      curPlan.pop();
      counts[r] += 1;
    }

    search([], 0, 0);

    // Materialize concrete card objects from bestPlan
    // Consume lowest suits for lower cards/trash and preserve highest suits for pairs/straights top card!
    const workPool = pool.map((arr) => arr.slice());
    let trashCount = 0;

    // Materialize straights, triples, pairs first, then trash
    const orderedSteps = bestPlan.slice().sort((a, b) => {
      const order = { straight: 0, triple: 1, pair: 2, trash: 3 };
      return order[a.kind] - order[b.kind];
    });

    for (const step of orderedSteps) {
      if (step.kind === 'straight') {
        const sCards = [];
        for (let k = 0; k < step.len; k++) {
          const arr = workPool[step.start + k];
          // For top card of straight, take highest available suit so the straight has maximum power
          const pick = k === step.len - 1 ? arr.pop() : arr.shift();
          if (pick) sCards.push(pick);
        }
        groups.push({ role: 'straight', cards: sCards, combo: classifyCombo(sCards) });
      } else if (step.kind === 'triple') {
        const arr = workPool[step.rank];
        const tCards = arr.splice(0, 3);
        groups.push({ role: 'triple', cards: tCards, combo: classifyCombo(tCards) });
      } else if (step.kind === 'pair') {
        const arr = workPool[step.rank];
        const pCards = arr.length >= 2 ? [arr.shift(), arr.pop()] : arr.splice(0, 2);
        groups.push({ role: 'pair', cards: sortByPower(pCards), combo: classifyCombo(pCards) });
      } else if (step.kind === 'trash') {
        const arr = workPool[step.rank];
        const c = arr.shift();
        if (c) {
          trashCount++;
          groups.push({ role: 'trash', cards: [c], combo: classifyCombo([c]) });
        }
      }
    }

    const bombCount = groups.filter((g) => g.role === 'bomb').length;
    const cardRoleMap = new Map();
    const cardGroupMap = new Map();
    for (const g of groups) {
      for (const c of g.cards) {
        cardRoleMap.set(c.id, g.role);
        cardGroupMap.set(c.id, g);
      }
    }

    return {
      groups,
      trashCount,
      bombCount,
      cardRoleMap,
      cardGroupMap
    };
  }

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

    // Straights (3..12 cards, ranks 0..11) — include lowest-suit variant AND highest-top-card variant
    for (let start = 0; start <= 9; start++) {
      if (byRank[start].length === 0) continue;
      const chainLow = [byRank[start][0]];
      for (let next = start + 1; next <= 11; next++) {
        if (byRank[next].length === 0) break;
        chainLow.push(byRank[next][0]);
        if (chainLow.length >= 3) {
          combos.push(classifyCombo(chainLow));
          // Variants for each suit of the top card so minimum winning suit or highest suit are both available
          const topSuits = byRank[next];
          for (let s = 1; s < topSuits.length; s++) {
            combos.push(classifyCombo(chainLow.slice(0, -1).concat(topSuits[s])));
          }
        }
      }
    }

    // 3 Đôi Thông & 4 Đôi Thông (preserve extra suits on intermediate ranks)
    for (let start = 0; start <= 9; start++) {
      const basePairs = [];
      for (let next = start; next <= 11; next++) {
        if (byRank[next].length < 2) break;
        const g = byRank[next];
        basePairs.push([g[0], g[1]]);
        const numPairs = basePairs.length;
        if (numPairs === 3 || numPairs === 4) {
          const lowVariant = basePairs.flat();
          combos.push(classifyCombo(lowVariant));
          if (g.length > 2) {
            const highTopVariant = basePairs
              .slice(0, -1)
              .flat()
              .concat([g[0], g[g.length - 1]]);
            combos.push(classifyCombo(highTopVariant));
          }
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

  /* Precision Strategic Hint Ranker — Evaluates Structural Preservation & Tactical Value */
  function rankHintCandidates(hand, tableCombo, passedInTrick, requiredCardPower, opponentMinCards = 13) {
    const all = generateAllCombos(hand);
    const legal = [];
    for (const cb of all) {
      const res = evaluatePlay(cb, tableCombo, passedInTrick, requiredCardPower);
      if (res.ok) legal.push({ combo: cb, isChop: !!res.isChop });
    }
    if (legal.length === 0) return [];

    const baseStruct = decomposeHandOptimal(hand);
    const naturalKeys = new Set(
      baseStruct.groups.map((g) => g.cards.map((c) => c.id).join(','))
    );

    const scored = legal.map((item) => {
      const cb = item.combo;
      const key = cb.cards.map((c) => c.id).join(',');
      const isNaturalExact = naturalKeys.has(key);

      // 1. Instant Win (Empties entire hand!)
      if (cb.count === hand.length) {
        return {
          combo: cb,
          isChop: item.isChop,
          priorityScore: -100000 - cb.count,
          tag: '🏆 Đánh hết bài — VỀ NHẤT ngay!'
        };
      }

      const idSet = new Set(cb.cards.map((c) => c.id));
      const remHand = hand.filter((c) => !idSet.has(c.id));
      const remCombo = classifyCombo(remHand);

      // 2. Two-Turn Boss Setup (Remaining cards are 1 single valid combo & either move is boss/bomb!)
      if (
        remCombo &&
        (cb.isBomb || cb.highPower >= 50 || remCombo.isBomb || remCombo.highPower >= 50)
      ) {
        return {
          combo: cb,
          isChop: item.isChop,
          priorityScore: -50000 + cb.highPower,
          tag: '🔥 Nước sát thủ — Mở đường Về Nhất!'
        };
      }

      // 3. Chopping Heo / Bomb!
      if (item.isChop) {
        // Prefer smallest sufficient bomb (3 đôi thông < Tứ quý < 4 đôi thông)
        const bombTier =
          cb.type === 'CONSEC_PAIRS_3' ? 0 : cb.type === 'QUAD' ? 200 : 400;
        return {
          combo: cb,
          isChop: true,
          priorityScore: -9000 + bombTier + cb.highPower,
          tag: '⚡ Chặt Heo / Hàng tối ưu!'
        };
      }

      const afterStruct = decomposeHandOptimal(remHand);
      const brokeBomb = afterStruct.bombCount < baseStruct.bombCount && !cb.isBomb;
      const usesPig = cb.cards.some((c) => c.rank === 12);

      // CASE A: Opening a New Trick (tableCombo === null)
      if (!tableCombo) {
        let score = 0;
        let tag = '💡 Gợi ý tối ưu';

        if (cb.isBomb) {
          score += 6000 + cb.highPower;
          tag = 'Giữ Hàng trừ khi cần chốt';
        } else if (brokeBomb) {
          score += 5000 + cb.highPower;
          tag = '⚠️ Xé Hàng';
        } else if (usesPig && hand.length > 3) {
          score += 2400 + cb.highPower;
          tag = 'Giữ Heo chốt sau';
        } else {
          // Compare trash count change: playing a trash single reduces trashCount by 1;
          // playing a natural pair/straight keeps trashCount equal (0 damage).
          const expectedTrash =
            cb.count === 1 && baseStruct.cardRoleMap.get(cb.cards[0].id) === 'trash'
              ? baseStruct.trashCount - 1
              : baseStruct.trashCount;
          const extraTrash = Math.max(0, afterStruct.trashCount - expectedTrash);

          if (extraTrash > 0) {
            score += extraTrash * 380;
            tag = 'Tách bộ';
          } else if (!isNaturalExact && cb.count === 1) {
            // Pulling a card from a 4+ straight or triple without increasing trash count still shrinks combo
            const role = baseStruct.cardRoleMap.get(cb.cards[0].id);
            if (role && role !== 'trash') {
              score += 180;
              tag = 'Rút lẻ từ bộ';
            }
          }

          // When opponent is down to 1 card, avoid feeding tiny singles if multi-card combos exist!
          if (opponentMinCards === 1) {
            if (cb.count >= 2) {
              score += cb.cards[0].rank * 8 - cb.count * 16;
              tag = '🛡️ Ra bộ chặn đối thủ 1 lá';
            } else {
              score += 220 - cb.highPower * 2;
              tag = '🛡️ Ra lẻ lớn chặn đường';
            }
          } else {
            // Prefer shedding low multi-card natural combos or lowest isolated trash single
            const lowRank = cb.cards[0].rank;
            score += lowRank * 14 - cb.count * 11 + cb.highCard.suit;
            if (isNaturalExact && cb.count >= 2) {
              tag = '💡 Ra bộ đẹp, giữ nguyên thế bài';
            } else if (isNaturalExact && cb.count === 1) {
              tag = '💡 Thoát rác lẻ nhỏ nhất';
            }
          }
        }

        return { combo: cb, isChop: false, priorityScore: score, tag };
      }

      // CASE B: Defending Against tableCombo
      let defScore = cb.highPower;
      let defTag = '💡 Đỡ tối ưu (giữ nguyên bộ)';

      if (brokeBomb) {
        defScore += 4800;
        defTag = '⚠️ Xé Hàng để đỡ';
      } else {
        const expectedTrash =
          cb.count === 1 && baseStruct.cardRoleMap.get(cb.cards[0].id) === 'trash'
            ? baseStruct.trashCount - 1
            : baseStruct.trashCount;
        const extraTrash = Math.max(0, afterStruct.trashCount - expectedTrash);

        if (extraTrash > 0) {
          defScore += extraTrash * 340;
          defTag = 'Tách Đôi / Sảnh để đỡ';
        } else if (!isNaturalExact) {
          // E.g. taking a pair from a triple or sub-straight from longer straight
          defScore += 115;
          defTag = 'Cắt bớt từ bộ dài';
        }

        if (usesPig && hand.length > 4 && opponentMinCards > 2 && tableCombo.highCard.rank < 10) {
          defScore += 210;
          defTag = 'Dùng Heo chốt vòng';
        }
      }

      return { combo: cb, isChop: false, priorityScore: defScore, tag: defTag };
    });

    scored.sort((a, b) => a.priorityScore - b.priorityScore);
    return scored;
  }

  function findValidPlays(hand, tableCombo, passedInTrick, requiredCardPower) {
    return rankHintCandidates(hand, tableCombo, passedInTrick, requiredCardPower, 13);
  }

  function sortHandGrouped(hand) {
    const struct = decomposeHandOptimal(hand);
    const roleOrder = { bomb: 0, straight: 1, triple: 2, pair: 3, trash: 4, pig: 5 };
    const sortedGroups = struct.groups.slice().sort((a, b) => {
      if (roleOrder[a.role] !== roleOrder[b.role]) {
        return roleOrder[a.role] - roleOrder[b.role];
      }
      return a.cards[0].power - b.cards[0].power;
    });
    const out = [];
    for (const g of sortedGroups) {
      for (const c of g.cards) out.push(c);
    }
    return out;
  }

  function chooseAiMove(hand, tableCombo, passedInTrick, requiredCardPower, opponentMinCards) {
    const ranked = rankHintCandidates(
      hand,
      tableCombo,
      passedInTrick,
      requiredCardPower,
      opponentMinCards
    );
    if (ranked.length === 0) return null;

    const best = ranked[0];

    // If defending and best move requires breaking a Bomb on a non-urgent trick, pass to protect Bomb!
    if (tableCombo && !best.isChop && best.priorityScore >= 4500 && opponentMinCards > 2) {
      return null;
    }

    // Save Pig on low early trick unless few cards left or opponent dangerous
    if (
      tableCombo &&
      !best.isChop &&
      (best.combo.isPig || best.combo.isPigPair) &&
      tableCombo.highCard.rank < 9 &&
      hand.length > 5 &&
      opponentMinCards > 2
    ) {
      return null;
    }

    // When opponent has 1 card left on a single trick, pick strongest non-bomb single to block
    if (tableCombo && tableCombo.type === 'SINGLE' && opponentMinCards === 1 && ranked.length > 1) {
      const strongClean = ranked.filter((r) => r.priorityScore < 4000);
      if (strongClean.length > 0) {
        strongClean.sort((a, b) => b.combo.highPower - a.combo.highPower);
        return strongClean[0].combo;
      }
    }

    return best.combo;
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
    const {
      isSelected = false,
      onTable = false,
      animateDealIdx = null,
      playableState = 'neutral' // 'neutral' | 'playable' | 'dim'
    } = options;
    const node = document.createElement('div');
    const isCourt = card.rank >= 8 && card.rank <= 10;
    const isPig = card.rank === 12;
    const classes = ['playing-card', card.color === 'red' ? 'is-red' : 'is-black'];
    if (isCourt) classes.push('is-court');
    if (isPig) classes.push('is-pig');
    if (isSelected) classes.push('is-selected');
    if (onTable) classes.push('card-on-table');
    if (!onTable && playableState === 'playable' && !isSelected) classes.push('is-playable-hint');
    if (!onTable && playableState === 'dim' && !isSelected) classes.push('is-unplayable-dim');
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

  /* -------------------- Identity & Persistent Player Name -------------------- */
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
      const name =
        sessionStorage.getItem('tlnm_pname') ||
        localStorage.getItem('tlnm_pname') ||
        '';
      const avRaw =
        sessionStorage.getItem('tlnm_pav') ??
        localStorage.getItem('tlnm_pav') ??
        '0';
      const av = Number(avRaw);
      return { name, avatarIdx: av >= 0 && av <= 3 ? av : 0 };
    } catch (_e) {
      return { name: '', avatarIdx: 0 };
    }
  }

  function saveProfile(name, avatarIdx) {
    try {
      sessionStorage.setItem('tlnm_pname', name);
      sessionStorage.setItem('tlnm_pav', String(avatarIdx));
      localStorage.setItem('tlnm_pname', name);
      localStorage.setItem('tlnm_pav', String(avatarIdx));
    } catch (_e) {}
  }

  /* -------------------- Main Game & Online Room State -------------------- */
  const myPlayerId = getOrCreatePlayerId();
  const savedProf = loadSavedProfile();
  const initialPlayerName = savedProf.name || 'Bạn';

  const state = {
    players: [
      { seat: 0, name: initialPlayerName, avatarIdx: savedProf.avatarIdx, isAI: false, isEmpty: false, playerId: myPlayerId, hand: [], handCount: 13, score: 0, wins: 0, passedInTrick: false, finishRank: null, cardsPlayedCount: 0 },
      { seat: 1, name: 'Lan Đông', avatarIdx: 1, isAI: true, isEmpty: false, playerId: null, hand: [], handCount: 13, score: 0, wins: 0, passedInTrick: false, finishRank: null, cardsPlayedCount: 0 },
      { seat: 2, name: 'Minh Bắc', avatarIdx: 2, isAI: true, isEmpty: false, playerId: null, hand: [], handCount: 13, score: 0, wins: 0, passedInTrick: false, finishRank: null, cardsPlayedCount: 0 },
      { seat: 3, name: 'Tuấn Tây', avatarIdx: 3, isAI: true, isEmpty: false, playerId: null, hand: [], handCount: 13, score: 0, wins: 0, passedInTrick: false, finishRank: null, cardsPlayedCount: 0 }
    ],
    settings: {
      finishMode: 'traditional',
      mustPlay3SpadeFirstRound: true,
      fillBotsInOnline: true,
      turnTimeSec: 30, // Mặc định 30 giây bắt buộc mỗi lượt!
      timeoutPolicy: 'standard', // 'standard' | 'auto_fight'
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
      myName: initialPlayerName,
      connectedBrokers: 0,
      joinRetryTimer: null,
      hostStateSeq: 0,
      lastStateSeq: 0,
      hostHandSeq: 0,
      lastHandSeq: 0,
      eventCounter: 0,
      lastHandledEventId: 0
    },
    timer: {
      totalMs: 30000,
      deadlinePerf: 0,
      intervalId: null,
      lastBeepSec: -1,
      timeoutTriggeredForKey: ''
    },
    roundNumber: 1,
    lastWinnerSeat: null,
    currentTurn: 0,
    turnActionSeq: 0,
    viewingSeat: 0,
    selectedIds: new Set(),
    sortGrouped: false,
    hintIndex: 0,
    activeHintMessage: '',
    animateNextHandDeal: false,
    tableCombo: null,
    tableOwnerSeat: null,
    lastPlayCorner: 'bl',
    previousCombo: null,
    requiredOpeningPower: null,
    playedCardIds: new Set(),
    wonBy3SpadeSeat: null,
    finishOrder: [],
    chopChainPot: 0,
    chopChainVictim: null,
    chopLogs: [],
    roundHistory: [],
    roundActive: false,
    aiTimer: null,
    bannerTimer: null,
    bubbleTimers: {},
    tempProfileAvatarIdx: savedProf.avatarIdx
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
    btnTracker: document.getElementById('btn-tracker'),
    btnCardSize: document.getElementById('btn-card-size'),
    labelCardSize: document.getElementById('label-card-size'),
    btnSound: document.getElementById('btn-sound'),
    labelSound: document.getElementById('label-sound'),
    btnScoreboard: document.getElementById('btn-scoreboard'),
    btnRules: document.getElementById('btn-rules'),
    btnSetup: document.getElementById('btn-setup'),
    btnEditProfile: document.getElementById('btn-edit-profile'),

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

    profileModal: document.getElementById('profile-modal'),
    inputQuickName: document.getElementById('input-quick-name'),
    trackerModal: document.getElementById('tracker-modal'),
    pigsTrackerRow: document.getElementById('pigs-tracker-row'),
    ranksTrackerGrid: document.getElementById('ranks-tracker-grid'),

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

  function nowPerf() {
    return typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
  }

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
    const map = getCornerSeats(state.viewingSeat >= 0 ? state.viewingSeat : 0);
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
     30-SECOND MANDATORY TURN COUNTDOWN ENGINE
     ========================================================================== */

  function resetTurnCountdown(customRemainingMs = null, customTotalMs = null) {
    const totalMs = customTotalMs || state.settings.turnTimeSec * 1000;
    const remMs = customRemainingMs !== null ? customRemainingMs : totalMs;
    state.timer.totalMs = totalMs;
    state.timer.deadlinePerf = nowPerf() + remMs;
    state.timer.lastBeepSec = -1;
    state.timer.timeoutTriggeredForKey = '';
    ensureTimerInterval();
    updateTurnTimerDOM();
  }

  function stopTurnCountdown() {
    if (state.timer.intervalId) {
      clearInterval(state.timer.intervalId);
      state.timer.intervalId = null;
    }
    ['bl', 'br', 'tr', 'tl'].forEach((ck) => {
      const pill = document.getElementById(`timer-${ck}`);
      const track = document.getElementById(`timer-track-${ck}`);
      if (pill) pill.hidden = true;
      if (track) track.hidden = true;
    });
    el.turnBannerText.classList.remove('is-urgent-turn');
  }

  function ensureTimerInterval() {
    if (state.timer.intervalId) return;
    state.timer.intervalId = setInterval(() => {
      if (!state.roundActive) {
        stopTurnCountdown();
        return;
      }
      updateTurnTimerDOM();
    }, 150);
  }

  function getRemainingTurnMs() {
    if (!state.roundActive) return 0;
    return state.timer.deadlinePerf - nowPerf();
  }

  function updateTurnTimerDOM() {
    if (!state.roundActive) return;
    const rawRemMs = getRemainingTurnMs();
    const clampedMs = Math.max(0, rawRemMs);
    const secLeft = Math.ceil(clampedMs / 1000);
    const pct = Math.max(0, Math.min(100, (clampedMs / Math.max(1000, state.timer.totalMs)) * 100));

    const activeSeat = state.currentTurn;
    const activePlayer = state.players[activeSeat];
    const activeCorner = getCornerKeyForSeat(activeSeat);
    const isYourTurn =
      activePlayer && !activePlayer.isAI && activeSeat === state.viewingSeat;

    ['bl', 'br', 'tr', 'tl'].forEach((ck) => {
      const pill = document.getElementById(`timer-${ck}`);
      const track = document.getElementById(`timer-track-${ck}`);
      const fill = document.getElementById(`timer-fill-${ck}`);
      if (!pill || !track || !fill) return;

      if (ck === activeCorner && !activePlayer.isEmpty) {
        pill.hidden = false;
        track.hidden = false;
        pill.textContent = `⏱ ${secLeft}s`;
        pill.classList.toggle('is-warn', secLeft <= 10 && secLeft > 5);
        pill.classList.toggle('is-urgent', secLeft <= 5);

        fill.style.width = `${pct.toFixed(1)}%`;
        fill.classList.toggle('is-warn', secLeft <= 10 && secLeft > 5);
        fill.classList.toggle('is-urgent', secLeft <= 5);
      } else {
        pill.hidden = true;
        track.hidden = true;
      }
    });

    if (activePlayer) {
      el.turnBannerText.textContent = isYourTurn
        ? `★ Lượt của BẠN (${activePlayer.name}) • ⏱ ${secLeft}s`
        : `⟳ Đang lượt: ${activePlayer.name} • ⏱ ${secLeft}s`;
      el.turnBannerText.classList.toggle('is-urgent-turn', isYourTurn && secLeft <= 5);
    }

    // Audio tick-tock on the final 5 seconds of YOUR turn!
    if (isYourTurn && secLeft <= 5 && secLeft >= 1 && state.timer.lastBeepSec !== secLeft) {
      state.timer.lastBeepSec = secLeft;
      SoundFX.tick(secLeft === 1);
    }

    // Enforce Mandatory 30s Timeout!
    const turnKey = `${state.roundNumber}_${state.turnActionSeq}_${activeSeat}`;
    if (state.timer.timeoutTriggeredForKey === turnKey) return;

    if (!state.online.active) {
      // Offline mode: enforce directly at 0s
      if (rawRemMs <= 0 && !activePlayer.isAI) {
        state.timer.timeoutTriggeredForKey = turnKey;
        enforceMandatoryTurnTimeout(activePlayer, true);
      }
    } else if (state.online.isHost) {
      // Online Host: enforce at 0s for Host's own seat, or +750ms grace for remote Guest seat!
      const threshold = activeSeat === 0 ? 0 : -750;
      if (rawRemMs <= threshold && !activePlayer.isAI) {
        state.timer.timeoutTriggeredForKey = turnKey;
        enforceMandatoryTurnTimeout(activePlayer, activeSeat === 0);
      }
    } else {
      // Online Guest: if it is THIS Guest's own turn at 0s, immediately submit selected valid play or auto-move!
      if (isYourTurn && rawRemMs <= 0) {
        state.timer.timeoutTriggeredForKey = turnKey;
        enforceGuestOwnTurnTimeout(activePlayer);
      }
    }
  }

  function pickMandatoryTimeoutMove(player, useSelectedIfValid) {
    // 1. If local player already selected a 100% legal combo, play what they selected!
    if (useSelectedIfValid && player.seat === state.viewingSeat && state.selectedIds.size > 0) {
      const selCards = player.hand.filter((c) => state.selectedIds.has(c.id));
      const selCombo = classifyCombo(selCards);
      if (
        selCombo &&
        evaluatePlay(selCombo, state.tableCombo, player.passedInTrick, state.requiredOpeningPower).ok
      ) {
        return { action: 'play', combo: selCombo, fromSelection: true };
      }
    }

    // 2. If opening a new trick (tableCombo === null): MANDATORY PLAY! Pick safest/lowest valid play!
    if (!state.tableCombo) {
      const ranked = rankHintCandidates(
        player.hand,
        null,
        false,
        state.requiredOpeningPower,
        13
      );
      if (ranked.length > 0) {
        // When opening on timeout, pick the safest non-bomb lowest play
        return { action: 'play', combo: ranked[0].combo, fromSelection: false };
      }
      // Fallback: lowest single card
      const sorted = sortByPower(player.hand);
      if (sorted.length > 0) {
        return { action: 'play', combo: classifyCombo([sorted[0]]), fromSelection: false };
      }
    }

    // 3. Defending against tableCombo: check timeoutPolicy
    if (state.settings.timeoutPolicy === 'auto_fight') {
      const ranked = rankHintCandidates(
        player.hand,
        state.tableCombo,
        player.passedInTrick,
        null,
        13
      );
      if (ranked.length > 0 && ranked[0].priorityScore < 4500) {
        return { action: 'play', combo: ranked[0].combo, fromSelection: false };
      }
    }

    return { action: 'pass' };
  }

  function enforceMandatoryTurnTimeout(player, isLocalViewer) {
    if (!state.roundActive || player.seat !== state.currentTurn) return;
    SoundFX.timeout();
    const decision = pickMandatoryTimeoutMove(player, isLocalViewer);
    if (decision.action === 'play' && decision.combo) {
      showToast(`⏰ Hết ${state.settings.turnTimeSec}s — Tự động đánh ${decision.combo.label}!`);
      executePlayCards(player, decision.combo.cards);
    } else {
      showToast(`⏰ Hết ${state.settings.turnTimeSec}s — ${player.name} tự động qua lượt!`);
      executePass(player);
    }
  }

  function enforceGuestOwnTurnTimeout(viewer) {
    if (!state.roundActive || viewer.seat !== state.currentTurn) return;
    SoundFX.timeout();
    const decision = pickMandatoryTimeoutMove(viewer, true);
    if (decision.action === 'play' && decision.combo) {
      showToast(`⏰ Hết ${state.settings.turnTimeSec}s — Tự động đánh ${decision.combo.label}!`);
      triggerPlayAction(decision.combo.cards);
    } else {
      showToast(`⏰ Hết ${state.settings.turnTimeSec}s — Tự động bỏ lượt!`);
      triggerPassAction();
    }
  }

  /* ==========================================================================
     LIVE PLAYER RENAME & AVATAR PROFILE (Anytime: Offline, Lobby, Mid-Game!)
     ========================================================================== */

  function openQuickProfileModal() {
    const mySeat = state.viewingSeat >= 0 ? state.viewingSeat : 0;
    const me = state.players[mySeat];
    el.inputQuickName.value = me ? me.name : state.online.myName;
    state.tempProfileAvatarIdx = me ? me.avatarIdx : state.online.myAvatarIdx;
    syncQuickAvatarPickerUI();
    el.profileModal.hidden = false;
    setTimeout(() => {
      try {
        el.inputQuickName.focus();
        el.inputQuickName.select();
      } catch (_e) {}
    }, 40);
  }

  function syncQuickAvatarPickerUI() {
    document.querySelectorAll('#quick-avatar-picker .av-pick').forEach((btn) => {
      const idx = Number(btn.dataset.av);
      if (!btn.innerHTML) btn.innerHTML = AVATAR_SVGS[idx];
      btn.classList.toggle('active', idx === state.tempProfileAvatarIdx);
    });
  }

  function applyQuickProfileChange() {
    const cleanName = (el.inputQuickName.value || '').trim().slice(0, 16);
    if (!cleanName) {
      showToast('Vui lòng nhập tên người chơi!');
      return;
    }
    const newAv = state.tempProfileAvatarIdx;
    state.online.myName = cleanName;
    state.online.myAvatarIdx = newAv;
    saveProfile(cleanName, newAv);

    const mySeat = state.viewingSeat >= 0 ? state.viewingSeat : 0;
    if (state.players[mySeat]) {
      state.players[mySeat].name = cleanName;
      state.players[mySeat].avatarIdx = newAv;
    }
    el.inputOnlineName.value = cleanName;

    if (state.online.active && state.online.mesh) {
      if (state.online.isHost) {
        broadcastRoomState(null);
      } else {
        state.online.mesh.send('host', {
          type: 'UPDATE_PROFILE',
          playerId: myPlayerId,
          name: cleanName,
          avatarIdx: newAv
        });
      }
    }

    el.profileModal.hidden = true;
    SoundFX.playerJoin();
    showToast(`✓ Đã đổi tên thành "${cleanName}"!`);
    renderLobbySeats();
    renderAll(!state.roundActive);
  }

  /* ==========================================================================
     PLAYED CARDS MEMORY TRACKER ("🃏 Đã ra")
     ========================================================================== */

  function openPlayedTrackerModal() {
    // 1. Render all 4 Pigs (2♥, 2♦, 2♣, 2♠)
    const pigOrder = ['2_3', '2_2', '2_1', '2_0'];
    el.pigsTrackerRow.innerHTML = '';
    for (const pid of pigOrder) {
      const card = CARD_BY_ID[pid];
      const played = state.playedCardIds.has(pid);
      const box = document.createElement('div');
      box.className = `pig-track-card ${played ? 'is-played' : ''}`;
      box.style.color = card.color === 'red' ? '#fda4af' : '#e2e8f0';
      box.innerHTML = `
        <strong>${cardText(card)}</strong>
        <span>${played ? '✓ Đã đánh' : 'Chưa ra'}</span>
      `;
      el.pigsTrackerRow.appendChild(box);
    }

    // 2. Render ranks A down to 3
    el.ranksTrackerGrid.innerHTML = '';
    for (let r = 11; r >= 0; r--) {
      let count = 0;
      const suitSpans = [];
      for (let s = 3; s >= 0; s--) {
        const cid = `${RANKS[r]}_${s}`;
        const isOut = state.playedCardIds.has(cid);
        if (isOut) count++;
        const col = isOut ? (s >= 2 ? '#fb7185' : '#fde047') : 'rgba(148,163,184,0.28)';
        suitSpans.push(`<span style="color:${col};font-weight:900;">${SUITS[s].symbol}</span>`);
      }
      const item = document.createElement('div');
      item.className = 'rank-track-box';
      item.innerHTML = `
        <strong>${RANKS[r]}</strong>
        <span>${suitSpans.join(' ')}</span>
        <span class="rank-track-count ${count > 0 ? 'has-played' : ''}">${count}/4</span>
      `;
      el.ranksTrackerGrid.appendChild(item);
    }

    el.trackerModal.hidden = false;
  }

  /* ==========================================================================
     ONLINE MULTIPLAYER PROTOCOL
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
    const rawName = el.inputOnlineName.value.trim() || state.online.myName || 'Chủ phòng';
    state.online.myName = rawName;
    saveProfile(rawName, state.online.myAvatarIdx);

    leaveOnlineRoom(true);

    const code = window.RoomNet.generateRoomCode();
    state.online.active = true;
    state.online.isHost = true;
    state.online.roomCode = code;
    state.online.mySeat = 0;
    state.online.hostStateSeq = 0;
    state.online.hostHandSeq = 0;
    state.viewingSeat = 0;
    state.roundNumber = 1;
    state.lastWinnerSeat = null;
    state.roundHistory = [];
    state.roundActive = false;
    stopTurnCountdown();
    clearTimeout(state.aiTimer);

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
    const rawName =
      el.inputOnlineName.value.trim() ||
      (state.online.myName !== 'Bạn' ? state.online.myName : `Bạn chơi ${Math.floor(10 + Math.random() * 89)}`);
    state.online.myName = rawName;
    saveProfile(rawName, state.online.myAvatarIdx);

    leaveOnlineRoom(true);

    state.online.active = true;
    state.online.isHost = false;
    state.online.roomCode = code;
    state.online.mySeat = -1;
    state.online.lastStateSeq = 0;
    state.online.lastHandSeq = 0;
    state.online.lastHandledEventId = 0;
    state.roundActive = false;
    stopTurnCountdown();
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
    stopTurnCountdown();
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
      turnActionSeq: state.turnActionSeq,
      turnRemainingMs: state.roundActive ? Math.max(0, Math.round(getRemainingTurnMs())) : 0,
      turnTotalMs: state.timer.totalMs,
      tableOwnerSeat: state.tableOwnerSeat,
      tableComboIds: state.tableCombo ? state.tableCombo.cards.map((c) => c.id) : null,
      previousComboIds: state.previousCombo ? state.previousCombo.cards.map((c) => c.id) : null,
      playedIds: Array.from(state.playedCardIds),
      requiredOpeningPower: state.requiredOpeningPower,
      settings: {
        finishMode: state.settings.finishMode,
        mustPlay3SpadeFirstRound: state.settings.mustPlay3SpadeFirstRound,
        fillBotsInOnline: state.settings.fillBotsInOnline,
        turnTimeSec: state.settings.turnTimeSec,
        timeoutPolicy: state.settings.timeoutPolicy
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

    if (channel === 'emote' && msg.type === 'EMOTE') {
      if (typeof msg.seat === 'number' && msg.text) {
        showCornerEmoteBubble(msg.seat, msg.text);
      }
      return;
    }

    if (state.online.isHost && channel === 'host') {
      if (msg.type === 'JOIN_REQ' && msg.playerId) {
        handleHostJoinReq(msg);
      } else if (msg.type === 'UPDATE_PROFILE' && msg.playerId) {
        const target = state.players.find((p) => p.playerId === msg.playerId);
        if (target) {
          const oldName = target.name;
          target.name = (msg.name || target.name).trim().slice(0, 16) || target.name;
          if (typeof msg.avatarIdx === 'number') target.avatarIdx = msg.avatarIdx % 4;
          if (oldName !== target.name) {
            showToast(`${oldName} đã đổi tên thành "${target.name}"`);
          }
          broadcastRoomState(null);
          renderAll(!state.roundActive);
        }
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
            p.isAI = true;
            p.playerId = null;
            p.name = `${leftName} (Máy)`;
            showToast(`${leftName} rời phòng — Máy AI đánh thay.`);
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

    if (!state.online.isHost && channel === 'state' && msg.type === 'PUBLIC_STATE') {
      if (msg.stateSeq && msg.stateSeq <= state.online.lastStateSeq) return;
      if (msg.stateSeq) state.online.lastStateSeq = msg.stateSeq;
      applyGuestPublicState(msg);
    }
  }

  function handleHostJoinReq(msg) {
    let target = state.players.find((p) => p.playerId === msg.playerId);
    let isNewJoin = false;

    if (!target) {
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
    const prevActionSeq = state.turnActionSeq;
    const wasRoundActive = state.roundActive;

    state.roundNumber = msg.roundNumber;
    state.roundActive = msg.roundActive;
    state.currentTurn = msg.currentTurn;
    state.turnActionSeq = msg.turnActionSeq || 0;
    state.tableOwnerSeat = msg.tableOwnerSeat;
    state.requiredOpeningPower = msg.requiredOpeningPower;

    if (Array.isArray(msg.playedIds)) {
      state.playedCardIds = new Set(msg.playedIds);
    }

    if (msg.settings) {
      state.settings.finishMode = msg.settings.finishMode;
      state.settings.mustPlay3SpadeFirstRound = msg.settings.mustPlay3SpadeFirstRound;
      state.settings.fillBotsInOnline = msg.settings.fillBotsInOnline;
      if (msg.settings.turnTimeSec) state.settings.turnTimeSec = msg.settings.turnTimeSec;
      if (msg.settings.timeoutPolicy) state.settings.timeoutPolicy = msg.settings.timeoutPolicy;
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

    // Sync 30s turn timer cleanly using relative turnRemainingMs (zero clock-skew!)
    if (state.roundActive) {
      if (
        !wasRoundActive ||
        prevTurn !== state.currentTurn ||
        prevActionSeq !== state.turnActionSeq ||
        !state.timer.intervalId
      ) {
        state.activeHintMessage = '';
        resetTurnCountdown(
          typeof msg.turnRemainingMs === 'number' ? msg.turnRemainingMs : state.settings.turnTimeSec * 1000,
          msg.turnTotalMs || state.settings.turnTimeSec * 1000
        );
      }
    } else {
      stopTurnCountdown();
    }

    if (msg.event && msg.event.id > state.online.lastHandledEventId) {
      state.online.lastHandledEventId = msg.event.id;
      const ev = msg.event;

      if (ev.kind === 'DEAL') {
        el.onlineModal.hidden = true;
        el.roundModal.hidden = true;
        state.selectedIds.clear();
        state.activeHintMessage = '';
        state.animateNextHandDeal = true;
        SoundFX.deal();
        showEventBanner(ev.title || `VÁN ${state.roundNumber}`, ev.sub || '');
      } else if (ev.kind === 'PLAY') {
        SoundFX.playCard(ev.count || 1, !!ev.isPig);
        VisualFX.playImpact(!!ev.isPig);
        if (ev.cardsLeft === 1) SoundFX.lowCardAlert();
        if (ev.dut3Bich) {
          SoundFX.win();
          VisualFX.victoryConfetti();
          showEventBanner('👑 ĐÚT 3 BÍCH KINH ĐIỂN!', `${ev.playerName} kết ván bằng lá 3♠!`, 2800);
        } else if (ev.finishedRankTitle) {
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
        stopTurnCountdown();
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

  /* -------------------- Dealing & Round Lifecycle -------------------- */
  function startRound() {
    if (state.online.active && !state.online.isHost) return;

    clearTimeout(state.aiTimer);
    stopTurnCountdown();
    state.selectedIds.clear();
    state.hintIndex = 0;
    state.activeHintMessage = '';
    state.tableCombo = null;
    state.tableOwnerSeat = null;
    state.previousCombo = null;
    state.playedCardIds.clear();
    state.wonBy3SpadeSeat = null;
    state.finishOrder = [];
    state.chopChainPot = 0;
    state.chopChainVictim = null;
    state.chopLogs = [];
    state.turnActionSeq += 1;
    el.roundModal.hidden = true;
    el.onlineModal.hidden = true;
    el.btnPlay.onclick = null;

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

    resetTurnCountdown();

    const starterName = state.players[starter].name;
    const reqCard =
      state.requiredOpeningPower !== null
        ? FULL_DECK.find((c) => c.power === state.requiredOpeningPower)
        : null;
    const subMsg = reqCard
      ? `${starterName} giữ ${cardText(reqCard)} đi trước (${state.settings.turnTimeSec}s/lượt)`
      : `${starterName} mở vòng đầu (${state.settings.turnTimeSec}s/lượt)`;

    showEventBanner(`VÁN ${state.roundNumber}`, subMsg);

    if (state.online.active && state.online.isHost) {
      broadcastRoomState({
        kind: 'DEAL',
        title: `VÁN ${state.roundNumber}`,
        sub: subMsg
      });
    }

    prepareTurn(false);
  }

  function handleInstantWin(winner, instant) {
    state.roundActive = false;
    stopTurnCountdown();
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
      return rankHintCandidates(player.hand, state.tableCombo, true, null).length > 0;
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
    state.turnActionSeq += 1;
    resetTurnCountdown();
    if (reasonText) showEventBanner('VÒNG MỚI', reasonText, 1350);
    if (state.online.active && state.online.isHost) {
      broadcastRoomState({ kind: 'TRICK_RESET', reason: reasonText || 'Vòng mới tự do' });
    }
  }

  function advanceTurnAfterAction(pendingEvent) {
    state.turnActionSeq += 1;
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
          prepareTurn(false);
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
              prepareTurn(false);
              return;
            }
          }
        }
      }

      if (canPlayerActInCurrentTrick(candPlayer)) {
        state.currentTurn = candidateSeat;
        resetTurnCountdown();
        if (state.online.active && state.online.isHost) {
          broadcastRoomState(pendingEvent);
        }
        prepareTurn(false);
        return;
      }
    }

    const fallbackSeat = unfinished[0].seat;
    resetTrickToSeat(fallbackSeat, `${state.players[fallbackSeat].name} mở vòng mới`);
    prepareTurn(false);
  }

  function prepareTurn(shouldResetTimer = true) {
    if (!state.roundActive) return;
    state.hintIndex = 0;
    state.activeHintMessage = '';
    if (shouldResetTimer) resetTurnCountdown();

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
    if (!state.roundActive || !viewer || state.currentTurn !== viewer.seat) return;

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

    state.activeHintMessage = '';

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
    if (!state.roundActive || !viewer || state.currentTurn !== viewer.seat) return;
    if (!state.tableCombo) {
      showToast('Đang mở vòng mới — Bắt buộc phải ra bài!');
      return;
    }

    state.activeHintMessage = '';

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
    combo.cards.forEach((c) => state.playedCardIds.add(c.id));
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
    if (player.seat === state.viewingSeat) {
      state.selectedIds.clear();
      state.activeHintMessage = '';
    }

    if (state.online.active && state.online.isHost && !player.isAI && player.seat !== 0) {
      sendPrivateHandToSeat(player.seat);
    }

    const totalActive = activeSeatList().length;
    if (player.hand.length === 0) {
      state.finishOrder.push(player.seat);
      player.finishRank = state.finishOrder.length;
      const rTitle = rankTitleFor(player.finishRank, totalActive);
      const isDut3Bich =
        player.finishRank === 1 && combo.count === 1 && combo.highCard.power === 0;
      if (isDut3Bich) {
        state.wonBy3SpadeSeat = player.seat;
      }

      if (netEvent) {
        netEvent.finishedRank = player.finishRank;
        netEvent.finishedRankTitle = rTitle;
        netEvent.dut3Bich = isDut3Bich;
      }

      if (isDut3Bich) {
        player.wins += 1;
        SoundFX.win();
        VisualFX.victoryConfetti();
        showEventBanner('👑 ĐÚT 3 BÍCH KINH ĐIỂN!', `${player.name} kết ván bằng đúng lá 3♠!`, 2800);
      } else if (player.finishRank === 1) {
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
    if (player.seat === state.viewingSeat) {
      state.selectedIds.clear();
      state.activeHintMessage = '';
    }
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
    stopTurnCountdown();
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

    // Thưởng Đút 3 Bích (+20đ từ mỗi đối thủ!)
    if (state.wonBy3SpadeSeat === firstSeat) {
      let bonus3Spade = 0;
      for (const p of activePlayers) {
        if (p.seat !== firstSeat) {
          deltas[p.seat] -= 20;
          bonus3Spade += 20;
          notes[p.seat].push('Bị Đút 3 Bích (-20đ)');
        }
      }
      deltas[firstSeat] += bonus3Spade;
      notes[firstSeat].push(`👑 Đút 3 Bích (+${bonus3Spade}đ)`);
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

    const headline =
      state.wonBy3SpadeSeat === firstSeat
        ? `👑 Ván ${state.roundNumber} — ${winnerName} ĐÚT 3 BÍCH Về Nhất!`
        : `Ván ${state.roundNumber} — ${winnerName} Về Nhất!`;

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

    const cCount =
      cornerKey === 'bl'
        ? p.hand.length
        : state.online.active && !state.online.isHost
          ? p.handCount
          : p.hand.length;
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
      updateTurnTimerDOM();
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
          ? FULL_DECK.find((c) => c.power === state.requiredOpeningPower)
          : null;
      el.watermarkCaption.textContent = reqCard
        ? `Mở đầu ván 1 (kèm lá ${cardText(reqCard)}) — Chạm chọn, chạm đúp gom bộ, hoặc kéo thả`
        : 'Vòng mới tự do — Chạm chọn, chạm đúp gom cả bộ, hoặc kéo thả vào bàn';
      el.comboCaptionText.textContent = state.roundActive
        ? `${state.players[state.currentTurn].name} được ra bộ bài bất kỳ`
        : state.online.active
          ? 'Bấm nút Phòng Online ở góc trên để mời bạn hoặc chia ván mới'
          : 'Bấm "Chia Ván Mới" để chơi tiếp';
    }
  }

  function computeDynamicOverlap(cardCount, cardWidth, availWidth) {
    if (cardCount <= 1) return 0;
    const idealStep = Math.min(cardWidth * 0.58, (availWidth - cardWidth) / (cardCount - 1));
    const clampedStep = Math.max(21, idealStep);
    return Math.round(clampedStep - cardWidth);
  }

  function getOpponentMinCardsForViewer(viewSeat) {
    const counts = state.players
      .filter((p) => !p.isEmpty && p.seat !== viewSeat && p.finishRank === null)
      .map((p) => (state.online.active && !state.online.isHost ? p.handCount : p.hand.length));
    return counts.length > 0 ? Math.min(...counts) : 13;
  }

  function renderPlayerHandAndControls() {
    const viewSeat = state.viewingSeat >= 0 ? state.viewingSeat : 0;
    const viewer = state.players[viewSeat];
    const isViewerTurn =
      state.roundActive &&
      viewer &&
      !viewer.isAI &&
      !viewer.isEmpty &&
      state.currentTurn === viewer.seat;

    // Precompute ranked valid plays when it is viewer's turn so hints & playable dots are 100% accurate!
    let rankedHints = [];
    const playableCardIds = new Set();
    if (isViewerTurn && viewer && viewer.hand.length > 0) {
      rankedHints = rankHintCandidates(
        viewer.hand,
        state.tableCombo,
        viewer.passedInTrick,
        state.requiredOpeningPower,
        getOpponentMinCardsForViewer(viewSeat)
      );
      for (const item of rankedHints) {
        for (const c of item.combo.cards) playableCardIds.add(c.id);
      }
    }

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

      const getPlayableState = (card) => {
        if (!isViewerTurn || !state.tableCombo) return 'neutral';
        return playableCardIds.has(card.id) ? 'playable' : 'dim';
      };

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
              animateDealIdx: shouldAnimateDeal ? dealCounter++ : null,
              playableState: getPlayableState(card)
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
            animateDealIdx: shouldAnimateDeal ? dealCounter++ : null,
            playableState: getPlayableState(card)
          });
          if (idx > 0) node.style.marginLeft = `${overlap}px`;
          el.playerHand.appendChild(node);
        });
      }
    }

    const selectedCards = viewer ? viewer.hand.filter((c) => state.selectedIds.has(c.id)) : [];
    const noValidMoveOnDefense =
      isViewerTurn && state.tableCombo !== null && rankedHints.length === 0;

    el.btnClear.disabled = selectedCards.length === 0;
    el.btnSort.disabled = !viewer || viewer.hand.length <= 1;
    el.btnHint.disabled = !isViewerTurn || rankedHints.length === 0;
    el.btnHint.textContent =
      isViewerTurn && state.tableCombo
        ? `Gợi Ý (${rankedHints.length})`
        : 'Gợi Ý';

    el.btnPass.disabled = !isViewerTurn || state.tableCombo === null;
    el.btnPass.classList.toggle('is-recommend-pass', noValidMoveOnDefense);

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
          : `Chờ ${turnOwner.name} đánh • Chạm đúp lá bài để chọn sẵn bộ`;
      el.btnPlay.disabled = true;
      el.btnPlay.textContent = 'Đánh Bài';
      return;
    }

    if (noValidMoveOnDefense && selectedCards.length === 0) {
      el.selectionFeedback.classList.add('is-invalid');
      el.selectionFeedbackText.textContent = `Không có bộ nào đè được ${state.tableCombo.label} — Bấm Bỏ Lượt`;
      el.btnPlay.disabled = true;
      el.btnPlay.textContent = 'Đánh Bài';
      return;
    }

    if (selectedCards.length === 0) {
      const reqCard =
        state.requiredOpeningPower !== null
          ? FULL_DECK.find((c) => c.power === state.requiredOpeningPower)
          : null;
      el.selectionFeedbackText.textContent = viewer.passedInTrick
        ? 'Có 4 Đôi Thông! Chọn để chặt ngoài vòng hoặc Bỏ Lượt'
        : reqCard
          ? `Lượt bạn: Chọn bộ có lá ${cardText(reqCard)} (hoặc bấm Gợi Ý)`
          : 'Lượt bạn: Chạm chọn bài, chạm đúp chọn bộ, hoặc bấm Gợi Ý';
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
      if (state.activeHintMessage) {
        el.selectionFeedbackText.textContent = state.activeHintMessage;
      } else {
        el.selectionFeedbackText.textContent = check.isChop
          ? `⚡ CHẶT NGAY: ${combo.label}!`
          : `✓ Hợp lệ: ${combo.label}`;
      }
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
      el.badgeMode.textContent = `1 Người + 3 Máy • ${state.settings.turnTimeSec}s`;
      el.labelOnlineRoom.textContent = 'Phòng Online';
      el.btnOnlineRoom.classList.remove('is-live-room');
    }

    el.badgeRound.textContent = `Ván ${state.roundNumber}`;
    el.badgeRuleMode.textContent =
      (state.settings.finishMode === 'demla'
        ? 'Luật: Nhất Ăn Tất (Đếm lá)'
        : 'Luật: Nhất - Nhì - Ba - Bét') + ` • ${state.settings.turnTimeSec}s/lượt`;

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
    el.inputOnlineName.value =
      state.online.myName && state.online.myName !== 'Bạn' ? state.online.myName : '';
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
    document.getElementById('online-turn-time').value = String(state.settings.turnTimeSec);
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
          ? '✓ Ghế của bạn (Bấm Đổi tên nếu muốn)'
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
     TACTILE CARD GESTURES: Tap, Double-Tap Smart Combo, Swipe & Drag-to-Play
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
    touchedInSwipe: new Set(),
    lastTapCardId: null,
    lastTapTime: 0
  };

  // Smart Double-Tap: selects the best valid play or optimal natural group containing tapped card!
  function handleSmartDoubleTapOnCard(cardId) {
    const viewSeat = state.viewingSeat >= 0 ? state.viewingSeat : 0;
    const viewer = state.players[viewSeat];
    if (!viewer || viewer.hand.length === 0) return false;

    const isViewerTurn =
      state.roundActive && !viewer.isAI && state.currentTurn === viewer.seat;

    // 1. If it's viewer's turn and defending against tableCombo, find best ranked play containing cardId!
    if (isViewerTurn && state.tableCombo) {
      const ranked = rankHintCandidates(
        viewer.hand,
        state.tableCombo,
        viewer.passedInTrick,
        state.requiredOpeningPower,
        getOpponentMinCardsForViewer(viewSeat)
      );
      const match = ranked.find((r) => r.combo.cards.some((c) => c.id === cardId));
      if (match) {
        state.selectedIds = new Set(match.combo.cards.map((c) => c.id));
        state.activeHintMessage = `${match.tag}: ${match.combo.label}`;
        SoundFX.select(true, 4);
        renderPlayerHandAndControls();
        return true;
      }
    }

    // 2. Otherwise select the natural optimal group (Bomb, Straight, Triple, Pair) containing cardId!
    const struct = decomposeHandOptimal(viewer.hand);
    const grp = struct.cardGroupMap.get(cardId);
    if (grp && grp.cards.length >= 2) {
      state.selectedIds = new Set(grp.cards.map((c) => c.id));
      state.activeHintMessage = '';
      SoundFX.select(true, 4);
      showToast(`Đã chọn nhanh: ${grp.combo ? grp.combo.label : grp.cards.length + ' lá'}`);
      renderPlayerHandAndControls();
      return true;
    }

    return false;
  }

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
            state.activeHintMessage = '';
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
        state.activeHintMessage = '';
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
      const now = Date.now();
      const isDoubleTap =
        gesture.lastTapCardId === gesture.startCardId && now - gesture.lastTapTime < 340;
      gesture.lastTapCardId = gesture.startCardId;
      gesture.lastTapTime = now;

      if (isDoubleTap && handleSmartDoubleTapOnCard(gesture.startCardId)) {
        gesture.lastTapCardId = null;
      } else {
        state.activeHintMessage = '';
        const willSelect = !state.selectedIds.has(gesture.startCardId);
        if (willSelect) state.selectedIds.add(gesture.startCardId);
        else state.selectedIds.delete(gesture.startCardId);
        SoundFX.select(willSelect, 0);
        renderPlayerHandAndControls();
      }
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
      state.activeHintMessage = '';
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
    state.activeHintMessage = '';
    renderPlayerHandAndControls();
  });

  el.btnSort.addEventListener('click', () => {
    SoundFX.deal();
    const viewer = state.players[state.viewingSeat];
    if (!viewer) return;
    state.sortGrouped = !state.sortGrouped;
    viewer.hand = state.sortGrouped ? sortHandGrouped(viewer.hand) : sortByPower(viewer.hand);
    showToast(
      state.sortGrouped
        ? 'Đã tách & gom bộ tối ưu (Hàng → Sảnh → Đôi → Rác → Heo)'
        : 'Đã xếp tăng dần từ nhỏ tới lớn (3 → 2)'
    );
    renderPlayerHandAndControls();
  });

  el.btnHint.addEventListener('click', () => {
    const viewSeat = state.viewingSeat >= 0 ? state.viewingSeat : 0;
    const viewer = state.players[viewSeat];
    if (!state.roundActive || !viewer || state.currentTurn !== viewer.seat) return;

    const ranked = rankHintCandidates(
      viewer.hand,
      state.tableCombo,
      viewer.passedInTrick,
      state.requiredOpeningPower,
      getOpponentMinCardsForViewer(viewSeat)
    );
    if (ranked.length === 0) {
      state.selectedIds.clear();
      state.activeHintMessage = '';
      SoundFX.pass();
      showToast('Không có bộ nào đỡ được — Hãy bấm Bỏ Lượt.');
      renderPlayerHandAndControls();
      return;
    }

    SoundFX.select(true, 3);
    const idx = state.hintIndex % ranked.length;
    const pick = ranked[idx];
    state.hintIndex = (idx + 1) % ranked.length;
    state.selectedIds = new Set(pick.combo.cards.map((c) => c.id));
    state.activeHintMessage = `${pick.tag} (${idx + 1}/${ranked.length}): ${pick.combo.label}`;
    renderPlayerHandAndControls();
  });

  /* Direct Rename & Avatar Modal Bindings */
  el.btnEditProfile.addEventListener('click', (e) => {
    e.stopPropagation();
    SoundFX.tap();
    openQuickProfileModal();
  });

  document.getElementById('avatar-bl').addEventListener('click', (e) => {
    e.stopPropagation();
    SoundFX.tap();
    openQuickProfileModal();
  });

  document.getElementById('btn-lobby-rename').addEventListener('click', () => {
    SoundFX.tap();
    openQuickProfileModal();
  });

  document.querySelectorAll('#quick-avatar-picker .av-pick').forEach((btn) => {
    btn.addEventListener('click', () => {
      SoundFX.tap();
      state.tempProfileAvatarIdx = Number(btn.dataset.av) || 0;
      syncQuickAvatarPickerUI();
    });
  });

  document.getElementById('btn-save-profile').addEventListener('click', applyQuickProfileChange);
  el.inputQuickName.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') applyQuickProfileChange();
  });
  document.getElementById('btn-close-profile').addEventListener('click', () => {
    el.profileModal.hidden = true;
  });
  document.getElementById('btn-cancel-profile').addEventListener('click', () => {
    el.profileModal.hidden = true;
  });

  /* Played Cards Tracker Modal Bindings */
  el.btnTracker.addEventListener('click', () => {
    SoundFX.tap();
    openPlayedTrackerModal();
  });
  document.getElementById('btn-close-tracker').addEventListener('click', () => {
    el.trackerModal.hidden = true;
  });
  document.getElementById('btn-done-tracker').addEventListener('click', () => {
    el.trackerModal.hidden = true;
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

  /* Sound Toggle */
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
    state.settings.turnTimeSec = Number(document.getElementById('online-turn-time').value) || 30;
    state.settings.finishMode = document.getElementById('online-finish-mode').value;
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

  const openRulesModalBtn = document.getElementById('btn-open-rules-modal');
  if (openRulesModalBtn) {
    openRulesModalBtn.addEventListener('click', () => {
      el.setupModal.hidden = true;
      el.rulesModal.hidden = false;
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
    document.getElementById('select-turn-time').value = String(state.settings.turnTimeSec);
    document.getElementById('select-timeout-policy').value = state.settings.timeoutPolicy;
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
      const rawName = document.getElementById(`input-name-${i}`).value.trim().slice(0, 16);
      state.players[i].name = rawName || (i === 0 ? 'Bạn' : `Máy ${i}`);
      state.players[i].isAI = i !== 0;
      state.players[i].isEmpty = false;
      state.players[i].score = 0;
      state.players[i].wins = 0;
    }
    state.online.myName = state.players[0].name;
    saveProfile(state.online.myName, state.players[0].avatarIdx);

    state.settings.turnTimeSec = Number(document.getElementById('select-turn-time').value) || 30;
    state.settings.timeoutPolicy = document.getElementById('select-timeout-policy').value;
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
      decomposeHandOptimal,
      rankHintCandidates,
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

  /* -------------------- Boot -------------------- */
  VisualFX.init();
  syncAvatarPickerUI();
  syncQuickAvatarPickerUI();

  let initialRoomParam = '';
  try {
    const params = new URLSearchParams(window.location.search);
    initialRoomParam = (params.get('room') || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  } catch (_e) {}

  startRound();

  if (initialRoomParam.length >= 3) {
    openOnlineModal(initialRoomParam);
  }
})();
