import type { AudioLayer } from '@mindset/shared';

/** Makes every sound in the app live with Web Audio: weather, pads, a plucked santur, keys and bowls. */
type NoiseColor = 'white' | 'pink' | 'brown';
type Stop = () => void;
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)]!;
const ratio = (semitones: number) => 2 ** (semitones / 12);

export class SoundEngine {
  private ctx = new AudioContext();
  private master = this.ctx.createGain();
  private hall = this.ctx.createConvolver();
  private noises = new Map<NoiseColor, AudioBuffer>();
  private strings = new Map<number, AudioBuffer>();

  constructor() {
    const limiter = this.ctx.createDynamicsCompressor();
    this.master.connect(limiter).connect(this.ctx.destination);
    this.hall.buffer = this.impulse(3.6);
    const wet = this.ctx.createGain();
    wet.gain.value = 0.55;
    this.hall.connect(wet).connect(this.master);
  }
  resume = () => this.ctx.resume();
  setVolume(v: number) { this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.08); }

  /** Starts layers together with a soft fade; the returned function fades them out. */
  play(layers: AudioLayer[], fade = 2.5): Stop {
    const bus = this.ctx.createGain();
    bus.gain.value = 0;
    bus.gain.linearRampToValueAtTime(1, this.ctx.currentTime + fade);
    bus.connect(this.master);
    const wet = this.ctx.createGain();
    wet.gain.value = 0;
    wet.gain.linearRampToValueAtTime(1, this.ctx.currentTime + fade);
    wet.connect(this.hall);
    const stops = layers.map((l) => this.layer(l, bus, wet));
    return () => {
      for (const g of [bus.gain, wet.gain]) { g.cancelScheduledValues(this.ctx.currentTime); g.setTargetAtTime(0, this.ctx.currentTime, 0.35); }
      setTimeout(() => { stops.forEach((s) => s()); bus.disconnect(); wet.disconnect(); }, 1800);
    };
  }
  /** One layer with its own level, for the mixer. */
  mix(type: AudioLayer['type'], gain: number): { set(v: number): void; stop: Stop } {
    const bus = this.ctx.createGain();
    bus.gain.value = 0;
    bus.gain.setTargetAtTime(gain, this.ctx.currentTime, 0.4);
    bus.connect(this.master);
    const stop = this.layer({ type, gain: 0.8 } as AudioLayer, bus, bus);
    return {
      set: (v) => bus.gain.setTargetAtTime(v, this.ctx.currentTime, 0.1),
      stop: () => { bus.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25); setTimeout(() => { stop(); bus.disconnect(); }, 1200); },
    };
  }
  bell(gain = 0.22) { this.bowl(this.ctx.currentTime, 392, gain, this.master, this.hall, 5); }

  private impulse(seconds: number): AudioBuffer {
    const n = this.ctx.sampleRate * seconds;
    const buf = this.ctx.createBuffer(2, n, this.ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2; }
    return buf;
  }
  private noise(color: NoiseColor): AudioBuffer {
    const cached = this.noises.get(color);
    if (cached) return cached;
    const rate = this.ctx.sampleRate;
    const n = rate * 9;
    const blend = rate;
    const buf = this.ctx.createBuffer(2, n, rate);
    for (let c = 0; c < 2; c++) {
      const raw = new Float32Array(n + blend);
      let b0 = 0, b1 = 0, b2 = 0, last = 0;
      for (let i = 0; i < raw.length; i++) {
        const w = Math.random() * 2 - 1;
        if (color === 'white') raw[i] = w * 0.5;
        else if (color === 'pink') { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; raw[i] = (b0 + b1 + b2 + w * 0.1848) * 0.14; }
        else { last = (last + 0.02 * w) / 1.02; raw[i] = last * 3.4; }
      }
      const d = buf.getChannelData(c);
      for (let i = 0; i < n; i++) {
        const t = i / blend;
        // Cross-fade the tail into the head, so the loop has no seam.
        d[i] = i < blend ? raw[i]! * Math.sqrt(t) + raw[n + i]! * Math.sqrt(1 - t) : raw[i]!;
      }
    }
    this.noises.set(color, buf);
    return buf;
  }
  private source(color: NoiseColor): AudioBufferSourceNode {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise(color);
    s.loop = true;
    s.start(0, rand(0, 8));
    return s;
  }
  private filter(type: BiquadFilterType, freq: number, q = 0.7): BiquadFilterNode {
    const f = this.ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    return f;
  }
  private gain(v: number): GainNode { const g = this.ctx.createGain(); g.gain.value = v; return g; }
  private lfo(target: AudioParam, freq: number, depth: number): OscillatorNode {
    const o = this.ctx.createOscillator();
    o.frequency.value = freq;
    o.connect(this.gain(depth)).connect(target);
    o.start(0);
    return o;
  }
  /** Calls `fn` ahead of time with the moment to play at; `fn` returns the seconds until the next call. */
  private every(fn: (at: number) => number): Stop {
    let next = this.ctx.currentTime + 0.1;
    const run = () => { while (next < this.ctx.currentTime + 1.6) next = Math.max(next, this.ctx.currentTime) + fn(Math.max(next, this.ctx.currentTime)); };
    run();
    const t = setInterval(run, 400);
    return () => clearInterval(t);
  }
  private blip(at: number, from: number, to: number, length: number, level: number, out: AudioNode) {
    const o = this.ctx.createOscillator();
    const g = this.gain(0);
    o.frequency.setValueAtTime(from, at);
    o.frequency.exponentialRampToValueAtTime(to, at + length);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(level, at + length * 0.25);
    g.gain.linearRampToValueAtTime(0, at + length);
    o.connect(g).connect(out);
    o.start(at); o.stop(at + length + 0.02);
  }

  private layer(l: AudioLayer, out: AudioNode, hall: AudioNode): Stop {
    const level = this.gain(l.gain);
    level.connect(out);
    const nodes: AudioScheduledSourceNode[] = [];
    const add = <T extends AudioScheduledSourceNode>(n: T) => { nodes.push(n); return n; };
    const timers: Stop[] = [];
    const end = () => { timers.forEach((t) => t()); nodes.forEach((n) => { try { n.stop(); } catch { /* already stopped */ } }); level.disconnect(); };

    switch (l.type) {
      case 'rain': {
        add(this.source('pink')).connect(this.filter('highpass', 700)).connect(this.filter('lowpass', 7500)).connect(this.gain(1.1)).connect(level);
        add(this.source('brown')).connect(this.filter('lowpass', 380)).connect(this.gain(0.35)).connect(level);
        timers.push(this.every((at) => { this.blip(at, rand(1400, 3200), rand(700, 1200), 0.03, rand(0.01, 0.05), level); return rand(0.03, 0.22); }));
        break;
      }
      case 'ocean':
        for (const [speed, base] of [[0.085, 520], [0.061, 780]] as const) {
          const f = this.filter('lowpass', base);
          const swell = this.gain(0.42);
          add(this.lfo(f.frequency, speed, base * 0.6)); add(this.lfo(swell.gain, speed, 0.32));
          add(this.source('pink')).connect(f).connect(swell).connect(level);
        }
        break;
      case 'wind': {
        const f = this.filter('bandpass', 420, 0.9);
        const g = this.gain(0.9);
        add(this.lfo(f.frequency, 0.07, 190)); add(this.lfo(f.frequency, 0.031, 120)); add(this.lfo(g.gain, 0.05, 0.4));
        add(this.source('pink')).connect(f).connect(g).connect(level);
        break;
      }
      case 'stream': {
        const f = this.filter('bandpass', 1300, 0.6);
        add(this.lfo(f.frequency, 0.4, 260));
        add(this.source('white')).connect(f).connect(this.gain(0.5)).connect(level);
        timers.push(this.every((at) => { const p = rand(420, 1300); this.blip(at, p, p * rand(1.15, 1.6), rand(0.03, 0.09), rand(0.03, 0.12), level); return rand(0.03, 0.16); }));
        break;
      }
      case 'fire': {
        add(this.source('brown')).connect(this.filter('lowpass', 260)).connect(this.gain(0.8)).connect(level);
        const crackle = this.noise('white');
        timers.push(this.every((at) => {
          const s = this.ctx.createBufferSource();
          const g = this.gain(rand(0.08, 0.55));
          const length = rand(0.008, 0.035);
          s.buffer = crackle;
          g.gain.setTargetAtTime(0, at, length / 2);
          s.connect(this.filter('bandpass', rand(900, 3800), 1.4)).connect(g).connect(level);
          s.start(at, rand(0, 8), length * 4);
          return Math.random() < 0.3 ? rand(0.01, 0.06) : rand(0.08, 0.6);
        }));
        break;
      }
      case 'crickets':
        for (const [pitch, pace] of [[4100, 0.95], [4550, 1.25]] as const) {
          timers.push(this.every((at) => { for (let i = 0; i < 4; i++) this.blip(at + i * 0.045, pitch, pitch * 1.01, 0.034, 0.35, level); return pace + rand(0, 0.7); }));
        }
        break;
      case 'birds':
        level.connect(hall);
        timers.push(this.every((at) => {
          const base = rand(2100, 3900);
          const notes = Math.floor(rand(2, 6));
          for (let i = 0; i < notes; i++) this.blip(at + i * rand(0.1, 0.17), base * rand(0.85, 1.2), base * rand(0.85, 1.3), rand(0.05, 0.11), rand(0.12, 0.4), level);
          return rand(1.4, 5);
        }));
        break;
      case 'brown':
        add(this.source('brown')).connect(this.filter('lowpass', 620)).connect(level);
        break;
      case 'pad': {
        level.connect(hall);
        const soft = this.filter('lowpass', 900, 0.3);
        add(this.lfo(soft.frequency, 0.05, 340));
        soft.connect(level);
        let i = 0;
        timers.push(this.every((at) => {
          for (const step of l.chords[i++ % l.chords.length]!) {
            for (const detune of [-5, 4]) {
              const o = this.ctx.createOscillator();
              const g = this.gain(0);
              o.type = 'triangle'; o.frequency.value = l.root * ratio(step); o.detune.value = detune;
              g.gain.setValueAtTime(0, at);
              g.gain.linearRampToValueAtTime(0.13, at + l.bar * 0.4);
              g.gain.linearRampToValueAtTime(0, at + l.bar * 1.35);
              o.connect(g).connect(soft);
              o.start(at); o.stop(at + l.bar * 1.4);
            }
          }
          return l.bar;
        }));
        break;
      }
      case 'santur': {
        level.connect(hall);
        const notes = [...l.scale, ...l.scale.map((s) => s + 12)];
        let at_ = Math.floor(l.scale.length / 2);
        timers.push(this.every((at) => {
          at_ = Math.min(notes.length - 1, Math.max(0, at_ + pick([-2, -1, -1, 1, 1, 2, 3, -3])));
          const step = Math.random() < 0.22 ? 0 : notes[at_]!;
          if (Math.random() < 0.18) { for (let i = 0; i < 9; i++) this.pluck(at + i * 0.085, l.root, step, 0.12 + 0.2 * Math.sin((i / 8) * Math.PI), level); return l.pace * 1.4; }
          this.pluck(at, l.root, step, rand(0.3, 0.55), level);
          if (Math.random() < 0.3) this.pluck(at + 0.13, l.root, step - 12, 0.2, level);
          return l.pace * pick([0.25, 0.5, 0.5, 0.75, 1, 1.5]);
        }));
        break;
      }
      case 'keys': {
        level.connect(hall);
        timers.push(this.every((at) => {
          const f = l.root * ratio(pick(l.scale) + pick([0, 12, 12, 24]));
          [1, 2, 3.01, 4.02].forEach((h, i) => {
            const o = this.ctx.createOscillator();
            const g = this.gain(0);
            o.frequency.value = f * h;
            g.gain.setValueAtTime(0, at);
            g.gain.linearRampToValueAtTime(0.3 / (i * 2.6 + 1), at + 0.012);
            g.gain.exponentialRampToValueAtTime(0.0001, at + 4.2 / (i + 1));
            o.connect(g).connect(level);
            o.start(at); o.stop(at + 4.4 / (i + 1));
          });
          return l.pace * pick([0.5, 0.5, 1, 1, 1.5]);
        }));
        break;
      }
      case 'bowl':
        timers.push(this.every((at) => { this.bowl(at, l.root * ratio(pick(l.scale)), 0.4, level, hall, 11); return l.pace * rand(0.8, 1.3); }));
        break;
    }
    return end;
  }

  private bowl(at: number, freq: number, gain: number, out: AudioNode, hall: AudioNode, length: number) {
    [1, 2.71, 5.12].forEach((partial, i) => {
      for (const beat of [-0.6, 0.6]) {
        const o = this.ctx.createOscillator();
        const g = this.gain(0);
        o.frequency.value = freq * partial + beat;
        g.gain.setValueAtTime(0, at);
        g.gain.linearRampToValueAtTime(gain / (2 * (i * 2.2 + 1)), at + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0001, at + length / (i + 1));
        o.connect(g); g.connect(out); g.connect(hall);
        o.start(at); o.stop(at + length);
      }
    });
  }
  /** Karplus-Strong string, computed once per pitch and then transposed. */
  private string(root: number): AudioBuffer {
    const cached = this.strings.get(root);
    if (cached) return cached;
    const rate = this.ctx.sampleRate;
    const n = rate * 3;
    const buf = this.ctx.createBuffer(1, n, rate);
    const d = buf.getChannelData(0);
    const period = Math.round(rate / root);
    for (let i = 0; i < period; i++) d[i] = Math.random() * 2 - 1;
    for (let i = period; i < n; i++) d[i] = 0.4985 * (d[i - period]! + d[i - period - 1 < 0 ? 0 : i - period - 1]!);
    for (let i = n - rate * 0.2; i < n; i++) d[i]! *= (n - i) / (rate * 0.2);
    this.strings.set(root, buf);
    return buf;
  }
  private pluck(at: number, root: number, step: number, gain: number, out: AudioNode) {
    for (const cents of [-6, 5]) {
      const s = this.ctx.createBufferSource();
      const g = this.gain(gain * 0.6);
      s.buffer = this.string(root);
      s.playbackRate.value = ratio(step + cents / 100);
      s.connect(this.filter('lowpass', 4200)).connect(g).connect(out);
      s.start(at);
    }
  }
}
