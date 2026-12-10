import { earned, on } from './check.ts';

export const check = on(['ProjectCompleted'], (_state, _ctx, event) => {
  return ['proj.launch_booster', 'proj.launch_guidance', 'proj.launch_capsule'].includes(
    event.project,
  )
    ? earned(event.civ)
    : [];
});
