/** @jsxImportSource preact */
import type { ComponentChildren } from 'preact';
import type { Command, validateCommand } from '#rules/api.ts';
import { contentLabel } from './economyChoices.ts';
import { Tooltip } from './tooltip.tsx';
import type { TooltipTrigger } from './tooltip.tsx';

export function refusal(result: Extract<ReturnType<typeof validateCommand>, { ok: false }>) {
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
    case 'ERR_CITY_QUEUE_LENGTH':
      return 'The production queue is full.';
    case 'ERR_DIST_NEAR_OTHER_CITY':
      return 'This tile is too close to another city.';
    case 'ERR_CITY_NOT_ENOUGH_GOLD':
      return `Not enough gold (needs ${result.params.needed}).`;
    case 'ERR_TRADE_LOCKED':
      return `This route is locked for ${result.params.turnsLeft} more turns.`;
    case 'ERR_TRADE_BAD_HOME':
      return 'Select a different city you own as the Trader’s home.';
    case 'ERR_TRADE_NO_PATH':
      return 'No passable trade path to this city.';
    case 'ERR_TRADE_OUT_OF_RANGE':
      return `Out of range: ${result.params.needed}/${result.params.range}.`;
    case 'ERR_TRADE_CAPACITY':
      return 'All trade route slots are in use.';
    case 'ERR_TRADE_AT_WAR':
      return 'Cannot trade with a city at war with you.';
    case 'ERR_TRADE_DUPLICATE':
      return 'A trade route already connects these cities in this direction.';
    case 'ERR_TRADE_INVALID_OWNER':
      return 'This city no longer has an eligible trade partner.';
    case 'ERR_TRADE_NOT_DISCOVERED':
      return 'This city has not been explored.';
    case 'ERR_GP_NOT_GREAT_PERSON':
      return 'This unit has no Great Person ability.';
    case 'ERR_GP_NO_MOVES':
      return 'This Great Person has no movement left.';
    case 'ERR_GP_SITE':
      if (result.params.district)
        return `Move to a tile owned by one of your cities with an active ${contentLabel(String(result.params.district))}.`;
      if (result.params.site === 'greatWorkSlot')
        return 'Move to a tile owned by one of your cities with an open Great Work slot.';
      if (result.params.site === 'wonderSite')
        return 'Move to a tile owned by one of your cities with a wonder under construction.';
      if (result.params.site === 'coastalCity')
        return 'Move to a tile owned by one of your coastal cities.';
      return 'Move to a tile owned by one of your cities.';
    case 'ERR_TURN_BLOCKED':
      if (result.params.kind === 'villageReward') return 'Choose a village reward first.';
      if (result.params.kind === 'captureChoice') return 'Resolve the captured city first.';
      if (result.params.kind === 'proposal') return 'Answer the pending proposal first.';
      if (result.params.kind === 'freeCityOffer') return 'Answer the Free City offer first.';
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
  details,
  openSource,
  hotkey,
  submit = false,
  shiftAction,
  onRefusal,
  stopPropagation = false,
  label,
  uiId,
}: {
  action: Command | undefined;
  validate(command: Command): ReturnType<typeof validateCommand>;
  dispatch?(command: Command): void;
  unavailable?: string | undefined;
  className?: string;
  children: ComponentChildren;
  details?: ComponentChildren;
  openSource?: (() => void) | undefined;
  hotkey?: string;
  submit?: boolean;
  shiftAction?: Command;
  onRefusal?(reason: string): void;
  stopPropagation?: boolean;
  label?: string;
  uiId?: string;
}) {
  const result = action && validate(action);
  const reason =
    unavailable ??
    (!action ? 'Select a unit first.' : result && !result.ok ? refusal(result) : null);
  const trigger = (props: TooltipTrigger = {}) => (
    <button
      {...props}
      type={submit ? 'submit' : 'button'}
      class={className}
      data-ui-id={uiId}
      aria-label={label}
      aria-keyshortcuts={hotkey}
      aria-disabled={reason ? 'true' : undefined}
      onClick={(event) => {
        if (stopPropagation) event.stopPropagation();
        if (event.shiftKey && openSource) {
          event.preventDefault();
          openSource();
        } else if (reason) event.preventDefault();
        else if (!submit && action) {
          const command = event.shiftKey && shiftAction ? shiftAction : action;
          if (command !== action) {
            const shifted = validate(command);
            if (!shifted.ok) {
              onRefusal?.(refusal(shifted));
              return;
            }
          }
          dispatch?.(command);
        }
      }}
    >
      {hotkey && <kbd>{hotkey}</kbd>} {children}
    </button>
  );
  if (!reason && !details) return trigger();
  return (
    <Tooltip trigger={trigger} keyboardFocusOnly={!reason}>
      {details}
      {reason && (details ? <p>{reason}</p> : reason)}
    </Tooltip>
  );
}
