import type { TileIndex } from '#core/types.ts';
import type { GameEvent, GameState } from '#rules/api.ts';
import type { Ruleset } from '#data/ruleset.ts';
import { AudioBuses } from './buses.ts';
import { combat, sounds } from './catalogue.ts';
import type { Bus, SoundId } from './catalogue.ts';
import { Music, ramp } from './music.ts';
import type { MusicContext } from './music.ts';
import { eventTile, needsCue, soundFor } from './routing.ts';

export type { Bus, MusicContext, SoundId };
export type CueSource = {
  subscribe(fn: (cue: { seq: number; cue: 'start' | 'impact' | 'end' }) => void): () => void;
};
type Locator = (tile: TileIndex) => { x: number; y: number; inViewport: boolean };
type Position = { tile?: TileIndex };
export interface AudioEngine {
  resume(): void;
  play(id: SoundId, opts?: Position): void;
  soundFor(event: GameEvent): SoundId | null;
  setVolume(bus: Bus, v: number): void;
  setMuted(bus: Bus, muted: boolean): void;
  setMusicContext(context: MusicContext): void;
  handleEvent(event: GameEvent): void;
  attachCueSource(source: CueSource): void;
  attachTileLocator(locate: Locator): void;
  dispose(): void;
}

type Mix = { gain: number; pan: number; rate: number };
type Stop = (fadeMs: number) => void;
type Voice = { id: SoundId; stop: Stop };
type Options = {
  now?: () => number;
  random?: () => number;
  human?: () => number;
  state?: () => Readonly<GameState>;
  rules?: Ruleset;
  era?: (civ: number) => MusicContext['era'];
  width?: () => number;
};
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const notify = (id: SoundId) => id === 'ui.alert' || id === 'ui.notify';
const isCombat = new Set<SoundId>(combat);

export class NullAudioEngine implements AudioEngine {
  protected readonly options: Options;
  constructor(options: Options = {}) {
    this.options = options;
  }
  resume() {}
  play(...args: Parameters<AudioEngine['play']>) {
    void args;
  }
  soundFor(event: GameEvent) {
    return soundFor(
      event,
      this.options.human?.() ?? 0,
      this.options.state?.(),
      this.options.rules,
      this.options.era,
    );
  }
  setVolume(...args: Parameters<AudioEngine['setVolume']>) {
    void args;
  }
  setMuted(...args: Parameters<AudioEngine['setMuted']>) {
    void args;
  }
  setMusicContext(...args: Parameters<AudioEngine['setMusicContext']>) {
    void args;
  }
  handleEvent(...args: Parameters<AudioEngine['handleEvent']>) {
    void args;
  }
  handleDelivery(...args: Parameters<AudioEngine['handleDelivery']>) {
    void args;
  }
  setMuteWhenHidden(...args: Parameters<AudioEngine['setMuteWhenHidden']>) {
    void args;
  }
  attachCueSource(...args: Parameters<AudioEngine['attachCueSource']>) {
    void args;
  }
  attachTileLocator(...args: Parameters<AudioEngine['attachTileLocator']>) {
    void args;
  }
  dispose() {}
}

abstract class Mixer extends NullAudioEngine {
  protected ready = false;
  protected hidden = false;
  protected readonly buses = new AudioBuses();
  protected readonly now = this.options.now ?? (() => performance.now());
  protected readonly random = this.options.random ?? Math.random;
  private readonly voices = new Set<Voice>();
  private readonly started = new Map<SoundId, number>();
  private readonly pending = new Map<
    number,
    { event: GameEvent; id: SoundId; tile: TileIndex | undefined; ai: boolean }
  >();
  private locator?: Locator;
  private unsubscribe: (() => void) | undefined;
  private combatTimes: number[] = [];
  private lastNotice = -Infinity;

  protected abstract start(id: SoundId, mix: Mix, done: () => void): Stop | undefined;
  override setVolume(bus: Bus, v: number) {
    this.buses.setVolume(bus, v);
  }
  override setMuted(bus: Bus, muted: boolean) {
    this.buses.setMuted(bus, muted);
  }
  override attachTileLocator(locate: Locator) {
    this.locator = locate;
  }
  override attachCueSource(source: CueSource) {
    this.unsubscribe?.();
    this.pending.clear();
    this.unsubscribe = source.subscribe(({ seq, cue }) => {
      const pending = this.pending.get(seq);
      if (!pending) return;
      const { event, id, tile, ai } = pending;
      if (cue !== 'end' && cue !== (event.type === 'CombatResolved' ? 'impact' : 'start')) return;
      this.pending.delete(seq);
      if (cue !== 'end') this.playSound(id, tile, ai);
    });
  }
  override handleEvent(event: GameEvent) {
    this.handleDelivery([event]);
  }
  override handleDelivery(events: readonly GameEvent[], ai = false) {
    const ordered = [...events].sort((a, b) => a.seq - b.seq);
    let jingle: SoundId | undefined;
    for (const event of ordered) {
      const id = this.soundFor(event);
      if (!id) continue;
      const tile = eventTile(event, this.options.state?.());
      if (needsCue(event)) {
        if (this.ready && !this.hidden && this.unsubscribe)
          this.pending.set(event.seq, { event, id, tile, ai });
      } else if (sounds[id].bus !== 'music') this.playSound(id, tile, ai);
      else if (!jingle || sounds[id].rank > sounds[jingle].rank) jingle = id;
    }
    if (jingle) this.play(jingle);
  }
  override play(id: SoundId, { tile }: Position = {}) {
    this.playSound(id, tile, false);
  }

