/// <reference types="vite/client" />
import { render } from 'preact';
import type { AnySchemaObject } from 'ajv';
import { buildRuleset } from '#data/ruleset.ts';
import { generateMap } from '#rules/mapgen/generate.ts';
import type { GameSetup } from '#rules/state/types.ts';

const setup: GameSetup = {
  seed: 'm0-foundation',
  mapSize: 'mapsize.small',
  mapType: 'maptype.continents',
  difficulty: 'diff.prince',
  players: [
    { civType: 'civ.rome', human: false },
    { civType: 'civ.korea', human: false },
  ],
  cityStateCount: 3,
  barbarians: 'normal',
  villages: true,
  victories: { domination: true, science: true, culture: true },
  religionLimit: 'standard',
  startQuality: 'balanced',
  flags: {},
};

function byFileName<T>(files: Record<string, T>, prefix: string) {
  return Object.fromEntries(
    Object.entries(files).map(([path, data]) => [path.slice(prefix.length), data]),
  );
}

const raw = byFileName(
  import.meta.glob('../../data/rules/**/*.json', { eager: true, import: 'default' }),
  '../../data/rules/',
);
const schemas = byFileName(
  import.meta.glob<AnySchemaObject>(
    [
      '../../data/schema/**/*.json',
      '!../../data/schema/common.schema.json',
      '!../../data/schema/manifest.schema.json',
    ],
    { eager: true, import: 'default' },
  ),
  '../../data/schema/',
);
const majors = setup.players.map(({ civType }, civ) => ({ civ, civType }));
const result = generateMap(setup, majors, buildRuleset(raw, schemas));

const root = document.getElementById('app');
if (!root) throw new Error('Missing app mount element');

render(
  <main>
    <h1>Browser 4X</h1>
    <p>The game is in foundation development. A playable match is not available yet.</p>
    <section aria-labelledby="preview-title">
      <h2 id="preview-title">Generated match preview</h2>
      <dl>
        <dt>Seed</dt>
        <dd>{setup.seed}</dd>
        <dt>Continents map</dt>
        <dd>
          {result.map.width} × {result.map.height} hexes
        </dd>
        <dt>Major starting sites</dt>
        <dd>{result.map.starts.length}</dd>
        <dt>City-state sites</dt>
        <dd>{result.cityStateSites.length}</dd>
        <dt>Natural wonders</dt>
        <dd>{Object.keys(result.naturalWonders).length}</dd>
        <dt>Placement checks</dt>
        <dd>
          {result.log.failedChecks.length
            ? `Fallback map: ${result.log.failedChecks.join(', ')} did not pass`
            : 'All passed'}
        </dd>
      </dl>
    </section>
  </main>,
  root,
);
