import { earned, on } from './check.ts';

export const check = on(['DistrictCompleted'], (state, ctx, event) => {
  return (event.adjacency ?? 0) >= (ctx.rules.constants.ERA?.ERA_HIGH_ADJACENCY ?? 40)
    ? earned(
        state.cities[event.city]?.owner,
        (ctx.rules.records[event.district]?.replaces as string | undefined) ?? event.district,
      )
    : [];
});
