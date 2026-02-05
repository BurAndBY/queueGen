export interface Position {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Grid {
  rows: number;
  columns: number;
  x: number;
  y: number;
  width: number;
  height: number;
  padding?: number;
  instance_background?: boolean;
  cosmetic?: boolean;
}

export interface Positions {
  positions: Position[];
  instance_background?: boolean;
  cosmetic?: boolean;
}

export interface GridGroup extends Grid {
  id?: string;
  type: 'grid';
}

export interface PositionsGroup extends Position, Positions {
  id?: string;
  type: 'positions';
}

export type Group = GridGroup | PositionsGroup;

export type GroupUnparsed = Grid | (Positions & Position);

export interface LockImage {
  id: string;
  src: string;
  fileName: string;
  weight?: number;
}

export type SoundEventKey =
  | 'play_instance'
  | 'reset_all'
  | 'reset_column'
  | 'reset_row'
  | 'start_benchmark'
  | 'finish_benchmark';

export type SoundMapping = Record<SoundEventKey, string[]>;

export interface SoundAsset {
  id: string;
  fileName: string;
  data: ArrayBuffer;
  event: SoundEventKey;
}

export interface Layout {
  main?: Group;
  preparing?: Group[];
  locked?: Group;
  replaceLockedInstances?: boolean;
}

export interface LayoutUnparsed {
  main?: GroupUnparsed;
  preparing?: GroupUnparsed[];
  locked?: GroupUnparsed;
  replaceLockedInstances?: boolean;
}
