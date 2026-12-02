<script lang="ts">
	import YearView from '#lib/components/YearView.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<YearView year={data.year} />
