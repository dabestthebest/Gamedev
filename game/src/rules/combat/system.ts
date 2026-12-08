import type { Ruleset } from '#data/ruleset.ts';
import type { EngineSystem } from '#rules/engine/types.ts';
import { attack } from './land.ts';

const system = {
  id: 'combat',
  order: 80,
  commands: { MeleeAttack: attack('MeleeAttack'), RangedAttack: attack('RangedAttack') },
  deferredCommands: ['CityStrike', 'EncampmentStrike'],
  reactions: {},
  settle: null,
  invariants: [],
  roundSteps: {},
  effectProviders: [],
  itemGates: [],
  blockers: null,
  init: null,
} satisfies EngineSystem<Ruleset> & {
  deferredCommands: string[];
  roundSteps: object;
  effectProviders: [];
  itemGates: [];
  blockers: null;
  init: null;
};

export default system;
