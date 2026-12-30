// Весь звук синтезируется на лету — никаких файлов.

type Mode = 'calm' | 'tense' | 'chase' | 'off';

const CALM = [76, -1, 72, 74, 76, -1, 81, -1, 79, -1, 76, 72, 74, -1, -1, -1, 72, -1, 69, 71, 72, -1, 76, -1, 74, -1, 71, 68, 69, -1, -1, -1];
const CHASE = [45, 45, 57, 45, 51, 45, 57, 46, 45, 45, 57, 45, 52, 51, 57, 56];

export class Sound {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private noiseBuf!: AudioBuffer;
  private vol = 0.7;
  private timer: number | null = null;
  private nextT = 0;
  private idx = 0;
  mode: Mode = 'off';
  voice = true;
  night = false;
  private ruVoice: SpeechSynthesisVoice | null = null;

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
    } catch {
      return;
    }
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.vol;
    const comp = ctx.createDynamicsCompressor();
    this.master.connect(comp);
    comp.connect(ctx.destination);
    this.noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.timer = window.setInterval(() => this.tick(), 90);
    this.pickVoice();
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.onvoiceschanged = () => this.pickVoice();
  }

  private pickVoice() {
    if (typeof speechSynthesis === 'undefined') return;
    const vs = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('ru'));
    this.ruVoice = vs.find((v) => /milena|female|anna|irina|google/i.test(v.name)) ?? vs[0] ?? null;
  }

  setVolume(v: number) {
    this.vol = v;
    if (this.ctx) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
  }

  suspend() {
    if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend();
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
  }

  dispose() {
    if (this.timer !== null) clearInterval(this.timer);
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
    if (this.ctx) void this.ctx.close();
    this.ctx = null;
  }

  private out(pan = 0): AudioNode {
    const ctx = this.ctx!;
    if (!pan || !ctx.createStereoPanner) return this.master;
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    p.connect(this.master);
    return p;
  }

  tone(freq: number, dur: number, o: { type?: OscillatorType; vol?: number; to?: number; delay?: number; pan?: number; attack?: number } = {}) {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime + (o.delay ?? 0);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.vol ?? 0.2, t + (o.attack ?? 0.008));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.out(o.pan));
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  noise(dur: number, o: { vol?: number; freq?: number; q?: number; type?: BiquadFilterType; delay?: number; pan?: number; to?: number } = {}) {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime + (o.delay ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = o.type ?? 'lowpass';
    f.frequency.setValueAtTime(o.freq ?? 800, t);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    f.Q.value = o.q ?? 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(o.vol ?? 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.out(o.pan));
    src.start(t, Math.random());
    src.stop(t + dur + 0.05);
  }

  step(run: boolean, crouch: boolean) {
    const v = crouch ? 0.03 : run ? 0.16 : 0.09;
    this.noise(0.09, { vol: v, freq: 300 + Math.random() * 200, q: 1.5 });
    this.tone(90 + Math.random() * 20, 0.07, { vol: v * 0.7, to: 50 });
  }
  grannyStep(dist: number, pan: number) {
    const v = Math.min(0.5, 1.6 / (1 + dist * dist * 0.12)) * 0.5;
    if (v < 0.01) return;
    this.noise(0.12, { vol: v, freq: 500, q: 2, pan });
    this.tone(70, 0.12, { vol: v, to: 40, pan });
    this.noise(0.05, { vol: v * 0.5, freq: 2500, type: 'bandpass', delay: 0.1, pan });
  }
  door() {
    this.tone(180, 0.5, { type: 'sawtooth', vol: 0.05, to: 320 });
    this.tone(187, 0.5, { type: 'square', vol: 0.02, to: 260 });
    this.noise(0.1, { vol: 0.12, freq: 600 });
  }
  doorClose() {
    this.noise(0.14, { vol: 0.25, freq: 400 });
    this.tone(80, 0.12, { vol: 0.2, to: 45 });
  }
  creak() {
    this.tone(420, 0.35, { type: 'sawtooth', vol: 0.07, to: 760 });
    this.tone(640, 0.3, { type: 'sawtooth', vol: 0.05, to: 380, delay: 0.25 });
  }
  pickup() {
    this.tone(880, 0.12, { vol: 0.15 });
    this.tone(1320, 0.2, { vol: 0.15, delay: 0.08 });
  }
  unlock() {
    this.noise(0.04, { vol: 0.3, freq: 3000, type: 'highpass' });
    this.tone(1200, 0.05, { type: 'square', vol: 0.06, delay: 0.08 });
    this.noise(0.08, { vol: 0.3, freq: 1500, delay: 0.16 });
    this.tone(660, 0.25, { vol: 0.12, delay: 0.22 });
    this.tone(990, 0.3, { vol: 0.12, delay: 0.32 });
  }
  rattle() {
    for (let i = 0; i < 3; i++) this.noise(0.05, { vol: 0.2, freq: 1800, type: 'bandpass', q: 3, delay: i * 0.09 });
  }
  drawer() {
    this.noise(0.3, { vol: 0.12, freq: 500, to: 1400, type: 'bandpass', q: 1 });
    this.tone(110, 0.08, { vol: 0.12, delay: 0.28 });
  }
  smash() {
    this.noise(0.4, { vol: 0.45, freq: 5000, type: 'highpass' });
    for (let i = 0; i < 5; i++) this.tone(1800 + Math.random() * 3000, 0.15, { vol: 0.07, delay: Math.random() * 0.15 });
    this.noise(0.25, { vol: 0.3, freq: 300, delay: 0.02 });
  }
  whoosh() {
    this.noise(0.3, { vol: 0.12, freq: 400, to: 2000, type: 'bandpass' });
  }
  crack() {
    this.noise(0.25, { vol: 0.4, freq: 900, type: 'bandpass', q: 0.8 });
    this.tone(140, 0.2, { type: 'sawtooth', vol: 0.12, to: 60 });
    this.noise(0.2, { vol: 0.3, freq: 700, delay: 0.3 });
  }
  snip() {
    this.noise(0.03, { vol: 0.3, freq: 4000, type: 'highpass' });
    this.tone(1500, 0.5, { type: 'square', vol: 0.05, to: 200, delay: 0.05 });
  }
  scare() {
    this.noise(1.3, { vol: 0.6, freq: 1200, type: 'bandpass', q: 0.5 });
    for (const f of [520, 553, 790, 1108]) this.tone(f, 1.2, { type: 'sawtooth', vol: 0.14, to: f * 0.55, attack: 0.02 });
    this.tone(60, 1.0, { type: 'square', vol: 0.3, to: 35 });
  }
  heartbeat(v: number) {
    this.tone(62, 0.12, { vol: v, to: 40 });
    this.tone(58, 0.14, { vol: v * 0.8, to: 38, delay: 0.17 });
  }
  win() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => { this.tone(f, 0.5, { vol: 0.16, delay: i * 0.13 }); this.tone(f * 2, 0.4, { vol: 0.05, delay: i * 0.13 }); });
  }
  lose() {
    [392, 370, 349, 262].forEach((f, i) => this.tone(f, 0.6, { type: 'triangle', vol: 0.18, delay: i * 0.3 }));
  }
  twang() {
    this.tone(220, 0.18, { type: 'triangle', vol: 0.2, to: 90 });
    this.noise(0.08, { vol: 0.2, freq: 2500, type: 'highpass' });
  }
  thunk() {
    this.noise(0.08, { vol: 0.25, freq: 500 });
    this.tone(120, 0.1, { vol: 0.15, to: 60 });
  }
  bonk() {
    this.tone(300, 0.25, { type: 'square', vol: 0.12, to: 110 });
    this.tone(900, 0.5, { vol: 0.08, to: 500, delay: 0.1 });
    this.tone(1100, 0.5, { vol: 0.06, to: 700, delay: 0.25 });
  }
  click() {
    this.noise(0.03, { vol: 0.25, freq: 3500, type: 'highpass' });
  }
  eat() {
    for (let i = 0; i < 3; i++) this.noise(0.07, { vol: 0.16, freq: 900, type: 'bandpass', q: 2, delay: i * 0.14 });
  }
  climb() {
    for (let i = 0; i < 4; i++) {
      this.noise(0.08, { vol: 0.12, freq: 380, delay: i * 0.15 });
      this.tone(100, 0.07, { vol: 0.08, to: 60, delay: i * 0.15 });
    }
  }
  engine() {
    this.noise(0.5, { vol: 0.3, freq: 300, q: 2 });
    for (let i = 0; i < 16; i++) this.tone(60 + i * 5, 0.14, { type: 'sawtooth', vol: 0.12, delay: 0.4 + i * 0.11 });
  }
  shot() {
    this.noise(0.55, { vol: 0.85, freq: 900, to: 120 });
    this.tone(85, 0.35, { type: 'sawtooth', vol: 0.35, to: 35 });
    this.noise(0.7, { vol: 0.25, freq: 1800, to: 200, delay: 0.08 });
  }
  snap() {
    this.noise(0.06, { vol: 0.45, freq: 3500, type: 'highpass' });
    this.tone(1600, 0.12, { type: 'square', vol: 0.12, to: 300 });
    this.tone(210, 0.2, { vol: 0.2, to: 90, delay: 0.04 });
  }
  ratchet() {
    for (let i = 0; i < 4; i++) this.noise(0.035, { vol: 0.18, freq: 2600, type: 'bandpass', q: 3, delay: i * 0.11 });
  }
  paper() {
    this.noise(0.25, { vol: 0.12, freq: 2500, type: 'bandpass', q: 0.7 });
  }
  dogBark(dist: number, pan: number) {
    const v = Math.min(0.45, 1.8 / (1 + dist * dist * 0.08));
    if (v < 0.015) return;
    for (const d of [0, 0.22]) {
      this.tone(240 + Math.random() * 40, 0.14, { type: 'sawtooth', vol: v * 0.75, to: 115, delay: d, pan });
      this.tone(420, 0.09, { type: 'triangle', vol: v * 0.5, to: 190, delay: d + 0.015, pan });
      this.noise(0.11, { vol: v * 0.55, freq: 950, type: 'bandpass', q: 1.8, delay: d, pan });
    }
  }
  dogHappyBark(dist: number, pan: number) {
    const v = Math.min(0.38, 1.5 / (1 + dist * dist * 0.08));
    if (v < 0.015) return;
    for (const [f, d] of [[340, 0], [430, 0.16]] as [number, number][]) {
      this.tone(f, 0.11, { type: 'triangle', vol: v * 0.7, to: f * 0.65, delay: d, pan });
      this.noise(0.08, { vol: v * 0.35, freq: 1400, type: 'bandpass', q: 2.2, delay: d, pan });
    }
  }
  dogEat(dist: number, pan: number) {
    const v = Math.min(0.22, 1.0 / (1 + dist * dist * 0.12));
    if (v < 0.01) return;
    for (let i = 0; i < 3; i++) {
      this.noise(0.06, { vol: v, freq: 1200 + i * 250, type: 'bandpass', q: 2.5, delay: i * 0.12, pan });
      this.tone(260 + i * 35, 0.05, { vol: v * 0.4, to: 180, delay: i * 0.12 + 0.02, pan });
    }
  }
  stoneSlide() {
    this.noise(0.95, { vol: 0.38, freq: 260, to: 140, q: 1.2 });
    this.tone(68, 0.9, { type: 'sawtooth', vol: 0.18, to: 42 });
    this.noise(0.35, { vol: 0.22, freq: 700, type: 'bandpass', q: 1.8, delay: 0.12 });
  }
  keypadBeep(high = false) {
    this.tone(high ? 960 : 720, 0.07, { type: 'triangle', vol: 0.14, to: high ? 1020 : 680 });
    this.noise(0.02, { vol: 0.12, freq: 2800, type: 'highpass' });
  }
  wrongCode() {
    this.tone(180, 0.16, { type: 'sawtooth', vol: 0.16, to: 130 });
    this.tone(150, 0.22, { type: 'square', vol: 0.14, to: 110, delay: 0.18 });
  }
  safeOpen() {
    this.noise(0.06, { vol: 0.32, freq: 1800, type: 'bandpass', q: 2 });
    this.tone(220, 0.12, { type: 'square', vol: 0.14, to: 140, delay: 0.06 });
    this.noise(0.08, { vol: 0.3, freq: 1200, delay: 0.18 });
    this.tone(587, 0.22, { type: 'triangle', vol: 0.15, delay: 0.26 });
    this.tone(880, 0.32, { type: 'triangle', vol: 0.16, delay: 0.38 });
  }
  splash() {
    this.noise(0.5, { vol: 0.3, freq: 900, to: 300, q: 0.9 });
    this.noise(0.35, { vol: 0.2, freq: 1800, type: 'bandpass', q: 1.4, delay: 0.14 });
    this.tone(180, 0.3, { type: 'triangle', vol: 0.12, to: 80, delay: 0.06 });
  }
  raftCreak() {
    this.noise(0.3, { vol: 0.16, freq: 500, type: 'bandpass', q: 2 });
    this.tone(140, 0.25, { type: 'sawtooth', vol: 0.07, to: 95 });
  }
  mumble(len: number, dist: number, pan: number) {
    const v = Math.min(0.14, 0.5 / (1 + dist * 0.25));
    const n = Math.min(14, 3 + Math.floor(len / 3));
    for (let i = 0; i < n; i++) this.tone(260 + Math.random() * 140, 0.09, { type: 'sawtooth', vol: v, to: 230 + Math.random() * 120, delay: i * 0.085, pan });
  }

  speak(text: string, dist: number, pan: number, pitch = 0.55) {
    if (this.voice && this.ruVoice && typeof speechSynthesis !== 'undefined' && this.ctx?.state === 'running') {
      try {
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.voice = this.ruVoice;
        u.lang = 'ru-RU';
        u.pitch = pitch;
        u.rate = 0.95;
        u.volume = Math.max(0.15, Math.min(1, this.vol * (1.4 / (1 + dist * 0.15))));
        speechSynthesis.speak(u);
        return;
      } catch { /* падаем в бормотание */ }
    }
    this.mumble(text.length, dist, pan);
  }

  private midi(n: number) { return 440 * Math.pow(2, (n - 69) / 12); }

  private tick() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.mode === 'off') return;
    if (this.nextT < ctx.currentTime) this.nextT = ctx.currentTime + 0.05;
    while (this.nextT < ctx.currentTime + 0.25) {
      const delay = this.nextT - ctx.currentTime;
      if (this.mode === 'chase') {
        const n = CHASE[this.idx % CHASE.length];
        this.tone(this.midi(n), 0.16, { type: 'sawtooth', vol: 0.085, delay });
        this.tone(this.midi(n - 12), 0.18, { type: 'square', vol: 0.06, delay });
        if (this.idx % 4 === 0) this.noise(0.05, { vol: 0.1, freq: 6000, type: 'highpass', delay });
        if (this.idx % 8 === 6) this.tone(this.midi(87), 0.3, { type: 'sawtooth', vol: 0.03, to: this.midi(86), delay });
        this.nextT += 0.15;
      } else {
        const n = CALM[this.idx % CALM.length];
        if (n > 0) {
          const f = this.midi(this.mode === 'tense' ? n - 1 : n);
          this.tone(f, 1.1, { vol: 0.05, delay });
          this.tone(f * 2, 0.5, { vol: 0.02, delay });
          this.tone(f * 3.01, 0.2, { vol: 0.008, delay });
        }
        if (this.mode === 'calm' && Math.random() < 0.16) { if (this.night) this.cricket(delay + Math.random() * 0.3); else this.bird(delay + Math.random() * 0.3); }
        if (this.mode === 'tense' && this.idx % 8 === 0) this.tone(55, 2.2, { type: 'sawtooth', vol: 0.035, delay, attack: 0.6 });
        this.nextT += this.mode === 'tense' ? 0.42 : 0.36;
      }
      this.idx++;
    }
  }

  private cricket(delay: number) {
    const base = 4200 + Math.random() * 600, pan = Math.random() * 1.6 - 0.8;
    for (let i = 0; i < 5; i++) this.tone(base, 0.035, { vol: 0.012, delay: delay + i * 0.06, pan, type: 'triangle' });
  }

  private bird(delay: number) {
    const base = 2400 + Math.random() * 1800, pan = Math.random() * 1.6 - 0.8;
    const n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) this.tone(base, 0.07, { vol: 0.016, to: base * (1.15 + Math.random() * 0.3), delay: delay + i * 0.1, pan });
  }
}
