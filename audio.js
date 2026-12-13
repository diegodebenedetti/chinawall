/* Sonido sintetizado con WebAudio: efectos y una melodía pentatónica suave. */
'use strict';
const Snd = {
  ac: null, on: true, last: {}, step: 0, nextT: 0,
  kick() {
    if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume().catch(() => {}); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      this.ac = new AC(); this.out = this.ac.createGain(); this.out.gain.value = this.on ? 0.5 : 0; this.out.connect(this.ac.destination);
      this.nextT = this.ac.currentTime + 0.3; setInterval(() => this.music(), 120);
    } catch (e) { this.ac = null; }
  },
  toggle() { this.on = !this.on; if (this.out) this.out.gain.value = this.on ? 0.5 : 0; try { localStorage.setItem('dw-snd', this.on ? '1' : '0'); } catch (e) {} },
  tone(f, d, type, vol, to, at) {
    const a = this.ac, t = (at || a.currentTime), o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(this.out); o.start(t); o.stop(t + d + 0.02);
  },
  noise(d, vol, freq, type, at) {
    const a = this.ac, t = at || a.currentTime;
    if (!this.nb) { const b = this.nb = a.createBuffer(1, a.sampleRate, a.sampleRate), ch = b.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1; }
    const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    s.buffer = this.nb; f.type = type || 'lowpass'; f.frequency.value = freq || 1200;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(f); f.connect(g); g.connect(this.out); s.start(t, Math.random() * 0.5, d + 0.02);
  },
  play(n) {
    const a = this.ac; if (!a || !this.on || a.state !== 'running') return;
    const now = a.currentTime; if (now - (this.last[n] || 0) < 0.05) return; this.last[n] = now;
    switch (n) {
      case 'shoot': this.noise(0.06, 0.12, 3000, 'highpass'); this.tone(700, 0.08, 'triangle', 0.1, 260); break;
      case 'ice': this.tone(1300, 0.12, 'sine', 0.08, 2100); break;
      case 'rocket': this.noise(0.3, 0.16, 900, 'bandpass'); this.tone(240, 0.25, 'sawtooth', 0.05, 700); break;
      case 'hit': this.tone(240, 0.05, 'square', 0.035, 120); break;
      case 'whack': this.noise(0.07, 0.2, 700); this.tone(170, 0.09, 'triangle', 0.16, 90); break;
      case 'boom': this.noise(0.6, 0.5, 500); this.tone(110, 0.5, 'sine', 0.4, 32); for (let i = 0; i < 5; i++) this.noise(0.05, 0.14, 4000, 'highpass', now + 0.12 + i * 0.07 + Math.random() * 0.03); break;
      case 'coin': this.tone(988, 0.07, 'sine', 0.12); this.tone(1319, 0.16, 'sine', 0.12, null, now + 0.06); break;
      case 'place': this.tone(280, 0.1, 'sine', 0.16, 520); this.noise(0.06, 0.08, 800); break;
      case 'deny': this.tone(150, 0.12, 'square', 0.05, 110); break;
      case 'die': this.tone(320, 0.22, 'triangle', 0.09, 70); break;
      case 'crunch': this.noise(0.12, 0.18, 1500, 'bandpass'); break;
      case 'dig': this.noise(0.12, 0.16, 600); break;
      case 'click': this.tone(620, 0.04, 'triangle', 0.08); break;
      case 'ping': this.tone(880, 0.12, 'sine', 0.14); this.tone(1175, 0.2, 'sine', 0.14, null, now + 0.1); break;
      case 'card': this.tone(660, 0.08, 'triangle', 0.1); this.tone(990, 0.14, 'triangle', 0.1, null, now + 0.07); break;
      case 'spell': this.tone(392, 0.5, 'sine', 0.16, 784); this.noise(0.3, 0.08, 3000, 'bandpass'); break;
      case 'lion': this.tone(98, 1.2, 'sine', 0.3); this.tone(196.5, 1.0, 'triangle', 0.12); this.noise(0.5, 0.12, 5000, 'highpass'); for (let i = 0; i < 6; i++) this.noise(0.05, 0.12, 2500, 'bandpass', now + i * 0.09); break;
      case 'horn': this.tone(131, 1.1, 'sawtooth', 0.09, 139); this.tone(196, 1.1, 'sawtooth', 0.06, 208); break;
      case 'win': [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.14, null, now + i * 0.12)); break;
      case 'lose': [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.14, null, now + i * 0.22)); break;
    }
  },
  music() {
    const a = this.ac; if (!a || a.state !== 'running') return;
    const P = [0, 2, 4, 7, 9], MEL = [4, 3, 2, -1, 2, 3, 4, -1, 6, 5, 4, 2, 3, -1, 1, -1, 2, 3, 4, 6, 5, -1, 4, -1, 3, 2, 1, 0, 1, -1, -1, -1];
    while (this.nextT < a.currentTime + 0.3) {
      const i = this.step % MEL.length, n = MEL[i], t = this.nextT;
      if (n >= 0) { const f = 261.63 * Math.pow(2, (P[n % 5] + 12 * Math.floor(n / 5)) / 12); this.tone(f, 0.5, 'triangle', 0.045, null, t); this.tone(f * 2, 0.18, 'sine', 0.018, null, t); }
      if (i % 8 === 0) this.tone(i % 16 ? 98 : 130.8, 1.6, 'sine', 0.05, null, t);
      if (i % 4 === 2) this.noise(0.03, 0.02, 6000, 'highpass', t);
      this.step++; this.nextT += 0.27;
    }
  },
};
try { if (localStorage.getItem('dw-snd') === '0') Snd.on = false; } catch (e) {}
