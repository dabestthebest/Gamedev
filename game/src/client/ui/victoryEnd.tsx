import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { HallOfFameRecord } from '#host/persistence/hallOfFame.ts';
import { strings } from '#client/state/strings.ts';
import { replayCitiesAt, replayOwnersAt } from '#rules/api.ts';
import type { endGameSummary, GameState } from '#rules/api.ts';
import { empireName } from './empireContent.ts';
import { Num } from './num.tsx';
import { civName, victoryKinds, victoryName } from './victoryProgress.tsx';

type Summary = ReturnType<typeof endGameSummary>;
type State = Readonly<GameState>;
type Mark = Summary['timeline'][number];
interface ReplayGeometry {
  hexagon: string;
  hexWidth: number;
  rowPitch: number;
  tileCenter(tile: number, columns: number): { x: number; y: number };
}
const tabs = ['Summary', 'Graphs', 'Replay', 'Timeline', 'Hall of Fame'] as const;
const series = [
  'Score',
  'Science',
  'Culture',
  'Gold',
  'Production',
  'Military power',
  'Cities',
  'Population',
  'Techs',
  'Policies',
  'Era score',
];
const speeds = [1, 2, 4];
const victoryBannerMs = 6000;
const palette = ['#56b4e9', '#e69f00', '#009e73', '#cc79a7', '#f0e442', '#d55e00'];
const color = (id: number) => palette[id % palette.length]!;
const resultName = (result: Summary['humanResult']) =>
  ({
    victory: 'Victory',
    defeat: 'Defeat',
    retired: 'Defeat · Retired',
    eliminated: 'Defeat · Eliminated',
    none: 'Game ended',
  })[result];
const markers: Record<Summary['replay']['markers'][number]['kind'], string> = {
  cityFounded: 'City founded',
  cityTransferred: 'City captured',
  cityRazed: 'City razed',
  wonder: 'Wonder',
  war: 'War',
  peace: 'Peace',
  religion: 'Religion',
  greatPerson: 'Great person',
  era: 'Era',
  project: 'Project',
  eliminated: 'Eliminated',
  victory: 'Victory',
};

export function VictoryBanner({
  summary,
  dismiss,
}: {
  summary: Summary;
  dismiss(reason: 'player' | 'timeout'): void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    dialog.current?.showModal();
  }, []);
  useEffect(() => {
    const id = window.setTimeout(() => dismiss('timeout'), victoryBannerMs);
    return () => window.clearTimeout(id);
  }, []);
  const { victoryType, winner, turn } = summary;
  const quoteKey = victoryType
    ? `VICTORY_QUOTE_${victoryType.toUpperCase()}`
    : summary.humanResult !== 'none'
      ? 'VICTORY_QUOTE_DEFEAT'
      : null;
  return (
    <dialog
      ref={dialog}
      aria-label="Victory banner"
      class="victory-banner"
      data-ui-id="victoryBanner"
      data-audio-transition="manual"
      onCancel={(event) => {
        event.preventDefault();
        dismiss('player');
      }}
      onClick={() => dismiss('player')}
    >
      <h2>{resultName(summary.humanResult)}</h2>
      {winner?.civType && (
        <span class="victory-medallion" style={{ color: color(winner.civ) }}>
          {empireName(winner.civType)}
        </span>
      )}
      {winner?.leader && <p>{empireName(winner.leader)}</p>}
      <p>
        {victoryType && `${victoryName(victoryType)} victory · `}Turn {turn}
      </p>
      {quoteKey && (
        <figure class="victory-quote">
          <blockquote>{strings[quoteKey]}</blockquote>
          <figcaption>— {strings[`${quoteKey}_AUTHOR`]}</figcaption>
        </figure>
      )}
      <button type="button">View end screen</button>
    </dialog>
  );
}

