/// <reference types="vite/client" />
import { render } from 'preact';
import { useState } from 'preact/hooks';
import type { AnySchemaObject } from 'ajv';
import { buildRuleset } from '#data/ruleset.ts';
import type { Command, GameSetup } from '#rules/api.ts';
import { createController } from '#host/controller.ts';
import { createWorkerAIHost } from '#host/workerAIHost.ts';
import { Board } from '#client/render/board.tsx';

const seed = new URLSearchParams(location.search).get('seed')?.trim();
const setup: GameSetup = {
  seed: seed || '42',
  mapSize: 'mapsize.small',
  mapType: 'maptype.continents',
  difficulty: 'diff.prince',
  players: [
    { civType: 'civ.rome', human: true },
    { civType: 'civ.korea', human: false },
  ],
  cityStateCount: 0,
  barbarians: 'off',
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
const rules = buildRuleset(raw, schemas);
function workerHost() {
  try {
    return createWorkerAIHost(rules);
  } catch {
    return undefined;
  }
}
const game = createController(setup, rules, workerHost());

const root = document.getElementById('app');
if (!root) throw new Error('Missing app mount element');

function App() {
  const [selected, select] = useState<number | null>(null);
  const [notice, setNotice] = useState('Select a unit to start exploring.');
  const [revision, setRevision] = useState(0);
  const [thinking, setThinking] = useState(false);
  const { state, human } = game;
  const own = Object.values(state.units).filter((unit) => unit.owner === human);
  const unit = own.find(({ id }) => id === selected);
  const legal = game.legal();
  const founding = legal.find((action) => action.type === 'FoundCity' && action.unit === selected);
  const moves = new Map(
    legal.flatMap((action) =>
      action.type === 'MoveUnit' && action.unit === selected
        ? [[action.path[0]!, action] as const]
        : [],
    ),
  );
  const cities = Object.values(state.cities).filter((city) => city.owner === human);
  async function run(command: Command, message: string) {
    if (thinking) return;
    if (command.type === 'EndTurn') setThinking(true);
    let result;
    try {
      result = await game.dispatchAsync(command);
    } finally {
      setThinking(false);
    }
    setNotice(result.ok ? message : result.reason);
    if (result.ok && command.type === 'FoundCity') select(null);
    if (result.ok) setRevision((n) => n + 1);
  }

  return (
    <main data-revision={revision}>
      <header>
        <div>
          <p class="eyebrow">Strategy sandbox</p>
          <h1>Browser 4X</h1>
        </div>
        <div class="turn">
          <strong>Turn {state.meta.turn}</strong>
          <span>Seed {setup.seed}</span>
        </div>
      </header>
      <div class="layout">
        <section class="board-panel" aria-label="World map">
          <div class="board-title">
            <h2>Continents</h2>
            <span>
              {state.map.width} × {state.map.height} hexes
            </span>
          </div>
          <Board
            state={state}
            human={human}
            selected={unit?.tile ?? null}
            targets={new Set(moves.keys())}
            fog={game.fog}
            choose={(tile) => {
              const move = moves.get(tile);
              if (move) run(move, `Unit moved to tile ${tile}.`);
              else select(own.find((entry) => entry.tile === tile)?.id ?? null);
            }}
          />
          <div class="legend">
            <span>Visible terrain</span>
            <span>Explored fog</span>
            <span>Unexplored</span>
          </div>
        </section>
        <aside aria-label="Turn controls">
          <h2>Units</h2>
          <div class="roster">
            {own.map((entry) => (
              <button
                type="button"
                key={entry.id}
                aria-pressed={entry.id === selected}
                onClick={() => select(entry.id)}
              >
                <strong>{entry.type.split('.')[1]}</strong>
                <span>
                  {entry.moves / 4} / {entry.maxMoves / 4} MP
                </span>
              </button>
            ))}
          </div>
          <button
            type="button"
            class="action"
            disabled={!founding}
            onClick={() => {
              if (founding) run(founding, 'City founded.');
            }}
          >
            Found City
          </button>
          <h2>
            Cities <small>{cities.length}</small>
          </h2>
          {cities.length ? (
            <ul>
              {cities.map((city) => (
                <li key={city.id}>
                  {city.customName ??
                    (city.nameKey === 'CITY_NAME_GENERIC' ? 'Colony' : city.nameKey)}{' '}
                  · Pop. {city.population}
                </li>
              ))}
            </ul>
          ) : (
            <p>No city founded yet.</p>
          )}
          <button
            type="button"
            class="action end"
            disabled={thinking}
            onClick={() => run({ type: 'EndTurn', civ: human, force: true }, 'New turn started.')}
          >
            End Turn
          </button>
          <p role="status">{notice}</p>
        </aside>
      </div>
    </main>
  );
}

render(<App />, root);
