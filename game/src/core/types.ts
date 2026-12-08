export type T10 = number;
export type Q4 = number;
export type Pct = number;
export type Turn = number;
export type TileIndex = number;
export type Dir = 0 | 1 | 2 | 3 | 4 | 5;
export interface Axial {
  q: number;
  r: number;
}
export interface Offset {
  col: number;
  row: number;
}
export type RngState = [number, number, number, number];
export type DeepReadonly<T> = T extends object
  ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
  : T;
