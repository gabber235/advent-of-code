<script lang="ts">
	/**
	 * A printout row's kind, as the hall draws its fixtures: a slide arrow (`acc + v`) or a mirror
	 * (`v - acc`), with the gate's side after it (`<` or `>`) when the line has one. It shows on the
	 * developer's input too: the motion gives the kind away anyway, and no number is on it.
	 */
	let { raw, size = 14 }: { raw: unknown; size?: number } = $props();

	const row = $derived(raw && typeof raw === 'object' ? (raw as { op?: string; if?: string }) : null);
</script>

<svg class="icon" width={size * 1.9} height={size} viewBox="0 0 19 10" aria-hidden="true">
	{#if row?.op === '-'}
		<!-- The mirror: a glass with a reading on each side of it. -->
		<line class="glass" x1="5" y1="0.5" x2="5" y2="9.5" />
		<path class="ice" d="M1 5 L3.6 2.6 L3.6 7.4 Z M9 5 L6.4 2.6 L6.4 7.4 Z" />
	{:else if row}
		<!-- The slide arrow. -->
		<path class="cool" d="M0.5 5 H7 M5 2.6 L8.6 5 L5 7.4" />
	{/if}
	{#if row?.if === '<' || row?.if === '>'}
		<line class="post" x1="13" y1="0.5" x2="13" y2="9.5" />
		<path class="post" d={row.if === '<' ? 'M18.5 2 L15 5 L18.5 8' : 'M15 2 L18.5 5 L15 8'} />
	{/if}
</svg>

<style>
	.icon {
		flex: none;
		overflow: visible;
	}
	.glass {
		stroke: var(--cool-b);
		stroke-width: 1.2;
		stroke-dasharray: 1.5 1;
	}
	.ice {
		fill: var(--cool-b);
	}
	.cool {
		fill: none;
		stroke: var(--cool-b);
		stroke-width: 1.4;
	}
	.post {
		fill: none;
		stroke: var(--cool-mid);
		stroke-width: 1.4;
	}
</style>
