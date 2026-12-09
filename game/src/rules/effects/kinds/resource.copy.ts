import type { ResourceId } from '#rules/state/ids.ts';

export interface Params {
  resource: ResourceId;
  count: number;
}

export function apply(params: Params, resource: ResourceId) {
  return params.resource === resource ? params.count : null;
}
