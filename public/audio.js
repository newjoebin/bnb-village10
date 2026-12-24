(function (root) {
  'use strict';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    ensure() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }

    tone(freqStart, freqEnd, duration, type = 'sine', gainVal = 0.14, delay = 0) {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainVal, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    noiseBurst(duration = 0.22, gainVal = 0.16, filterFreq = 900) {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const bufSize = Math.floor(ctx.sampleRate * duration);
      const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.35));
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(filterFreq, now);
      filter.frequency.exponentialRampToValueAtTime(260, now + duration);
      filter.Q.value = 0.9;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
    }

    playPlace() {
      this.tone(320, 560, 0.09, 'sine', 0.12);
    }

    playExplode() {
      this.noiseBurst(0.28, 0.22, 1100);
      this.tone(180, 65, 0.22, 'triangle', 0.16);
    }

    playPickup() {
      this.tone(523, 659, 0.08, 'triangle', 0.12, 0);
      this.tone(659, 880, 0.12, 'triangle', 0.12, 0.07);
    }

    playTrap() {
      this.tone(420, 260, 0.14, 'sine', 0.13, 0);
      this.tone(260, 510, 0.16, 'sine', 0.1, 0.08);
    }

    playNeedle() {
      this.tone(720, 1200, 0.09, 'sine', 0.13, 0);
      this.tone(980, 660, 0.11, 'triangle', 0.11, 0.06);
    }

    playPop() {
      this.noiseBurst(0.14, 0.22, 1900);
      this.tone(620, 120, 0.18, 'sine', 0.18, 0);
      this.tone(880, 1046, 0.12, 'triangle', 0.1, 0.09);
    }

    playPush() {
      this.tone(150, 95, 0.08, 'triangle', 0.09);
    }

    playCountdown(n) {
      this.tone(n === 1 ? 660 : 440, n === 1 ? 880 : 440, 0.15, 'triangle', 0.12);
    }

    playStart() {
      this.tone(523, 523, 0.1, 'triangle', 0.14, 0);
      this.tone(659, 659, 0.1, 'triangle', 0.14, 0.08);
      this.tone(784, 1046, 0.24, 'triangle', 0.16, 0.16);
    }

    playWin() {
      const notes = [523, 659, 784, 1046];
      notes.forEach((f, i) => this.tone(f, f * 1.02, 0.18, 'triangle', 0.14, i * 0.09));
    }

    playDraw() {
      this.tone(392, 349, 0.2, 'triangle', 0.12, 0);
      this.tone(349, 294, 0.28, 'triangle', 0.12, 0.18);
    }
  }

  root.BNBAudio = new SoundEngine();
})(window);
