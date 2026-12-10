import { useEffect, useRef } from 'preact/hooks';
import type { Command, GameState } from '#rules/api.ts';
import { ActionButton } from './actionButton.tsx';
import { contentLabel } from './economyChoices.ts';
import { formatNum } from './num.tsx';
import type { DealRequest } from './dealEditor.tsx';

type Proposal = GameState['diplomacy']['proposals'][number];
type Answer = Extract<Command, { type: 'RespondProposal' }>;
type Item = Extract<Proposal['terms'], { kind: 'deal' }>['give'][number];

function describe(item: Item, cityName: (id: number) => string) {
  switch (item.kind) {
    case 'gold':
      return `${formatNum('T10', item.amount)} gold`;
    case 'goldPerTurn':
      return `${formatNum('T10', item.amount)} gold per turn`;
    case 'resource':
      return contentLabel(item.resource);
    case 'city':
      return cityName(item.city);
    case 'openBorders':
      return 'Open borders';
  }
}

const title = {
  deal: 'Trade offer',
  peace: 'Peace offer',
  friendship: 'Declaration of friendship',
  defensivePact: 'Defensive pact',
  alliance: 'Alliance',
  jointWar: 'Joint war',
  demand: 'Demand',
  promise: 'Promise request',
};

interface Props {
  proposal: Proposal;
  leaderName(id: number): string;
  cityName(id: number): string;
  minimumTreatyTurns: number;
  minimized: boolean;
  minimize(value: boolean): void;
  answer(command: Answer): void;
  counter(command: Answer, request: DealRequest): void;
  validate: Parameters<typeof ActionButton>[0]['validate'];
}

export function ProposalPrompt({
  proposal,
  leaderName,
  cityName,
  minimumTreatyTurns,
  minimized,
  minimize,
  answer,
  counter,
  validate,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!minimized && !dialog.current?.open) dialog.current?.showModal();
  }, [minimized]);
  const { terms } = proposal;
  const from = leaderName(proposal.from);
  const heading = terms.kind === 'deal' && !terms.take.length ? 'Gift' : title[terms.kind];
  const items = (entries: Item[]) => (
    <ul>
      {entries.map((item, index) => (
        <li key={index}>{describe(item, cityName)}</li>
      ))}
      {!entries.length && <li>Nothing</li>}
    </ul>
  );
  if (minimized)
    return (
      <button type="button" onClick={() => minimize(false)}>
        Proposal from {from}
      </button>
    );
  return (
    <dialog
      ref={dialog}
      class="policy-dialog"
      aria-labelledby="proposal-title"
      onCancel={(event) => {
        event.preventDefault();
        minimize(true);
      }}
    >
      <h2 id="proposal-title">
        {heading} from {from}
      </h2>
      {(terms.kind === 'deal' || terms.kind === 'peace') && (
        <div>
          <strong>You give</strong>
          {items(terms.take)}
          <strong>{from} gives</strong>
          {items(terms.give)}
        </div>
      )}
      {terms.kind === 'jointWar' && (
        <div>
          <p>Declare war together against {leaderName(terms.target)}.</p>
          <strong>{from} offers</strong>
          {items(terms.give)}
        </div>
      )}
      {(terms.kind === 'friendship' ||
        terms.kind === 'defensivePact' ||
        terms.kind === 'alliance') && (
        <div>
          <p>Lasts until notice is given, at least {minimumTreatyTurns} turns.</p>
          <p>
            {terms.kind === 'friendship'
              ? 'Friends cannot declare war or denounce each other.'
              : terms.kind === 'defensivePact'
                ? 'Partners join wars to defend one another.'
                : 'Allies grant passage and defend each other. Trade, vision, and research benefits grow with alliance level.'}
          </p>
        </div>
      )}
      {terms.kind === 'demand' && items(terms.take)}
      {terms.kind === 'promise' && <p>{contentLabel(terms.promise)}</p>}
      {[true, false].map((accept) => (
        <ActionButton
          key={String(accept)}
          action={{ type: 'RespondProposal', civ: proposal.to, proposal: proposal.id, accept }}
          validate={validate}
          dispatch={(command) => {
            if (command.type === 'RespondProposal') answer(command);
          }}
        >
          {accept ? 'Accept' : 'Reject'}
        </ActionButton>
      ))}
      {(terms.kind === 'deal' || terms.kind === 'peace' || terms.kind === 'demand') && (
        <button
          type="button"
          onClick={() =>
            counter(
              { type: 'RespondProposal', civ: proposal.to, proposal: proposal.id, accept: false },
              {
                other: proposal.from,
                mode: terms.kind === 'peace' ? 'peace' : 'trade',
                preset: {
                  kind: terms.kind === 'peace' ? 'peace' : 'deal',
                  give: terms.take,
                  take: terms.kind === 'demand' ? [] : terms.give,
                },
              },
            )
          }
        >
          Counter-offer
        </button>
      )}
      <button type="button" onClick={() => minimize(true)}>
        Later
      </button>
    </dialog>
  );
}
