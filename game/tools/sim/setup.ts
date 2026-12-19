import { rngFor, shuffle } from '#core/rng.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameSetup } from '#rules/api.ts';
import { mapSize } from '#rules/setup.ts';

type Size = 'small' | 'medium' | 'large';
type Map = 'continents' | 'pangaea';
type Majors = 2 | 3 | 4;
export type SetupOptions = {
  seed: string;
  size?: Size | undefined;
  type?: Map | undefined;
  civs?: Majors | undefined;
  difficulty?: GameSetup['difficulty'] | undefined;
  gate?: string | undefined;
  focus?: 'auto' | 'preferred';
  flags?: Record<string, boolean>;
};

const mc4 = ['medium', 'continents', 4] as const;
const mc3 = ['medium', 'continents', 3] as const;
const lc4 = ['large', 'continents', 4] as const;
const lc3 = ['large', 'continents', 3] as const;
const lp3 = ['large', 'pangaea', 3] as const;
const mp4 = ['medium', 'pangaea', 4] as const;
const sp3 = ['small', 'pangaea', 3] as const;
const sc2 = ['small', 'continents', 2] as const;
const matrix = [
  mc4,
  mc3,
  lc4,
  sc2,
  mp4,
  mc4,
  sp3,
  lc3,
  mc3,
  ['medium', 'pangaea', 2],
  mc4,
  lc4,
  sp3,
  mp4,
  mc3,
  sc2,
  lp3,
  mc4,
  lc4,
  mc4,
] as const;
const focuses = ['science', 'culture', 'domination'] as const;
export const difficultyGamesPerLevel = 60;

export function simulationSetup(rules: Ruleset, options: SetupOptions, g: number): GameSetup {
  const limit = Math.min(
    4,
    mapSize(rules, `mapsize.${options.size ?? 'medium'}`)?.civsMax ?? 4,
  ) as Majors;
  const defaults =
    options.gate === 'nightly' || options.gate === 'calibration'
      ? matrix[g % matrix.length]!
      : (['medium', 'continents', options.gate === 'difficulty' ? limit : undefined] as const);
  const size = options.size ?? defaults[0];
  const type = options.type ?? defaults[1];
  const civs = options.civs ?? defaults[2] ?? ({ small: 2, medium: 3, large: 4 } as const)[size];
  const profiles = Object.values(rules.aiProfiles?.leaders ?? {});
  const roster = shuffle(
    rngFor(options.seed, 'sim', g),
    profiles.map(({ civ }) => civ as GameSetup['players'][number]['civType']),
  );
  const players: GameSetup['players'] = [];
  for (let seat = 0; seat < civs; seat++) {
    const desired = focuses[(g + seat) % focuses.length]!;
    const index =
      options.focus === 'preferred'
        ? roster.findIndex((civ) => {
            const pref = profiles.find(({ civ: id }) => id === civ)?.focusPref;
            return pref && focuses.reduce((a, b) => (pref[a] >= pref[b] ? a : b)) === desired;
          })
        : 0;
    const civType = index < 0 ? undefined : roster.splice(index, 1)[0];
    if (civType === undefined)
      throw new Error(`No unused civilization for seat ${seat} (${desired})`);
    players.push({ civType, human: false });
  }
  return {
    seed: `sim-${options.seed}-${g}`,
    mapSize: `mapsize.${size}`,
    mapType: `maptype.${type}`,
    difficulty:
      options.difficulty ??
      (options.gate === 'difficulty'
        ? g < difficultyGamesPerLevel
          ? 'diff.chieftain'
          : 'diff.emperor'
        : 'diff.prince'),
    players,
    cityStateCount: { 2: 3, 3: 5, 4: 6 }[civs],
    barbarians: 'normal',
    villages: true,
    victories: { domination: true, science: true, culture: true },
    religionLimit: 'standard',
    startQuality: 'balanced',
    flags: {
      continentsTwoPlusTwo: false,
      noVictory: false,
      aiFocusPreferred: false,
      ...options.flags,
      ...(options.focus === 'preferred' ? { aiFocusPreferred: true } : {}),
    },
  };
}
