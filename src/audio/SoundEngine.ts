import type { GameSettings } from '../types/game';

const urls = import.meta.glob<string>('../assets/audio/*.m4a', { eager: true, query: '?url', import: 'default' });
const urlOf = (n: string) => urls[`../assets/audio/${n}.m4a`];

/** Müzik döngü süreleri (sn) — art/audio.py çıktısı. Dosya sonunda 0.5 sn'lik örtüşme payı vardır. */
const LOOPS = {
  title: 40,
  world1: 36.9231,
  world2: 41.7391,
  world3: 32.5424,
  world4: 43.6364,
  world5: 34.9091,
  boss: 29.0909,
};
export type Track = keyof typeof LOOPS;
const SFX = [
  'pop', 'shoot', 'bounce', 'snap', 'crack', 'boom', 'zap', 'fire', 'power', 'star', 'coin', 'core',
  'click', 'win', 'lose', 'boss_hit', 'whoosh',
] as const;
export type Sfx = (typeof SFX)[number];

class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxBus!: GainNode;
  private musicBus!: GainNode;
  private readonly buffers = new Map<string, Promise<AudioBuffer | null>>();
  private readonly ready = new Map<string, AudioBuffer>();
  private playing: { track: Track; src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private wanted: Track | null = null;
  private lastAt = new Map<string, number>();
  private s = { sfxVolume: 0.8, musicVolume: 0.45, muted: false };
  private background = false;

  /** İlk kullanıcı dokunuşunda çağrılır */
  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      const ctx = (this.ctx = new Ctor());
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -10;
      limiter.ratio.value = 6;
      limiter.connect(ctx.destination);
      this.sfxBus = ctx.createGain();
      this.musicBus = ctx.createGain();
      this.sfxBus.connect(limiter);
      this.musicBus.connect(limiter);
      this.applyVolumes();
      for (const n of SFX) void this.load(n);
      if (this.wanted) this.playMusic(this.wanted);
    }
    if (this.ctx.state === 'suspended' && !this.background) this.ctx.resume().catch(() => {});
  }

  private load(name: string): Promise<AudioBuffer | null> {
    let p = this.buffers.get(name);
    if (!p) {
      p = fetch(urlOf(name))
        .then((r) => r.arrayBuffer())
        .then((b) => this.ctx!.decodeAudioData(b))
        .then((b) => {
          this.ready.set(name, b);
          return b;
        })
        .catch(() => null);
      this.buffers.set(name, p);
    }
    return p;
  }

  syncSettings(x: Pick<GameSettings, 'sfxVolume' | 'musicVolume' | 'muted'>): void {
    this.s = { sfxVolume: x.sfxVolume, musicVolume: x.musicVolume, muted: x.muted };
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.sfxBus.gain.setTargetAtTime(this.s.muted ? 0 : this.s.sfxVolume * 0.8, t, 0.02);
    this.musicBus.gain.setTargetAtTime(this.s.muted ? 0 : this.s.musicVolume * 0.62, t, 0.08);
  }

  play(name: Sfx, volume = 1, rate = 1): void {
    const ctx = this.ctx;
    const buf = this.ready.get(name);
    if (!ctx || !buf || this.s.muted || ctx.state !== 'running') return;
    // Aynı anda yığılan aynı sesler kulağı yormasın
    const now = ctx.currentTime;
    if (now - (this.lastAt.get(name) ?? -1) < 0.018) return;
    this.lastAt.set(name, now);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const g = ctx.createGain();
    g.gain.value = volume;
    src.connect(g).connect(this.sfxBus);
    src.start();
  }

  playMusic(track: Track): void {
    this.wanted = track;
    if (!this.ctx || this.playing?.track === track) return;
    void this.load(track).then((buf) => {
      const ctx = this.ctx;
      if (!buf || !ctx || this.wanted !== track || this.playing?.track === track) return;
      this.fadeOut();
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.loopStart = 0.2;
      src.loopEnd = 0.2 + LOOPS[track];
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.9);
      src.connect(gain).connect(this.musicBus);
      src.start(0, 0.2);
      this.playing = { track, src, gain };
    });
  }

  /** Duraklatma ve sonuç ekranında müzik kısılır, kesilmez */
  duck(on: boolean): void {
    if (this.ctx && this.playing) this.playing.gain.gain.setTargetAtTime(on ? 0.35 : 1, this.ctx.currentTime, 0.2);
  }

  private fadeOut(): void {
    if (!this.ctx || !this.playing) return;
    const { src, gain } = this.playing;
    gain.gain.cancelScheduledValues(this.ctx.currentTime);
    gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.22);
    src.stop(this.ctx.currentTime + 1.2);
    this.playing = null;
  }

  /** Uygulama arka planda ya da reklam açıkken bütün ses durur */
  suspendForBackground(): void {
    this.background = true;
    if (this.ctx?.state === 'running') this.ctx.suspend().catch(() => {});
  }

  resumeFromBackground(): void {
    this.background = false;
    if (this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }
}

export const soundEngine = new SoundEngine();
