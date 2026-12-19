import { expect, test, vi } from 'vitest';
import { RecordingAudioEngine, WebAudioEngine } from '#client/audio/index.ts';
import type { CueSource, SoundId } from '#client/audio/index.ts';
import type { GameEvent } from '#rules/api.ts';

const tech = (seq: number): GameEvent => ({
  seq,
  turn: 1,
  seenBy: [0],
  type: 'TechResearched',
  civ: 0,
  tech: 'tech.pottery',
  cause: 'research',
});

test('WP-165-AC1 ART-860: decoded effects use the deployment base path', async () => {
  const gain = { gain: {}, connect: () => gain };
  const fetchEffect = vi.fn(async () => ({ ok: false }));
  vi.stubEnv('BASE_URL', '/play/');
  vi.stubGlobal('fetch', fetchEffect);
  vi.stubGlobal(
    'Audio',
    class {
      pause() {}
      removeAttribute() {}
      load() {}
    },
  );
  vi.stubGlobal('document', {
    hidden: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  });
  vi.stubGlobal(
    'AudioContext',
    class {
      createGain = () => gain;
      createMediaElementSource = () => gain;
      resume = async () => {};
      close = async () => {};
    },
  );
  const audio = new WebAudioEngine();
  try {
    audio.resume();
    await Promise.resolve();
    expect(fetchEffect).toHaveBeenCalledWith('/play/assets/audio/sfx/ui_click.mp3');
  } finally {
    audio.dispose();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
});

test('WP-165-AC1 WP-165-AC2 WP-165-AC6 ART-860 ART-880: drops early, hidden-view and cooldown requests', () => {
  let now = 0;
  const audio = new RecordingAudioEngine({ now: () => now });
  audio.play('ui.click');
  audio.resume();
  expect(audio.records).toEqual([]);
  audio.handleEvent({ ...tech(1), seenBy: [1] });
  audio.play('ui.click');
  now = 79;
  audio.play('ui.click');
  now = 80;
  audio.play('ui.click');
  expect(audio.records).toEqual([
    { id: 'ui.click', bus: 'ui', atMs: 0 },
    { id: 'ui.click', bus: 'ui', atMs: 80 },
  ]);
});

test('WP-165-AC2 ART-880: full voice pool drops lower rank and evicts the oldest equal rank', () => {
  let time = 0;
  class Engine extends RecordingAudioEngine {
    readonly stopped: SoundId[] = [];
    protected override start(...args: Parameters<RecordingAudioEngine['start']>) {
      const stop = super.start(...args);
      return () => {
        this.stopped.push(args[0]);
        stop();
      };
    }
  }
  const audio = new Engine({ now: () => time });
  audio.resume();
  audio.play('sfx.melee_early');
  for (let i = 0; i < 11; i++) {
    audio.play('sfx.melee_metal');
    time += 80;
  }
  audio.play('ui.click');
  audio.play('sfx.arrow');
  expect(audio.stopped).toEqual(['sfx.melee_early']);
  expect(audio.records).toHaveLength(13);
});

test('WP-165-AC4 WP-165-AC5 ART-925: picks by rank and seq, with repeatable starts', () => {
  function run() {
    const audio = new RecordingAudioEngine({ now: () => 200, random: () => 0.5 });
    audio.resume();
    audio.handleDelivery([
      tech(0),
      { type: 'CivEraEntered', seq: 2, turn: 1, seenBy: [0], civ: 0, era: 'era.classical' },
    ]);
    audio.handleDelivery([tech(3)]);
    return audio.records;
  }
  expect(run()).toEqual([{ id: 'jingle.era', bus: 'music', atMs: 200 }]);
  expect(run()).toEqual(run());
});

test('WP-165-AC3 ART-895 ART-900: an AI cue uses event position, is capped, and end-only cues skip', () => {
  let cue: Parameters<CueSource['subscribe']>[0] | undefined;
  const audio = new RecordingAudioEngine({ now: () => 0 });
  audio.resume();
  audio.attachCueSource({
    subscribe(fn) {
      cue = fn;
      return () => {
        cue = undefined;
      };
    },
  });
  const positioned: number[] = [];
  audio.attachTileLocator((tile) => {
    positioned.push(tile);
    return { x: 640, y: 10, inViewport: true };
  });
  for (const [seq, unitType] of [
    'unit.warrior',
    'unit.archer',
    'unit.tank',
    'unit.artillery',
    'unit.bombard',
  ].entries()) {
    const attacker = {
      kind: 'unit',
      id: 2,
      civ: 1,
      tile: 10,
      unitType: unitType as `unit.${string}`,
      strength: 20,
      hpBefore: 100,
      damage: 10,
      hpAfter: 90,
      xp: 0,
      killed: false,
    } as const;
    audio.handleDelivery(
      [
        {
          type: 'CombatResolved',
          seq,
          turn: 1,
          seenBy: [0],
          kind: 'melee',
          attacker,
          defender: { ...attacker, id: 3, tile: 11 },
          rolls: [],
          wallsDamage: 0,
        },
      ],
      true,
    );
    cue?.({ seq, cue: seq === 4 ? 'end' : 'impact' });
  }
  expect(audio.records.map(({ id }) => id)).toEqual(['sfx.melee_early', 'sfx.arrow', 'sfx.tank']);
  expect(positioned).toEqual([11, 11, 11]);
});
