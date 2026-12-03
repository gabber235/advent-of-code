// The stage layer: phases, actors in slots, the watch, and a replay host that plays a staging script.
export { staging, phase, enter, leave, move, advance, stageAt, phaseStarts, phaseOf, watchOf, EMPTY } from './stage';
export type { Staging, PhaseDef, Cue, Actor, Origin, StageState, StageStep, EnterOptions } from './stage';
export { slotRects, isSlot, SLOTS } from './layout';
export type { Slot, Rect as SlotRect } from './layout';
export type { ActorView, Renderers } from './view';
export { default as StageReplay } from './StageReplay.svelte';
export { default as Stage } from './Stage.svelte';
export { default as ActorBox } from './ActorBox.svelte';
export { default as PhaseBar } from './PhaseBar.svelte';
export { default as Watch } from './Watch.svelte';
export { default as WatchValue } from './WatchValue.svelte';
