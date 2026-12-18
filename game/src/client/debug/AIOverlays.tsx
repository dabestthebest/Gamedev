import type { AIDebugInfo } from '#host/workerProtocol.ts';
import type { TileMark } from '#client/state/tileMark.ts';

export const layers = {
  strategy: 'Strategy',
  operation: 'Operation',
  settle: 'Settlement',
  danger: 'Danger',
  influence: 'Influence',
  plans: 'City plans',
  production: 'Production',
  research: 'Research',
  tactics: 'Tactics',
  log: 'Refused commands',
} as const;

export type Layer = keyof typeof layers;

export function overlayMarks(base: ReadonlyMap<number, TileMark>, info: AIDebugInfo, layer: Layer) {
  if (!['danger', 'influence', 'plans', 'settle', 'operation'].includes(layer)) return base;
  const marks = new Map(base);
  function add(tile: number, mark: TileMark) {
    marks.set(tile, { ...marks.get(tile), ...mark });
  }
  if (layer === 'danger' || layer === 'influence') {
    const values = info[layer];
    const max = values.reduce<number>((a, b) => Math.max(a, Math.abs(b ?? 0)), 0);
    values.forEach((value, tile) => {
      if (!value) return;
      const magnitude = Math.min(1, Math.abs(value) / max);
      const tint =
        layer === 'danger' || value < 0
          ? `rgba(255, 68, 72, ${0.4 + 0.6 * magnitude})`
          : `rgba(73, 225, 255, ${0.4 + 0.6 * magnitude})`;
      add(tile, { tint, label: value.toFixed(1) });
    });
  }
  if (layer === 'plans')
    for (const plan of Object.values(info.plans))
      for (const [tile, kind] of Object.entries(plan))
        add(Number(tile), { pin: { label: '◇', title: kind } });
  if (layer === 'settle') {
    info.settle.sites.forEach(({ tile, value }, i) =>
      add(tile, { tint: '#ffd35c', label: String(i + 1), title: `Site: ${value}` }),
    );
    for (const tile of info.settle.targets)
      add(tile, { pin: { label: '◎', title: 'Settle target' } });
  }
  if (layer === 'operation' && typeof info.operation?.rally === 'number')
    add(info.operation.rally, { pin: { label: '⚑', title: 'Rally point' } });
  return marks;
}

export function AIOverlays({
  batches,
  info,
  layer,
  selectCiv,
  selectLayer,
  autoplay,
  busy,
  ended,
  civName,
}: {
  batches: AIDebugInfo[];
  info: AIDebugInfo | undefined;
  layer: Layer;
  selectCiv: (civ: number) => void;
  selectLayer: (layer: Layer) => void;
  autoplay: () => void;
  busy: boolean;
  ended: boolean;
  civName: (civ: number) => string;
}) {
  const payload =
    info && (layer === 'plans' ? { pins: info.plans, scores: info.planScores } : info[layer]);
  const description =
    layer === 'danger' || layer === 'influence'
      ? 'Heat map · shown on tiles known to both viewers'
      : null;
  return (
    <aside class="ai-debug" aria-label="AI debug overlays">
      <header>
        <h3>AI debug overlays</h3>
        <button type="button" disabled={busy || ended} onClick={autoplay}>
          Autoplay 1 round
        </button>
      </header>
      {info ? (
        <>
          <div class="ai-debug-controls">
            <label>
              Civilization{' '}
              <select value={info.civ} onChange={(e) => selectCiv(Number(e.currentTarget.value))}>
                {batches.map(({ civ }) => (
                  <option value={civ} key={civ}>
                    {civName(civ)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Layer{' '}
              <select value={layer} onChange={(e) => selectLayer(e.currentTarget.value as Layer)}>
                {Object.entries(layers).map(([key, name]) => (
                  <option value={key} key={key}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <span>Planned on turn {info.turn}</span>
          </div>
          {description ? (
            <p>{description}</p>
          ) : (
            <pre tabIndex={0}>{JSON.stringify(payload, null, 2)}</pre>
          )}
        </>
      ) : (
        <p>Play a round to collect the first AI batch.</p>
      )}
    </aside>
  );
}
