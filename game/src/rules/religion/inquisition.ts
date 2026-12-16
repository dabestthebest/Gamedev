import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf } from '#rules/_generated/registry.ts';
import { religiousPrice, religiousQuote } from '#rules/cities/religiousPrice.ts';
import { addFaith } from '#rules/engine/treasury.ts';
import type { CommandHandler } from '#rules/engine/types.ts';
import { createCityReligion, recomputeFollowers } from './followers.ts';
import { stateReligion } from './founding.ts';

const refuse = (reason: string) => ({ ok: false as const, reason, params: {} });
const opposed = (key: string, religion: string | null) => key !== 'none' && key !== religion;

export const launchInquisition: CommandHandler<CommandOf<'LaunchInquisition'>, Ruleset> = {
  validate(state, { civ, city }, ctx) {
    if (state.civs[civ]?.kind !== 'major') return refuse('ERR_ENGINE_UNIMPLEMENTED_COMMAND');
    const record = state.religion.cities[city];
    if ((record?.inquisitionReadyTurn ?? 0) > state.meta.turn)
      return refuse('ERR_REL_INQUISITION_COOLDOWN');
    const religion = stateReligion(state, civ);
    if (
      !Object.entries(record?.pressure ?? {}).some(
        ([key, pressure]) => opposed(key, religion) && pressure > 0,
      )
    )
      return refuse('ERR_REL_NOTHING_TO_PURGE');
    if (state.civs[civ]!.faith < religiousPrice(state, ctx, state.cities[city]!, 'inquisition'))
      return refuse('ERR_REL_NOT_ENOUGH_FAITH');
    return { ok: true };
  },
  apply(state, { civ, city }, ctx) {
    const target = state.cities[city]!;
    const record = createCityReligion(state, ctx, city);
    const religion = stateReligion(state, civ);
    const rel = ctx.rules.constants.REL!;
    const quote = religiousQuote(state, ctx, target, 'inquisition');
    addFaith(state, ctx, civ, -quote.price, 'inquisition');
    for (const key of Object.keys(record.pressure))
      if (opposed(key, religion))
        record.pressure[key] = Math.floor(
          (record.pressure[key]! * rel.INQUISITION_KEEP_PCT!) / 100,
        );
    record.inquisitionReadyTurn = state.meta.turn + rel.INQUISITION_COOLDOWN_TURNS!;
    record.immuneUntil = state.meta.turn + rel.INQUISITION_IMMUNITY_TURNS!;
    recomputeFollowers(state, ctx, city, 'inquisition', civ);
    ctx.emit(
      { type: 'InquisitionLaunched', city, civ },
      {
        tiles: [target.tile],
        civs: [civ],
        global: false,
      },
    );
    ctx.observeReligiousPurchase?.('inquisition', quote.atFloor);
  },
  legal: (state, civ) =>
    Object.values(state.cities)
      .filter(({ owner }) => owner === civ)
      .map(({ id }) => ({ type: 'LaunchInquisition', civ, city: id })),
};
