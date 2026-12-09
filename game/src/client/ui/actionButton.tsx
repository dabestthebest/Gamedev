/** @jsxImportSource preact */
import type { ComponentChildren } from 'preact';
import type { Command, validateCommand } from '#rules/api.ts';
import { contentLabel } from './economyChoices.ts';
import { Tooltip } from './tooltip.tsx';

function refusal(result: Extract<ReturnType<typeof validateCommand>, { ok: false }>) {
  switch (result.reason) {
    case 'ERR_CITY_FOUND_UNIT':
      if (result.params.reason === 'noMoves') return 'The Settler has no movement left.';
      if (result.params.reason === 'embarked') return 'The Settler must disembark first.';
      return 'Only a Settler can found a city.';
    case 'ERR_CITY_FOUND_TERRAIN':
      return 'A city cannot be founded on this terrain.';
    case 'ERR_CITY_FOUND_FOREIGN':
      return 'This tile belongs to another civilization.';
    case 'ERR_CITY_FOUND_OBJECT':
      return 'This tile is occupied.';
    case 'ERR_CITY_FOUND_TOO_CLOSE':
      return 'This tile is too close to another city.';
    case 'ERR_TURN_BLOCKED':
      if (result.params.kind === 'villageReward') return 'Choose a village reward first.';
      if (result.params.kind === 'captureChoice') return 'Resolve the captured city first.';
  }
  return contentLabel(result.reason.replace(/^ERR_/, '').toLowerCase());
}

export function ActionButton({
  action,
  validate,
  dispatch,
  unavailable,
  className,
  children,
}: {
  action: Command | undefined;
  validate(command: Command): ReturnType<typeof validateCommand>;
  dispatch(command: Command): void;
  unavailable?: string | undefined;
  className?: string;
  children: ComponentChildren;
}) {
  const result = action && validate(action);
  const reason =
    unavailable ?? (!result ? 'Select a unit first.' : result.ok ? null : refusal(result));
  if (!reason)
    return (
      <button type="button" class={className} onClick={() => action && dispatch(action)}>
        {children}
      </button>
    );
  return (
    <Tooltip
      trigger={(props) => (
        <button {...props} type="button" class={className} aria-disabled="true">
          {children}
        </button>
      )}
    >
      {reason}
    </Tooltip>
  );
}