  private playSound(id: SoundId, tile: TileIndex | undefined, ai: boolean) {
    if (!this.ready || this.hidden) return;
    const time = this.now();
    if (
      time - (this.started.get(id) ?? -Infinity) < 80 ||
      (notify(id) && time - this.lastNotice < 1000)
    )
      return;
    const capped = ai && isCombat.has(id);
    if (capped) {
      this.combatTimes = this.combatTimes.filter((at) => at > time - 1000);
      if (this.combatTimes.length >= 3) return;
    }
    const { bus, rank, gain, vary } = sounds[id];
    const music = bus === 'music';
    const pool = [...this.voices].filter((voice) => (sounds[voice.id].bus === 'music') === music);
    const full = pool.length >= (music ? 1 : 12);
    const victim = full ? pool.sort((a, b) => sounds[a.id].rank - sounds[b.id].rank)[0] : undefined;
    if (victim && sounds[victim.id].rank + Number(music) > rank) return;
    const point = bus === 'sfx' && tile !== undefined ? this.locator?.(tile) : undefined;
    const half = (this.options.width?.() ?? globalThis.innerWidth) / 2;
    const voice: Voice = { id, stop: () => {} };
    const stop = this.start(
      id,
      {
        gain: gain * (point?.inViewport === false ? 0.5 : 1),
        pan: point && half > 0 ? clamp((point.x - half) / half, -1, 1) * 0.5 : 0,
        rate: vary ? 1 + (2 * this.random() - 1) * 0.05 : 1,
      },
      () => {
        this.voices.delete(voice);
        if (music && ![...this.voices].some((active) => sounds[active.id].bus === 'music'))
          this.duck(false);
      },
    );
    if (!stop) return;
    voice.stop = stop;
    this.voices.add(voice);
    if (victim) {
      this.voices.delete(victim);
      victim.stop(music ? 150 : 0);
    }
    if (music) this.duck(true);
    if (capped) this.combatTimes.push(time);
    if (notify(id)) this.lastNotice = time;
    this.started.set(id, time);
  }
  protected duck(enabled: boolean) {
    void enabled;
  }
  override dispose() {
    this.ready = false;
    this.unsubscribe?.();
    this.unsubscribe = undefined;
    this.pending.clear();
    for (const voice of this.voices) voice.stop(0);
    this.voices.clear();
  }
}

export class RecordingAudioEngine extends Mixer {
  readonly records: { id: SoundId; bus: Bus; atMs: number }[] = [];
  private readonly endings = new Set<() => void>();
  override resume() {
    this.ready = true;
  }
  finishSounds() {
    for (const finish of this.endings) finish();
  }
  protected start(id: SoundId, _mix: Mix, done: () => void) {
    this.records.push({ id, bus: sounds[id].bus, atMs: this.now() });
    const finish = () => {
      this.endings.delete(finish);
      done();
    };
    this.endings.add(finish);
    return finish;
  }
}

export class WebAudioEngine extends Mixer {
  private context: AudioContext | undefined;
  private music: Music | undefined;
  private selection?: MusicContext;
  private readonly buffers = new Map<SoundId, AudioBuffer>();
  private muteWhenHidden = true;

  override resume() {
    if (this.context) return;
    const context = new AudioContext();
    this.context = context;
    this.buses.connect(context);
    this.music = new Music(context, this.buses.node('music'), this.random);
    this.music.hide(this.hidden);
    document.addEventListener('visibilitychange', this.visibility);
    this.visibility();
    void context
      .resume()
      .then(() => {
        if (this.context !== context) return;
        this.ready = true;
        if (this.selection) this.music?.update(this.selection);
        for (const id of Object.keys(sounds) as SoundId[]) void this.decode(context, id);
      })
      .catch(() => this.dispose());
  }
  private async decode(context: AudioContext, id: SoundId) {
    try {
      const response = await fetch(`/assets/audio/sfx/${id.replace('.', '_')}.mp3`);
      if (!response.ok) return;
      const buffer = await context.decodeAudioData(await response.arrayBuffer());
      if (this.context === context) this.buffers.set(id, buffer);
    } catch {
      return;
    }
  }
  override setMusicContext(context: MusicContext) {
    this.selection = context;
    if (this.ready) this.music?.update(context);
  }
  override setMuteWhenHidden(enabled: boolean) {
    this.muteWhenHidden = enabled;
    this.visibility();
  }
  private visibility = () => {
    const hidden = this.muteWhenHidden && document.hidden;
    if (hidden === this.hidden) return;
    this.hidden = hidden;
    this.buses.setHidden(hidden);
    this.music?.hide(hidden);
  };
  protected override duck(enabled: boolean) {
    if (this.context && this.music)
      ramp(this.music.duck.gain, this.context, enabled ? 0.35 : 1, enabled ? 150 : 800);
  }
  protected start(id: SoundId, mix: Mix, done: () => void) {
    const buffer = this.buffers.get(id),
      context = this.context;
    if (!buffer || !context) return undefined;
    const source = context.createBufferSource(),
      gain = context.createGain(),
      pan = context.createStereoPanner();
    source.buffer = buffer;
    source.playbackRate.value = mix.rate;
    gain.gain.value = mix.gain;
    pan.pan.value = mix.pan;
    source.connect(gain).connect(pan).connect(this.buses.node(sounds[id].bus));
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      pan.disconnect();
      done();
    };
    source.start();
    return (ms: number) => {
      if (ms) ramp(gain.gain, context, 0, ms);
      source.stop(context.currentTime + ms / 1000);
    };
  }
  override dispose() {
    super.dispose();
    document.removeEventListener('visibilitychange', this.visibility);
    this.music?.dispose();
    void this.context?.close();
    this.context = undefined;
    this.music = undefined;
    this.buffers.clear();
    this.buses.clear();
  }
}
