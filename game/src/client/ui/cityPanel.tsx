import { useState } from 'preact/hooks';
import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import {
  adjacency,
  baseDistrictType,
  cityYields,
  districtActive,
  loyaltyOf,
  repairCost,
  slotsIn,
} from '#rules/api.ts';
import type { createContext, Command, GameState, validateCommand } from '#rules/api.ts';
import type { Ruleset } from '#data/ruleset.ts';
import { contentLabel } from './economyChoices.ts';
import { empireName } from './empireContent.ts';
import { ActionButton, refusal } from './actionButton.tsx';
import { repairAll } from './cityRepair.ts';
import { ContentTooltip, useCivilopedia } from './contentTooltip.tsx';
import type { PediaOptions } from './civilopedia.tsx';
import { Num } from './num.tsx';
import { cityNameText } from '#client/state/strings.ts';

type City = GameState['cities'][number];
export const cityTabs = [
  'Overview',
  'Production',
  'Citizens',
  'Buildings',
  'Religion',
  'Loyalty',
] as const;
type Tab = (typeof cityTabs)[number];

export const cityName = (city: City) => city.customName ?? cityNameText(city.nameKey) ?? 'City';

interface Props {
  city: City;
  state: Readonly<GameState>;
  yields: ReturnType<typeof cityYields>;
  inquisitionPrice: number;
  context: ReturnType<typeof createContext<Ruleset>>;
  disabled: boolean;
  position: number;
  count: number;
  close(): void;
  step(offset: number): void;
  submit(command: Command, message: string): void;
  validate(command: Command): ReturnType<typeof validateCommand>;
  startStrike(tile: number): void;
  visible(tile: number): boolean;
  pediaOptions?: PediaOptions;
  production(): void;
}

