<script lang="ts">
	import { Finish, type ActorView } from '#lib/replay/stage/index.js';

	/**
	 * The finish of a part. Part 1 returns the deepest lamp's number, lifted out of the middle of the
	 * bands; part 2 returns where the target lamp landed, as `x,y`, read off the rulers. It lands, flares
	 * once like a result printed on the terminal, and holds. Hidden on the developer's input.
	 */
	let { view }: { view: ActorView } = $props();

	const part = $derived(view.leaving ? view.prev.part : view.now.part);
	const value = $derived(view.actor.value);
	const name = $derived(part === 2 ? 'return "${point.x},${point.y}"' : 'return depth.maxBy { it.value }.key');
</script>

{#snippet text()}<span class="text">{String(value)}</span>{/snippet}

<!-- A number rolls in on the wheels; part 2's `x,y` is text, printed whole. -->
<Finish {view} {name} value={typeof value === 'number' ? value : view.mine || value == null ? null : 0} grow answer={typeof value === 'string' ? text : undefined} />

<style>
	.text {
		color: var(--warm-a);
	}
</style>
