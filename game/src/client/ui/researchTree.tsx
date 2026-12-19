import { useRef, useState } from 'preact/hooks';
import type { Ruleset } from '#data/ruleset.ts';
import { researchCost, researchPath } from '#rules/api.ts';
import type { Command, GameState } from '#rules/api.ts';
import { empireName, eurekaDescriptions } from './empireContent.ts';
import { ContentTooltip, useCivilopedia } from './contentTooltip.tsx';
import type { PediaOptions } from './civilopedia.tsx';
import { Num } from './num.tsx';
import { ActionButton } from './actionButton.tsx';

type Research = Extract<Command, { type: 'SetResearch' }>;
type Tech = Research['queue'][number];
const future = 'tech.future_tech';
const pitchX = 220;
const pitchY = 96;
const cardWidth = 180;
const cardHeight = 72;
const inset = 12;
const x = (col: number) => inset + (col - 1) * pitchX;
const y = (row: number) => inset + (row - 1) * pitchY;
const px = (value: number) => `${value}px`;
const unlockIcon: Readonly<Record<string, string>> = {
  abl: '✦',
  bld: '▣',
  dist: '▦',
  imp: '⚒',
  proj: '◈',
  res: '◆',
  unit: '⚑',
  won: '★',
};

function choices(state: Readonly<GameState>, rules: Ruleset, civ: number) {
  return [...(rules.order.tech ?? []).filter((id) => id !== future), future]
    .map((id) => {
      const tech = id as Tech;
      const row = rules.records[id];
      return {
        tech,
        name: empireName(id),
        col: id === future ? 14 : Number(row?.col),
        row: id === future ? 3 : Number(row?.row),
        era: id === future ? 'Repeatable' : empireName(String(row?.era)),
        prerequisites: (row?.prerequisites ?? []) as Tech[],
        unlocks: ((row?.unlocks ?? []) as string[]).map((unlock) => ({
          id: unlock,
          name: empireName(unlock),
        })),
        cost: researchCost(state, rules, civ, tech),
        path: researchPath(state, rules, civ, tech),
      };
    })
    .sort((a, b) => a.col - b.col || a.row - b.row);
}

