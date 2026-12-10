import { useState } from 'preact/hooks';
import {
  dealSuggest,
  dealValue,
  peaceSuggest,
  relationship,
  tradableItems,
  warScore,
  wouldAccept,
} from '#rules/api.ts';
import type { Command, GameState, createContext } from '#rules/api.ts';
import type { Ruleset } from '#data/ruleset.ts';
import { ActionButton } from './actionButton.tsx';
import { empireName } from './empireContent.ts';
import { formatNum } from './num.tsx';

type Propose = Extract<Command, { type: 'Propose' }>;
type Terms = Propose['terms'];
type Offer = Extract<Terms, { kind: 'deal' | 'peace' }>;
type Item = Offer['give'][number];
type Inventory = NonNullable<ReturnType<typeof tradableItems>>['give'];
export type DealMode = 'trade' | 'gift' | 'peace' | 'jointWar' | 'demand';
export type DealRequest = { mode: DealMode; other: number; preset?: Offer };

export const dealModeName = {
  trade: 'Make deal',
  gift: 'Gift',
  peace: 'Make peace',
  jointWar: 'Joint war',
  demand: 'Demand',
};

const keyOf = (item: Item) =>
  item.kind === 'city' ? `city:${item.city}` : item.kind === 'resource' ? item.resource : item.kind;

export function dealItemName(item: Item, cityName: (id: number) => string) {
  switch (item.kind) {
    case 'gold':
      return 'Gold';
    case 'goldPerTurn':
      return 'Gold per turn';
    case 'resource':
      return empireName(item.resource);
    case 'city':
      return cityName(item.city);
    case 'openBorders':
      return 'Open borders';
  }
}

function selectedText(items: Item[], cityName: (id: number) => string) {
  return (
    items
      .map(
        (item) =>
          `${'amount' in item ? `${formatNum('T10', item.amount)} ` : ''}${dealItemName(item, cityName)}`,
      )
      .join(', ') || 'Nothing'
  );
}

function DealSide({
  title,
  inventory,
  items,
  cityName,
  change,
}: {
  title: string;
  inventory: Inventory;
  items: Item[];
  cityName(id: number): string;
  change(item: Item, selected: boolean): void;
}) {
  return (
    <fieldset>
      <legend>{title}</legend>
      <p>Treasury: {formatNum('T10', inventory.treasury)} gold</p>
      {inventory.items.map(({ item, reason, limit }) => {
        const key = keyOf(item);
        const label = dealItemName(item, cityName);
        const selected = items.find((candidate) => keyOf(candidate) === key);
        if (item.kind === 'gold' || item.kind === 'goldPerTurn') {
          const amount = selected && 'amount' in selected ? selected.amount / 10 : 0;
          const edit = (value: number) => {
            if (!Number.isFinite(value)) return;
            const amount = Math.min(limit ?? 0, Math.max(0, Math.round(10 * value)));
            change({ ...item, amount }, amount !== 0);
          };
          return (
            <div key={key}>
              <label>
                {label}{' '}
                <input
                  type="number"
                  min="0"
                  max={(limit ?? 0) / 10}
                  step="0.1"
                  value={amount}
                  disabled={reason !== null && !selected}
                  onInput={(event) => edit(event.currentTarget.valueAsNumber)}
                />
              </label>
              {item.kind === 'gold' && (
                <input
                  type="range"
                  aria-label={`${title} gold slider`}
                  min="0"
                  max={(limit ?? 0) / 10}
                  step="0.1"
                  value={amount}
                  disabled={reason !== null && !selected}
                  onInput={(event) => edit(event.currentTarget.valueAsNumber)}
                />
              )}
              {reason && <small>{diplomacyReason(reason)}</small>}
            </div>
          );
        }
        return (
          <div key={key}>
            <label>
              <input
                type="checkbox"
                checked={!!selected}
                disabled={!!reason && !selected}
                onChange={(event) => change(item, event.currentTarget.checked)}
              />
              {label}
              {limit === null ? '' : ` (available: ${limit})`}
            </label>
            {reason && <small>{diplomacyReason(reason)}</small>}
          </div>
        );
      })}
    </fieldset>
  );
}

