<script lang="ts">
	/**
	 * A language's logo drawn as a 9x9 pixel mark in its own colours, beside its name. A language
	 * without a mark here shows just its name.
	 */
	let { language, size = 14 }: { language: string; size?: number } = $props();
	const id = $props.id();

	const marks: Record<string, { rows: string[]; stops: string[] }> = {
		// The Kotlin mark: a square with a wedge cut in from the right.
		kotlin: {
			rows: ['#########', '########.', '#######..', '######...', '#####....', '######...', '#######..', '########.', '#########'],
			stops: ['#7f52ff', '#c811e1', '#e54857']
		}
	};
	const mark = $derived(marks[language.toLowerCase()]);
	const path = $derived(mark?.rows.flatMap((row, y) => [...row].map((cell, x) => (cell === '#' ? `M${x} ${y}h1v1h-1z` : ''))).join(''));
</script>

{#if mark}
	<svg class="mark" width={size} height={size} viewBox="0 0 9 9" shape-rendering="crispEdges" aria-hidden="true">
		<defs>
			<linearGradient id="{id}-g" x1="1" y1="0" x2="0" y2="1">
				{#each mark.stops as stop, i (i)}<stop offset={i / (mark.stops.length - 1)} stop-color={stop} />{/each}
			</linearGradient>
		</defs>
		<path d={path} fill="url(#{id}-g)" />
	</svg>
{/if}

<style>
	.mark {
		flex: none;
		vertical-align: -1px;
		filter: drop-shadow(0 0 3px rgba(200, 17, 225, 0.45));
	}
</style>
