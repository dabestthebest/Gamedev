import type { Ruleset } from '#data/ruleset.ts';
import type { EventType, GameEvent, GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { DedicationId, MomentId } from '#rules/state/ids.ts';
import { eraIndex, initialEra } from './ages.ts';
import { momentChecks } from './moments/index.ts';
import type { CivEra, EraTally } from './slice.ts';
import { eraAudience, livingMajors } from './world.ts';

interface Moment {
  id: MomentId;
  subject: string | null;
  score: number | null;
  limit: 'each' | 'once' | 'first' | 'maxPerTurn' | 'oncePerEra';
  limitN: number | null;
  dedication: DedicationId | null;
  eraFrom: string;
  eraTo: string;
  triggers: EventType[];
}

const tallyKinds: Partial<Record<MomentId, keyof EraTally>> = {
  'moment.ded_district': 'districts',
  'moment.ded_eureka': 'eurekas',
  'moment.ded_trade_route': 'routes',
  'moment.ded_kill': 'kills',
  'moment.ded_city_captured': 'captures',
};
const sortedAdd = (keys: string[], key: string) => {
  keys.push(key);
  keys.sort();
};

function tally(data: CivEra, moment: Moment, subject: string | null) {
  const kind = tallyKinds[moment.id];
  if (!kind) return;
  const key = `tally.${kind}`;
  if (kind === 'routes' || kind === 'captures') {
    const unique = `${key}/${subject}`;
    if (data.eraOnce.includes(unique)) return;
    sortedAdd(data.eraOnce, unique);
  }
  if (kind === 'kills') {
    const count = data.turnCounts.counts[key] ?? 0;
    if (count >= (moment.limitN ?? 0)) return;
    data.turnCounts.counts[key] = count + 1;
  }
  data.tally[kind]++;
}

function takeLimit(state: GameState, data: CivEra, civ: number, moment: Moment, key: string) {
  if (moment.limit === 'first') {
    const firsts = state.eras.firsts[key] ?? [];
    if (
      firsts.some(([id]) => id === civ) ||
      firsts.filter(([, turn]) => turn < state.meta.turn).length >= (moment.limitN ?? 0)
    )
      return false;
    state.eras.firsts[key] = [...firsts, [civ, state.meta.turn]];
  } else if (moment.limit === 'maxPerTurn') {
    const count = data.turnCounts.counts[moment.id] ?? 0;
    if (count >= (moment.limitN ?? 0)) return false;
    data.turnCounts.counts[moment.id] = count + 1;
  } else if (moment.limit !== 'each') {
    const keys = moment.limit === 'once' ? data.once : data.eraOnce;
    if (keys.includes(key)) return false;
    sortedAdd(keys, key);
  }
  return true;
}

function eventTile(state: Readonly<GameState>, event: GameEvent) {
  if ('tile' in event) return event.tile;
  const city =
    event.type === 'TradeRouteChanged'
      ? state.trade.routes[event.route]?.origin
      : event.type === 'TradeRouteStarted'
        ? event.origin
        : 'city' in event
          ? event.city
          : undefined;
  return city === undefined ? null : (state.cities[city]?.tile ?? null);
}

function eventSubject(event: GameEvent) {
  if (event.type === 'EffectGranted') return event.source.id;
  if (event.type === 'ReligionFounded' || event.type === 'ReligionEnhanced') return event.religion;
  if (event.type === 'ItemProduced' || event.type === 'ItemPurchased')
    return 'id' in event.item ? event.item.id : null;
  for (const key of [
    'wonder',
    'district',
    'building',
    'project',
    'person',
    'tech',
    'reward',
    'belief',
    'tree',
    'unitType',
    'era',
  ] as const) {
    const subject = (event as unknown as Partial<Record<typeof key, unknown>>)[key];
    if (typeof subject === 'string') return subject;
  }
  return null;
}

export function onMomentEvent(state: GameState, event: GameEvent, ctx: RulesContext<Ruleset>) {
  const { rules } = ctx;
  const current = eraIndex(rules, state.eras.world);
  const majors = new Set(livingMajors(state));
  const matches = (rules.order.moment ?? []).flatMap((id) => {
    const moment = rules.records[id] as unknown as Moment;
    if (!moment.triggers.includes(event.type)) return [];
    return (momentChecks[id as keyof typeof momentChecks]?.(state, ctx, event) ?? []).map(
      (match) => ({ ...match, moment }),
    );
  });
  for (const { civ, subject, moment } of matches.sort((a, b) => a.civ - b.civ)) {
    if (!majors.has(civ)) continue;
    const data = (state.eras.civs[civ] ??= initialEra(rules));
    if (data.turnCounts.turn !== state.meta.turn)
      data.turnCounts = { turn: state.meta.turn, counts: {} };
    tally(data, moment, subject);
    if (current < eraIndex(rules, moment.eraFrom) || current > eraIndex(rules, moment.eraTo))
      continue;
    if (
      moment.dedication &&
      (data.dedicationChoice || !data.dedications.includes(moment.dedication))
    )
      continue;
    const base =
      moment.score ?? (event.type === 'EffectGranted' ? Number(event.effect.params.eraScore) : 0);
    const score =
      moment.dedication && (data.age === 'golden' || data.age === 'heroic')
        ? Math.floor((base * (rules.constants.ERA?.DEDICATION_GOLDEN_SCORE_PCT ?? 0)) / 100)
        : base;
    if (score <= 0 || !Number.isSafeInteger(score)) continue;
    const key = moment.subject ? `${moment.id}/${subject}` : moment.id;
    if (!takeLimit(state, data, civ, moment, key)) continue;
    data.score += score;
    ctx.emit(
      {
        type: 'MomentEarned',
        civ,
        moment: moment.id,
        score,
        tile: eventTile(state, event),
        subject: subject ?? eventSubject(event),
        era: state.eras.world,
      },
      eraAudience(state, civ, moment.limit === 'first'),
    );
  }
}
