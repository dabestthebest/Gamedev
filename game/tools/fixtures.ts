import { mkdirSync, writeFileSync } from 'node:fs';
import { canonicalJson } from '#rules/api.ts';
import { artCalibration } from './fixtures/recipes/art-calibration.ts';

const directory = new URL('../tests/fixtures/states/', import.meta.url);
const recipes = [artCalibration];
const outputs = recipes.map(({ name, make, facts }) => {
  const fixture = make();
  for (const { text, holds } of facts) {
    if (!holds(fixture)) throw new Error(`ERROR fixtures ${name}: ${text}`);
  }
  return { name, json: canonicalJson(fixture.state) };
});
mkdirSync(directory, { recursive: true });
for (const { name, json } of outputs) {
  writeFileSync(new URL(name + '.json', directory), json + '\n');
  console.log('Generated fixture: ' + name);
}
