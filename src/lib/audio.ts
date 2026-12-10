/**
 * AuralX synthesis engine.
 *
 * Every track carries bpm / root / scale / mood, so pressing play on the web app
 * produces real audio through the Web Audio API: a detuned pad, a delay-tailed
 * arpeggio and a soft hat — and the analyser feeds the meters in the UI.
 */
type EngineTrack = {
  bpm: number;
  root: number;
  scale: string;
  mood: string;
};

const SCALES: Record<string, number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  pentatonic: [0, 3, 5, 7, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
};

const ARP_PATTERNS: Record<string, number[]> = {
  melody: [0, 2, 4, 2, 5, 4, 2, 1],
  pulse: [0, 0, 3, 0, 2, 0, 4, 3],
  ambient: [0, 4, 2, 5],
  warm: [0, 2, 4, 5, 4, 2],
  nocturne: [0, 3, 2, 4, 1, 3],
};

const midiToFreq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private noise: AudioBuffer | null = null;

  private pad: { osc: OscillatorNode[]; gain: GainNode } | null = null;
  private scheduler: ReturnType<typeof setInterval> | null = null;
  private nextNoteTime = 0;
  private step = 0;
  private track: EngineTrack | null = null;
  private volume = 0.72;
  private levels: Uint8Array<ArrayBuffer> | null = null;

  private ensureContext(): AudioContext {
    if (this.ctx) return this.ctx;
    const Ctor: typeof AudioContext =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const ctx = new Ctor();

    const master = ctx.createGain();
    master.gain.value = this.volume * 0.55;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 128;
    analyser.smoothingTimeConstant = 0.82;

    master.connect(analyser);
    analyser.connect(ctx.destination);

    const length = ctx.sampleRate * 1.2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;

    this.ctx = ctx;
    this.master = master;
    this.analyser = analyser;
    this.noise = buffer;
    this.levels = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
    return ctx;
  }

  async play(track: EngineTrack): Promise<void> {
    const ctx = this.ensureContext();
    if (ctx.state === "suspended") await ctx.resume();
    this.stopVoices();
    this.track = track;
    this.step = 0;
    this.nextNoteTime = ctx.currentTime + 0.08;
    this.startPad(track);
    this.scheduler = setInterval(() => this.schedule(), 25);
    this.schedule();
  }

  /** Must be called from inside a user gesture — unlocks WebAudio on Android/Chrome. */
  async resume(): Promise<void> {
    const ctx = this.ensureContext();
    if (ctx.state === "suspended") {
      await ctx.resume().catch(() => {});
    }
  }

  pause(): void {
    if (this.scheduler) {
      clearInterval(this.scheduler);
      this.scheduler = null;
    }
    this.stopVoices();
    if (this.ctx && this.ctx.state === "running") void this.ctx.suspend();
  }

  setVolume(v: number): void {
    this.volume = v;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(v * 0.55, this.ctx.currentTime, 0.03);
    }
    if (this.ctx && this.ctx.state === "suspended" && v > 0 && this.scheduler) {
      void this.ctx.resume();
    }
  }

  getLevels(): Uint8Array<ArrayBuffer> | null {
    if (!this.analyser || !this.levels) return null;
    this.analyser.getByteFrequencyData(this.levels);
    return this.levels;
  }

  get isRunning(): boolean {
    return this.scheduler !== null;
  }

  dispose(): void {
    if (this.scheduler) clearInterval(this.scheduler);
    this.stopVoices();
    void this.ctx?.close();
    this.ctx = null;
  }

  private stopVoices(): void {
    if (this.pad) {
      this.pad.osc.forEach((o) => {
        try {
          o.stop();
        } catch {
          /* already stopped */
        }
        o.disconnect();
      });
      this.pad.gain.disconnect();
      this.pad = null;
    }
  }

  private startPad(track: EngineTrack): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const scale = SCALES[track.scale] ?? SCALES.minor;
    const base = track.root - 12;

    const gain = ctx.createGain();
    gain.gain.value = 0.0001;
    gain.gain.exponentialRampToValueAtTime(0.075, ctx.currentTime + 2.2);

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = track.mood === "pulse" ? 900 : 620;
    filter.Q.value = 3;

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.07;
    lfoGain.gain.value = 220;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    const osc: OscillatorNode[] = [];
    const chord = [0, scale[2] ?? 4, scale[4] ?? 7];
    chord.forEach((degree, i) => {
      const o = ctx.createOscillator();
      o.type = i === 2 ? "triangle" : "sawtooth";
      o.frequency.value = midiToFreq(base + degree);
      o.detune.value = (i - 1) * 7;
      o.connect(filter);
      o.start();
      osc.push(o);
    });

    filter.connect(gain);
    gain.connect(this.master);
    this.pad = { osc, gain };
  }

  private schedule(): void {
    const ctx = this.ctx;
    const track = this.track;
    if (!ctx || !track || !this.master) return;
    const eighth = 60 / track.bpm / 2;

    while (this.nextNoteTime < ctx.currentTime + 0.25) {
      this.playNote(track, this.step, this.nextNoteTime);
      this.step += 1;
      this.nextNoteTime += eighth;
    }
  }

  private playNote(track: EngineTrack, step: number, time: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const scale = SCALES[track.scale] ?? SCALES.minor;
    const pattern = ARP_PATTERNS[track.mood] ?? ARP_PATTERNS.melody;
    const degree = pattern[step % pattern.length];
    const octave = Math.floor(step / (pattern.length * 2)) % 2;
    const midi = track.root + scale[degree % scale.length] + octave * 12;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.exponentialRampToValueAtTime(0.16, time + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.42);

    const osc = ctx.createOscillator();
    osc.type = track.mood === "pulse" ? "square" : "triangle";
    osc.frequency.value = midiToFreq(midi);

    const delay = ctx.createDelay(1);
    delay.delayTime.value = (60 / track.bpm) * 0.75;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.32;
    const wet = ctx.createGain();
    wet.gain.value = 0.35;

    osc.connect(env);
    env.connect(this.master);
    env.connect(delay);
    delay.connect(feedback);
    feedback.connect(delay);
    delay.connect(wet);
    wet.connect(this.master);

    osc.start(time);
    osc.stop(time + 0.5);

    if (step % 2 === 0 && this.noise) {
      const hat = ctx.createBufferSource();
      hat.buffer = this.noise;
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 6200;
      const hGain = ctx.createGain();
      hGain.gain.setValueAtTime(track.mood === "pulse" ? 0.035 : 0.016, time);
      hGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.07);
      hat.connect(hp);
      hp.connect(hGain);
      hGain.connect(this.master);
      hat.start(time, Math.random());
      hat.stop(time + 0.09);
    }
  }
}
