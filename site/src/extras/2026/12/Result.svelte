<script lang="ts">
	import { easeOut, glowLevel, within } from '#lib/replay/index.js';
	import { Finish, type ActorView } from '#lib/replay/stage/index.js';
	import { WALK } from './model';

	/**
	 * The finish: `level['T']!![Direction.Left, Direction.Right]`, the steps across root room `T` from
	 * its front door to receiving. It waits while the walker crosses the plan, then lands as the walker
	 * reaches the right door, flares once like a result printed on the terminal, and holds. Hidden on the
	 * developer's input.
	 */
	let { view }: { view: ActorView } = $props();

	const value = $derived(view.actor.value);
	const full = "level['T']!![Left, Right]";
	const name = $derived((full.length + 9) * 7.3 + 16 <= view.size.w ? full : "level['T']");
	const land = $derived(view.entering ? easeOut(within(view.t, WALK, 0.12)) : 1);
	const flare = $derived(view.entering ? glowLevel(within(view.t, WALK + 0.06, 1 - WALK - 0.06)) : 1);
</script>

<Finish {view} {name} value={typeof value === 'number' ? value : null} {land} {flare} grow />
