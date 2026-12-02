<script lang="ts">
	import Progress from './Progress.svelte';
	import { Beat } from '../space/structural-demo.svelte';

	const values = [0, 0.1, 0.35, 0.4, 0.62, 0.9, 1];
	const beat = new Beat(values.length + 2, 800);
</script>

<Progress value={values[Math.min(beat.i, values.length - 1)]} label="rows" />
