// The stage layer: phases, actors in slots, the watch, and a replay host that plays a staging script.
export { staging, phase, enter, leave, move, advance, stageAt, phaseStarts, phaseOf, watchOf, sequence, wave, forVersion, EMPTY, BEAT } from './stage';
export type { Staging, Watched, PhaseDef, Cue, Actor, Origin, StageState, StageStep, EnterOptions, Beat, Scripts, PerVersion } from './stage';
export { stageSchedule, stageMove, STAGE_PACE, MOVE_MAX } from './pace';
export type { StagePace, PaceRun } from './pace';
export { PHONE, PHONE_TYPE, ADVANCE, WHEEL, REDACT_GLYPH, textWidth } from './phone';
export { slotRects, slot, band, fill, DEFAULT_SLOTS, NARROW } from './layout';
export type { SlotDef, Band, Edge, Rect as SlotRect } from './layout';
export type { ActorView, Renderers } from './view';
export { default as StageReplay } from './StageReplay.svelte';
export { default as Stage } from './Stage.svelte';
export { default as ActorBox } from './ActorBox.svelte';
export { default as PhaseBar } from './PhaseBar.svelte';
export { default as Watch } from './Watch.svelte';
export type { WatchEntry } from './Watch.svelte';
export { default as WatchValue } from './WatchValue.svelte';
