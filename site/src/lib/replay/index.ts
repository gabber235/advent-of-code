// The replay kit: import parts from here. See README.md for what each one is for.
export { traces, traceSource, selectRun, partsOf, versionsOf, isMine, isInputName, byInputOrder } from './timeline/trace';
export type { Trace, Run, Step, InputName, TraceModules } from './timeline/trace';
export { schedule, indexAt, paceProblems, pickRounds, PACE, SEEN, FOLD, LIMIT, SHORT, SPEEDUP, SHOW } from './timeline/schedule';
export type { Schedule, Timing, PaceHints, PaceProblem, Round, Fit } from './timeline/schedule';
export { Player, keyAction, SPEEDS } from './timeline/player.svelte';
export type { PlayerOptions, Frames, KeyAction } from './timeline/player.svelte';
export { readDeepLink, pageDeepLink } from './timeline/deepLink';
export type { DeepLink } from './timeline/deepLink';
export { keyframes } from './timeline/keyframes';
export type { Keyframes, KeyframeOptions } from './timeline/keyframes';
export { CodeLink, firstStepByLine } from './timeline/codeLink.svelte';
export type { LinkedRun } from './timeline/codeLink.svelte';
export { hide, isHidden, scramble, GLYPHS, HIDDEN_WIDTH } from './timeline/redact';
export type { Hidden } from './timeline/redact';
export { default as Controls } from './timeline/Controls.svelte';
export { default as InputSwitch } from './timeline/InputSwitch.svelte';
export { default as Redact } from './timeline/Redact.svelte';
export * from './motion/motion';
export * from './motion/hoist';
export * from './motion/cellArc';
export * from './motion/size';
export { SizeTween } from './motion/size.svelte';
export { default as Grow } from './motion/Grow.svelte';
export { prefersReducedMotion } from 'svelte/motion';
export { default as PixelCanvas } from './surface/PixelCanvas.svelte';
export { default as AsciiGrid } from './surface/AsciiGrid.svelte';
export { default as AsciiBeat } from './surface/AsciiBeat.svelte';
export { beatTime, fitFrame, frameTone } from './surface/beat';
export type { AsciiFrame, Beat } from './surface/beat';
export { fitCells } from './surface/canvas';
export type { Painter } from './surface/canvas';
export { toneRuns, toneRamp, TONE_RAMP, HALO_GLYPHS } from './surface/ascii';
export type { Tone, ToneOf, ToneRun, Glow, HaloRing } from './surface/ascii';
export { AsciiScene, LAYERS } from './surface/scene';
export type { Layer, PutOptions } from './surface/scene';
export { AsciiSprite, mirrorRow } from './surface/sprite';
export type { Drawable, SpriteOptions } from './surface/sprite';
// Spaces, marks and meters (see their READMEs and docs/extras/kit.md).
export * from './space/index';
export * from './space/structural';
export * from './mark/index';
export * from './mark-structural/index';
export * from './meter/index';
// Recipes, as one namespace: `<Recipe.Search>` (see recipe/index.ts).
export * as Recipe from './recipe/index';
// The stage layer: a replay as chapters with actors on a stage (see stage/stage.ts).
export * as stage from './stage/index';
