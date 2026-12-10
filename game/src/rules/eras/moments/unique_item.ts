import { earned, on } from './check.ts';

export const check = on(
  ['ItemProduced', 'ItemPurchased', 'BuildingCompleted', 'DistrictCompleted'],
  (state, ctx, event) => {
    const civ = state.cities[event.city]?.owner;
    const id =
      'item' in event
        ? event.item.kind === 'unit'
          ? event.item.id
          : null
        : 'building' in event
          ? event.building
          : event.district;
    const row = id ? ctx.rules.records[id] : undefined;
    return civ !== undefined && row?.replaces && row.civ === state.civs[civ]?.civType
      ? earned(civ)
      : [];
  },
);
