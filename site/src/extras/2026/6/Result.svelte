<script lang="ts">
	import { easeOut, glowLevel, within } from '#lib/replay/index.js';
	import { Finish, type ActorView } from '#lib/replay/stage/index.js';

	/**
	 * The finish of a part. Part 1 returns the deepest lamp's number, lifted out of the middle of the
	 * bands; part 2 returns where the target lamp landed, as `x,y`, read off the rulers. It lands, flares
	 * once like a result printed on the terminal, and holds. Hidden on the developer's input.
	 */
	let { view }: { view: ActorView } = $props();

	const part = $derived(view.leaving ? view.prev.part : view.now.part);
	const value = $derived(view.actor.value);
	/** The return line as the code has it; where it and `· part N` would not fit the box, its lambda shortens. */
	const full = $derived(part === 2 ? 'return "${point.x},${point.y}"' : 'return depth.maxBy { it.value }.key');
	const name = $derived((full.length + 9) * 7.3 + 16 <= view.size.w ? full : full.replace('{ it.value }', '{…}'));
	/**
	 * Part 2's frame enters on line 103 while the rulers find the target, and waits empty; the answer
	 * lands and flares on line 104, timed by that step's own move.
	 */
	const line = $derived(view.steps[view.now.index]?.line ?? 0);
	const waiting = $derived(part === 2 && !view.leaving && line === 103);
	const printing = $derived(part === 2 && !view.leaving && line === 104 && view.prev.index === view.now.index - 1);
	const land = $derived(waiting ? 0 : printing ? easeOut(within(view.t, 0, 0.5)) : undefined);
	const flare = $derived(waiting ? 1 : printing ? glowLevel(within(view.t, 0.35, 0.65)) : undefined);
</script>

{#snippet text()}<span class="text">{String(value)}</span>{/snippet}

<!-- A number rolls in on the wheels; part 2's `x,y` is text, printed whole. -->
<Finish {view} {name} value={typeof value === 'number' ? value : view.mine || value == null ? null : 0} grow {land} {flare} answer={typeof value === 'string' ? text : undefined} />

<style>
	.text {
		color: var(--warm-a);
	}
</style>
