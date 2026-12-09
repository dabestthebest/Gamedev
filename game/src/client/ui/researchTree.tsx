import type { Command, GameState } from '#rules/api.ts';
import { contentLabel } from './economyChoices.ts';

type Research = Extract<Command, { type: 'SetResearch' }>;
type Tech = Research['queue'][number];
export interface TechChoice {
  tech: Tech;
  cost: number;
  path: Tech[];
}

export function ResearchTree({
  options,
  research,
  civ,
  disabled,
  submit,
}: {
  options: TechChoice[];
  research: GameState['tech']['civs'][number] | undefined;
  civ: number;
  disabled: boolean;
  submit(command: Research, message: string): void;
}) {
  const queue = research?.queue ?? [];
  const current = queue[0];
  const locked = current === 'tech.future_tech';
  const pathByTech = new Map(options.map(({ tech, path }) => [tech, path]));
  function replaceQueue(next: Tech[]) {
    submit(
      { type: 'SetResearch', civ, queue: next },
      next[0] ? `Researching ${contentLabel(next[0])}.` : 'Research queue emptied.',
    );
  }
  return (
    <details>
      <summary>Research tree</summary>
      {locked && <p>Future Tech is automatic. The research queue cannot be changed.</p>}
      <button
        type="button"
        disabled={disabled || locked || !current || queue.length < 2}
        onClick={() => current && replaceQueue([current])}
      >
        Clear queue
      </button>
      <ul>
        {options.map(({ tech, cost, path }) => {
          const known = research?.known.includes(tech);
          const canPlan = !disabled && !locked && !known && path.length > 0;
          const queued = queue.includes(tech);
          return (
            <li
              key={tech}
              onClick={(event) => {
                if (!canPlan) return;
                replaceQueue(
                  event.shiftKey ? [...queue, ...path.filter((id) => !queue.includes(id))] : path,
                );
              }}
              onContextMenu={(event) => {
                if (!canPlan || !queued) return;
                event.preventDefault();
                replaceQueue(
                  queue.filter((id) => id !== tech && !pathByTech.get(id)?.includes(tech)),
                );
              }}
            >
              <strong>{contentLabel(tech)}</strong> · {cost / 10} science
              {known ? (
                ' · Completed'
              ) : (
                <>
                  {queued && ' · Queued'}
                  {path.length > 1 && ` · Path: ${path.map(contentLabel).join(' → ')}`}{' '}
                  <button type="button" disabled={!canPlan}>
                    Plan {contentLabel(tech)}
                  </button>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </details>
  );
}