export function ResearchTree({
  state,
  rules,
  civ,
  disabled,
  validate,
  submit,
  pediaOptions,
}: {
  state: Readonly<GameState>;
  rules: Ruleset;
  civ: number;
  disabled: boolean;
  validate: Parameters<typeof ActionButton>[0]['validate'];
  submit(command: Research, message: string): void;
  pediaOptions?: PediaOptions;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const jump = pediaOptions?.jump;
  const encyclopedia = useCivilopedia(
    rules,
    'Back to technology',
    jump
      ? {
          ...pediaOptions,
          jump(tile) {
            dialog.current?.close();
            jump(tile);
          },
        }
      : pediaOptions,
  );
  const [search, setSearch] = useState('');
  const research = state.tech.civs[civ];
  const queue = research?.queue ?? [];
  const current = queue[0];
  const locked = current === future;
  const options = choices(state, rules, civ);
  const byTech = new Map(options.map((choice) => [choice.tech, choice]));
  const currentChoice = current ? byTech.get(current) : undefined;
  const known = new Set(research?.known);
  const eraBands = new Map<string, { first: number; last: number }>();
  for (const { era, col } of options) {
    const band = eraBands.get(era);
    if (band) band.last = Math.max(band.last, col);
    else eraBands.set(era, { first: col, last: col });
  }
  const query = search.trim().toLowerCase();
  const matches = ({ name, unlocks }: (typeof options)[number]) =>
    [name, ...unlocks.map((unlock) => unlock.name)].some((label) =>
      label.toLowerCase().includes(query),
    );
  const turns = (choice: (typeof options)[number]) =>
    choice.cost !== undefined && research && research.lastScience > 0
      ? Math.max(
          0,
          Math.ceil((choice.cost - (research.progress[choice.tech] ?? 0)) / research.lastScience),
        )
      : null;

  function open() {
    dialog.current?.showModal();
    const target =
      currentChoice ?? options.find(({ tech, path }) => !known.has(tech) && path.length === 1);
    if (!target || !viewport.current) return;
    viewport.current.scrollTo(
      x(target.col) + cardWidth / 2 - viewport.current.clientWidth / 2,
      y(target.row) + cardHeight / 2 - viewport.current.clientHeight / 2,
    );
  }
  const researchCommand = (queue: Tech[]): Research => ({ type: 'SetResearch', civ, queue });
  function replaceQueue(command: Command) {
    if (command.type !== 'SetResearch' || disabled || !validate(command).ok) return;
    const [next] = command.queue;
    submit(command, next ? `Researching ${empireName(next)}.` : 'Research queue emptied.');
  }
  return (
    <>
      <button type="button" data-ui-id="researchChip" onClick={open}>
        Research tree
      </button>
      <dialog
        ref={dialog}
        class="empire-dialog"
        aria-labelledby="technology-title"
        data-ui-id="techTree"
      >
        <div class="empire-heading">
          <h2 id="technology-title">Technology</h2>
          <button type="button" onClick={() => dialog.current?.close()}>
            Close technology
          </button>
        </div>
        <div class="empire-toolbar">
          <div>
            <p>
              Current research:{' '}
              {currentChoice ? (
                <ContentTooltip rules={rules} id={currentChoice.tech} open={encyclopedia.open} />
              ) : (
                'None'
              )}
              {currentChoice && (
                <>
                  {' '}
                  · Turns left: <Num value={turns(currentChoice) ?? '—'} />
                </>
              )}
            </p>
            {current && eurekaDescriptions[current] && <p>Eureka: {eurekaDescriptions[current]}</p>}
            <p>
              Queue:{' '}
              {queue.length
                ? queue.map((id, index) => (
                    <span key={id}>
                      {index > 0 && ', '}
                      <ContentTooltip rules={rules} id={id} open={encyclopedia.open} />
                    </span>
                  ))
                : 'Empty'}
            </p>
            {locked && <p>Future Tech is automatic. The research queue cannot be changed.</p>}
          </div>
          <label>
            Search technologies{' '}
            <input
              type="search"
              value={search}
              onInput={(event) => setSearch(event.currentTarget.value)}
            />
          </label>
          <ActionButton
            action={current ? researchCommand([current]) : undefined}
            validate={validate}
            unavailable={
              disabled
                ? 'Wait for the other civilizations to finish their turns.'
                : locked
                  ? 'Future Tech is automatic.'
                  : queue.length < 2
                    ? 'There are no planned technologies to clear.'
                    : undefined
            }
            dispatch={replaceQueue}
          >
            Clear queue
          </ActionButton>
        </div>
        {query && !options.some(matches) && <p>No matching technologies or unlocks.</p>}
        <div class="tech-viewport" ref={viewport} tabIndex={0} aria-label="Technology grid">
          <div class="tech-canvas" style={{ width: px(x(14) + cardWidth + inset) }}>
            <div class="tech-era-bands">
              {[...eraBands].map(([era, { first, last }]) => (
                <span
                  key={era}
                  style={{ left: px(x(first)), width: px(x(last) - x(first) + cardWidth) }}
                >
                  {era}
                </span>
              ))}
            </div>
            <div class="tech-grid" style={{ height: px(y(7) + cardHeight + inset) }}>
              <svg class="tech-edges" aria-hidden="true" width="100%" height="100%">
                {options.flatMap((choice) =>
                  choice.prerequisites.map((id) => {
                    const prerequisite = byTech.get(id);
                    return (
                      prerequisite && (
                        <line
                          key={`${id}:${choice.tech}`}
                          x1={x(prerequisite.col) + cardWidth}
                          y1={y(prerequisite.row) + cardHeight / 2}
                          x2={x(choice.col)}
                          y2={y(choice.row) + cardHeight / 2}
                        />
                      )
                    );
                  }),
                )}
              </svg>
              <ul class="tech-nodes">
                {options.map((choice) => {
                  const { tech, name, col, row, path, unlocks, cost } = choice;
                  const completed = known.has(tech);
                  const position = queue.indexOf(tech);
                  const canPlan = !disabled && !locked && !completed && path.length > 0;
                  const plan = researchCommand(path);
                  const append = researchCommand([
                    ...queue,
                    ...path.filter((id) => !queue.includes(id)),
                  ]);
                  const status = completed
                    ? 'Completed'
                    : position === 0
                      ? 'Current'
                      : position > 0
                        ? `Queued #${position + 1}`
                        : path.length === 1
                          ? 'Available'
                          : 'Locked';
                  const condition = eurekaDescriptions[tech];
                  const boost = research?.boosted[tech];
                  const turnCount = completed ? null : turns(choice);
                  const dim = !!query && !matches(choice);
                  return (
                    <li
                      key={tech}
                      class="tech-node"
                      style={{
                        left: px(x(col)),
                        top: px(y(row)),
                        width: px(cardWidth),
                        height: px(cardHeight),
                      }}
                      data-tech={tech}
                      data-state={status.split(' ')[0]}
                      data-match={query ? !dim : undefined}
                      onMouseDown={(event) => {
                        if (canPlan && event.shiftKey && event.button === 0) event.preventDefault();
                      }}
                      onClick={(event) => {
                        if (!canPlan) return;
                        replaceQueue(event.shiftKey ? append : plan);
                      }}
                      onContextMenu={(event) => {
                        if (!canPlan || position < 0) return;
                        event.preventDefault();
                        replaceQueue(
                          researchCommand(
                            queue.filter(
                              (id) => id !== tech && !byTech.get(id)?.path.includes(tech),
                            ),
                          ),
                        );
                      }}
                    >
                      <strong>
                        <ContentTooltip rules={rules} id={tech} />
                      </strong>
                      <span class="tech-meta">
                        {cost === undefined ? (
                          '—'
                        ) : (
                          <>
                            <Num value={cost} unit="T10" /> science
                          </>
                        )}{' '}
                        · <Num value={turnCount ?? '—'} /> turns · {status}
                      </span>
                      {canPlan && (
                        <ActionButton
                          action={plan}
                          shiftAction={append}
                          stopPropagation
                          validate={validate}
                          dispatch={replaceQueue}
                          className="tech-plan"
                          label={`Plan ${name}`}
                        >
                          ↵
                        </ActionButton>
                      )}
                      {path.length > 1 && (
                        <span class="empire-reader">Path: {path.map(empireName).join(' → ')}</span>
                      )}
                      {unlocks.length > 0 && (
                        <span
                          class="tech-unlocks"
                          onClick={(event) => event.stopPropagation()}
                          onContextMenu={(event) => event.stopPropagation()}
                        >
                          {unlocks.map(({ id, name: unlockName }) => (
                            <ContentTooltip
                              key={id}
                              id={id}
                              rules={rules}
                              trigger={(props) => (
                                <button
                                  {...props}
                                  type="button"
                                  aria-label={`Civilopedia: ${unlockName}`}
                                  onClick={() => encyclopedia.open(id)}
                                >
                                  {unlockIcon[id.split('.')[0]!] ?? '✦'}
                                </button>
                              )}
                            />
                          ))}
                        </span>
                      )}
                      {condition && (
                        <div class="tech-eureka" title={condition}>
                          <span
                            style={{
                              width: `${boost ?? rules.constants.TECH?.EUREKA_PERCENT ?? 30}%`,
                            }}
                            data-boosted={boost !== undefined}
                          />
                          <span>
                            {boost === undefined ? (
                              'Eureka'
                            ) : (
                              <>
                                Boosted <Num value={boost} />%
                              </>
                            )}
                            : {condition}
                          </span>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </div>
      </dialog>
      {encyclopedia.view}
    </>
  );
}
