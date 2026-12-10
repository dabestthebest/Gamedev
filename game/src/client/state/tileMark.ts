import type { siteValue, adjacency, tileYield } from '#rules/api.ts';

export type TileMark = {
  tint?: string;
  pattern?: 'dots' | 'waves' | 'hatch' | 'emblem';
  label?: string;
  title?: string;
  yieldLabel?: string;
  resource?: string;
  pin?: { label: string; title: string; content?: string };
  content?: string;
  ownerNumber?: number;
  tradingPost?: boolean;
  tradeRelay?: boolean;
  adjacency?: ReturnType<typeof adjacency>;
  yields?: ReturnType<typeof tileYield>;
  founding?: { score: ReturnType<typeof siteValue>; housing: number; claimed: number };
};
