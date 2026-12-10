<script lang="ts">
	import { Finish, type ActorView } from '#lib/replay/stage/index.js';
	import { regionsOf, worldAt } from './model';

	/**
	 * The finish of a part: each region's number (its sum in part 1, its broadcast's length in part 2)
	 * multiplied into the result, `reduce(Long::times)`. It lands, flares once like a result printed on
	 * the terminal, and holds; the factors stand under it. Hidden on the developer's input.
	 */
	let { view }: { view: ActorView } = $props();

	const value = $derived(view.actor.value);
	const regions = $derived(regionsOf(view.steps));
	const world = $derived(worldAt(view.steps, regions, view.leaving ? view.prev.index : view.now.index));
	const factors = $derived((world.part === 1 ? world.sums : world.stopDistance).filter((v): v is number => typeof v === 'number'));
	const name = $derived(view.size.w > 420 ? 'return …reduce(Long::times)' : 'reduce(Long::times)');
</script>

{#snippet over({ mid, font }: { mid: { x: number; y: number }; font: number })}
	{#if !view.mine && factors.length > 1}
		<span class="factors" style:left="{mid.x}px" style:top="{mid.y + font * 0.85}px" style:font-size="{Math.max(12, font * 0.45)}px">{factors.join(' × ')}</span>
	{/if}
{/snippet}

<Finish {view} {name} value={typeof value === 'number' ? value : null} grow {over} />

<style>
	.factors {
		position: absolute;
		transform: translate(-50%, 0);
		font-family: var(--pixel);
		color: var(--dim);
		white-space: nowrap;
	}
</style>
