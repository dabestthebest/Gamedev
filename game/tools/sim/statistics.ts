const sorted = (values: readonly number[]) => [...values].sort((a, b) => a - b);

export function quartiles(values: readonly number[]) {
  const ordered = sorted(values);
  const last = ordered.length - 1;
  return {
    median: ordered[Math.floor(last / 2)] ?? null,
    q1: ordered[Math.floor(last / 4)] ?? null,
    q3: ordered[Math.floor((3 * last) / 4)] ?? null,
  };
}

export const percentile = (values: readonly number[], pct: number) =>
  sorted(values)[Math.ceil((pct * values.length) / 100) - 1] ?? null;

export function survival(samples: readonly { turn: number; event: boolean }[]) {
  const groups = new Map<number, { events: number; total: number }>();
  for (const { turn, event } of samples) {
    const group = groups.get(turn) ?? { events: 0, total: 0 };
    group.total++;
    group.events += Number(event);
    groups.set(turn, group);
  }
  let atRisk = samples.length;
  let probability = 1;
  let median: number | null = null;
  const curve = sorted([...groups.keys()]).map((turn) => {
    const { events, total } = groups.get(turn)!;
    probability *= (atRisk - events) / atRisk;
    if (probability <= 0.5) median ??= turn;
    const row = {
      turn,
      atRisk,
      events,
      censored: total - events,
      survival: probability.toFixed(3),
    };
    atRisk -= total;
    return row;
  });
  return { median, curve };
}

export function winShare(wins: number, majorCounts: readonly number[]) {
  const distribution = [1];
  let expected = 0;
  for (const count of majorCounts) {
    const p = 1 / count;
    expected += p;
    for (let i = distribution.length; i >= 0; i--)
      distribution[i] = (distribution[i] ?? 0) * (1 - p) + (distribution[i - 1] ?? 0) * p;
  }
  return {
    expected,
    ratio: expected ? wins / expected : null,
    upper: distribution.slice(wins).reduce((a, b) => a + b, 0),
    lower: distribution.slice(0, wins + 1).reduce((a, b) => a + b, 0),
  };
}
