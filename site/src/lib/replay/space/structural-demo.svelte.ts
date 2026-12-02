/**
 * A beat for the structural parts' demos: `beat.i` counts up every `ms` while the demo is on screen,
 * wrapping at `count`. Demos only; a real replay is driven by its Player.
 */
export class Beat {
	i = $state(0);
	constructor(count: number, ms: number) {
		$effect(() => {
			const id = setInterval(() => (this.i = (this.i + 1) % count), ms);
			return () => clearInterval(id);
		});
	}
}
