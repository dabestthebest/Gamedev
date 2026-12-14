import type { Command, GameState } from '#rules/api.ts';
import type { aiView } from './view.ts';

type View = ReturnType<typeof aiView>;
type Memory = GameState['ai'][number];
type Proposal = Extract<Command, { type: 'Propose' }>;
type Deal = Extract<Proposal['terms'], { kind: 'deal' }>;
type Item = Deal['give'][number];
type Resource = Extract<Item, { kind: 'resource' }>['resource'];

const resource = (id: Resource): Item => ({ kind: 'resource', resource: id });
const gpt = (amount: number): Item => ({ kind: 'goldPerTurn', amount });
const gold = (amount: number): Item => ({ kind: 'gold', amount });
const borders = { kind: 'openBorders' } as const;

function boundary(max: number, valid: (amount: number) => boolean, minimum: boolean) {
  if (max < 1 || !valid(minimum ? max : 1)) return 0;
  let low = 1;
  let high = max;
  while (low < high) {
    const mid = Math.floor((low + high + Number(!minimum)) / 2);
    if (valid(mid) === minimum) high = mid - Number(!minimum);
    else low = mid + Number(minimum);
  }
  return low;
}

export function planDeals(
  civ: number,
  view: () => View,
  memory: Pick<Memory, 'numbers' | 'timers'>,
  attempt: (command: Proposal) => boolean,
) {
  let current = view();
  let d = current.diplomacy();
  let remaining = d.world.AI_PROPOSALS_PER_TURN!;
  const partners = d.partners.map(({ id }) => id);
  for (let priority = 1; priority <= 8 && remaining > 0; priority++) {
    for (const id of partners) {
      const partner = d.partners.find((candidate) => candidate.id === id);
      if (!partner) continue;
      const proposal = (terms: Proposal['terms']): Proposal => ({
        type: 'Propose',
        civ,
        to: id,
        terms,
      });
      const deal = (give: Item[], take: Item[]) => proposal({ kind: 'deal', give, take });
      const allowed = (command: Proposal) =>
        (command.terms.kind !== 'deal' ||
          id !== memory.numbers.denialTarget ||
          command.terms.give.every(({ kind }) => kind === 'openBorders')) &&
        d.accepts(command, partner.isHuman);
      const send = (command: Proposal) => {
        if (!allowed(command) || !attempt(command)) return false;
        remaining--;
        current = view();
        d = current.diplomacy();
        return true;
      };
      if (priority === 8) {
        for (const promise of [
          'promise.no_settling',
          'promise.no_war',
          'promise.stop_converting',
        ] as const) {
          send(proposal({ kind: 'promise', promise }));
          if (!remaining) break;
        }
      } else if (priority === 6) {
        if (
          partner.attitude >= d.dip.DOF_KEEP! &&
          partner.attitude < d.dip.DOF_PROPOSE! &&
          d.gold - d.gift >= d.reserve &&
          (memory.timers[`gift.${id}`] ?? 0) <= current.turn &&
          send(deal([gold(d.gift)], []))
        )
          memory.timers[`gift.${id}`] = current.turn + d.world.GIFT_COOLDOWN!;
      } else if (!partner.denounced) {
        const items = partner.items()!;
        const limit = (side: typeof items.give | null, item: Item) =>
          side?.items.find(
            ({ item: other }) =>
              other.kind === item.kind &&
              (item.kind !== 'resource' ||
                (other.kind === 'resource' && other.resource === item.resource)),
          )?.limit ?? 0;
        const sell = d.luxuries.filter(
          (id) => (d.sources[id] ?? 0) >= 2 && limit(items.give, resource(id)) > 0,
        );
        const buy = d.luxuries.filter(
          (luxury) =>
            !d.sources[luxury] && d.missing(id, luxury) && limit(items.take, resource(luxury)) > 0,
        );
        const buyForGpt = (id: Resource) => {
          const offer = (amount: number) => deal([gpt(amount)], [resource(id)]);
          const amount = boundary(limit(items.give, gpt(0)), (n) => allowed(offer(n)), true);
          return amount > 0 && send(offer(amount));
        };
        if (priority === 1)
          sell.some((a) => buy.some((b) => send(deal([resource(a)], [resource(b)]))));
        if (priority === 2 && d.shortAmenities) buy.some(buyForGpt);
        if (priority === 3 && partner.attitude > d.dip.UNFRIENDLY_MAX!)
          sell.some((id) => {
            const offer = (amount: number) => deal([resource(id)], [gpt(amount)]);
            const amount = boundary(limit(items.take, gpt(0)), (n) => allowed(offer(n)), false);
            return amount > 0 && send(offer(amount));
          });
        if (priority === 4) d.needed.some(buyForGpt);
        if (priority === 5 && partner.attitude >= d.dip.FRIENDLY_MIN!)
          send(deal([borders], [borders]));
        if (priority === 7 && partner.attitude <= d.dip.UNFRIENDLY_MAX! && partner.demandPower) {
          const luxury = buy.filter((luxury) => limit(items.take, resource(luxury)) >= 2).sort()[0];
          const amount =
            10 * Math.floor(((items.take?.treasury ?? 0) * d.dip.DEMAND_GOLD_MAX_PCT!) / 1000);
          if (luxury || amount > 0)
            send(proposal({ kind: 'demand', take: [luxury ? resource(luxury) : gold(amount)] }));
        }
      }
      if (!remaining) break;
    }
  }
  return remaining;
}