export function diplomacyReason(reason: string) {
  const reasons: Record<string, string> = {
    DIP_REJECT_HOSTILE: 'Hostile: gifts and peace only.',
    DIP_REJECT_VALUE: 'The offer is not valuable enough.',
    DIP_REJECT_PEACE_TERMS: 'The peace terms are unacceptable.',
    ERR_DIP_NO_TRIGGER: 'There has been no recent action that allows this promise request.',
    ERR_DIP_DENOUNCED: 'A denouncement blocks this offer.',
    ERR_DIP_COOLDOWN: 'This request is on cooldown.',
    ERR_DIP_ITEM_UNAVAILABLE: 'This item is not available.',
    ERR_DIP_GPT_CAP: 'This exceeds the available gold per turn.',
    ERR_DIP_GOLD_FOR_GOLD: 'Gold cannot be exchanged for gold.',
    ERR_DIP_LUMP_NEEDS_FRIENDSHIP:
      'Friendship is required to exchange lump gold for ongoing terms.',
    ERR_DIP_CITY_NOT_TRADABLE: 'This city cannot be ceded.',
    ERR_DIP_TREATY_ACTIVE: 'An active treaty prevents this action.',
    ERR_DIP_AT_WAR: 'These civilizations are at war.',
    ERR_DIP_NOT_AT_WAR: 'These civilizations are not at war.',
    ERR_DIP_ALREADY: 'This is already in effect.',
    ERR_DIP_TECH: 'The required technology is not known.',
    ERR_DIP_ITEM_REQUIRED: 'Choose an item.',
  };
  return reasons[reason] ?? empireName(reason.replace(/^(ERR_DIP_|DIP_REJECT_)/, '').toLowerCase());
}

