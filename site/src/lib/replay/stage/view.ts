import type { Snippet } from 'svelte';
import type { Rect } from './layout';
import type { Actor, StageState, StageStep } from './stage';

/** What an actor's renderer gets to draw one moment of it. */
export interface ActorView {
	actor: Actor;
	/** The stage now, and as it was one step before (for drawing a change between the two). */
	now: StageState;
	prev: StageState;
	/** Its box in stage px (the target; `size` is the size shown while gliding). */
	rect: Rect;
	size: { w: number; h: number };
	/** For an actor born on this step, where its origin stood, in stage px; else null. */
	origin: Rect | null;
	/** It entered on this step (play its entrance with `t`). */
	entering: boolean;
	/** It left on this step (play its exit with `t`; it is gone on the next step). */
	leaving: boolean;
	/**
	 * How far through the move into this step, 0 to 1. It runs only when the step was reached by moving
	 * one step forward; after a jump, a step back or under reduced motion it is 1, the still state.
	 */
	t: number;
	/** The run is on the developer's input: raw input and answers stay hidden. */
	mine: boolean;
	/** The whole joined run, for a renderer that needs to look along it (how far a loop has come). */
	steps: readonly StageStep[];
}

/** How each kind of actor is drawn: a day registers its own, or passes kit parts through. */
export type Renderers = Record<string, Snippet<[ActorView]>>;
