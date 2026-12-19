import { buses } from './catalogue.ts';
import type { Bus } from './catalogue.ts';
import { ramp } from './music.ts';

const defaults = { master: 80, music: 60, sfx: 80, ui: 70, ambience: 60 };

export class AudioBuses {
  private readonly volume = { ...defaults };
  private readonly muted = new Set<Bus>();
  private readonly nodes = new Map<Bus, GainNode>();
  private context: AudioContext | undefined;
  private hidden = false;

  gain(bus: Bus) {
    return this.muted.has(bus) || (bus === 'master' && this.hidden)
      ? 0
      : (this.volume[bus] / 100) ** 2;
  }
  connect(context: AudioContext) {
    this.context = context;
    for (const bus of buses) {
      const node = context.createGain();
      node.gain.value = this.gain(bus);
      node.connect(this.nodes.get('master') ?? context.destination);
      this.nodes.set(bus, node);
    }
  }
  node(bus: Bus) {
    return this.nodes.get(bus)!;
  }
  setVolume(bus: Bus, value: number) {
    if (!Number.isFinite(value)) return;
    this.volume[bus] = Math.max(0, Math.min(100, value));
    this.apply(bus);
  }
  setMuted(bus: Bus, muted: boolean) {
    if (muted) this.muted.add(bus);
    else this.muted.delete(bus);
    this.apply(bus);
  }
  setHidden(hidden: boolean) {
    if (hidden === this.hidden) return;
    this.hidden = hidden;
    this.apply('master', 300);
  }
  private apply(bus: Bus, ms = 0) {
    const node = this.nodes.get(bus);
    if (node && this.context) ramp(node.gain, this.context, this.gain(bus), ms);
  }
  clear() {
    this.context = undefined;
    this.nodes.clear();
  }
}
