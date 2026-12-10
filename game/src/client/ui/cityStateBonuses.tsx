import type { cityStateBonuses } from '#rules/api.ts';
import { contentLabel } from './economyChoices.ts';
import { formatNum } from './num.tsx';

type Bonuses = NonNullable<ReturnType<typeof cityStateBonuses>>;

function uniqueDescription({ effect, percentage }: Bonuses['unique'][number]) {
  const { amount, count, currency, districts, resource } = effect.params;
  const name = (value: unknown) => (typeof value === 'string' ? contentLabel(value) : '');
  const yieldName = name(effect.params.yield).toLowerCase();
  const flat = typeof amount === 'number' ? formatNum('T10', amount) : '';
  switch (effect.kind) {
    case 'yield.pct':
    case 'yield.pctPerCount':
      return `+${percentage}% ${yieldName} in all cities`;
    case 'yield.flat':
      return `+${flat} ${yieldName} per ${name(effect.when.find(({ kind }) => kind === 'tile.terrain')?.params.terrain)} tile`;
    case 'purchase.allow':
      return `Buy ${Array.isArray(districts) ? districts.map(name).join(' and ') : ''} buildings with ${name(currency)}`;
    case 'resource.copy':
      return `+${count} ${name(resource)}`;
    case 'tradeRoute.plunderImmune':
      return 'Traders cannot be plundered';
    case 'tradeRoute.yield':
      return `+${flat} ${yieldName} per international route`;
    case 'xp.pct':
      return `+${percentage}% XP when attacking`;
    case 'production.pct':
      return `+${percentage}% production toward wonders`;
    default:
      return name(effect.kind);
  }
}

export function CityStateBonuses({ bonuses }: { bonuses: Bonuses }) {
  const yieldName = contentLabel(bonuses.yield).toLowerCase();
  const amount = formatNum('T10', bonuses.amount);
  const total = formatNum('T10', bonuses.current);
  const next = bonuses.tiers.find(({ unlocked }) => !unlocked);
  return (
    <details>
      <summary>Envoy tiers and suzerain bonus</summary>
      <p>
        Current envoy bonus: +{total} {yieldName} per turn
      </p>
      {bonuses.paused && <p>Envoy bonuses are paused while at war with this city-state.</p>}
      {bonuses.unitsOnly && (
        <p>Counts only cities currently training land or naval military units.</p>
      )}
      <ul aria-label="Envoy tier projections">
        {bonuses.tiers.map((tier, index) => (
          <li key={tier.envoys}>
            {tier.envoys} {tier.envoys === 1 ? 'envoy' : 'envoys'}: +{amount} {yieldName} in{' '}
            {tier.cities.length} {tier.cities.length === 1 ? 'city' : 'cities'} = +
            {formatNum('T10', tier.projected)} (
            {index === 0 ? 'capital' : contentLabel(bonuses.district)};{' '}
            {tier.unlocked ? 'unlocked' : tier === next ? 'next tier' : 'locked'})
          </li>
        ))}
      </ul>
      <h4>Unique suzerain bonus {!bonuses.suzerain && '(requires suzerainty)'}</h4>
      <ul aria-label="Unique suzerain bonuses">
        {bonuses.unique.map((line, index) => {
          const era = line.effect.when.find(({ kind }) => kind === 'civ.eraAtLeast')?.params.era;
          const peace = line.effect.when.some(({ kind }) => kind === 'civ.noMajorWar');
          return (
            <li key={index}>
              {uniqueDescription(line)}
              {peace && ' while at peace with all majors'}
              {typeof era === 'string' && ` starting in the ${contentLabel(era)} era`}
              {bonuses.suzerain && (line.active ? ' — active' : ' — inactive')}
            </li>
          );
        })}
      </ul>
    </details>
  );
}
