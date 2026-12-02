<script lang="ts">
	import YearView from '#lib/components/YearView.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

{#if data.year}
	<YearView year={data.year} />
{:else}
	<p class="dim">No results yet. Run `aoc export` in a year folder.</p>
{/if}
