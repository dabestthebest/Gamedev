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
  return (
    <details>
      <summary>Research tree</summary>
      <ul>
        {options.map(({ tech, cost, path }) => (
          <li key={tech}>
            <strong>{contentLabel(tech)}</strong> · {cost / 10} science
            {research?.known.includes(tech) ? (
              ' · Completed'
            ) : (
              <>
                {research?.queue.includes(tech) && ' · Queued'}
                {path.length > 1 && ` · Path: ${path.map(contentLabel).join(' → ')}`}{' '}
                <button
                  type="button"
                  disabled={disabled || !path.length}
                  onClick={() =>
                    submit(
                      { type: 'SetResearch', civ, queue: path },
                      `Researching ${contentLabel(path[0]!)}.`,
                    )
                  }
                >
                  Plan {contentLabel(tech)}
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
    </details>
  );
}
