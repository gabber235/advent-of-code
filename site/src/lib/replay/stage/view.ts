import type { Snippet } from 'svelte';
import type { Rect } from './layout';
import type { Actor, StageState, StageStep } from './stage';

/** What an actor's renderer gets to draw one moment of it. */
export interface ActorView {
	actor: Actor;
	/** The stage now, and as it was one step before (for drawing a change between the two). */
	now: StageState;
	prev: StageState;
	/** Its box in stage px where it is headed this step; `size` is the size of the box shown now. */
	rect: Rect;
	size: { w: number; h: number };
	/**
	 * The whole stage's size in px, so a renderer can work out with `slotRects` where it would stand in
	 * another set of slots (and keep one layout while a neighbour comes and goes).
	 */
	stage: { w: number; h: number };
	/**
	 * While it glides to a new slot or a new size this step: the box it comes from and how far it has
	 * come (eased, 0 to 1), so a renderer can morph its own layout (a row of chips becoming two) along
	 * with the box. Null when its box does not change.
	 */
	glide: { from: Rect; k: number } | null;
	/** For an actor born on this step, where its origin stood, in stage px; else null. */
	origin: Rect | null;
	/** It entered on this step (play its entrance with `t`). */
	entering: boolean;
	/** It left on this step (play its exit with `t`; it is gone on the next step). */
	leaving: boolean;
	/**
	 * How far through its own part of the move into this step, 0 to 1: on a step where it enters, moves
	 * or leaves, its beat (the stage sequences those, see `Beat`); else the whole move. It runs only when
	 * the step was reached by moving one step forward; after a jump, a step back or under reduced motion
	 * it is 1, the still state.
	 */
	t: number;
	/**
	 * How long the whole move into this step lasts on screen, in ms at the speed playing. A renderer
	 * drops a flourish that would be over in a frame or two (a letter flying across the stage in a fast
	 * stretch) instead of letting it teleport.
	 */
	ms: number;
	/** The same for another actor, by id (an input text greying its letters as the chips lift out). */
	timeOf: (id: string) => number;
	/** Where another actor stands now, in stage px, or null when it is not on stage (chips flying out of it). */
	place: (id: string) => Rect | null;
	/** The run is on the developer's input: raw input and answers stay hidden. */
	mine: boolean;
	/** The whole joined run, for a renderer that needs to look along it (how far a loop has come). */
	steps: readonly StageStep[];
}

/** How each kind of actor is drawn: a day registers its own, or passes kit parts through. */
export type Renderers = Record<string, Snippet<[ActorView]>>;
