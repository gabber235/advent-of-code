// Recipes: ready combinations of kit parts a day starts from and dresses up (docs/extras/kit.md,
// section 7). The root barrel exports them as one namespace, `Recipe`, so `<Recipe.Stacks>` never
// clashes with the `Stacks` space it wraps.
export { default as Scene } from './Scene.svelte';
export { default as Search } from './Search.svelte';
export { default as Simulation, type SimAgent } from './Simulation.svelte';
export { default as Gravity, type Falling } from './Gravity.svelte';
export { default as Flood, type FloodRegion } from './Flood.svelte';
export { default as Beams } from './Beams.svelte';
export { default as Cycle } from './Cycle.svelte';
export { default as Ranges } from './Ranges.svelte';
export { default as Machine } from './Machine.svelte';
export { default as Memo } from './Memo.svelte';
export { default as Table } from './Table.svelte';
export { default as Rank } from './Rank.svelte';
export { default as Stacks } from './Stacks.svelte';
export { default as Merge } from './Merge.svelte';
export { default as Window } from './Window.svelte';
export { default as Solve, type SolveHit, type SolveLine } from './Solve.svelte';
