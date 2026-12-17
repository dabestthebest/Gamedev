import type { Command, GameEvent, GameState } from '#rules/_generated/registry.ts';
import type { CivId } from '#rules/state/ids.ts';
import { transact } from './transaction.ts';
import type {
  ApplyResult,
  CommandHandler,
  EngineSystem,
  RulesContext,
  Validation,
} from './types.ts';

const OUTSIDE_TURN = new Set<Command['type']>([
  'Retire',
  'ContinueAfterVictory',
  'Debug',
  'SetPin',
]);
const CITY_STATE_COMMANDS = new Set<Command['type']>([
  'MoveUnit',
  'SwapUnits',
  'SetUnitOrder',
  'Promote',
  'UpgradeUnit',
  'DisbandUnit',
  'MeleeAttack',
  'RangedAttack',
  'Pillage',
  'SetQueue',
  'CityStrike',
  'SetAIMemory',
  'EndTurn',
]);
const invalid = (reason: string): Validation => ({ ok: false, reason, params: {} });

function references(state: Readonly<GameState>, cmd: Command): Validation {
  if ('unit' in cmd) {
    const unit = state.units[cmd.unit];
    if (cmd.type === 'ActivateGreatPerson' && unit?.owner !== cmd.civ)
      return invalid('ERR_GP_NOT_GREAT_PERSON');
    if (!unit) return invalid('ERR_ENGINE_NO_ENTITY');
    if (unit.owner !== cmd.civ) return invalid('ERR_ENGINE_NOT_OWNER');
  }
  if (cmd.type === 'SwapUnits') {
    const other = state.units[cmd.other];
    if (!other) return invalid('ERR_ENGINE_NO_ENTITY');
    if (other.owner !== cmd.civ) return invalid('ERR_ENGINE_NOT_OWNER');
  }
  if ('city' in cmd || 'toCity' in cmd) {
    const city = state.cities['city' in cmd ? cmd.city : cmd.toCity];
    if (!city) return invalid('ERR_ENGINE_NO_ENTITY');
    if (cmd.type !== 'AnswerFreeCity' && cmd.type !== 'SpreadReligion' && city.owner !== cmd.civ)
      return invalid('ERR_ENGINE_NOT_OWNER');
  }
  if ('destination' in cmd && !state.cities[cmd.destination])
    return invalid('ERR_ENGINE_NO_ENTITY');
  if (cmd.type === 'FoundReligion' && !state.cities[cmd.holyCity])
    return invalid('ERR_ENGINE_NO_ENTITY');
  if ('route' in cmd) {
    const route = state.trade.routes[cmd.route];
    if (!route) return invalid('ERR_ENGINE_NO_ENTITY');
    if (route.owner !== cmd.civ) return invalid('ERR_ENGINE_NOT_OWNER');
  }
  if (cmd.type === 'RespondProposal' && !state.diplomacy.proposals[cmd.proposal])
    return invalid('ERR_ENGINE_NO_ENTITY');
  return { ok: true };
}

export function makeDispatch<R>(
  modules: readonly EngineSystem<R>[],
  options: {
    logged: ReadonlySet<GameEvent['type']>;
    depthMax: number;
    check?: (state: Readonly<GameState>, ctx: RulesContext<R>) => void;
  },
) {
  const systems = [...modules].sort((a, b) => a.order - b.order);
  function handler(cmd: Command): CommandHandler<Command, R> | undefined {
    for (const system of systems) {
      const match = system.commands[cmd.type];
      if (match) return match as CommandHandler<Command, R>;
    }
    return undefined;
  }
  function validateCommand(
    state: Readonly<GameState>,
    cmd: Command,
    ctx: RulesContext<R>,
  ): Validation {
    if (state.meta.phase === 'ended' && cmd.type !== 'ContinueAfterVictory' && cmd.type !== 'Debug')
      return invalid('ERR_ENGINE_GAME_ENDED');
    if (
      cmd.type !== 'ContinueAfterVictory' &&
      !state.civs.some((civ) => civ.id === cmd.civ && civ.alive)
    )
      return invalid('ERR_ENGINE_CIV_NOT_ALIVE');
    if (!OUTSIDE_TURN.has(cmd.type) && state.meta.activeCiv !== cmd.civ)
      return invalid('ERR_ENGINE_NOT_YOUR_TURN');
    if (cmd.type === 'Debug' && !ctx.options.allowDebug)
      return invalid('ERR_ENGINE_DEBUG_DISABLED');
    const checked = references(state, cmd);
    if (!checked.ok) return checked;
    if (state.civs[cmd.civ]?.kind === 'cityState' && !CITY_STATE_COMMANDS.has(cmd.type))
      return invalid(
        cmd.type === 'PurchaseItem' || cmd.type === 'PurchaseTile'
          ? 'ERR_CITY_NOT_BUILDABLE'
          : 'ERR_ENGINE_UNIMPLEMENTED_COMMAND',
      );
    return handler(cmd)?.validate(state, cmd, ctx) ?? invalid('ERR_ENGINE_UNIMPLEMENTED_COMMAND');
  }
  function applyCommand(state: GameState, cmd: Command, ctx: RulesContext<R>): ApplyResult {
    const result = validateCommand(state, cmd, ctx);
    if (!result.ok) return result;
    const events = transact(
      state,
      ctx,
      systems,
      (active) => handler(cmd)!.apply(state, cmd, active),
      {
        logged: options.logged,
        depthMax: options.depthMax,
        deliver: true,
      },
    );
    if (ctx.options.checkInvariants) options.check?.(state, ctx);
    return { ok: true, events };
  }
  function legalCommands(state: Readonly<GameState>, civ: CivId, ctx: RulesContext<R>): Command[] {
    return systems.flatMap((system) =>
      Object.keys(system.commands)
        .sort()
        .flatMap((name) => {
          const commandHandler = system.commands[name as Command['type']];
          return (
            commandHandler
              ?.legal(state, civ, ctx)
              .filter(
                (cmd) =>
                  cmd.type === name && cmd.civ === civ && validateCommand(state, cmd, ctx).ok,
              ) ?? []
          );
        }),
    );
  }
  return { validateCommand, applyCommand, legalCommands };
}