export function DealEditor({
  state,
  ctx,
  civ,
  request,
  leaderName,
  cityName,
  validate,
  submit,
}: {
  state: Readonly<GameState>;
  ctx: ReturnType<typeof createContext<Ruleset>>;
  civ: number;
  request: DealRequest;
  leaderName(id: number): string;
  cityName(id: number): string;
  validate: Parameters<typeof ActionButton>[0]['validate'];
  submit(command: Propose): void;
}) {
  const { mode, other, preset } = request;
  const name = leaderName(other);
  const inventory = tradableItems(
    state,
    ctx,
    civ,
    other,
    mode === 'peace'
      ? 'peace'
      : mode === 'gift' || mode === 'jointWar' || mode === 'demand'
        ? 'gift'
        : 'trade',
  );
  const publicOffer = (offer: Offer): Offer => ({
    ...offer,
    take: offer.take.filter(
      (item) =>
        item.kind !== 'city' ||
        inventory?.take?.items.some((entry) => keyOf(entry.item) === keyOf(item)),
    ),
  });
  const reverse = (offer: Offer) => ({ ...offer, give: offer.take, take: offer.give });
  const initial: Offer =
    preset ??
    (mode === 'peace'
      ? reverse(peaceSuggest(state, ctx, other, civ, 'want'))
      : { kind: 'deal', give: [], take: [] });
  const [offer, setOffer] = useState(() => publicOffer(initial));
  const base = { type: 'Propose', civ, to: other } as const;
  const targets = state.civs.filter(
    ({ id, alive, kind }) =>
      alive &&
      kind === 'major' &&
      id !== other &&
      relationship(state, ctx.rules, civ, id) &&
      relationship(state, ctx.rules, other, id),
  );
  const [target, setTarget] = useState(
    targets.find(
      ({ id }) => validate({ ...base, terms: { kind: 'jointWar', target: id, give: [] } }).ok,
    )?.id,
  );
  const [suggestion, setSuggestion] = useState('');
  const terms: Terms | undefined =
    mode === 'jointWar'
      ? target === undefined
        ? undefined
        : { kind: 'jointWar', target, give: offer.give }
      : mode === 'demand'
        ? { kind: 'demand', take: offer.take }
        : offer;
  const command = terms ? { ...base, terms } : undefined;
  const validation = command && validate(command);
  const change = (side: 'give' | 'take', item: Item, selected: boolean) => {
    setSuggestion('');
    const rest =
      mode === 'demand' ? [] : offer[side].filter((current) => keyOf(current) !== keyOf(item));
    setOffer({ ...offer, [side]: selected ? [...rest, item] : rest });
  };
  const valuation =
    mode === 'trade' && offer.kind === 'deal' ? dealValue(state, ctx, other, civ, offer) : null;
  const approval =
    mode === 'peace' && validation?.ok ? wouldAccept(state, ctx, civ, other, offer) : null;
  const suggest = (kind: 'want' | 'give') => {
    const next =
      offer.kind === 'deal'
        ? dealSuggest(state, ctx, other, civ, offer, kind)
        : reverse(peaceSuggest(state, ctx, other, civ, kind, { ...reverse(offer), kind: 'peace' }));
    if (next) setOffer(publicOffer(next));
    setSuggestion(next ? '' : 'No acceptable offer found.');
  };
  if (!inventory) return null;
  const demandItems =
    mode === 'demand' ? tradableItems(state, ctx, other, civ, 'gift')?.give : undefined;
  return (
    <section aria-label={`${dealModeName[mode]} with ${name}`}>
      <h3>
        {dealModeName[mode]} with {name}
      </h3>
      {mode === 'peace' && <p>War score: {warScore(state, ctx.rules, civ, other)}</p>}
      {mode === 'jointWar' && (
        <label>
          War target{' '}
          <select
            value={target ?? ''}
            onChange={(event) => setTarget(Number(event.currentTarget.value))}
          >
            <option value="" disabled>
              {targets.length ? 'Choose a target' : 'No mutually met targets'}
            </option>
            {targets.map(({ id }) => {
              const check = validate({
                ...base,
                terms: { kind: 'jointWar', target: id, give: [] },
              });
              return (
                <option key={id} value={id} disabled={!check.ok}>
                  {leaderName(id)}
                  {check.ok ? '' : ` — ${diplomacyReason(check.reason)}`}
                </option>
              );
            })}
          </select>
        </label>
      )}
      <div class="deal-columns">
        {mode !== 'demand' && (
          <DealSide
            title="You give"
            inventory={
              mode === 'jointWar'
                ? {
                    ...inventory.give,
                    items: inventory.give.items.filter(({ item }) => item.kind === 'gold'),
                  }
                : inventory.give
            }
            items={offer.give}
            cityName={cityName}
            change={(item, selected) => change('give', item, selected)}
          />
        )}
        <div>
          <h4>Offer</h4>
          <p>You give: {selectedText(offer.give, cityName)}</p>
          <p>You receive: {selectedText(offer.take, cityName)}</p>
          {valuation && <p>Acceptance gap: {formatNum('T10', valuation.gap)} gold</p>}
          {approval && (
            <p>{approval.accept ? 'Acceptable peace terms' : diplomacyReason(approval.reason!)}</p>
          )}
          {(mode === 'trade' || mode === 'peace') && (
            <div>
              <button type="button" onClick={() => suggest('want')}>
                What would you want?
              </button>
              <button type="button" onClick={() => suggest('give')}>
                What would you give?
              </button>
            </div>
          )}
          {suggestion && <p>{suggestion}</p>}
          <ActionButton
            action={command}
            validate={validate}
            unavailable={
              validation && !validation.ok ? diplomacyReason(validation.reason) : undefined
            }
            dispatch={() => {
              if (command) submit(command);
            }}
          >
            Propose
          </ActionButton>
        </div>
        {inventory.take && (
          <DealSide
            title={`${name} gives`}
            inventory={inventory.take}
            items={offer.take}
            cityName={cityName}
            change={(item, selected) => change('take', item, selected)}
          />
        )}
        {demandItems && (
          <DealSide
            title={`${name} gives`}
            inventory={{
              ...demandItems,
              items: demandItems.items.flatMap((entry) => {
                if (entry.item.kind === 'gold')
                  return [
                    {
                      ...entry,
                      limit:
                        10 *
                        Math.floor(
                          (demandItems.treasury * ctx.rules.constants.DIP!.DEMAND_GOLD_MAX_PCT!) /
                            1000,
                        ),
                    },
                  ];
                return entry.item.kind === 'resource' &&
                  ctx.rules.records[entry.item.resource]?.class === 'luxury'
                  ? [entry]
                  : [];
              }),
            }}
            items={offer.take}
            cityName={cityName}
            change={(item, selected) => change('take', item, selected)}
          />
        )}
      </div>
      <h4>Active deals</h4>
      <ul>
        {Object.values(state.diplomacy.deals)
          .filter(
            ({ a, b, end }) =>
              end > state.meta.turn && ((a === civ && b === other) || (b === civ && a === other)),
          )
          .map(({ id, origin, end }) => (
            <li key={id}>
              {empireName(origin)}: {end - state.meta.turn} turns left
            </li>
          ))}
      </ul>
    </section>
  );
}
