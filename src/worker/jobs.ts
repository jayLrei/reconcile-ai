import type { Grid, Mapping } from '../core/files'
import type { Pair } from '../core/match'
import type { Data } from '../core/features'
export type Preview = Omit<Grid, 'rows'> & { first: unknown[]; count: number }
export type Batch = { data: Data; rows: Pair[]; elapsed?: number }
export type Job =
  | { kind: 'csv'; slot: 0 | 1; file: File }
  | { kind: 'document'; slot: 0 | 1; grid: Grid }
  | { kind: 'match'; autoExact?: boolean; maps: [Mapping, Mapping]; currency: string }
  | ({ kind: 'compare' } & Batch)
  | ({ kind: 'export' } & Batch)
export type Reply = {
  compare: import('../core/inspectQueue').Ranked[]
  csv: Preview
  document: Preview
  match: Batch
  export: string
}
