import type { GameEvent } from '#rules/api.ts';
import { playlists } from './catalogue.ts';

export type MusicContext = {
  screen: 'menu' | 'game';
  era: `era.${string}`;
  atWar: boolean;
  ended: Extract<GameEvent, { type: 'GameEnded' }> | null;
};

const fadeIn = 1000,
  fadeOut = 1000,
  gap = 3000;
export function ramp(param: AudioParam, context: AudioContext, value: number, ms: number) {
  if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(context.currentTime);
  else {
    const current = param.value;
    param.cancelScheduledValues(context.currentTime);
    param.setValueAtTime(current, context.currentTime);
  }
  param.linearRampToValueAtTime(value, context.currentTime + ms / 1000);
}

function wanted(ctx: MusicContext) {
  if (ctx.screen === 'menu') return 'reign';
  if (ctx.ended) {
    if (ctx.ended.humanResult !== 'victory') return 'news-of-sorrow';
    return ctx.ended.victoryType === 'science' ? 'fanfare-for-space' : 'egmont-overture-finale';
  }
  return ctx.atWar ? 'war' : ctx.era.slice(4);
}

export class Music {
  readonly element = new Audio();
  private readonly bags = new Map<string, string[]>();
  private readonly last = new Map<string, string>();
  private current?: MusicContext;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private failures = 0;
  private generation = 0;
  private blocked = false;
  private resumeTransition = false;
  private completed: MusicContext['ended'] = null;
  private activeEnd?: MusicContext['ended'];
  private playing = false;
  readonly duck: GainNode;
  private readonly fade: GainNode;
  private readonly context: AudioContext;
  private readonly random: () => number;

  constructor(context: AudioContext, output: GainNode, random: () => number) {
    this.context = context;
    this.random = random;
    this.element.preload = 'none';
    this.duck = context.createGain();
    this.fade = context.createGain();
    context
      .createMediaElementSource(this.element)
      .connect(this.fade)
      .connect(this.duck)
      .connect(output);
    this.element.onended = () => {
      this.playing = false;
      if (this.activeEnd) this.completed = this.activeEnd;
      if (!this.timer) this.schedule(gap);
    };
    this.element.onplaying = () => {
      this.failures = 0;
    };
    this.element.onerror = () => this.failed();
  }

  update(next: MusicContext) {
    const previous = this.current;
    if (
      previous &&
      previous.screen === next.screen &&
      previous.era === next.era &&
      previous.atWar === next.atWar &&
      previous.ended === next.ended
    )
      return;
    this.current = next;
    this.failures = 0;
    if (
      !previous ||
      previous.screen !== next.screen ||
      (next.ended && previous.ended !== next.ended) ||
      (!previous.ended && !previous.atWar && next.atWar)
    ) {
      this.completed = null;
      if (this.playing) ramp(this.fade.gain, this.context, 0, fadeOut);
      this.schedule(this.playing ? fadeOut : 0);
    } else if (!this.playing && !this.timer) {
      this.schedule(previous.ended && !next.ended ? gap : 0);
    }
  }

  hide(hidden: boolean) {
    this.blocked = hidden;
    if (hidden) this.element.pause();
    else if (this.resumeTransition) {
      this.resumeTransition = false;
      this.schedule(0);
    } else if (this.playing) this.play();
    else if (!this.timer && this.failures < 3) this.schedule(0);
  }

  private schedule(ms: number) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = undefined;
      if (!this.current) return;
      if (this.blocked) {
        this.resumeTransition = true;
        return;
      }
      if (
        this.current.screen === 'game' &&
        this.current.ended &&
        this.current.ended === this.completed
      )
        return;
      const list = wanted(this.current);
      const tracks = playlists[list];
      let bag = this.bags.get(list);
      if (tracks && !bag?.length) {
        bag = [...tracks];
        for (let i = bag.length - 1; i > 0; i--) {
          const j = Math.floor(this.random() * (i + 1));
          [bag[i], bag[j]] = [bag[j]!, bag[i]!];
        }
        if (bag.length > 1 && bag.at(-1) === this.last.get(list)) {
          const first = bag.length - 1;
          [bag[first], bag[first - 1]] = [bag[first - 1]!, bag[first]!];
        }
        this.bags.set(list, bag);
      }
      const track = bag?.pop() ?? list;
      this.activeEnd = this.current.screen === 'game' ? this.current.ended : null;
      this.last.set(list, track);
      this.generation++;
      this.element.loop = list === 'reign';
      this.fade.gain.cancelScheduledValues(this.context.currentTime);
      this.fade.gain.setValueAtTime(0, this.context.currentTime);
      this.element.src = `${import.meta.env.BASE_URL}assets/audio/music/${track}.mp3`;
      this.playing = true;
      this.play();
      ramp(this.fade.gain, this.context, 1, fadeIn);
    }, ms);
  }

  private play() {
    const generation = this.generation;
    void this.element.play().catch(() => {
      if (generation === this.generation && !this.blocked) this.failed();
    });
  }

  private failed() {
    if (!this.playing) return;
    this.playing = false;
    if (++this.failures < 3) this.schedule(1000);
  }

  dispose() {
    clearTimeout(this.timer);
    this.playing = false;
    this.generation++;
    this.element.pause();
    this.element.removeAttribute('src');
    this.element.load();
  }
}
