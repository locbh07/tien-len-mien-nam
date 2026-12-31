/* ==========================================================================
   Tiến Lên Miền Nam 52 Lá — Full Rules Engine, Smart AI & 4-Player Offline UI
   ========================================================================== */

(function () {
  'use strict';

  /* -------------------- Constants & Card Deck (52 Cards) -------------------- */
  const RANKS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];
  // Tiến Lên Miền Nam Suit Order: Bích (♠) < Chuồn (♣) < Rô (♦) < Cơ (♥)
  const SUITS = [
    { index: 0, symbol: '♠', name: 'Bích', color: 'black' },
    { index: 1, symbol: '♣', name: 'Chuồn', color: 'black' },
    { index: 2, symbol: '♦', name: 'Rô', color: 'red' },
    { index: 3, symbol: '♥', name: 'Cơ', color: 'red' }
  ];

  const RANK_TITLES = ['NHẤT', 'NHÌ', 'BA', 'BÉT'];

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
      const rand = new Uint32Array(1);
      if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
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
      // Lá 2 (Heo, rank === 12) không bao giờ nằm trong sảnh Tiến Lên Miền Nam
      if (sortedCards[i].rank === 12) return false;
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
      if (c1.rank !== c2.rank) return false;
      if (c1.rank === 12) return false; // Không có đôi 2 trong đôi thông
      if (p > 0) {
        const prevRank = sortedCards[(p - 1) * 2].rank;
        if (c1.rank !== prevRank + 1) return false;
      }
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
        label: isPig
          ? `Heo ${highCard.suitName} (${cardText(highCard)})`
          : `Lẻ ${cardText(highCard)}`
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
          label: `Sảnh 3 lá (${cards[0].rankLabel} → ${cardText(highCard)})`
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
          label: `Sảnh 4 lá (${cards[0].rankLabel} → ${cardText(highCard)})`
        };
      }
      return null;
    }

    // n >= 5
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
          label: `3 Đôi Thông (${cards[0].rankLabel} → ${cardText(highCard)})`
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
          label: `${pairCount} Đôi Thông (${cards[0].rankLabel} → ${cardText(highCard)})`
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
        label: `Sảnh ${n} lá (${cards[0].rankLabel} → ${cardText(highCard)})`
      };
    }

    return null;
  }

  /* -------------------- Chopping & Beating Rules -------------------- */
  function evaluatePlay(candidateCombo, tableCombo, playerPassedInTrick, mustHave3Spade) {
    if (!candidateCombo) {
      return { ok: false, reason: 'Bộ bài chọn chưa hợp lệ theo luật Tiến Lên Miền Nam.' };
    }

    if (mustHave3Spade) {
      const has3Spade = candidateCombo.cards.some((c) => c.power === 0);
      if (!has3Spade) {
        return { ok: false, reason: 'Nước đầu ván 1 bắt buộc phải có mặt lá 3♠.' };
      }
    }

    // Vòng mới (bàn trống)
    if (!tableCombo) {
      return { ok: true, isChop: false };
    }

    // Kiểm tra đặc quyền 4 Đôi Thông chặt không cần vòng
    const isFourConsec = candidateCombo.type === 'CONSEC_PAIRS_4';
    if (playerPassedInTrick && !isFourConsec) {
      return { ok: false, reason: 'Bạn đã Bỏ lượt ở vòng này (chỉ 4 Đôi Thông mới được chặt không cần vòng).' };
    }

    // 1. Trường hợp chặt Heo lẻ (1 lá 2)
    if (tableCombo.type === 'SINGLE' && tableCombo.rank === 12) {
      if (
        candidateCombo.type === 'CONSEC_PAIRS_3' ||
        candidateCombo.type === 'QUAD' ||
        isFourConsec
      ) {
        return { ok: true, isChop: true, chopTarget: tableCombo };
      }
    }

    // 2. Trường hợp chặt Đôi Heo (Đôi 2)
    if (tableCombo.type === 'PAIR' && tableCombo.rank === 12) {
      if (candidateCombo.type === 'QUAD' || isFourConsec) {
        return { ok: true, isChop: true, chopTarget: tableCombo };
      }
    }

    // 3. Trường hợp chặt 3 Đôi Thông
    if (tableCombo.type === 'CONSEC_PAIRS_3') {
      if (candidateCombo.type === 'CONSEC_PAIRS_3' && candidateCombo.highPower > tableCombo.highPower) {
        return { ok: true, isChop: true, chopTarget: tableCombo };
      }
      if (candidateCombo.type === 'QUAD' || isFourConsec) {
        return { ok: true, isChop: true, chopTarget: tableCombo };
      }
    }

    // 4. Trường hợp chặt Tứ Quý
    if (tableCombo.type === 'QUAD') {
      if (candidateCombo.type === 'QUAD' && candidateCombo.highPower > tableCombo.highPower) {
        return { ok: true, isChop: true, chopTarget: tableCombo };
      }
      if (isFourConsec) {
        return { ok: true, isChop: true, chopTarget: tableCombo };
      }
    }

    // 5. Trường hợp chặt đè 4 Đôi Thông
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

    // Nếu người chơi đã bỏ lượt mà 4 đôi thông không chặt được bài trên bàn
    if (playerPassedInTrick) {
      return { ok: false, reason: '4 Đôi Thông chỉ chặt được Heo, Đôi Heo, 3 Đôi Thông, Tứ Quý hoặc 4 Đôi Thông nhỏ hơn.' };
    }

    // 6. So sánh thông thường cùng loại bộ
    if (candidateCombo.type !== tableCombo.type) {
      return { ok: false, reason: `Cần đánh cùng loại với "${tableCombo.label}" trên bàn.` };
    }

    if (candidateCombo.type === 'STRAIGHT' && candidateCombo.count !== tableCombo.count) {
      return { ok: false, reason: `Cần đánh Sảnh đúng ${tableCombo.count} lá như trên bàn.` };
    }

    if (candidateCombo.highPower > tableCombo.highPower) {
      return { ok: true, isChop: false };
    }

    return {
      ok: false,
      reason: `"${candidateCombo.label}" chưa đủ lớn để đè "${tableCombo.label}".`
    };
  }

  /* -------------------- Tới Trắng (Instant Win on Deal) -------------------- */
  function checkInstantWin(hand, isFirstRound) {
    if (!hand || hand.length !== 13) return null;
    const rankCounts = new Array(13).fill(0);
    for (const c of hand) rankCounts[c.rank]++;

    // 1. Tứ quý Heo
    if (rankCounts[12] === 4) {
      return { title: 'TỚI TRẮNG — TỨ QUÝ HEO!', bonus: 60 };
    }

    // 2. Sảnh Rồng (đủ 12 quân từ 3 đến A)
    let hasAll3ToA = true;
    for (let r = 0; r <= 11; r++) {
      if (rankCounts[r] === 0) {
        hasAll3ToA = false;
        break;
      }
    }
    if (hasAll3ToA) {
      return { title: 'TỚI TRẮNG — SẢNH RỒNG 12 LÁ!', bonus: 60 };
    }

    // 3. 5 hoặc 6 Đôi Thông (từ 3 đến A)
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
    if (maxConsecPairs >= 6) {
      return { title: 'TỚI TRẮNG — 6 ĐÔI THÔNG!', bonus: 60 };
    }
    if (maxConsecPairs === 5) {
      return { title: 'TỚI TRẮNG — 5 ĐÔI THÔNG!', bonus: 50 };
    }

    // 4. 4 Sám cô
    let tripleCount = 0;
    for (let r = 0; r <= 12; r++) {
      if (rankCounts[r] >= 3) tripleCount++;
    }
    if (tripleCount >= 4) {
      return { title: 'TỚI TRẮNG — 4 SÁM CÔ!', bonus: 50 };
    }

    // 5. 6 Đôi bất kỳ (tứ quý tính 2 đôi)
    let totalPairs = 0;
    for (let r = 0; r <= 12; r++) {
      totalPairs += Math.floor(rankCounts[r] / 2);
    }
    if (totalPairs >= 6) {
      return { title: 'TỚI TRẮNG — 6 ĐÔI!', bonus: 40 };
    }

    // 6. Tứ quý 3 ở ván đầu tiên
    if (isFirstRound && rankCounts[0] === 4) {
      return { title: 'TỚI TRẮNG — TỨ QUÝ 3 VÁN ĐẦU!', bonus: 40 };
    }

    return null;
  }

  /* -------------------- Penalty Valuation (Chặt & Thối) -------------------- */
  function scoreComboValue(combo) {
    if (!combo) return 0;
    if (combo.type === 'SINGLE' && combo.rank === 12) {
      return combo.highCard.color === 'red' ? 20 : 10;
    }
    if (combo.type === 'PAIR' && combo.rank === 12) {
      let sum = 0;
      for (const c of combo.cards) sum += c.color === 'red' ? 20 : 10;
      return sum;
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

    // Tứ quý còn trên tay
    const byRank = new Map();
    for (const c of remaining) {
      if (!byRank.has(c.rank)) byRank.set(c.rank, []);
      byRank.get(c.rank).push(c);
    }

    // Heo thối
    const pigs = byRank.get(12) || [];
    for (const pig of pigs) {
      usedIds.add(pig.id);
      const pts = pig.color === 'red' ? 20 : 10;
      penalty += pts;
      items.push(`Thối Heo ${pig.suitName} (${cardText(pig)}): -${pts}đ`);
    }

    // Tứ quý (3..A)
    for (let r = 0; r <= 11; r++) {
      const group = byRank.get(r) || [];
      if (group.length === 4) {
        group.forEach((c) => usedIds.add(c.id));
        penalty += 30;
        items.push(`Thối Tứ Quý ${RANKS[r]}: -30đ`);
      }
    }

    // Đôi thông còn lại (4 đôi thông hoặc 3 đôi thông)
    const pairRanks = [];
    for (let r = 0; r <= 11; r++) {
      const avail = (byRank.get(r) || []).filter((c) => !usedIds.has(c.id));
      if (avail.length >= 2) pairRanks.push(r);
    }
    let idx = 0;
    while (idx < pairRanks.length) {
      let end = idx;
      while (end + 1 < pairRanks.length && pairRanks[end + 1] === pairRanks[end] + 1) {
        end++;
      }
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

  /* -------------------- Candidate Generator (Hints & Smart AI) -------------------- */
  function generateAllCombos(hand) {
    const sorted = sortByPower(hand);
    const combos = [];
    const byRank = Array.from({ length: 13 }, () => []);
    for (const c of sorted) byRank[c.rank].push(c);

    // 1. Singles
    for (const c of sorted) {
      combos.push(classifyCombo([c]));
    }

    // 2. Pairs, Triples, Quads
    for (let r = 0; r < 13; r++) {
      const g = byRank[r];
      if (g.length >= 2) {
        // Khi đỡ bài, ưu tiên giữ lại chất lớn nếu đôi nhỏ hơn vẫn thắng, hoặc lấy đôi mạnh nhất của quân đó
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
          combos.push(classifyCombo(g)); // Tứ quý
        }
      }
    }

    // 3. Straights (độ dài 3..12, từ rank 0..11)
    for (let start = 0; start <= 9; start++) {
      if (byRank[start].length === 0) continue;
      const chainLowest = [byRank[start][0]];
      const chainHighest = [byRank[start][byRank[start].length - 1]];
      for (let next = start + 1; next <= 11; next++) {
        if (byRank[next].length === 0) break;
        chainLowest.push(byRank[next][0]);
        chainHighest.push(byRank[next][byRank[next].length - 1]);
        if (chainLowest.length >= 3) {
          combos.push(classifyCombo(chainLowest));
          // Thêm biến thể dùng lá cuối chất cao nhất để đè sảnh đồng số
          if (chainHighest[chainHighest.length - 1].id !== chainLowest[chainLowest.length - 1].id) {
            const mixed = chainLowest.slice(0, -1).concat(chainHighest[chainHighest.length - 1]);
            combos.push(classifyCombo(mixed));
          }
        }
      }
    }

    // 4. 3 Đôi Thông & 4 Đôi Thông
    for (let start = 0; start <= 9; start++) {
      const pairCards = [];
      for (let next = start; next <= 11; next++) {
        if (byRank[next].length < 2) break;
        // Lấy 2 lá: lá nhỏ + lá cao nhất ở cột cuối để tối ưu sức đè
        const g = byRank[next];
        pairCards.push(g[0], g[g.length - 1]);
        const numPairs = pairCards.length / 2;
        if (numPairs === 3 || numPairs === 4) {
          combos.push(classifyCombo(pairCards.slice()));
        }
      }
    }

    // Deduplicate theo tập ID lá bài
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
      if (res.ok) {
        valid.push({ combo: cb, isChop: !!res.isChop });
      }
    }
    // Sắp xếp từ bộ yếu / tiết kiệm nhất đến bộ mạnh / hàng chặt
    valid.sort((a, b) => {
      const bombA = a.combo.isBomb ? 1 : 0;
      const bombB = b.combo.isBomb ? 1 : 0;
      if (bombA !== bombB) return bombA - bombB;
      if (!tableCombo && a.combo.count !== b.combo.count) {
        return b.combo.count - a.combo.count; // Mở vòng ưu tiên ra nhiều lá
      }
      return a.combo.highPower - b.combo.highPower;
    });
    return valid;
  }

  /* -------------------- Smart Grouping Sort for Player Hand -------------------- */
  function sortHandGrouped(hand) {
    const remaining = sortByPower(hand);
    const grouped = [];
    const used = new Set();

    const byRank = Array.from({ length: 13 }, () => []);
    for (const c of remaining) byRank[c.rank].push(c);

    // 1. Tứ quý trước
    for (let r = 0; r < 13; r++) {
      if (byRank[r].length === 4) {
        for (const c of byRank[r]) {
          grouped.push(c);
          used.add(c.id);
        }
      }
    }

    // 2. Sảnh dài (>= 3 lá từ các lá lẻ hoặc dư)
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
        if (run.length >= 3 && run.length > bestRun.length) {
          bestRun = run;
        }
      }
      if (bestRun.length >= 3) {
        foundStraight = true;
        for (const c of bestRun) {
          grouped.push(c);
          used.add(c.id);
        }
      }
    }

    // 3. Sám cô & Đôi
    for (let r = 0; r < 13; r++) {
      const avail = byRank[r].filter((c) => !used.has(c.id));
      if (avail.length >= 2) {
        for (const c of avail) {
          grouped.push(c);
          used.add(c.id);
        }
      }
    }

    // 4. Rác lẻ còn lại tăng dần
    for (const c of remaining) {
      if (!used.has(c.id)) grouped.push(c);
    }

    return grouped;
  }

  /* -------------------- Smart AI Decision Engine -------------------- */
  function chooseAiMove(hand, tableCombo, passedInTrick, mustHave3Spade, opponentMinCards) {
    const valid = findValidPlays(hand, tableCombo, passedInTrick, mustHave3Spade);
    if (valid.length === 0) return null; // Pass

    // Bảo vệ Bom (Tứ quý, 3-4 đôi thông): tìm các lá nằm trong bom để không xé lẻ vô ích
    const bombCardIds = new Set();
    for (const item of valid) {
      if (item.combo.isBomb) {
        item.combo.cards.forEach((c) => bombCardIds.add(c.id));
      }
    }
    const allCombos = generateAllCombos(hand);
    for (const cb of allCombos) {
      if (cb.isBomb) cb.cards.forEach((c) => bombCardIds.add(c.id));
    }

    // Nếu mở vòng mới (tableCombo === null)
    if (!tableCombo) {
      // Nếu đánh 1 nước là hết bài luôn -> đánh ngay!
      const instantOut = valid.find((v) => v.combo.count === hand.length);
      if (instantOut) return instantOut.combo;

      // Nếu bắt buộc đánh 3♠: chọn bộ nhiều lá nhất chứa 3♠ mà không phá bom
      if (mustHave3Spade) {
        const clean3 = valid.filter(
          (v) => !v.combo.isBomb && !v.combo.cards.some((c) => bombCardIds.has(c.id))
        );
        const pool = clean3.length > 0 ? clean3 : valid;
        pool.sort((a, b) => b.combo.count - a.combo.count || a.combo.highPower - b.combo.highPower);
        return pool[0].combo;
      }

      // Lọc các bộ không phải bom và không chứa Heo trừ khi còn <= 3 lá
      const nonBomb = valid.filter(
        (v) =>
          !v.combo.isBomb &&
          v.combo.rank !== 12 &&
          !v.combo.cards.some((c) => bombCardIds.has(c.id))
      );

      if (nonBomb.length > 0) {
        // Nếu có đối thủ sắp hết bài (còn 1 lá), tránh ra lẻ nhỏ nếu có bộ đôi/sảnh/sám hoặc lẻ lớn
        if (opponentMinCards === 1) {
          const multi = nonBomb.filter((v) => v.combo.count >= 2);
          if (multi.length > 0) {
            multi.sort((a, b) => a.combo.highPower - b.combo.highPower);
            return multi[0].combo;
          }
          // Phải ra lẻ thì ra lá khá cao để chặn
          return nonBomb[nonBomb.length - 1].combo;
        }

        // Bình thường: ưu tiên ra sảnh/sám/đôi nhỏ trước để thoát nhiều bài, hoặc rác nhỏ
        nonBomb.sort((a, b) => {
          const scoreA = a.combo.highPower - a.combo.count * 7;
          const scoreB = b.combo.highPower - b.combo.count * 7;
          return scoreA - scoreB;
        });
        return nonBomb[0].combo;
      }

      return valid[0].combo;
    }

    // Đang đỡ bài trên bàn
    // 1. Nếu có bộ đánh hết sạch tay -> đánh luôn!
    const finishNow = valid.find((v) => v.combo.count === hand.length);
    if (finishNow) return finishNow.combo;

    // 2. Nếu có cơ hội CHẶT HEO / CHẶT HÀNG -> chặt ngay!
    const chopMove = valid.find((v) => v.isChop);
    if (chopMove) return chopMove.combo;

    // 3. Lọc nước đỡ không xé lẻ Bom
    const safeResponses = valid.filter(
      (v) => !v.combo.isBomb && !v.combo.cards.some((c) => bombCardIds.has(c.id))
    );
    const pool = safeResponses.length > 0 ? safeResponses : valid.filter((v) => !v.combo.isBomb);
    if (pool.length === 0) return null;

    // Cân nhắc giữ Heo (2) nếu bàn mới đang đánh bài trung bình (< J) và mình còn nhiều bài, đối thủ chưa nguy hiểm
    const chosen = pool[0].combo;
    if (
      (chosen.isPig || chosen.isPigPair) &&
      tableCombo.highCard.rank < 9 &&
      hand.length > 5 &&
      opponentMinCards > 2
    ) {
      return null; // Nhường lượt để dành Heo chốt vòng quan trọng
    }

    // Nếu đối thủ còn 1 lá và trên bàn là bài lẻ, dùng lá mạnh hơn để chặn đường về
    if (opponentMinCards === 1 && tableCombo.type === 'SINGLE' && pool.length > 1) {
      return pool[pool.length - 1].combo;
    }

    return chosen;
  }

  /* -------------------- Web Audio Synthesizer (Zero External Files) -------------------- */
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
    tap() {
      this.tone(540, 0.055, 'sine', 0.06);
    },
    playCard() {
      this.tone(320, 0.07, 'triangle', 0.1);
      this.tone(640, 0.06, 'sine', 0.05, 0.02);
    },
    pass() {
      this.tone(210, 0.09, 'sine', 0.06);
    },
    chop() {
      this.tone(260, 0.12, 'sawtooth', 0.11, 0);
      this.tone(392, 0.14, 'triangle', 0.12, 0.08);
      this.tone(587, 0.24, 'triangle', 0.14, 0.16);
    },
    win() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => this.tone(n, 0.22, 'triangle', 0.11, idx * 0.09));
    }
  };

  /* -------------------- Court Card Custom Vector Art -------------------- */
  function courtSvgMarkup(rankLabel) {
    if (rankLabel === 'K') {
      return `
        <svg class="card-court-svg" viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path d="M10 46L14 20L26 32L32 14L38 32L50 20L54 46H10Z" stroke="currentColor" stroke-width="3.5" fill="currentColor" fill-opacity="0.14" stroke-linejoin="round"/>
          <rect x="12" y="49" width="40" height="5" rx="2.5" fill="currentColor"/>
          <circle cx="32" cy="12" r="3" fill="currentColor"/>
          <circle cx="14" cy="18" r="2.5" fill="currentColor"/>
          <circle cx="50" cy="18" r="2.5" fill="currentColor"/>
        </svg>`;
    }
    if (rankLabel === 'Q') {
      return `
        <svg class="card-court-svg" viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path d="M12 46L18 22L27 34L32 16L37 34L46 22L52 46H12Z" stroke="currentColor" stroke-width="3.2" fill="currentColor" fill-opacity="0.13" stroke-linejoin="round"/>
          <path d="M14 50H50" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>
          <circle cx="32" cy="13" r="3.2" fill="currentColor"/>
          <circle cx="18" cy="19" r="2.5" fill="currentColor"/>
          <circle cx="46" cy="19" r="2.5" fill="currentColor"/>
        </svg>`;
    }
    return `
      <svg class="card-court-svg" viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path d="M32 10L48 22V38C48 47 40.5 53 32 56C23.5 53 16 47 16 38V22L32 10Z" stroke="currentColor" stroke-width="3.4" fill="currentColor" fill-opacity="0.13" stroke-linejoin="round"/>
        <path d="M32 19V46M22 31H42" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>
      </svg>`;
  }

  function renderCardElement(card, options = {}) {
    const { isSelected = false, onTable = false, onClick = null } = options;
    const el = document.createElement('div');
    const isCourt = card.rank >= 8 && card.rank <= 10; // J, Q, K
    const isPig = card.rank === 12; // 2
    const classes = [
      'playing-card',
      card.color === 'red' ? 'is-red' : 'is-black'
    ];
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

    if (onClick) {
      el.addEventListener('click', () => onClick(card));
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick(card);
        }
      });
    }
    return el;
  }

  /* -------------------- Main Game State -------------------- */
  const state = {
    // 4 seats counter-clockwise: 0 (Nam/Bottom), 1 (Đông/Right), 2 (Bắc/Top), 3 (Tây/Left)
    players: [
      { seat: 0, name: 'Bạn (Nam)', isAI: false, hand: [], score: 0, wins: 0, passedInTrick: false, finishRank: null, cardsPlayedCount: 0 },
      { seat: 1, name: 'Lan Đông', isAI: true, hand: [], score: 0, wins: 0, passedInTrick: false, finishRank: null, cardsPlayedCount: 0 },
      { seat: 2, name: 'Minh Bắc', isAI: true, hand: [], score: 0, wins: 0, passedInTrick: false, finishRank: null, cardsPlayedCount: 0 },
      { seat: 3, name: 'Tuấn Tây', isAI: true, hand: [], score: 0, wins: 0, passedInTrick: false, finishRank: null, cardsPlayedCount: 0 }
    ],
    settings: {
      finishMode: 'traditional', // 'traditional' | 'demla'
      mustPlay3SpadeFirstRound: true,
      aiDelayMs: 900,
      openAiCards: false,
      cardSize: 'large' // 'medium' | 'large' | 'xlarge'
    },
    roundNumber: 1,
    lastWinnerSeat: null,
    currentTurn: 0,
    viewingSeat: 0, // Ghế đang hiển thị ở khay bài phía dưới (xoay bàn tự động khi chơi 4 người thật!)
    curtainPendingSeat: null,
    selectedIds: new Set(),
    sortGrouped: false,
    hintIndex: 0,
    tableCombo: null,
    tableOwnerSeat: null,
    previousCombo: null,
    mustHave3SpadeNow: false,
    finishOrder: [], // Danh sách các seat đã đánh hết bài theo thứ tự
    chopChainPot: 0, // Tích lũy điểm chặt chồng trong cùng 1 dây chặt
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
    playerHand: document.getElementById('player-hand'),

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

  /* -------------------- Helper Utilities -------------------- */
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

  function formatPoints(pts) {
    if (pts > 0) return `+${pts} đ`;
    return `${pts} đ`;
  }

  function getRelativeSeats(bottomSeat) {
    // Counter-clockwise order: bottom -> right (+1) -> top (+2) -> left (+3)
    return {
      bottom: bottomSeat,
      right: (bottomSeat + 1) % 4,
      top: (bottomSeat + 2) % 4,
      left: (bottomSeat + 3) % 4
    };
  }

  /* -------------------- Dealing & Starting a Round -------------------- */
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

    const deck = shuffleDeck(createDeck());
    for (let s = 0; s < 4; s++) {
      const p = state.players[s];
      p.hand = sortByPower(deck.slice(s * 13, (s + 1) * 13));
      if (state.sortGrouped && !p.isAI) {
        p.hand = sortHandGrouped(p.hand);
      }
      p.passedInTrick = false;
      p.finishRank = null;
      p.cardsPlayedCount = 0;
    }

    // Xác định người đánh trước
    let starter = 0;
    const isFirstRound = state.lastWinnerSeat === null;
    if (isFirstRound) {
      const holder3Spade = state.players.find((p) => p.hand.some((c) => c.power === 0));
      starter = holder3Spade ? holder3Spade.seat : 0;
      state.mustHave3SpadeNow = state.settings.mustPlay3SpadeFirstRound;
    } else {
      starter = state.lastWinnerSeat;
      state.mustHave3SpadeNow = false;
    }

    state.currentTurn = starter;
    state.roundActive = true;

    // Cập nhật ghế hiển thị phía dưới
    if (isMultiHumanMode()) {
      state.viewingSeat = !state.players[starter].isAI ? starter : firstHumanSeat();
    } else {
      state.viewingSeat = firstHumanSeat();
    }

    // Kiểm tra Tới Trắng ngay sau khi chia bài (ưu tiên từ người đi trước theo chiều đánh)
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
    if (isFirstRound && state.mustHave3SpadeNow) {
      showEventBanner(`VÁN ${state.roundNumber} BẮT ĐẦU`, `${starterName} giữ 3♠ được đi trước`);
    } else {
      showEventBanner(`VÁN ${state.roundNumber} BẮT ĐẦU`, `${starterName} mở vòng đầu tiên`);
    }

    prepareTurn(true);
  }

  function handleInstantWin(winner, instant) {
    state.roundActive = false;
    SoundFX.win();
    showEventBanner(instant.title, `${winner.name} thắng Tới Trắng ngay khi chia bài!`, 3600);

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

    for (let s = 0; s < 4; s++) {
      state.players[s].score += deltas[s];
    }
    state.lastWinnerSeat = winner.seat;

    renderAll(true);
    setTimeout(() => {
      openRoundSummaryModal(
        `${winner.name} ${instant.title}`,
        deltas,
        notes
      );
      state.roundNumber += 1;
    }, 1100);
  }

  /* -------------------- Turn Flow & 4 Đôi Thông Out-of-Ring Check -------------------- */
  function canPlayerActInCurrentTrick(player) {
    if (player.finishRank !== null || player.hand.length === 0) return false;
    if (!player.passedInTrick) return true;
    // Đã bỏ lượt nhưng nếu trên bàn có mục tiêu chặt được bằng 4 Đôi Thông thì vẫn được hỏi lượt!
    if (state.tableCombo) {
      const chopPlays = findValidPlays(player.hand, state.tableCombo, true, false);
      if (chopPlays.length > 0) return true;
    }
    return false;
  }

  function countUnfinishedPlayers() {
    return state.players.filter((p) => p.finishRank === null && p.hand.length > 0).length;
  }

  function resetTrickToSeat(leadSeat, reasonText) {
    // Chốt tiền chặt nếu dây chặt vừa kết thúc trọn vòng
    settleActiveChopPot();
    state.tableCombo = null;
    state.tableOwnerSeat = null;
    state.previousCombo = null;
    for (const p of state.players) {
      p.passedInTrick = false;
    }
    state.currentTurn = leadSeat;
    if (reasonText) {
      showEventBanner('VÒNG MỚI', reasonText, 1400);
    }
  }

  function settleActiveChopPot() {
    if (state.chopChainPot > 0 && state.tableOwnerSeat !== null && state.chopChainVictim !== null) {
      const winner = state.players[state.tableOwnerSeat];
      const victim = state.players[state.chopChainVictim];
      const pts = state.chopChainPot;
      winner.score += pts;
      victim.score -= pts;
      state.chopLogs.push(
        `${winner.name} ăn trọn ${pts}đ tiền chặt từ ${victim.name}.`
      );
    }
    state.chopChainPot = 0;
    state.chopChainVictim = null;
  }

  function advanceTurnAfterAction(justFinishedSeat) {
    // Kiểm tra kết thúc ván
    const unfinished = state.players.filter((p) => p.finishRank === null);
    if (
      (state.settings.finishMode === 'demla' && state.finishOrder.length >= 1) ||
      unfinished.length <= 1
    ) {
      settleActiveChopPot();
      finishRound();
      return;
    }

    // Tìm người kế tiếp theo chiều ngược kim đồng hồ (0 -> 1 -> 2 -> 3)
    for (let step = 1; step <= 4; step++) {
      const candidateSeat = (state.currentTurn + step) % 4;

      // Nếu quay trọn vòng về đúng người đang làm chủ bài trên bàn
      if (candidateSeat === state.tableOwnerSeat) {
        const owner = state.players[candidateSeat];
        if (owner.finishRank === null) {
          // Chủ bài còn trên bàn -> thắng vòng, mở vòng mới
          resetTrickToSeat(candidateSeat, `${owner.name} thắng vòng, được ra bài tự do`);
          prepareTurn(false);
          return;
        } else {
          // Chủ bài vừa về Nhất/Nhì/Ba và cả bàn đều bỏ lượt -> Hưởng sái (xả phong) cho người kế tiếp còn bài!
          for (let h = 1; h <= 3; h++) {
            const nextAlive = (candidateSeat + h) % 4;
            if (state.players[nextAlive].finishRank === null) {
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

      const candPlayer = state.players[candidateSeat];
      if (canPlayerActInCurrentTrick(candPlayer)) {
        state.currentTurn = candidateSeat;
        prepareTurn(false);
        return;
      }
    }

    // Dự phòng nếu tất cả đều đã pass (ví dụ người chủ bài vừa hết bài)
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

    // Lượt của Người chơi
    const needPrivacyCurtain =
      isMultiHumanMode() &&
      (state.viewingSeat !== activePlayer.seat || isRoundStart);

    state.viewingSeat = activePlayer.seat;

    if (needPrivacyCurtain) {
      state.curtainPendingSeat = activePlayer.seat;
      el.curtainPlayerTitle.textContent = `Đến lượt của ${activePlayer.name}`;
      el.curtainTableSummary.textContent = state.tableCombo
        ? `Bài trên bàn: ${state.tableCombo.label} (do ${state.players[state.tableOwnerSeat].name} đánh)`
        : 'Bàn trống — Bạn được quyền mở vòng mới tự do!';
      el.privacyCurtain.hidden = false;
      renderAll(false);
    } else {
      state.curtainPendingSeat = null;
      el.privacyCurtain.hidden = true;
      renderAll(false);
    }
  }

  /* -------------------- Executing Plays & Passes -------------------- */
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

    // Nếu người này dùng 4 đôi thông chặt không cần vòng thì đưa họ trở lại vòng
    player.passedInTrick = false;

    // Xử lý tiền chặt Heo / chặt Hàng (hỗ trợ chặt chồng!)
    if (check.isChop && check.chopTarget && state.tableOwnerSeat !== null) {
      const targetPts = scoreComboValue(check.chopTarget);
      state.chopChainPot += targetPts;
      state.chopChainVictim = state.tableOwnerSeat;
      const victimName = state.players[state.tableOwnerSeat].name;
      SoundFX.chop();
      showEventBanner(
        `CHẶT! ${combo.label}`,
        `${player.name} chặt ${check.chopTarget.label} của ${victimName} (+${state.chopChainPot}đ)`,
        2500
      );
    } else {
      // Nếu vòng trước có dây chặt mà không ai chặt đè tiếp (đã chuyển vòng) thì đã settle ở resetTrick
      SoundFX.playCard();
    }

    // Rút lá bài khỏi tay người chơi
    const removeSet = new Set(combo.cards.map((c) => c.id));
    player.hand = player.hand.filter((c) => !removeSet.has(c.id));
    player.cardsPlayedCount += combo.cards.length;

    state.previousCombo = state.tableCombo;
    state.tableCombo = combo;
    state.tableOwnerSeat = player.seat;
    state.mustHave3SpadeNow = false;
    state.selectedIds.clear();

    // Kiểm tra người chơi vừa hết bài
    let finishedNow = null;
    if (player.hand.length === 0) {
      state.finishOrder.push(player.seat);
      player.finishRank = state.finishOrder.length;
      finishedNow = player.seat;
      if (player.finishRank === 1) {
        player.wins += 1;
        SoundFX.win();
        showEventBanner('VỀ NHẤT!', `${player.name} đã đánh hết 13 lá đầu tiên!`, 2400);
      } else {
        showEventBanner(
          `VỀ ${RANK_TITLES[player.finishRank - 1]}!`,
          `${player.name} đã hết bài`,
          1700
        );
      }
    }

    advanceTurnAfterAction(finishedNow);
    return true;
  }

  function executePass(player) {
    if (!state.roundActive || player.seat !== state.currentTurn) return;
    if (!state.tableCombo) {
      showToast('Đang mở vòng mới, bạn không thể Bỏ lượt!');
      return;
    }
    player.passedInTrick = true;
    state.selectedIds.clear();
    SoundFX.pass();
    advanceTurnAfterAction(null);
  }

  function executeAiTurn(aiPlayer) {
    if (!state.roundActive || aiPlayer.seat !== state.currentTurn) return;
    const oppCounts = state.players
      .filter((p) => p.seat !== aiPlayer.seat && p.finishRank === null)
      .map((p) => p.hand.length);
    const minOpp = oppCounts.length > 0 ? Math.min(...oppCounts) : 13;

    const chosenCombo = chooseAiMove(
      aiPlayer.hand,
      state.tableCombo,
      aiPlayer.passedInTrick,
      state.mustHave3SpadeNow,
      minOpp
    );

    if (chosenCombo) {
      executePlayCards(aiPlayer, chosenCombo.cards);
    } else {
      executePass(aiPlayer);
    }
  }

  /* -------------------- End of Round Scoring & Summary -------------------- */
  function finishRound() {
    state.roundActive = false;
    clearTimeout(state.aiTimer);

    const deltas = [0, 0, 0, 0];
    const notes = [[], [], [], []];

    const firstSeat = state.finishOrder[0];
    state.lastWinnerSeat = firstSeat;

    if (state.settings.finishMode === 'demla') {
      // Chế độ Nhất Ăn Tất (Đếm lá + Cóng + Thối Heo/Hàng)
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
          isCong
            ? `Bị Cóng 13 lá (-${leafPts}đ)`
            : `Còn ${loser.hand.length} lá (-${leafPts}đ)`
        );

        const dead = analyzeDeadCards(loser.hand);
        if (dead.penalty > 0) {
          deltas[loser.seat] -= dead.penalty;
          deltas[firstSeat] += dead.penalty;
          notes[loser.seat].push(...dead.items);
        }
      }
    } else {
      // Chế độ Truyền thống: Nhất (+20), Nhì (+10), Ba (-10), Bét (-20) + Cóng & Thối bài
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
        notes[p.seat].push(
          `Về ${RANK_TITLES[p.finishRank - 1]} (${b > 0 ? '+' + b : b}đ)`
        );

        // Xét Cóng (chưa đánh lá nào) hoặc Về Bét thối Heo / Hàng
        const isCong = p.cardsPlayedCount === 0 && p.hand.length === 13;
        if (isCong) {
          deltas[p.seat] -= 20;
          deltas[firstSeat] += 20;
          notes[p.seat].push('Phạt Cóng nguyên 13 lá (-20đ)');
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

    for (let s = 0; s < 4; s++) {
      state.players[s].score += deltas[s];
    }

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
      openRoundSummaryModal(
        `Ván ${state.roundNumber} kết thúc — ${winnerName} Về Nhất!`,
        deltas,
        notes
      );
      state.roundNumber += 1;
    }, 850);
  }

  function openRoundSummaryModal(headline, deltas, notes) {
    document.getElementById('round-headline').textContent = headline;
    const tbody = document.getElementById('round-results-tbody');
    tbody.innerHTML = '';

    const ordered = state.players.slice().sort((a, b) => (a.finishRank || 4) - (b.finishRank || 4));
    for (const p of ordered) {
      const tr = document.createElement('tr');
      const remCards =
        p.hand.length > 0
          ? ` [Còn: ${p.hand.map(cardText).join(' ')}]`
          : ' [Hết bài]';
      const delta = deltas[p.seat];
      const deltaClass = delta >= 0 ? 'delta-pos' : 'delta-neg';
      tr.innerHTML = `
        <td><strong>${RANK_TITLES[(p.finishRank || 4) - 1]}</strong></td>
        <td><strong>${escapeHtml(p.name)}</strong></td>
        <td>${escapeHtml(notes[p.seat].join(' • ') + remCards)}</td>
        <td class="${deltaClass}">${delta >= 0 ? '+' + delta : delta} đ</td>
        <td><strong>${p.score >= 0 ? '+' + p.score : p.score} đ</strong></td>
      `;
      tbody.appendChild(tr);
    }

    const chopBox = document.getElementById('chop-log-box');
    const chopList = document.getElementById('chop-log-list');
    if (state.chopLogs.length > 0) {
      chopList.innerHTML = state.chopLogs
        .map((item) => `<li>${escapeHtml(item)}</li>`)
        .join('');
      chopBox.hidden = false;
    } else {
      chopBox.hidden = true;
    }

    el.roundModal.hidden = false;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* -------------------- Rendering UI & Table -------------------- */
  function renderSeatInfo(positionKey, seatIdx, revealOpponentCards) {
    const p = state.players[seatIdx];
    const isTurn = state.roundActive && state.currentTurn === seatIdx;

    const cardContainer =
      positionKey === 'bottom'
        ? document.getElementById('active-identity-card')
        : document.getElementById(`seat-card-${positionKey}`);

    cardContainer.classList.toggle('is-active-turn', isTurn);
    cardContainer.classList.toggle('is-passed', p.passedInTrick && p.finishRank === null);

    document.getElementById(`seat-avatar-${positionKey}`).textContent =
      p.name.trim().charAt(0).toUpperCase() || String(seatIdx + 1);
    document.getElementById(`seat-name-${positionKey}`).textContent = p.name;

    const roleEl = document.getElementById(`seat-role-${positionKey}`);
    roleEl.textContent = p.isAI ? 'Máy AI' : 'Người';
    roleEl.classList.toggle('seat-role-human', !p.isAI);

    const scoreEl = document.getElementById(`seat-score-${positionKey}`);
    scoreEl.textContent = formatPoints(p.score);
    scoreEl.classList.toggle('is-positive', p.score > 0);
    scoreEl.classList.toggle('is-negative', p.score < 0);

    const countEl = document.getElementById(`seat-count-${positionKey}`);
    countEl.textContent = `${p.hand.length} lá`;
    countEl.classList.toggle('is-danger', p.hand.length > 0 && p.hand.length <= 2);

    const pillEl = document.getElementById(`seat-status-${positionKey}`);
    pillEl.className = 'seat-status-pill';
    if (p.finishRank !== null) {
      pillEl.textContent = RANK_TITLES[p.finishRank - 1];
      pillEl.classList.add(`status-rank-${p.finishRank}`);
      pillEl.hidden = false;
    } else if (p.passedInTrick) {
      pillEl.textContent = 'Bỏ lượt';
      pillEl.hidden = false;
    } else {
      pillEl.hidden = true;
    }

    if (positionKey !== 'bottom') {
      const oppHandEl = document.getElementById(`opponent-hand-${positionKey}`);
      oppHandEl.innerHTML = '';
      const showOpen =
        revealOpponentCards ||
        (!isMultiHumanMode() && state.settings.openAiCards && p.isAI);

      if (showOpen) {
        for (const c of p.hand) {
          const mini = document.createElement('div');
          mini.className = `mini-open-card ${c.color === 'red' ? 'is-red' : 'is-black'}`;
          mini.innerHTML = `<span>${c.rankLabel}</span><span class="mini-open-center">${c.suitSymbol}</span>`;
          oppHandEl.appendChild(mini);
        }
      } else {
        for (let i = 0; i < p.hand.length; i++) {
          const back = document.createElement('div');
          back.className = 'mini-back-card';
          oppHandEl.appendChild(back);
        }
      }
    }
  }

  function renderCenterArena() {
    const activePlayer = state.players[state.currentTurn];
    if (state.roundActive) {
      el.turnBannerText.textContent = `Đang tới lượt: ${activePlayer.name}`;
    } else {
      el.turnBannerText.textContent = 'Ván đấu đã kết thúc';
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
      for (const c of state.tableCombo.cards) {
        el.activeCombo.appendChild(renderCardElement(c, { onTable: true }));
      }
      const ownerName =
        state.tableOwnerSeat !== null ? state.players[state.tableOwnerSeat].name : '';
      el.comboCaptionText.textContent = `${state.tableCombo.label} — do ${ownerName} đánh`;
    } else {
      el.emptyWatermark.hidden = false;
      el.watermarkCaption.textContent = state.mustHave3SpadeNow
        ? 'Nước mở đầu ván 1 (kèm lá 3♠)'
        : 'Vòng mới — Tự do ra bài';
      el.comboCaptionText.textContent = state.roundActive
        ? `${activePlayer.name} được quyền ra bộ bài bất kỳ`
        : 'Nhấn "Chia Ván Tiếp Theo" ở bảng tổng kết để chơi tiếp';
    }
  }

  function renderActiveHandAndControls() {
    const viewer = state.players[state.viewingSeat];
    const hideForCurtain = state.curtainPendingSeat !== null;
    el.playerHand.innerHTML = '';

    if (!hideForCurtain) {
      for (const card of viewer.hand) {
        const isSel = state.selectedIds.has(card.id);
        const cardNode = renderCardElement(card, {
          isSelected: isSel,
          onTable: false,
          onClick: toggleSelectCard
        });
        el.playerHand.appendChild(cardNode);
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

    el.selectionFeedback.className = 'selection-feedback';
    if (!state.roundActive) {
      el.selectionFeedbackText.textContent = 'Ván bài đã khép lại — Mở bảng tổng kết để chia ván mới';
      el.btnPlay.disabled = true;
      el.btnPlay.textContent = 'Đánh Bài';
      return;
    }

    if (!isViewerTurn) {
      const turnOwner = state.players[state.currentTurn];
      el.selectionFeedbackText.textContent = turnOwner.isAI
        ? `Đang chờ ${turnOwner.name} suy nghĩ ra bài...`
        : `Đang đến lượt của ${turnOwner.name}`;
      el.btnPlay.disabled = true;
      el.btnPlay.textContent = 'Đánh Bài';
      return;
    }

    if (viewer.passedInTrick) {
      el.selectionFeedbackText.textContent =
        'Bạn có 4 Đôi Thông! Có thể chặt không cần vòng hoặc bấm Bỏ Lượt.';
    }

    if (selectedCards.length === 0) {
      if (!viewer.passedInTrick) {
        el.selectionFeedbackText.textContent = state.mustHave3SpadeNow
          ? 'Hãy chọn bộ bài mở đầu có chứa lá 3♠ (hoặc bấm Gợi Ý)'
          : 'Chạm vào lá bài để chọn bộ muốn đánh (hoặc bấm Gợi Ý)';
      }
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
        ? `Sẵn sàng CHẶT bằng ${combo.label}!`
        : `Hợp lệ: ${combo.label}`;
      el.btnPlay.disabled = false;
      el.btnPlay.textContent = check.isChop ? `CHẶT (${combo.count} lá)` : `Đánh (${combo.count} lá)`;
    } else {
      el.selectionFeedback.classList.add('is-invalid');
      el.selectionFeedbackText.textContent = check.reason;
      el.btnPlay.disabled = true;
      el.btnPlay.textContent = 'Đánh Bài';
    }
  }

  function renderHeaderBadges() {
    const humans = countHumanPlayers();
    const ais = 4 - humans;
    if (humans === 1) {
      el.badgeMode.textContent = '1 Người + 3 Máy';
    } else if (humans === 4) {
      el.badgeMode.textContent = '4 Người Chung Máy';
    } else {
      el.badgeMode.textContent = `${humans} Người + ${ais} Máy`;
    }

    el.badgeRound.textContent = `Ván ${state.roundNumber}`;
    el.badgeRuleMode.textContent =
      state.settings.finishMode === 'demla' ? 'Nhất Ăn Tất (Đếm lá)' : 'Nhất - Nhì - Ba - Bét';

    el.btnOpenCards.hidden = isMultiHumanMode();
    el.labelOpenCards.textContent = state.settings.openAiCards ? 'Bài máy: Mở' : 'Bài máy: Úp';
  }

  function renderAll(revealAllHands = false) {
    renderHeaderBadges();
    const rel = getRelativeSeats(state.viewingSeat);
    renderSeatInfo('bottom', rel.bottom, revealAllHands);
    renderSeatInfo('right', rel.right, revealAllHands);
    renderSeatInfo('top', rel.top, revealAllHands);
    renderSeatInfo('left', rel.left, revealAllHands);
    renderCenterArena();
    renderActiveHandAndControls();
  }

  /* -------------------- Interactive Handlers -------------------- */
  function toggleSelectCard(card) {
    if (state.curtainPendingSeat !== null) return;
    SoundFX.tap();
    if (state.selectedIds.has(card.id)) {
      state.selectedIds.delete(card.id);
    } else {
      state.selectedIds.add(card.id);
    }
    renderActiveHandAndControls();
  }

  el.btnPlay.addEventListener('click', () => {
    const viewer = state.players[state.viewingSeat];
    const selected = viewer.hand.filter((c) => state.selectedIds.has(c.id));
    executePlayCards(viewer, selected);
  });

  el.btnPass.addEventListener('click', () => {
    const viewer = state.players[state.viewingSeat];
    executePass(viewer);
  });

  el.btnClear.addEventListener('click', () => {
    SoundFX.tap();
    state.selectedIds.clear();
    renderActiveHandAndControls();
  });

  el.btnSort.addEventListener('click', () => {
    SoundFX.tap();
    const viewer = state.players[state.viewingSeat];
    state.sortGrouped = !state.sortGrouped;
    viewer.hand = state.sortGrouped
      ? sortHandGrouped(viewer.hand)
      : sortByPower(viewer.hand);
    showToast(state.sortGrouped ? 'Đã xếp gom theo Bộ / Sảnh' : 'Đã xếp tăng dần từ 3 → 2');
    renderActiveHandAndControls();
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
      showToast('Không có bộ bài nào đè được — Bạn hãy bấm Bỏ Lượt.');
      renderActiveHandAndControls();
      return;
    }
    SoundFX.tap();
    const pick = valid[state.hintIndex % valid.length];
    state.hintIndex = (state.hintIndex + 1) % valid.length;
    state.selectedIds = new Set(pick.combo.cards.map((c) => c.id));
    renderActiveHandAndControls();
  });

  el.btnRevealHand.addEventListener('click', () => {
    SoundFX.tap();
    state.curtainPendingSeat = null;
    el.privacyCurtain.hidden = true;
    renderAll(false);
  });

  /* Toolbar Controls */
  el.btnCardSize.addEventListener('click', () => {
    const order = ['medium', 'large', 'xlarge'];
    const labels = { medium: 'Vừa', large: 'To Rõ', xlarge: 'Cực Đại' };
    const next = order[(order.indexOf(state.settings.cardSize) + 1) % order.length];
    state.settings.cardSize = next;
    document.body.dataset.cardSize = next;
    el.labelCardSize.textContent = labels[next];
    SoundFX.tap();
    showToast(`Đã chuyển cỡ lá bài: ${labels[next]}`);
  });

  el.btnOpenCards.addEventListener('click', () => {
    if (isMultiHumanMode()) return;
    state.settings.openAiCards = !state.settings.openAiCards;
    SoundFX.tap();
    renderAll(false);
  });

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
          title: 'Tiến Lên Miền Nam 52 Lá — 4 Người Offline',
          text: 'Vào chơi bài Tiến Lên Miền Nam 52 lá (lá bài to rõ, đầy đủ luật):',
          url
        });
        return;
      } catch (_err) {
        // Fallback sang copy clipboard nếu người dùng đóng hộp thoại share
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      showToast('Đã sao chép đường link! Bạn có thể dán gửi cho mọi người.');
    } catch (_e) {
      showToast(`Link bàn chơi: ${url}`);
    }
  });

  /* Setup Modal Logic */
  function applyPresetToForm(preset) {
    document.querySelectorAll('.preset-card').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.preset === preset);
    });
    if (preset === 'solo') {
      const defaults = [
        ['Bạn (Nam)', 'human'],
        ['Lan Đông', 'ai'],
        ['Minh Bắc', 'ai'],
        ['Tuấn Tây', 'ai']
      ];
      defaults.forEach(([name, type], idx) => {
        document.getElementById(`input-name-${idx}`).value = name;
        document.getElementById(`select-type-${idx}`).value = type;
      });
    } else if (preset === 'passplay') {
      const defaults = [
        ['Người chơi 1', 'human'],
        ['Người chơi 2', 'human'],
        ['Người chơi 3', 'human'],
        ['Người chơi 4', 'human']
      ];
      defaults.forEach(([name, type], idx) => {
        document.getElementById(`input-name-${idx}`).value = name;
        document.getElementById(`select-type-${idx}`).value = type;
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
    document.getElementById('select-first-3spade').value = state.settings.mustPlay3SpadeFirstRound ? 'yes' : 'no';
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
      // Đảm bảo ít nhất 1 người chơi thật để tránh 4 máy tự đánh vô tận
      types[0] = 'human';
      document.getElementById('select-type-0').value = 'human';
    }

    for (let i = 0; i < 4; i++) {
      const rawName = document.getElementById(`input-name-${i}`).value.trim();
      state.players[i].name = rawName || `Ghế ${i + 1}`;
      state.players[i].isAI = types[i] === 'ai';
      state.players[i].score = 0;
      state.players[i].wins = 0;
    }

    state.settings.finishMode = document.getElementById('select-finish-mode').value;
    state.settings.mustPlay3SpadeFirstRound =
      document.getElementById('select-first-3spade').value === 'yes';
    state.settings.aiDelayMs = Number(document.getElementById('select-ai-speed').value) || 900;
    if (isMultiHumanMode()) {
      state.settings.openAiCards = false;
    }

    state.roundNumber = 1;
    state.lastWinnerSeat = null;
    state.roundHistory = [];
    el.setupModal.hidden = true;
    SoundFX.tap();
    startRound();
  });

  /* Round Summary Modal Buttons */
  document.getElementById('btn-close-round').addEventListener('click', () => {
    el.roundModal.hidden = true;
  });
  document.getElementById('btn-inspect-table').addEventListener('click', () => {
    el.roundModal.hidden = true;
    showToast('Bấm vào "Bảng điểm" hoặc "Cài đặt bàn" nếu muốn xem lại, hoặc bấm nút Ván mới.');
    // Khi đóng bảng tổng kết, đổi nút Đánh Bài thành "Chia Ván Mới" tiện lợi
    el.btnPlay.disabled = false;
    el.btnPlay.textContent = 'Chia Ván Mới';
    el.btnPlay.onclick = () => {
      if (!state.roundActive) {
        el.btnPlay.onclick = null;
        startRound();
      }
    };
  });
  document.getElementById('btn-next-round').addEventListener('click', () => {
    el.btnPlay.onclick = null;
    SoundFX.tap();
    startRound();
  });

  /* Scoreboard Modal */
  function openScoreboard() {
    const tbody = document.getElementById('scoreboard-tbody');
    tbody.innerHTML = '';
    const ranked = state.players.slice().sort((a, b) => b.score - a.score);
    ranked.forEach((p, idx) => {
      const tr = document.createElement('tr');
      const cls = p.score >= 0 ? 'delta-pos' : 'delta-neg';
      tr.innerHTML = `
        <td>#${idx + 1}</td>
        <td><strong>${escapeHtml(p.name)}</strong> (${p.isAI ? 'Máy' : 'Người'})</td>
        <td>${p.wins} ván</td>
        <td class="${cls}">${formatPoints(p.score)}</td>
      `;
      tbody.appendChild(tr);
    });

    const histEl = document.getElementById('history-list');
    if (state.roundHistory.length === 0) {
      histEl.innerHTML = '<li>Chưa có ván nào kết thúc.</li>';
    } else {
      histEl.innerHTML = state.roundHistory
        .map((h) => `<li><strong>Ván ${h.round}:</strong> ${escapeHtml(h.summary)}</li>`)
        .join('');
    }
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
    showToast('Đã đặt lại toàn bộ điểm số về 0.');
  });

  /* Rules Modal */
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

  /* Export pure rules helpers for automated verification in Node if needed */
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

  /* Register Offline Service Worker & Boot Game */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  startRound();
})();
