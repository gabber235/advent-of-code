<script lang="ts">
	import Picker from '#lib/components/Picker.svelte';
	import { untrack } from 'svelte';
	import { pageDeepLink } from './deepLink';
	import type { InputName } from './trace';

	/**
	 * Which input the replay runs on: the puzzle's examples (shown in full; every example of every part,
	 * so each part's example plays its own chapters) or the developer's own input (raw input and
	 * answers hidden). Hidden when there is only one input to choose. It takes the room its row leaves:
	 * when the whole row of choices does not fit (many examples on a phone, or two beside a long chapter
	 * line), it folds to one example, stepped with arrows, beside the developer's input, so no choice is
	 * ever cut by the edge. A single example never folds: there is nothing to step to.
	 */
	let { inputs, value = $bindable() }: { inputs: readonly InputName[]; value: InputName } = $props();

	// A deep link (`?input=mine`) picks the input before the replay loads its first trace.
	const linked = pageDeepLink().input;
	if (linked && untrack(() => inputs.includes(linked))) value = linked;

	const examples: InputName[] = $derived(inputs.filter((i) => i !== 'mine'));
	// Many examples (one per case of each part) show as bare numbers, so the row still fits a phone.
	const text = (input: InputName) => (input === 'mine' ? 'mine' : examples.length > 2 ? input.slice('example-'.length) : examples.length > 1 ? input.replace('-', ' ') : 'example');
	const options = $derived(inputs.map((input) => ({ value: input, text: text(input) })));

	let room = $state(0);
	let ruler = $state(0);
	const compact = $derived(examples.length > 1 && ruler > 0 && room > 0 && ruler > room);
	/** The folded switch names an example by its number alone (`ex 2`), however the whole row names it. */
	const short = (input: InputName) => input.slice('example-'.length);

	/** The example the folded switch shows: the one chosen, or the last one chosen before the developer's input. */
	let example = $state<InputName>(untrack(() => (value === 'mine' ? examples[0] : value)));
	$effect(() => {
		if (value !== 'mine') example = value;
	});
	const folded = $derived([
		{ value: example, text: `ex ${short(example)}` },
		...(inputs.includes('mine') ? [{ value: 'mine' as InputName, text: 'mine' }] : [])
	]);
	function stepExample(by: number) {
		const i = examples.indexOf(example);
		const next = examples[Math.max(0, Math.min(examples.length - 1, i + by))];
		if (next) value = next;
	}
</script>

{#if inputs.length > 1}
	<div class="switch" bind:clientWidth={room}>
		<!-- The whole row, measured out of sight, decides whether it fits. -->
		<div class="measure" aria-hidden="true"><div bind:clientWidth={ruler} class="ruler"><Picker label="" options={options} value={value} /></div></div>
		{#if compact}
			<div class="folded">
				<button class="arrow" aria-label="Previous example" disabled={examples.indexOf(example) <= 0} onclick={() => stepExample(-1)}>‹</button>
				<Picker label="Input" options={folded} bind:value />
				<button class="arrow" aria-label="Next example" disabled={examples.indexOf(example) >= examples.length - 1} onclick={() => stepExample(1)}>›</button>
			</div>
		{:else}
			<Picker label="Input" {options} bind:value />
		{/if}
	</div>
{/if}

<style>
	.switch {
		position: relative;
		flex: 1 1 0;
		min-width: 0;
		display: flex;
		justify-content: flex-end;
	}
	.measure {
		position: absolute;
		width: 0;
		height: 0;
		overflow: hidden;
		visibility: hidden;
		pointer-events: none;
	}
	.ruler {
		width: max-content;
	}
	/*
	 * Contrast to WCAG AA on the dark panel: a choice not taken reads in `--cool-mid` (about 12:1 on
	 * `--bg`; `--dim` was under 4:1), the chosen one stays dark on the lit knob, and the frame that holds
	 * the choices is `--dim` (about 3.7:1, over the 3:1 a control's edge needs).
	 */
	.switch :global(.picker) {
		border-color: var(--dim);
	}
	.switch :global(.picker button:not(.on)) {
		color: var(--cool-mid);
	}
	/* A choice never wraps: `ex 1` broke onto two lines in the folded switch at 390 px. */
	.switch :global(.picker button) {
		white-space: nowrap;
	}
	.switch :global(.picker button:not(.on):hover) {
		color: var(--cool-b);
	}
	.folded {
		display: flex;
		align-items: stretch;
		gap: 4px;
	}
	.arrow {
		all: unset;
		cursor: pointer;
		padding: 0 8px;
		border: 1px solid var(--dim);
		color: var(--cool-b);
		font-family: var(--pixel);
		font-size: 18px;
		line-height: 1;
		display: inline-flex;
		align-items: center;
		transition: color 0.2s var(--ease-out);
	}
	.arrow:disabled {
		cursor: default;
		color: var(--dim);
	}
	.arrow:focus-visible {
		outline: 1px dashed var(--cool-b);
		outline-offset: -3px;
	}
	@media (prefers-reduced-motion: reduce) {
		.arrow {
			transition: none;
		}
	}
</style>
