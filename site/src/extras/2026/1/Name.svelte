<script lang="ts">
	/**
	 * A row's name as the code spells it, standing left aligned at (`x`, `y`) (its middle). Where it
	 * does not fit `room` px on one line it folds at its last hump (`targetCounts` over two lines,
	 * `target` then `Counts`), in a slightly smaller type; it is never shortened to another word.
	 */
	let { name, x, y, room, opacity = 1 }: { name: string; x: number; y: number; room: number; opacity?: number } = $props();

	/** IBM Plex Mono draws about 0.6 em per glyph. */
	const wide = (text: string, size: number) => text.length * size * 0.6;
	const cut = $derived(name.search(/[A-Z][^A-Z]*$/));
	const tight = $derived(wide(name, 11) + 2 > room);
	const fold = $derived(tight && cut > 0);
	const lines = $derived(fold ? [name.slice(0, cut), name.slice(cut)] : [name]);
</script>

<span class="name" class:small={tight} style:left="{x}px" style:top="{y}px" style:opacity>
	{#each lines as line, i (i)}<span class="line">{line}</span>{/each}
</span>

<style>
	.name {
		position: absolute;
		transform: translateY(-50%);
		display: flex;
		flex-direction: column;
		font-family: var(--mono);
		font-size: 11px;
		line-height: 14px;
		color: var(--cool-b);
		white-space: nowrap;
		pointer-events: none;
	}
	.name.small {
		font-size: 10px;
		line-height: 13px;
	}
</style>
