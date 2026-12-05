import { SizeTween } from '../motion/size.svelte';
import { rectCamera, viewRect, type Camera } from './grid';

/**
 * A Grid2D camera that glides to each new target and carries on from what it shows: a new target in
 * the middle of a move bends the move from the view and the speed on screen, never from the last
 * target or from rest, so steps shorter than the move never shake the view. It glides the rectangle in
 * view (`viewRect`), so each edge of the view moves one way only while it closes in, pans or opens out.
 * Under reduced motion it jumps; while the page is frozen it shows the frozen time into its latest move
 * (as `SizeTween`). `read` gives the target on a `w` by `h` board (the board's cells, bounds included).
 * Create it while a component initialises.
 */
export class CameraTween {
	#left: SizeTween;
	#top: SizeTween;
	#span: SizeTween;
	#w: () => number;
	#h: () => number;

	constructor(read: () => Camera, w: () => number, h: () => number, duration: () => number = () => 700) {
		this.#w = w;
		this.#h = h;
		const rect = () => viewRect(read(), w(), h());
		// A hundredth of a cell (or of the span) is below a pixel at any zoom a replay uses: smaller changes jump.
		this.#left = new SizeTween(() => rect().left, duration, { min: 0.01 });
		this.#top = new SizeTween(() => rect().top, duration, { min: 0.01 });
		this.#span = new SizeTween(() => rect().span, duration, { min: 0.001 });
	}

	/** The camera to draw now. */
	get value(): Camera {
		return rectCamera({ left: this.#left.value, top: this.#top.value, span: this.#span.value }, this.#w(), this.#h());
	}
}
