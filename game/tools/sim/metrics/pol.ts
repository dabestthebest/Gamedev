import type { Collector } from '../collectors.ts';
import type { GameEvent } from '#rules/api.ts';
import { eventsOf, pct, row } from '../measure.ts';

type PolicyCohort = 'tall' | 'wide' | 'with free policies' | 'without free policies';
export const policyCohortPrefix = (cohort: PolicyCohort) =>
  `Culture 20th policy (${cohort}): seat `;

function policyMilestones(events: readonly GameEvent[]) {
  const owners = new Map<number, number>();
  const progress = new Map<number, { adoptions: number; free: number }>();
  const milestones = new Map<number, { cities: number; free: number }>();
  for (const event of events) {
    if (event.type === 'CityFounded') owners.set(event.city, event.civ);
    else if (event.type === 'CityTransferred') owners.set(event.city, event.to);
    else if (event.type === 'CityRemoved') owners.delete(event.city);
    else if (event.type === 'PolicyAdopted') {
      const { civ, free } = event;
      const count = progress.get(civ) ?? { adoptions: 0, free: 0 };
      progress.set(civ, count);
      count.free += Number(free);
      if (++count.adoptions === 20)
        milestones.set(civ, {
          cities: [...owners.values()].filter((owner) => owner === civ).length,
          free: count.free,
        });
    }
  }
  return milestones;
}

export default {
  id: 'pol',
  doc: 'culture-policies.md',
  collect(game, events, _snapshots, rules) {
    const policies = eventsOf(events, 'PolicyAdopted');
    const works = eventsOf(events, 'GreatWorkCreated');
    const grants = eventsOf(events, 'EffectGranted');
    const legalism = grants.filter(
      ({ source, effect }) =>
        source.kind === 'policy' &&
        source.id === 'pol.tradition_legalism' &&
        effect.kind === 'building' &&
        Array.isArray(effect.params.buildings) &&
        effect.params.buildings.includes('bld.monument'),
    );
    const milestones = policyMilestones(events);
    const watch = rules?.constants.WATCH;
    const rows = [];
    for (const { civ, metrics, focus } of game.majors) {
      const adopted = policies.filter((event) => event.civ === civ);
      const twentieth = metrics.policy20;
      rows.push(row(`Seat ${civ}: first policy turn`, adopted[0]?.turn ?? null, 15, 22));
      if (adopted.some(({ policy }) => policy === 'pol.tradition_legalism'))
        rows.push(
          row(
            `Seat ${civ}: Legalism Monument grants`,
            legalism.filter(({ source }) => source.civ === civ).length,
            watch?.LEGALISM_MONUMENTS_MIN,
            watch?.LEGALISM_MONUMENTS_MAX,
          ),
        );
      if (twentieth?.focus === 'culture') {
        rows.push(row(`Seat ${civ}: culture-focus 20th policy turn`, twentieth.turn, 150, 170));
        const milestone = milestones.get(civ);
        if (milestone) {
          const { cities, free } = milestone;
          const cohort =
            cities === watch?.POLICY_TALL_CITY_COUNT
              ? 'tall'
              : watch?.POLICY_WIDE_CITY_COUNT_MIN !== undefined &&
                  watch.POLICY_WIDE_CITY_COUNT_MAX !== undefined &&
                  cities >= watch.POLICY_WIDE_CITY_COUNT_MIN &&
                  cities <= watch.POLICY_WIDE_CITY_COUNT_MAX
                ? 'wide'
                : null;
          if (cohort) rows.push(row(policyCohortPrefix(cohort) + civ, twentieth.turn));
          rows.push(
            row(
              policyCohortPrefix(free > 0 ? 'with free policies' : 'without free policies') + civ,
              twentieth.turn,
            ),
          );
        }
        for (const other of game.majors.filter(
          ({ focus, civ: id }) =>
            id !== civ &&
            focus.findLast(({ focusTurn }) => focusTurn <= twentieth.turn)?.focus !== 'culture',
        ))
          rows.push(
            row(
              `Seat ${other.civ}: policies at seat ${civ}'s 20th policy`,
              policies.filter((event) => event.civ === other.civ && event.turn <= twentieth.turn)
                .length,
              10,
              15,
            ),
          );
      }
      rows.push(row(`Seat ${civ}: Great Works`, works.filter((event) => event.civ === civ).length));
      if (focus?.at(-1)?.focus === 'domination' && game.lifetimeCulture) {
        const killCulture = grants.reduce(
          (sum, { target, effect, source }) =>
            target.kind === 'civ' &&
            target.civ === civ &&
            source.kind === 'policy' &&
            source.id === 'pol.honor_opener' &&
            effect.kind === 'culture' &&
            typeof effect.params.amount === 'number'
              ? sum + effect.params.amount
              : sum,
          0,
        );
        rows.push(
          row(
            `Seat ${civ}: Honor kill culture share (%)`,
            pct(killCulture, game.lifetimeCulture[civ] ?? 0),
            undefined,
            watch?.HONOR_CULTURE_MAX_PCT,
          ),
        );
      }
    }
    if (rules) {
      const tree = (policy: string) => rules.records[policy]?.tree;
      for (const id of rules.order.ptree ?? []) {
        const share = pct(
          policies.filter(({ policy }) => tree(policy) === id).length,
          policies.length,
        );
        rows.push(
          row(
            `${id}: policy adoption share (%)`,
            share,
            watch?.POLICY_TREE_SHARE_MIN_PCT,
            watch?.POLICY_TREE_SHARE_MAX_PCT,
          ),
        );
      }
      const first = new Map<number, (typeof policies)[number]>();
      const majors = new Set(game.majors.map(({ civ }) => civ));
      for (const adoption of policies)
        if (majors.has(adoption.civ) && !first.has(adoption.civ)) first.set(adoption.civ, adoption);
      rows.push(
        row(
          'Tradition share of first policies (%)',
          pct(
            [...first.values()].filter(({ policy }) => tree(policy) === 'ptree.tradition').length,
            first.size,
          ),
        ),
      );
    }
    const utopia = eventsOf(events, 'ProjectCompleted').findLast(
      ({ project }) => project === 'proj.utopia',
    );
    if (utopia) {
      const start = eventsOf(events, 'ProjectStarted').findLast(
        ({ project, city, seq }) =>
          project === utopia.project && city === utopia.city && seq < utopia.seq,
      );
      if (start) rows.push(row('Utopia build turns', utopia.turn - start.turn + 1, 9, 13));
    }
    return rows;
  },
} satisfies Collector;
