/// <reference types="vite/client" />
import type { Ruleset } from '#data/ruleset.ts';
import { strings } from '#client/state/strings.ts';
import { contentLabel } from './economyChoices.ts';

const key = (id: string, suffix: string) => `${id.toUpperCase().replace('.', '_')}_${suffix}`;
export const empireName = (id: string) => strings[key(id, 'NAME')] ?? contentLabel(id);
export const empireDescription = (id: string) => strings[key(id, 'DESC')];
export const leaderAgenda = (id: string) => ({
  name: strings[key(id, 'AGENDA_NAME')],
  description: strings[key(id, 'AGENDA_DESC')],
});
const traits = ['expansion', 'aggression', 'science', 'builder', 'loyalty'] as const;

export function personalityWords(rules: Ruleset, leader: string) {
  const base = rules.leaders?.[leader]?.aiPersonality;
  const low = rules.constants.CIV?.PERSONALITY_WORD_LOW;
  const high = rules.constants.CIV?.PERSONALITY_WORD_HIGH;
  if (!base || typeof base !== 'object' || low === undefined || high === undefined) return [];
  return traits.flatMap((trait) => {
    const value = (base as Partial<Record<(typeof traits)[number], unknown>>)[trait];
    if (typeof value !== 'number') return [];
    const key = value < low ? 'UI_PERS_LOW' : value > high ? 'UI_PERS_HIGH' : 'UI_PERS_MODERATE';
    return [{ trait, word: strings[key] }];
  });
}
export const agendaReason = (id: string, params?: Readonly<Record<string, string | number>>) =>
  (strings[id] ?? id).replace(/\{(\w+)\}/g, (placeholder, name: string) => {
    const param = params?.[name];
    return typeof param === 'string' ? (strings[param] ?? param) : String(param ?? placeholder);
  });
export const envoyLabel = (cityState: string, count: number) =>
  (strings.BD_CITY_STATE_ENVOYS ?? '{cityState} ({count} envoys)')
    .replace('{cityState}', cityState)
    .replace('{count}', String(count));

export function contentEntry(rules: Ruleset, id: string) {
  const row = rules.records[id];
  const prerequisites = id.startsWith('tech.') ? row?.prerequisites : row?.requires;
  const unlockedBy = new Set<string>(
    Array.isArray(prerequisites) ? prerequisites.filter((key) => typeof key === 'string') : [],
  );
  for (const tech of rules.order.tech ?? []) {
    const unlocks = rules.records[tech]?.unlocks;
    if (Array.isArray(unlocks) && unlocks.includes(id)) unlockedBy.add(tech);
  }
  if (!row && unlockedBy.size === 0) return undefined;
  return {
    id,
    name: empireName(id),
    description: empireDescription(id),
    era: typeof row?.era === 'string' ? empireName(row.era) : undefined,
    unlockedBy: [...unlockedBy].map(empireName),
  };
}

export const eurekaDescriptions: Readonly<Record<string, string | undefined>> = {
  'tech.sailing':
    'Found a city whose City Center is adjacent to a Coast or Ocean tile (the capital counts).',
  'tech.astrology': 'Discover a natural wonder (any tile of it becomes revealed to you).',
  'tech.writing': 'Meet another major civilization or a city-state.',
  'tech.masonry': 'Own a Quarry.',
  'tech.bronze_working': 'Your units have killed 3 barbarian units (cumulative).',
  'tech.archery': 'One of your units kills an enemy unit (barbarians count).',
  'tech.the_wheel': 'Own a Mine on a resource tile.',
  'tech.currency': 'Have an active trade route.',
  'tech.drama_poetry': 'Complete a world wonder, or own 3 Monuments.',
  'tech.mathematics':
    'Own completed specialty districts of 3 different types, or own Ancient Walls.',
  'tech.iron_working':
    'Own a Mine on Iron, or your melee-class units have killed 2 units (cumulative).',
  'tech.horseback_riding': 'Own a Pasture.',
  'tech.shipbuilding': 'Own 2 naval units, or own 2 Fishing Boats.',
  'tech.theology': 'Found a religion, or own 3 Shrines.',
  'tech.apprenticeship': 'Own 3 Mines.',
  'tech.machinery': 'Own 3 ranged-class units, or own an Aqueduct.',
  'tech.chivalry': 'Own 3 light or heavy cavalry units.',
  'tech.education': 'Recruit a Great Scientist, or own 3 Libraries.',
  'tech.castles':
    'Have adopted 6 social policies, or one of your anti-cavalry units kills a light or heavy cavalry unit.',
  'tech.printing_press': 'Own 2 Universities.',
  'tech.banking': 'Own 2 Markets.',
  'tech.gunpowder': 'Own an Armory, or own 2 Encampments.',
  'tech.metallurgy': 'Own 2 siege-class units, or have walls of any tier in 3 cities.',
  'tech.navigation': 'Reveal a tile of a second continent, or own 2 Harbors.',
  'tech.mass_production': 'Own a Lumber Mill.',
  'tech.scientific_theory': 'Own 3 Universities.',
  'tech.industrialization': 'Own 2 Workshops.',
  'tech.ballistics': 'Own 2 Bombards.',
  'tech.military_science': 'One of your heavy cavalry units kills a unit.',
  'tech.steam_power': 'Own 2 Shipyards.',
  'tech.rifling': 'Own a Mine on Niter, or own 3 Musketmen.',
  'tech.electricity': 'Own 3 Theater Squares, or own 2 Caravels or Frigates (in any mix).',
  'tech.steel': 'Own a Mine on Coal and own an Ironclad.',
  'tech.replaceable_parts': 'Own 3 Line Infantry.',
  'tech.chemistry': 'Be in an alliance or a defensive pact with another major civilization.',
  'tech.combustion': 'Own an Oil Well, or own 2 Battleships.',
  'tech.rocketry': 'Recruit a Modern-era Great Scientist, or own 2 Research Labs.',
};
