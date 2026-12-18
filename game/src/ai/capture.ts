import { attitude, captureLoyaltyPreview, heldEnvoysBeforeConquest } from '#rules/api.ts';
import type { Command, GameState } from '#rules/api.ts';
import type { aiView } from './view.ts';

type Context = Parameters<typeof aiView>[2];
type View = ReturnType<typeof aiView>;

export function resolveCaptures(
  state: Readonly<GameState>,
  ctx: Context,
  civ: number,
  view: View,
  attempt: (command: Command) => boolean,
) {
  for (const city of view.cities) {
    const pending = city.captureChoice;
    if (pending?.captor !== civ) continue;
    const founder = state.civs[city.founder];
    const band = attitude(state, ctx.rules, civ, city.founder, ctx.options)?.band;
    const liberate =
      pending.options.includes('liberate') &&
      (founder?.kind === 'cityState'
        ? heldEnvoysBeforeConquest(state, founder.id, civ) >= 1
        : founder?.kind === 'major' && (band === 'friendly' || band === 'close'));
    const loyalty = captureLoyaltyPreview(state, ctx, city.id, civ)?.changeGarrisoned;
    const threshold = ctx.rules.constants.AIPLANNING?.RAZE_LOYALTY_CHANGE;
    const raze =
      pending.options.includes('raze') &&
      ((city.population <= 2 &&
        view.cities.some(
          (other) => other.id !== city.id && view.automation.distance(city.tile, other.tile) <= 3,
        )) ||
        (loyalty !== undefined && threshold !== undefined && loyalty <= 10 * threshold));
    attempt({
      type: 'ResolveCapture',
      civ,
      city: city.id,
      choice: liberate ? 'liberate' : raze ? 'raze' : 'keep',
    });
  }
}
