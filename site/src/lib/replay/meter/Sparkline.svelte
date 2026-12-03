<script lang="ts">
	import Plot from './Plot.svelte';

	/** A small plot that sits in a line of text: the same chart recorder pen, no frame or labels. */
	let { values, min, max, label = 'trend' }: { values: readonly number[]; min?: number; max?: number; label?: string } = $props();
</script>

<Plot {values} {min} {max} {label} height={20} compact />
