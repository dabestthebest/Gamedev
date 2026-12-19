export const buses = ['master', 'music', 'sfx', 'ui', 'ambience'] as const;
export type Bus = (typeof buses)[number];

export const audioAssetUrl = (directory: 'music' | 'sfx', name: string) =>
  `${import.meta.env.BASE_URL}assets/audio/${directory}/${name}.mp3`;

export const combat = [
  'sfx.melee_early',
  'sfx.melee_metal',
  'sfx.ram',
  'sfx.arrow',
  'sfx.crossbow',
  'sfx.throw',
  'sfx.bombard',
  'sfx.musket',
  'sfx.cannon',
  'sfx.artillery',
  'sfx.machinegun',
  'sfx.tank',
  'sfx.shipguns',
  'sfx.missile',
] as const;
const groups = [
  [
    'ui',
    1,
    0,
    -6,
    [
      'ui.click',
      'ui.toggle',
      'ui.tab',
      'ui.open',
      'ui.close',
      'ui.select',
      'ui.end_turn',
      'ui.turn_start',
      'ui.faith',
      'ui.coins',
      'ui.envoy',
    ],
  ],
  ['ui', 2, 0, -6, ['ui.error', 'ui.confirm', 'ui.peace']],
  ['ui', 2, 0, 0, ['ui.notify', 'ui.alert', 'ui.policy']],
  ['sfx', 1, 1, -6, ['sfx.move_foot', 'sfx.move_hoof', 'sfx.move_wheel', 'sfx.move_naval']],
  ['sfx', 2, 1, 0, combat],
  [
    'sfx',
    2,
    1,
    0,
    [
      'sfx.unit_death',
      'sfx.walls',
      'sfx.city_razed',
      'sfx.pillage',
      'sfx.improvement',
      'sfx.district',
    ],
  ],
  ['sfx', 2, 0, 0, ['sfx.promote', 'sfx.upgrade']],
  ['sfx', 1, 0, 0, ['sfx.religion_spread', 'sfx.trade']],
  [
    'sfx',
    3,
    0,
    0,
    [
      'sfx.city_founded',
      'sfx.choir',
      'sfx.bell_war',
      'sfx.bell_loss',
      'sfx.bell_dark',
      'sfx.bell_eliminated',
      'sfx.bell_warning',
    ],
  ],
  ['music', 1, 0, 0, ['jingle.tech', 'jingle.eureka']],
  ['music', 2, 0, 0, ['jingle.gp_activated', 'jingle.gp_recruited']],
  [
    'music',
    3,
    0,
    0,
    ['jingle.natural_wonder', 'jingle.civs_met', 'jingle.quest', 'jingle.village', 'jingle.camp'],
  ],
  ['music', 4, 0, 0, ['jingle.city_captured', 'jingle.project']],
  ['music', 5, 0, 0, ['jingle.era', 'jingle.world_era', 'jingle.golden', 'jingle.heroic']],
  ['music', 6, 0, 0, ['stinger.wonder']],
] as const;

export type SoundId = (typeof groups)[number][4][number];
export const sounds = Object.fromEntries(
  groups.flatMap(([bus, rank, vary, db, ids]) =>
    ids.map((id) => [id, { bus, rank, vary, gain: 10 ** (db / 20) }]),
  ),
) as Record<SoundId, { bus: 'ui' | 'sfx' | 'music'; rank: number; vary: number; gain: number }>;

export const playlists: Readonly<Record<string, readonly string[]>> = {
  ancient: ['ancient-rite', 'desert-city', 'lord-of-the-land', 'eastern-thought'],
  classical: ['teller-of-the-tales', 'ishikari-lore', 'angevin'],
  medieval: ['the-britons', 'minstrel-guild', 'village-consort', 'thatched-villagers'],
  renaissance: [
    'pippin-the-hunchback',
    'master-of-the-feast',
    'virtutes-instrumenti',
    'procession-of-the-king',
  ],
  industrial: ['majestic-hills', 'egmont-overture', 'industrial-cinematic'],
  modern: ['inspired', 'impact-prelude', 'lost-frontier', 'invariance'],
  war: ['crusade', 'five-armies', 'heroic-age', 'black-vortex'],
};
