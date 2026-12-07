<script lang="ts">
	import { Finish, type ActorView } from '#lib/replay/stage/index.js';

	/**
	 * The finish of a part: the spot the code returns, as `x,y`. Part 1 lifts the shovel's coordinates
	 * off its pin, part 2 the X's off the crossed guides. It lands, flares once like a result printed on
	 * the terminal, and holds. Hidden on the developer's input.
	 */
	let { view }: { view: ActorView } = $props();

	const part = $derived(view.leaving ? view.prev.part : view.now.part);
	const value = $derived(view.actor.value);
	/** The return line as the code has it; where it and `· part N` would not fit the box, it shortens. */
	const full = $derived(part === 2 ? 'return "$px,$py"' : 'return "${point.x},${point.y}"');
	const name = $derived((full.length + 9) * 7.3 + 16 <= view.size.w ? full : 'return');
</script>

{#snippet text()}<span class="text">{String(value)}</span>{/snippet}

<!-- The answer is text (`x,y`), printed whole in place of the wheels. -->
<Finish {view} {name} value={view.mine || value == null ? null : 0} grow answer={typeof value === 'string' ? text : undefined} />

<style>
	.text {
		color: var(--warm-a);
	}
</style>