function SummaryPanel({ state, summary: s }: { state: State; summary: Summary }) {
  return (
    <>
      <dl class="end-stats">
        <div>
          <dt>Result</dt>
          <dd>{resultName(s.humanResult)}</dd>
        </div>
        <div>
          <dt>Victory type</dt>
          <dd>{s.victoryType ? victoryName(s.victoryType) : '—'}</dd>
        </div>
        <div>
          <dt>Winner</dt>
          <dd>
            {s.winner ? civName(state, s.winner.civ) : '—'}
            {s.winner?.leader && ` · ${empireName(s.winner.leader)}`}
          </dd>
        </div>
        <div>
          <dt>Turn</dt>
          <dd>{s.turn}</dd>
        </div>
        <div>
          <dt>Difficulty</dt>
          <dd>{empireName(s.difficulty)}</dd>
        </div>
        <div>
          <dt>Map</dt>
          <dd>
            {empireName(s.mapSize)} · {empireName(s.mapType)}
          </dd>
        </div>
        <div>
          <dt>Seed</dt>
          <dd>{s.seed}</dd>
        </div>
        <div>
          <dt>Play time</dt>
          <dd>
            {Math.floor(s.playSeconds / 60)}m {s.playSeconds % 60}s
          </dd>
        </div>
        <div>
          <dt>Final score</dt>
          <dd>
            <Num
              value={s.finalScore ? { ...s.finalScore, unit: 'integer' } : '—'}
              label="Final score"
            />
          </dd>
        </div>
        <div>
          <dt>Hall of Fame score</dt>
          <dd>{s.hofScore ?? '—'}</dd>
        </div>
        <div>
          <dt>Rank</dt>
          <dd>{strings[`RANK_${s.rank}`] ?? '—'}</dd>
        </div>
      </dl>
      <h3>Final table</h3>
      <div class="victory-table">
        <table>
          <thead>
            <tr>
              {[
                'Civilization',
                'Result',
                'Score',
                'Cities',
                'Population',
                'Techs',
                'Policies',
                'Wonders',
                'Great people',
                'Military power',
                'Lifetime science',
                'Lifetime culture',
              ].map((title) => (
                <th key={title}>{title}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {s.finalTable.map((row) => (
              <tr key={row.civ}>
                <th scope="row">{civName(state, row.civ)}</th>
                <td>
                  {row.result === 'eliminated'
                    ? `Eliminated on turn ${row.eliminatedTurn}`
                    : row.result === 'winner'
                      ? 'Winner'
                      : 'Living'}
                </td>
                {[
                  row.score,
                  row.cities,
                  row.population,
                  row.techs,
                  row.policies,
                  row.wonders,
                  row.greatPeople,
                  row.militaryPower / 100,
                  row.lifetimeScience / 10,
                  row.lifetimeCulture / 10,
                ].map((n, i) => (
                  <td key={i}>{n}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Graphs({
  state,
  summary,
  color,
}: {
  state: State;
  summary: Summary;
  color(id: number): string;
}) {
  const [stat, setStat] = useState(0);
  const { stats, turns, eraScore } = summary.graphs;
  const lines = summary.finalTable.map(({ civ }) => ({
    civ,
    points: turns.flatMap((turn, i) => {
      const n = stat === 10 ? eraScore[i]?.[civ] : stats[i]?.[civ]?.[stat];
      return n === undefined
        ? []
        : [{ turn, value: n / (stat === 5 ? 100 : stat >= 1 && stat <= 4 ? 10 : 1) }];
    }),
  }));
  const values = lines.flatMap(({ points }) => points.map(({ value }) => value));
  const low = Math.min(0, ...values);
  const high = Math.max(low + 1, ...values);
  const first = turns[0] ?? 0;
  const last = turns.at(-1) ?? first;
  return (
    <>
      <label>
        Series{' '}
        <select value={stat} onChange={(e) => setStat(Number(e.currentTarget.value))}>
          {series.map((name, i) => (
            <option key={name} value={i}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <svg
        class="end-graph"
        viewBox="0 0 640 260"
        role="img"
        aria-label={`${series[stat]} by civilization and turn`}
      >
        <path d="M52 16V230H624" fill="none" stroke="currentColor" />
        <text x="5" y="22">
          {high}
        </text>
        <text x="5" y="230">
          {low}
        </text>
        <text x="52" y="252">
          Turn {first}
        </text>
        <text x="624" y="252" text-anchor="end">
          Turn {last}
        </text>
        {lines.map(({ civ, points }) => {
          const coordinates = points.map(({ turn, value }) => [
            52 + (572 * (turn - first)) / Math.max(1, last - first),
            230 - (214 * (value - low)) / (high - low),
          ]);
          return (
            <g key={civ} stroke={color(civ)}>
              <title>{civName(state, civ)}</title>
              <polyline
                fill="none"
                stroke-width="3"
                points={coordinates.map((point) => point.join(',')).join(' ')}
              />
              {coordinates.length === 1 && (
                <circle cx={coordinates[0]![0]} cy={coordinates[0]![1]} r="3" />
              )}
            </g>
          );
        })}
      </svg>
      <ul class="victory-actions">
        {lines.map(({ civ }) => (
          <li key={civ}>
            <span style={{ color: color(civ) }}>●</span> {civName(state, civ)}
          </li>
        ))}
      </ul>
    </>
  );
}

function Timeline({
  entries,
  state,
  jump,
}: {
  entries: readonly Mark[];
  state: State;
  jump(turn: number): void;
}) {
  return entries.length ? (
    <ol class="end-timeline">
      {entries.map((entry, i) => (
        <li key={i}>
          <button onClick={() => jump(entry.turn)}>Turn {entry.turn}</button>{' '}
          {entry.civ !== null && `${civName(state, entry.civ)} · `}
          {'kind' in entry ? (
            <>
              {markers[entry.kind]}
              {entry.subject && !/^\d+$/.test(entry.subject) && ` · ${empireName(entry.subject)}`}
              {entry.other !== null && ` · ${civName(state, entry.other)}`}
            </>
          ) : (
            <>
              {empireName(entry.era)} · {empireName(entry.moment)}
              {entry.subject && ` · ${empireName(entry.subject)}`} · +{entry.score} era score
            </>
          )}
        </li>
      ))}
    </ol>
  ) : (
    <p>No events recorded.</p>
  );
}

function HallOfFame({ records }: { records: readonly HallOfFameRecord[] }) {
  const [type, setType] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const matching = records.filter(
    (record) =>
      (!type || record.victoryType === type) && (!difficulty || record.difficulty === difficulty),
  );
  return (
    <>
      <div class="victory-actions">
        <label>
          Victory type{' '}
          <select value={type} onChange={(e) => setType(e.currentTarget.value)}>
            <option value="">All victories</option>
            {victoryKinds.map((kind) => (
              <option key={kind} value={kind}>
                {victoryName(kind)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Difficulty{' '}
          <select value={difficulty} onChange={(e) => setDifficulty(e.currentTarget.value)}>
            <option value="">All difficulties</option>
            {[...new Set(records.map((record) => record.difficulty))].map((id) => (
              <option key={id} value={id}>
                {empireName(id)}
              </option>
            ))}
          </select>
        </label>
      </div>
      {matching.length ? (
        <ol class="end-timeline">
          {matching.map((record) => (
            <li key={record.gameId}>
              {record.leader && `${empireName(record.leader)} · `}
              {record.civType && `${empireName(record.civType)} · `}
              {resultName(record.humanResult)}
              {record.victoryType && ` · ${victoryName(record.victoryType)}`} · Turn {record.turn} ·{' '}
              {empireName(record.difficulty)}
              {' · '}
              {empireName(record.mapSize)} · {record.hofScore} · {record.recordedAt.slice(0, 10)}
            </li>
          ))}
        </ol>
      ) : (
        <p>No matching finished games.</p>
      )}
    </>
  );
}

function ReplayMap({
  state,
  turn,
  geometry: { hexagon, hexWidth, rowPitch, tileCenter },
}: {
  state: State;
  turn: number;
  geometry: ReplayGeometry;
}) {
  const { width, height, tiles } = state.map;
  const owners = replayOwnersAt(state, turn);
  const cities = replayCitiesAt(state, turn);
  return (
    <svg
      viewBox={`0 0 ${width * hexWidth + 24} ${height * rowPitch + 18}`}
      role="img"
      aria-label={`Strategic replay map, turn ${turn}`}
    >
      {tiles.map(({ terrain }, i) => {
        const { x, y } = tileCenter(i, width);
        const owner = owners[i]!;
        const water = ['ter.coast', 'ter.ocean', 'ter.lake'].includes(terrain);
        return (
          <g key={i} transform={`translate(${x},${y})`}>
            <polygon
              points={hexagon}
              fill={owner ? color(owner - 1) : water ? '#254967' : '#485d4d'}
              stroke="#172331"
              stroke-width="1"
            />
            {cities.has(i) && <circle r="9" fill="white" stroke="#172331" stroke-width="3" />}
          </g>
        );
      })}
    </svg>
  );
}

export function EndGameScreen({
  state,
  summary,
  canContinue,
  keepPlaying,
  returnToGame,
  openMenu,
  records,
  replayGeometry,
}: {
  state: State;
  summary: Summary;
  canContinue: boolean;
  keepPlaying(): void;
  returnToGame?: (() => void) | undefined;
  openMenu(action: 'menu' | 'load' | 'new'): void;
  records: readonly HallOfFameRecord[];
  replayGeometry: ReplayGeometry;
}) {
  const [tab, choose] = useState<(typeof tabs)[number]>('Summary');
  const [turn, setTurn] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [playing, setPlaying] = useState(false);
  const { lastTurn } = summary.replay;
  useEffect(() => {
    if (tab !== 'Replay' || !playing || turn >= lastTurn) return;
    const timer = window.setTimeout(() => setTurn(turn + 1), 1000 / speed);
    return () => window.clearTimeout(timer);
  }, [tab, playing, speed, turn, lastTurn]);
  const jump = (target: number) => {
    choose('Replay');
    setPlaying(false);
    setTurn(Math.min(target, lastTurn));
  };
  return (
    <section class="victory-end-screen" aria-label="End screen" data-ui-id="endGame">
      <h2>{resultName(summary.humanResult)}</h2>
      <nav class="victory-actions" aria-label="End screen tabs">
        {tabs.map((name) => (
          <button
            type="button"
            aria-pressed={tab === name}
            key={name}
            onClick={() => {
              choose(name);
              setPlaying(false);
            }}
          >
            {name}
          </button>
        ))}
      </nav>
      <div class="end-panel">
        {tab === 'Summary' && <SummaryPanel state={state} summary={summary} />}
        {tab === 'Graphs' && <Graphs state={state} summary={summary} color={color} />}
        {tab === 'Replay' && (
          <>
            <div class="victory-actions">
              <button
                type="button"
                disabled={lastTurn === 0}
                onClick={() => {
                  if (turn === lastTurn) setTurn(0);
                  setPlaying(!playing || turn === lastTurn);
                }}
              >
                {playing && turn < lastTurn ? 'Pause' : 'Play'}
              </button>
              <label>
                Playback speed{' '}
                <select value={speed} onChange={(e) => setSpeed(Number(e.currentTarget.value))}>
                  {speeds.map((value) => (
                    <option key={value} value={value}>
                      {value}×
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Replay turn{' '}
                <input
                  type="range"
                  min="0"
                  max={lastTurn}
                  value={turn}
                  onInput={(e) => jump(Number(e.currentTarget.value))}
                />{' '}
                {turn} / {lastTurn}
              </label>
            </div>
            <div class="end-replay">
              <ReplayMap state={state} turn={turn} geometry={replayGeometry} />
            </div>
            <Timeline state={state} entries={summary.replay.markers} jump={jump} />
          </>
        )}
        {tab === 'Timeline' && <Timeline state={state} entries={summary.timeline} jump={jump} />}
        {tab === 'Hall of Fame' && <HallOfFame records={records} />}
      </div>
      <div class="victory-actions">
        {canContinue && (
          <button type="button" onClick={keepPlaying}>
            Keep playing
          </button>
        )}
        {returnToGame && (
          <button type="button" onClick={returnToGame}>
            Back to game
          </button>
        )}
        <button type="button" onClick={() => openMenu('load')}>
          Load a save
        </button>
        <button type="button" onClick={() => openMenu('menu')}>
          Main menu
        </button>
        <button type="button" onClick={() => openMenu('new')}>
          New game
        </button>
      </div>
    </section>
  );
}
