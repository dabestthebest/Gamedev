import type { Collector } from '../collectors.ts';
import { eventsOf, pct, row } from '../measure.ts';

export default {
  id: 'world',
  doc: 'world.md',
  collect(game, events) {
    if (game.setup?.difficulty !== 'diff.prince') return [];
    const sacks = eventsOf(events, 'CitySacked');
    const barbarian = game.majors.length + game.setup.cityStateCount + 1;
    const eureka = eventsOf(events, 'EurekaTriggered');
    const offers = eventsOf(events, 'VillageOfferMade');
    const rewards = eventsOf(events, 'VillageRewardGranted');
    const rows = [
      row('City sacks', sacks.length, undefined, 1),
      row('City sacks before T30', sacks.filter(({ turn }) => turn < 30).length, undefined, 0),
      row(
        'Camps cleared by majors before T80',
        eventsOf(events, 'CampDestroyed').filter(
          ({ by, turn }) => by < game.majors.length && turn < 80,
        ).length,
      ),
      row(
        'Eurekas from villages (%)',
        pct(eureka.filter(({ cause }) => cause === 'village').length, eureka.length),
      ),
    ];
    for (const { civ } of game.majors) {
      const combat = eventsOf(events, 'CombatResolved').find(
        ({ attacker, defender }) =>
          (attacker.civ === civ && defender.civ === barbarian) ||
          (defender.civ === civ && attacker.civ === barbarian),
      );
      const lost = eventsOf(events, 'UnitRemoved').filter(
        ({ owner, by, unitType }) =>
          owner === civ &&
          by === barbarian &&
          (unitType === 'unit.settler' || unitType === 'unit.builder'),
      );
      rows.push(row(`Seat ${civ}: first barbarian combat turn`, combat?.turn ?? null, 15, 30));
      rows.push(row(`Seat ${civ}: civilian losses to barbarians`, lost.length, undefined, 1));
    }
    for (const reward of [...new Set(offers.flatMap(({ options }) => options))].sort())
      rows.push(
        row(
          `${reward}: picked when offered (%)`,
          pct(
            rewards.filter((event) => event.reward === reward).length,
            offers.filter(({ options }) => options.includes(reward)).length,
          ),
        ),
      );
    for (const { turn, camps, campRaiders } of new Map(
      (game.watch ?? []).map((sample) => [sample.turn, sample]),
    ).values()) {
      rows.push(row(`T${turn}: live barbarian camps`, camps));
      rows.push(
        row(`T${turn}: live raiders per camp`, camps ? campRaiders / camps : null, undefined, 3),
      );
    }
    return rows;
  },
} satisfies Collector;