export function CityPanel({
  city,
  state,
  yields,
  inquisitionPrice,
  context,
  disabled,
  position,
  count,
  close,
  step,
  submit,
  validate,
  startStrike,
  visible,
  pediaOptions,
  production,
}: Props) {
  const [tab, setTab] = useState<Tab>('Overview');
  const [name, setName] = useState(() => cityName(city));
  const civilopedia = useCivilopedia(context.rules, 'Close', pediaOptions);
  const rename = { type: 'RenameCity', civ: city.owner, city: city.id, name } as const;
  const rules = context.rules;
  const religion = state.religion.cities[city.id];
  const majority = religion?.majority && state.religion.religions[religion.majority];
  const districts = Object.values(state.districts.byTile)
    .filter(({ city: id }) => id === city.id)
    .sort((a, b) => Number(b.tile === city.tile) - Number(a.tile === city.tile) || a.tile - b.tile);
  const repairs = tab === 'Buildings' && repairAll(state, context, city);
  const slots = tab === 'Buildings' ? slotsIn(state, rules, city.id) : [];
  const axial = (tile: number) => toAxial(tileOffset(tile, state.map.width));
  function strikeOption(district: number) {
    const targets = [
      ...new Set(
        Object.values(state.units)
          .filter(({ owner, tile }) => owner !== city.owner && visible(tile))
          .map(({ tile }) => tile),
      ),
    ].sort(
      (a, b) =>
        hexDistance(axial(district), axial(a)) - hexDistance(axial(district), axial(b)) || a - b,
    );
    let reason: string | undefined;
    for (const target of targets) {
      const action = { type: 'EncampmentStrike', civ: city.owner, district, target } as const;
      const result = validate(action);
      if (result.ok) return { action };
      reason ??= refusal(result);
    }
    return { reason: reason ?? 'No target in range' };
  }
  return (
    <section aria-label="City screen" class="economy-panel">
      <header>
        <button type="button" disabled={count < 2} onClick={() => step(-1)}>
          Previous city
        </button>
        <h2>
          {state.civs[city.owner]?.capital === city.id && '★ '}
          {cityName(city)}
        </h2>
        <button type="button" disabled={count < 2} onClick={() => step(1)}>
          Next city
        </button>
        <button type="button" onClick={close}>
          Close city
        </button>
      </header>
      <p>
        City <Num value={position + 1} /> of <Num value={count} /> · Population{' '}
        <Num value={city.population} />
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!disabled && validate(rename).ok) submit(rename, 'City renamed.');
        }}
      >
        <label>
          City name <input value={name} onInput={(event) => setName(event.currentTarget.value)} />
        </label>{' '}
        <ActionButton
          action={rename}
          submit
          validate={validate}
          unavailable={disabled ? 'City controls are unavailable.' : undefined}
        >
          Rename
        </ActionButton>
      </form>
      <nav aria-label="City tabs">
        {cityTabs.map((value) => (
          <button
            type="button"
            key={value}
            data-ui-id={`city.${value.toLowerCase()}`}
            aria-pressed={value === tab}
            onClick={() => {
              setTab(value);
              if (value === 'Production') production();
            }}
          >
            {value}
          </button>
        ))}
      </nav>
      {tab === 'Loyalty' &&
        (() => {
          const loyalty = loyaltyOf(state, context, city.id);
          return loyalty ? (
            <p>
              Loyalty: <Num unit="T10" value={loyalty.value} /> · {loyalty.level} · Change:{' '}
              <Num value={loyalty.change} />
            </p>
          ) : (
            <p>No loyalty pressure.</p>
          );
        })()}
      {tab === 'Religion' && (
        <section aria-label="City religion">
          <p>Majority: {majority ? (majority.customName ?? empireName(majority.id)) : 'None'}</p>
          <p>
            Inquisition cooldown:{' '}
            <Num value={Math.max(0, (religion?.inquisitionReadyTurn ?? 0) - state.meta.turn)} />{' '}
            turns
          </p>
          <p>
            Inquisition immunity:{' '}
            <Num value={Math.max(0, (religion?.immuneUntil ?? 0) - state.meta.turn)} /> turns
          </p>
          <ActionButton
            action={{ type: 'LaunchInquisition', civ: city.owner, city: city.id }}
            validate={validate}
            unavailable={disabled ? 'City controls are unavailable.' : undefined}
            dispatch={(command) => submit(command, 'Inquisition launched.')}
          >
            Launch Inquisition (<Num value={inquisitionPrice} unit="T10" /> Faith)
          </ActionButton>
        </section>
      )}
      {tab === 'Overview' && (
        <div class="city-yields" aria-label="City yields">
          {Object.entries(yields).map(([kind, line]) => (
            <Num
              key={kind}
              label={contentLabel(kind)}
              value={line}
              explainCity={(id) =>
                state.cities[id]?.owner === city.owner
                  ? cityYields(state, context, state.cities[id]!)[kind as keyof typeof yields]
                  : undefined
              }
              openSource={civilopedia.open}
            />
          ))}
          <p>
            Stored food: <Num value={city.food} unit="T10" /> · City HP: <Num value={city.hp} /> ·
            Walls: <Num value={city.wallHp} />
          </p>
        </div>
      )}
      {tab === 'Citizens' && (
        <section aria-label="Citizen assignments">
          <p>
            Focus: {contentLabel(city.focus)} · <Num value={city.locked.length} /> of{' '}
            <Num value={city.population} /> locked
          </p>
          {city.worked.length ? (
            <ul>
              {city.worked.map((tile) => (
                <li key={tile}>
                  Tile <Num value={tile} />
                  {city.locked.includes(tile) ? ' (locked)' : ''}
                </li>
              ))}
            </ul>
          ) : (
            <p>No worked tiles.</p>
          )}
        </section>
      )}
      {tab === 'Buildings' && (
        <section aria-label="City buildings">
          {repairs && (
            <ActionButton
              action={repairs.action}
              validate={validate}
              unavailable={disabled ? 'City controls are unavailable.' : undefined}
              dispatch={(command) => submit(command, repairs.message)}
            >
              Repair all
            </ActionButton>
          )}
          {districts.map((district) => {
            const { tile, type, buildings, complete, cost, progress, pillaged } = district;
            const active = districtActive(state, rules, district);
            const row = rules.records[type];
            const maintenance = complete
              ? Number(row?.maintenance ?? 0) +
                buildings.reduce(
                  (sum, { id }) => sum + Number(rules.records[id]?.maintenance ?? 0),
                  0,
                )
              : 0;
            const totals = buildings.filter((building) => active && !building.pillaged);
            const production = yields.production.total;
            const turns =
              production > 0 ? Math.ceil(Math.max(0, cost - progress) / production) : null;
            const strike = type === 'dist.encampment' ? strikeOption(tile) : undefined;
            return (
              <article key={tile}>
                <h3>
                  <ContentTooltip rules={rules} id={type} open={civilopedia.open} />
                </h3>
                <p>
                  {!complete ? (
                    <>
                      Site · <Num value={progress} unit="T10" /> / <Num value={cost} unit="T10" />{' '}
                      locked cost · {turns ?? '—'} turns
                    </>
                  ) : pillaged ? (
                    <>
                      Pillaged · Repair{' '}
                      <Num
                        value={repairCost(state, rules, { kind: 'repair', tile, building: null })}
                        unit="T10"
                      />
                    </>
                  ) : (
                    'Complete'
                  )}
                </p>
                <p>
                  <Num
                    label="Adjacency"
                    value={adjacency(state, context, city.owner, type, tile, [], visible)}
                    openSource={civilopedia.open}
                  />
                  {' · '}Maintenance <Num value={maintenance} unit="T10" />
                  {' · '}Slots{' '}
                  {totals.reduce(
                    (sum, { id }) => sum + Number(rules.records[id]?.specialistSlots ?? 0),
                    0,
                  )}
                  {' · '}Great-person points{' '}
                  {totals.reduce((sum, { id }) => sum + Number(rules.records[id]?.gpp ?? 0), 0)}
                </p>
                {strike && (
                  <ActionButton
                    action={strike.action}
                    validate={validate}
                    unavailable={disabled ? 'Please wait.' : strike.reason}
                    dispatch={() => startStrike(tile)}
                  >
                    Strike
                  </ActionButton>
                )}
                <ul>
                  {buildings.map(({ id, pillaged }) => (
                    <li key={id}>
                      <ContentTooltip rules={rules} id={id} open={civilopedia.open} />
                      {pillaged ? (
                        <>
                          {' '}
                          (pillaged · repair{' '}
                          <Num
                            value={repairCost(state, rules, { kind: 'repair', tile, building: id })}
                            unit="T10"
                          />
                          )
                        </>
                      ) : (
                        ' (built)'
                      )}
                      {slots
                        .filter(({ building }) => building === id)
                        .map(({ slots, works }) => (
                          <div key={id}>
                            Great Works {works.length}/{slots}
                            {works.map(({ id, person }) => (
                              <div key={id}>{contentLabel(person)}</div>
                            ))}
                          </div>
                        ))}
                    </li>
                  ))}
                  {(rules.order.bld ?? []).flatMap((id) => {
                    if (
                      rules.records[id]?.district !== baseDistrictType(rules, type) ||
                      buildings.some((building) => building.id === id)
                    )
                      return [];
                    const item = {
                      kind: 'building',
                      id,
                    } as GameState['cities'][number]['queue'][number];
                    const action: Command = {
                      type: 'SetQueue',
                      civ: city.owner,
                      city: city.id,
                      items: [item],
                      repeat: false,
                    };
                    return validate(action).ok
                      ? [
                          <li key={id}>
                            <ContentTooltip rules={rules} id={id} open={civilopedia.open} />{' '}
                            (buildable)
                          </li>,
                        ]
                      : [];
                  })}
                </ul>
              </article>
            );
          })}
          {Object.entries(state.wonders.built)
            .filter(([, wonder]) => wonder.city === city.id)
            .map(([id]) => (
              <p key={id}>
                <ContentTooltip rules={rules} id={id} open={civilopedia.open} /> (wonder)
              </p>
            ))}
        </section>
      )}
      {civilopedia.view}
    </section>
  );
}
