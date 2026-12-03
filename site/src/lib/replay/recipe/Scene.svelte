<script lang="ts">
	import type { Snippet } from 'svelte';

	/**
	 * The layout every recipe shares: the stage, then a row of meters under it that wraps at phone width.
	 * It adds no motion; the meters glide their own sizes (Counter, Tally and Result use `Grow`), so the
	 * row never jumps.
	 */
	let { children, meters }: { children: Snippet; meters?: Snippet } = $props();
</script>

<div class="scene">
	<div class="stage">{@render children()}</div>
	{#if meters}<div class="meters">{@render meters()}</div>{/if}
</div>

<style>
	.scene {
		width: 100%;
		display: grid;
		gap: 12px;
	}
	.stage {
		display: grid;
		place-items: center;
		min-width: 0;
	}
	.meters {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: center;
		gap: 8px 20px;
	}
</style>
