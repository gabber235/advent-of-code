<script lang="ts">
	import Picker from '#lib/components/Picker.svelte';
	import { untrack } from 'svelte';
	import { pageDeepLink } from './deepLink';
	import type { InputName } from './trace';

	/**
	 * Which input the replay runs on: the puzzle's examples (shown in full) or the developer's own
	 * input (raw input and answers hidden). Hidden when there is only one input to choose.
	 */
	let { inputs, value = $bindable() }: { inputs: readonly InputName[]; value: InputName } = $props();

	// A deep link (`?input=mine`) picks the input before the replay loads its first trace.
	const linked = pageDeepLink().input;
	if (linked && untrack(() => inputs.includes(linked))) value = linked;

	const text = (input: InputName) =>
		input === 'mine' ? 'mine' : input === 'example-2' ? 'example 2' : inputs.includes('example-2') ? 'example 1' : 'example';
	const options = $derived(inputs.map((input) => ({ value: input, text: text(input) })));
</script>

{#if inputs.length > 1}
	<Picker label="Input" {options} bind:value />
{/if}
