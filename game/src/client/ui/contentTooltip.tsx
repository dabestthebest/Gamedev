import type { ComponentChildren } from 'preact';
import type { Ruleset } from '#data/ruleset.ts';
import { contentEntry, empireName } from './empireContent.ts';
import { Tooltip } from './tooltip.tsx';
import type { TooltipTrigger } from './tooltip.tsx';
export { useCivilopedia } from './civilopedia.tsx';

const icons: Readonly<Record<string, string>> = {
  bld: '▣',
  dist: '▦',
  imp: '⚒',
  pol: '◈',
  res: '◆',
  tech: '⚙',
  unit: '⚑',
  won: '★',
};

export function ContentDetails({ rules, id }: { rules: Ruleset; id: string }) {
  const entry = contentEntry(rules, id);
  if (!entry) return null;
  return (
    <>
      <strong>
        <span aria-hidden="true">{icons[id.split('.')[0]!] ?? '✦'}</span> {entry.name}
      </strong>
      {entry.era && <p>Era: {entry.era}</p>}
      {entry.description && <p>{entry.description}</p>}
      <p>Unlocked by: {entry.unlockedBy.join(', ') || '—'}</p>
    </>
  );
}

export function ContentTooltip({
  rules,
  id,
  children,
  trigger,
  open,
}: {
  rules: Ruleset;
  id: string;
  children?: ComponentChildren;
  trigger?(props: TooltipTrigger): ComponentChildren;
  open?(id: string): void;
}) {
  const entry = contentEntry(rules, id);
  if (!entry) return trigger ? trigger({}) : (children ?? empireName(id));
  return (
    <Tooltip
      keyboardFocusOnly
      trigger={
        trigger ??
        ((props) => (
          <button
            {...props}
            type="button"
            class="content-name"
            onClick={(event) => {
              if (event.shiftKey) open?.(id);
            }}
          >
            {children ?? entry.name}
          </button>
        ))
      }
    >
      <ContentDetails rules={rules} id={id} />
    </Tooltip>
  );
}
