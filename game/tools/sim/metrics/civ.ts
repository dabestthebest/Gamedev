import type { Collector } from '../collectors.ts';
import { eventsOf, row } from '../measure.ts';

export default {
  id: 'civ',
  doc: 'civilizations.md',
  collect(game, events, _snapshots, rules) {
    const rows = [];
    for (const seat of game.majors) {
      const label = seat.civilization;
      if (label === 'civ.greece')
        rows.push(row('Greece 20th policy turn', seat.metrics.policy20?.turn ?? null, 150));
      if (label === 'civ.korea')
        rows.push(
          row(
            'Korea tech tree completion turn',
            eventsOf(events, 'TreeCompleted').find(({ civ }) => civ === seat.civ)?.turn ?? null,
            150,
          ),
        );
      if (label === 'civ.aztec') {
        rows.push(
          row(
            'Aztec city captures before T100',
            eventsOf(events, 'CityTransferred').filter(
              ({ turn, how, to }) => turn < 100 && how === 'captured' && to === seat.civ,
            ).length,
          ),
        );
        rows.push(
          row(
            'Aztec Builders gained from abilities',
            eventsOf(events, 'UnitCreated').filter(
              ({ owner, unitType, cause }) =>
                owner === seat.civ && unitType === 'unit.builder' && cause === 'ability',
            ).length,
          ),
        );
      }
      if (label === 'civ.rome')
        rows.push(row('Rome cities at T100', seat.samples[100]?.cities ?? null));
      if (label === 'civ.england')
        rows.push(
          row(
            'England routes at T150',
            game.watch?.find(({ civ, turn }) => civ === seat.civ && turn === 150)?.routes ?? null,
            undefined,
            7,
          ),
        );
      if (label === 'civ.arabia')
        rows.push(
          row(
            'Arabia religion founding turn',
            eventsOf(events, 'ReligionFounded').find(({ civ }) => civ === seat.civ)?.turn ?? null,
          ),
        );
      const profile = Object.values(rules?.aiProfiles?.leaders ?? {}).find(
        ({ civ }) => civ === label,
      );
      if (seat.samples[100] && profile) {
        const max = Math.max(...Object.values(profile.focusPref));
        const focus = seat.samples[100].focus;
        rows.push(
          row(
            `${label}: preferred focus at T100`,
            focus ? Number(profile.focusPref[focus] === max) : null,
          ),
        );
      }
    }
    return rows;
  },
} satisfies Collector;
