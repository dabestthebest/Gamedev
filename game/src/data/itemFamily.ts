import type { Ruleset } from './ruleset.ts';

export function baseItemType(rules: Ruleset, type: string) {
  const replacement = rules.records[type]?.replaces;
  return typeof replacement === 'string' ? replacement : type;
}
