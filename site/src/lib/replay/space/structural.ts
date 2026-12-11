// The structural spaces of the replay kit: import them from here. See STRUCTURAL.md for one line per part.
export { default as Tape } from './Tape.svelte';
export { follow as followTape, moves } from './tape';
export type { Window, TapeView, TapeMoves } from './tape';

export { default as Ring } from './Ring.svelte';
export { wrap, angleOf, pointAt, nearestTurn, turnTo, angleBetween } from './ring';

export { default as NumberLine } from './NumberLine.svelte';
export { linearAxis, logAxis, focusAxis, compact, splitSpan, mergeSpans, shiftSpan } from './numberLine';
export type { Axis, Span as SpanData, LineSpan, LinePoint } from './numberLine';

export { default as Stacks } from './Stacks.svelte';
export { applyMove, flights, flightPose } from './stacks';
export type { StackMove, Spot, Flight } from './stacks';

export { default as Tree } from './Tree.svelte';
export { tidy, parents } from './tree';
export type { TreeNode, TreeLayout } from './tree';

export { default as Graph } from './Graph.svelte';
export { layout as graphLayout, isDag, clusterBoxes, random as seededRandom } from './graph';
export type { GraphInput, GraphLayout, ClusterBox } from './graph';

export { default as Table } from './Table.svelte';
export { sources, fillOrder, arrow as tableArrow } from './table';
export type { Cell as TableCell, TableSize } from './table';

export { default as Buckets } from './Buckets.svelte';
export { hashKey, bucketOf, slot } from './buckets';
export type { BucketItem } from './buckets';

export { default as Machine } from './Machine.svelte';
export { changed, listingStart } from './machine';

export { Transit, toneVar, mix } from './transit.svelte';
export { overshoot, anticipate, travel, phase, lift } from './structural-motion';
