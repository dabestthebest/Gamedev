import { earned, on } from './check.ts';

export const check = on(['UnitRemoved'], (state, ctx, event) => {
  const cls = ctx.rules.records[event.unitType]?.class;
  return event.cause === 'killed' &&
    state.civs[event.owner]?.kind !== 'barbarian' &&
    typeof cls === 'string' &&
    !['uclass.civilian', 'uclass.religious', 'uclass.great_person'].includes(cls)
    ? earned(event.by)
    : [];
});
