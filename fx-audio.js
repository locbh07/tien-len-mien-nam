/* ==========================================================================
   Tiến Lên Miền Nam — Studio Procedural Web Audio & 60fps Canvas Visual FX
   ========================================================================== */

(function () {
  'use strict';

  /* -------------------- 1. Multi-Layered Procedural Sound Engine -------------------- */
  const SoundFX = {
    enabled: true,
    ctx: null,
    master: null,
    noiseBuf: null,
    unlocked: false,

    init() {
      if (this.ctx) return this.ctx;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      // Master compressor + gain so sounds are loud & clear on phone speakers without clipping
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-16, this.ctx.currentTime);
      comp.knee.setValueAtTime(18, this.ctx.currentTime);
      comp.ratio.setValueAtTime(6, this.ctx.currentTime);
      comp.attack.setValueAtTime(0.003, this.ctx.currentTime);
      comp.release.setValueAtTime(0.15, this.ctx.currentTime);

      this.master = this.ctx.createGain();
      this.master.gain.setValueAtTime(0.92, this.ctx.currentTime);
      this.master.connect(comp);
      comp.connect(this.ctx.destination);

      // Pre-generate 1.2s white noise buffer for realistic card riffle, snap & slash whoosh
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 1.2);
      this.noiseBuf = this.ctx.createBuffer(1, length, sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return this.ctx;
    },

    ensure() {
      if (!this.enabled) return null;
      const ctx = this.init();
      if (!ctx) return null;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return ctx;
    },

    unlock() {
      if (this.unlocked) return;
      const ctx = this.init();
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      // Play silent 1-sample buffer to unlock iOS Safari WebAudio
      try {
        const b = ctx.createBuffer(1, 1, 22050);
        const s = ctx.createBufferSource();
        s.buffer = b;
        s.connect(ctx.destination);
        s.start(0);
        this.unlocked = true;
      } catch (_e) {}
    },

    vibrate(pattern) {
      if (this.enabled && this.unlocked && typeof navigator !== 'undefined' && navigator.vibrate) {
        try { navigator.vibrate(pattern); } catch (_e) {}
      }
    },

    osc(freq, endFreq, duration, type, gainVal, delay = 0) {
      const ctx = this.ensure();
      if (!ctx) return;
      const t0 = ctx.currentTime + delay;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type || 'triangle';
      o.frequency.setValueAtTime(freq, t0);
      if (endFreq && endFreq !== freq) {
        o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + duration);
      }
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(gainVal, t0 + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0008, t0 + duration);
      o.connect(g);
      g.connect(this.master);
      o.start(t0);
      o.stop(t0 + duration + 0.02);
    },

    noiseBurst(duration, filterType, freqStart, freqEnd, qVal, gainVal, delay = 0) {
      const ctx = this.ensure();
      if (!ctx || !this.noiseBuf) return;
      const t0 = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;

      const filter = ctx.createBiquadFilter();
      filter.type = filterType || 'bandpass';
      filter.frequency.setValueAtTime(freqStart, t0);
      if (freqEnd && freqEnd !== freqStart) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t0 + duration);
      }
      filter.Q.setValueAtTime(qVal || 1.5, t0);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(gainVal, t0 + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0008, t0 + duration);

      src.connect(filter);
      filter.connect(g);
      g.connect(this.master);
      src.start(t0, Math.random() * 0.4, duration + 0.02);
    },

    // Crisp card paper flick when selecting/deselecting
    select(isUp = true, step = 0) {
      const semitone = Math.pow(1.05946, Math.min(12, step));
      if (isUp) {
        this.noiseBurst(0.045, 'bandpass', 2200 * semitone, 3600 * semitone, 2.2, 0.24);
        this.osc(520 * semitone, 780 * semitone, 0.055, 'triangle', 0.16);
      } else {
        this.noiseBurst(0.04, 'bandpass', 1500, 900, 1.8, 0.18);
        this.osc(380, 260, 0.05, 'sine', 0.14);
      }
    },

    tap() {
      this.osc(620, 720, 0.045, 'sine', 0.14);
    },

    // Rapid riffle & card dealing cascade
    deal() {
      for (let i = 0; i < 9; i++) {
        const d = i * 0.048;
        const pitch = 1800 + i * 110;
        this.noiseBurst(0.042, 'bandpass', pitch, pitch * 1.35, 2.6, 0.22, d);
        this.osc(260 + i * 18, 180, 0.038, 'triangle', 0.09, d);
      }
    },

    // Realistic card slam onto casino felt
    playCard(cardCount = 1, isPig = false) {
      if (isPig) {
        this.playPig(cardCount);
        return;
      }
      // Felt low thump + crisp card edge snap
      this.osc(155, 52, 0.11, 'sine', 0.38);
      this.noiseBurst(0.065, 'bandpass', 2400, 1100, 1.4, 0.34);
      this.osc(440, 660, 0.07, 'triangle', 0.16, 0.015);
      if (cardCount >= 2) {
        this.noiseBurst(0.055, 'bandpass', 2900, 1500, 1.6, 0.28, 0.045);
        this.osc(554, 830, 0.08, 'triangle', 0.15, 0.045);
      }
      this.vibrate(18);
    },

    // Dramatic Heo (2) power slam
    playPig(count = 1) {
      this.osc(130, 42, 0.22, 'sine', 0.52);
      this.noiseBurst(0.11, 'bandpass', 2800, 800, 1.2, 0.42);
      // Bold brass fifth chord
      this.osc(261.63, 261.63, 0.24, 'sawtooth', 0.14, 0.02);
      this.osc(392.0, 392.0, 0.26, 'triangle', 0.2, 0.02);
      this.osc(523.25, 523.25, 0.28, 'triangle', 0.22, 0.04);
      if (count >= 2) {
        this.osc(659.25, 659.25, 0.3, 'triangle', 0.22, 0.08);
      }
      this.vibrate([30, 25, 40]);
    },

    // Epic CHẶT HEO / CHẶT HÀNG explosion + sword slash + fanfare
    chop() {
      // Sword slash whoosh
      this.noiseBurst(0.22, 'bandpass', 3800, 320, 1.1, 0.55, 0);
      // Sub-bass explosion impact
      this.osc(115, 34, 0.36, 'sine', 0.62, 0.03);
      this.noiseBurst(0.28, 'lowpass', 950, 140, 0.9, 0.45, 0.04);
      // Triumphant brass chord progression
      const chord = [
        [293.66, 0.05, 0.22],
        [440.0, 0.11, 0.24],
        [587.33, 0.17, 0.3],
        [880.0, 0.23, 0.38]
      ];
      chord.forEach(([freq, delay, dur]) => {
        this.osc(freq, freq, dur, 'sawtooth', 0.13, delay);
        this.osc(freq, freq, dur + 0.05, 'triangle', 0.22, delay);
      });
      this.vibrate([55, 35, 85]);
    },

    // Double wooden table knock for Pass ("Bỏ lượt")
    pass() {
      this.osc(210, 95, 0.065, 'sine', 0.28, 0);
      this.noiseBurst(0.03, 'lowpass', 900, 400, 1.5, 0.16, 0);
      this.osc(185, 85, 0.065, 'sine', 0.22, 0.075);
    },

    // Crystal chime when it becomes YOUR turn in an Online Room
    yourTurn() {
      this.osc(659.25, 659.25, 0.15, 'sine', 0.22, 0);
      this.osc(880.0, 880.0, 0.24, 'triangle', 0.24, 0.09);
      this.vibrate(28);
    },

    // Urgent warning when an opponent has 1 card left
    lowCardAlert() {
      this.osc(880, 920, 0.1, 'triangle', 0.22, 0);
      this.osc(1174.66, 1200, 0.14, 'triangle', 0.24, 0.12);
    },

    // Friend joined online room chime
    playerJoin() {
      [523.25, 659.25, 783.99].forEach((f, i) => {
        this.osc(f, f, 0.16, 'triangle', 0.2, i * 0.07);
      });
    },

    // Emote bubble pop
    emote() {
      this.osc(360, 760, 0.11, 'sine', 0.24);
    },

    // Last 5 seconds countdown tick-tock
    tick(urgent = false) {
      if (urgent) {
        this.osc(980, 740, 0.065, 'triangle', 0.22);
        this.vibrate(20);
      } else {
        this.osc(720, 560, 0.045, 'sine', 0.15);
      }
    },

    // Turn timeout buzzer
    timeout() {
      this.osc(310, 190, 0.18, 'sawtooth', 0.16, 0);
      this.osc(240, 150, 0.22, 'triangle', 0.2, 0.1);
      this.vibrate([35, 25, 35]);
    },

    // Victory fanfare
    win() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5];
      const times = [0, 0.09, 0.18, 0.28, 0.42, 0.52];
      const durs = [0.16, 0.16, 0.18, 0.22, 0.14, 0.46];
      notes.forEach((n, idx) => {
        this.osc(n, n, durs[idx], 'triangle', 0.25, times[idx]);
        this.osc(n * 0.5, n * 0.5, durs[idx], 'sine', 0.15, times[idx]);
      });
      this.noiseBurst(0.35, 'highpass', 3200, 5200, 1.0, 0.14, 0.28);
      this.vibrate([40, 30, 40, 30, 90]);
    }
  };

  // Auto-unlock Web Audio on the very first touch/click anywhere in the document
  ['pointerdown', 'touchstart', 'keydown'].forEach((evt) => {
    window.addEventListener(evt, () => SoundFX.unlock(), { once: true, passive: true });
  });

  /* -------------------- 2. 60fps Canvas Particle & Shockwave FX Engine -------------------- */
  const VisualFX = {
    canvas: null,
    ctx: null,
    particles: [],
    rings: [],
    slashes: [],
    rafId: null,
    dpr: 1,

    init() {
      this.canvas = document.getElementById('fx-canvas');
      if (!this.canvas) return;
      this.ctx = this.canvas.getContext('2d');
      this.resize();
      window.addEventListener('resize', () => this.resize());
    },

    resize() {
      if (!this.canvas) return;
      this.dpr = Math.min(2, window.devicePixelRatio || 1);
      this.canvas.width = Math.floor(window.innerWidth * this.dpr);
      this.canvas.height = Math.floor(window.innerHeight * this.dpr);
    },

    getBoardCenter() {
      const zone = document.getElementById('board-cards-stage') || document.getElementById('play-drop-zone');
      if (zone) {
        const r = zone.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      }
      return { x: window.innerWidth / 2, y: window.innerHeight * 0.42 };
    },

    startLoop() {
      if (this.rafId) return;
      const tick = () => {
        this.renderFrame();
        if (this.particles.length > 0 || this.rings.length > 0 || this.slashes.length > 0) {
          this.rafId = requestAnimationFrame(tick);
        } else {
          this.rafId = null;
          if (this.ctx && this.canvas) {
            this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
          }
        }
      };
      this.rafId = requestAnimationFrame(tick);
    },

    // Subtle emerald/gold ripple when playing normal combos
    playImpact(isPig = false) {
      this.init();
      const c = this.getBoardCenter();
      this.rings.push({
        x: c.x,
        y: c.y,
        r: 18,
        maxR: isPig ? 165 : 110,
        color: isPig ? '#ff3b5c' : '#fbbf24',
        alpha: isPig ? 0.85 : 0.55,
        lineWidth: isPig ? 4.5 : 2.5
      });

      const count = isPig ? 30 : 12;
      const palette = isPig
        ? ['#fbbf24', '#ff4d6d', '#fef08a', '#f97316']
        : ['#fde047', '#34d399', '#ffffff'];

      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
        const speed = (isPig ? 3.2 : 2.0) + Math.random() * (isPig ? 4.5 : 2.4);
        this.particles.push({
          x: c.x,
          y: c.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (isPig ? 1.2 : 0.4),
          gravity: 0.08,
          size: (isPig ? 4 : 2.8) + Math.random() * 3,
          color: palette[i % palette.length],
          alpha: 1,
          decay: 0.024 + Math.random() * 0.015,
          shape: 'circle',
          rot: 0,
          vRot: 0
        });
      }

      if (isPig) this.shakeTable(240);
      this.startLoop();
    },

    // Dramatic CHẶT HEO / CHẶT HÀNG lightning slash + sparks + shockwave + camera shake
    chopExplosion() {
      this.init();
      const c = this.getBoardCenter();

      // Double shockwave rings
      this.rings.push({
        x: c.x,
        y: c.y,
        r: 14,
        maxR: 220,
        color: '#fde047',
        alpha: 0.95,
        lineWidth: 6
      });
      this.rings.push({
        x: c.x,
        y: c.y,
        r: 6,
        maxR: 165,
        color: '#ef4444',
        alpha: 0.85,
        lineWidth: 4
      });

      // Diagonal glowing sword/lightning slash across the center cards
      this.slashes.push({
        x1: c.x - 115,
        y1: c.y - 75,
        x2: c.x + 115,
        y2: c.y + 75,
        alpha: 1
      });
      this.slashes.push({
        x1: c.x + 105,
        y1: c.y - 70,
        x2: c.x - 105,
        y2: c.y + 70,
        alpha: 0.9
      });

      const colors = ['#fde047', '#f59e0b', '#ef4444', '#ffffff', '#fb923c'];
      for (let i = 0; i < 64; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 2.5 + Math.random() * 8.5;
        this.particles.push({
          x: c.x + (Math.random() - 0.5) * 24,
          y: c.y + (Math.random() - 0.5) * 24,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.8,
          gravity: 0.14,
          size: 3.5 + Math.random() * 5,
          color: colors[i % colors.length],
          alpha: 1,
          decay: 0.016 + Math.random() * 0.014,
          shape: i % 3 === 0 ? 'diamond' : 'circle',
          rot: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 0.2
        });
      }

      this.shakeTable(460);
      this.startLoop();
    },

    // Festive confetti & fireworks shower when someone wins VỀ NHẤT or TỚI TRẮNG
    victoryConfetti() {
      this.init();
      const w = window.innerWidth;
      const h = window.innerHeight;
      const colors = ['#fde047', '#34d399', '#38bdf8', '#fb7185', '#f59e0b', '#a7f3d0'];

      const bursts = [
        { x: w * 0.25, y: h * 0.32 },
        { x: w * 0.5, y: h * 0.26 },
        { x: w * 0.75, y: h * 0.32 }
      ];

      bursts.forEach((b) => {
        for (let i = 0; i < 36; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 2 + Math.random() * 6.5;
          this.particles.push({
            x: b.x,
            y: b.y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 2.2,
            gravity: 0.09,
            size: 5 + Math.random() * 5,
            color: colors[i % colors.length],
            alpha: 1,
            decay: 0.008 + Math.random() * 0.007,
            shape: 'rect',
            rot: Math.random() * Math.PI,
            vRot: (Math.random() - 0.5) * 0.22
          });
        }
      });

      this.startLoop();
    },

    shakeTable(durationMs = 400) {
      const rim = document.querySelector('.table-rim');
      if (!rim) return;
      rim.classList.remove('is-shaking');
      void rim.offsetWidth;
      rim.classList.add('is-shaking');
      setTimeout(() => rim.classList.remove('is-shaking'), durationMs);
    },

    renderFrame() {
      if (!this.ctx || !this.canvas) return;
      const ctx = this.ctx;
      const dpr = this.dpr;
      ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      ctx.save();
      ctx.scale(dpr, dpr);

      // 1. Shockwave rings
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const ring = this.rings[i];
        ring.r += (ring.maxR - ring.r) * 0.16;
        ring.alpha -= 0.042;
        if (ring.alpha <= 0.01) {
          this.rings.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
        ctx.strokeStyle = ring.color;
        ctx.globalAlpha = Math.max(0, ring.alpha);
        ctx.lineWidth = ring.lineWidth;
        ctx.stroke();
        ctx.restore();
      }

      // 2. Sword/Lightning slashes
      for (let i = this.slashes.length - 1; i >= 0; i--) {
        const s = this.slashes[i];
        s.alpha -= 0.075;
        if (s.alpha <= 0.01) {
          this.slashes.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, s.alpha);
        ctx.strokeStyle = '#fef9c3';
        ctx.shadowColor = '#f59e0b';
        ctx.shadowBlur = 18;
        ctx.lineWidth = 6 * s.alpha;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(s.x1, s.y1);
        ctx.lineTo(s.x2, s.y2);
        ctx.stroke();
        ctx.restore();
      }

      // 3. Sparks & Confetti particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.gravity;
        p.vx *= 0.985;
        p.rot += p.vRot;
        p.alpha -= p.decay;

        if (p.alpha <= 0.01) {
          this.particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;

        if (p.shape === 'rect') {
          ctx.fillRect(-p.size / 2, -p.size * 0.32, p.size, p.size * 0.64);
        } else if (p.shape === 'diamond') {
          ctx.beginPath();
          ctx.moveTo(0, -p.size);
          ctx.lineTo(p.size * 0.6, 0);
          ctx.lineTo(0, p.size);
          ctx.lineTo(-p.size * 0.6, 0);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      ctx.restore();
    }
  };

  window.SoundFX = SoundFX;
  window.VisualFX = VisualFX;
})();
