export type TileMark = {
  tint?: string;
  pattern?: 'dots' | 'waves' | 'hatch' | 'emblem';
  label?: string;
  title?: string;
  yieldLabel?: string;
  resource?: string;
  pin?: { label: string; title: string };
};
