import { mkdirSync, writeFileSync } from 'node:fs';
import { applyCommand, canonicalJson } from '#rules/api.ts';
import type { Command, GameState } from '#rules/api.ts';
import { expectInvariants, loadMapFixture } from '#tests/support/makeState.ts';
import { artCalibration } from './fixtures/recipes/art-calibration.ts';

type Context = ReturnType<typeof loadMapFixture>['ctx'];
type MapRecipe = {
  name: string;
  map: string;
  steps: readonly { script: (state: Readonly<GameState>, ctx: Context) => readonly Command[] }[];
  facts: readonly { text: string; holds: (state: Readonly<GameState>, ctx: Context) => boolean }[];
};

const directory = new URL('../tests/fixtures/states/', import.meta.url);
const recipes: readonly MapRecipe[] = [artCalibration];
const outputs = recipes.map(({ name, map, steps, facts }) => {
  const { state, ctx } = loadMapFixture(map);
  for (const [i, { script }] of steps.entries()) {
    for (const [j, command] of script(state, ctx).entries()) {
      const result = applyCommand(state, command, ctx);
      if (!result.ok)
        throw new Error(`ERROR fixtures ${name}: step ${i} command ${j} refused ${result.reason}`);
      expectInvariants(state, ctx);
    }
  }
  for (const { text, holds } of facts) {
    if (!holds(state, ctx)) throw new Error(`ERROR fixtures ${name}: ${text}`);
  }
  return { name, json: canonicalJson(state) };
});
mkdirSync(directory, { recursive: true });
for (const { name, json } of outputs) {
  writeFileSync(new URL(name + '.json', directory), json + '\n');
  console.log('Generated fixture: ' + name);
}
