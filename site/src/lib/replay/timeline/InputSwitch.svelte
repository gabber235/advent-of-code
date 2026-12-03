<script lang="ts">
	import Picker from '#lib/components/Picker.svelte';
	import { untrack } from 'svelte';
	import { pageDeepLink } from './deepLink';
	import type { InputName } from './trace';

	/**
	 * Which input the replay runs on: the puzzle's examples (shown in full; every example of every part,
	 * so each part's example plays its own chapters) or the developer's own input (raw input and
	 * answers hidden). Hidden when there is only one input to choose.
	 */
	let { inputs, value = $bindable() }: { inputs: readonly InputName[]; value: InputName } = $props();

	// A deep link (`?input=mine`) picks the input before the replay loads its first trace.
	const linked = pageDeepLink().input;
	if (linked && untrack(() => inputs.includes(linked))) value = linked;

	const examples = $derived(inputs.filter((i) => i !== 'mine').length);
	// Many examples (one per case of each part) show as bare numbers, so the row still fits a phone.
	const text = (input: InputName) => (input === 'mine' ? 'mine' : examples > 2 ? input.slice('example-'.length) : examples > 1 ? input.replace('-', ' ') : 'example');
	const options = $derived(inputs.map((input) => ({ value: input, text: text(input) })));
</script>

{#if inputs.length > 1}
	<Picker label="Input" {options} bind:value />
{/if}
