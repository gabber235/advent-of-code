<script lang="ts" generics="T extends string | number">
	/**
	 * A row of choices with a glowing knob that slides to the chosen one, so it is always clear which
	 * is selected. The page shows it only when there is more than one choice.
	 */
	let { label, options, value = $bindable() }: { label: string; options: { value: T; text: string }[]; value: T } = $props();

	let buttons: HTMLButtonElement[] = $state([]);
	const index = $derived(Math.max(0, options.findIndex((o) => o.value === value)));
	const knob = $derived(buttons[index] ? { left: buttons[index].offsetLeft, width: buttons[index].offsetWidth } : null);

	function keydown(event: KeyboardEvent) {
		const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
		if (!step) return;
		event.preventDefault();
		const next = (index + step + options.length) % options.length;
		value = options[next].value;
		buttons[next]?.focus();
	}
</script>

<div class="picker" role="radiogroup" aria-label={label} tabindex="-1" onkeydown={keydown}>
	{#if knob}<span class="knob" style:left="{knob.left}px" style:width="{knob.width}px"></span>{/if}
	{#each options as option, i (option.value)}
		<button
			bind:this={buttons[i]}
			role="radio"
			aria-checked={i === index}
			tabindex={i === index ? 0 : -1}
			class:on={i === index}
			onclick={() => (value = option.value)}>{option.text}</button
		>
	{/each}
</div>

<style>
	.picker {
		position: relative;
		display: flex;
		border: 1px solid var(--line);
		border-radius: 5px;
		overflow: hidden;
	}
	.knob {
		position: absolute;
		top: 0;
		bottom: 0;
		background: linear-gradient(90deg, var(--cool-a), var(--cool-b));
		box-shadow: 0 0 10px var(--glow);
		transition:
			left 0.45s var(--ease-out),
			width 0.45s var(--ease-out);
	}
	button {
		all: unset;
		position: relative;
		cursor: pointer;
		padding: 0 12px;
		color: var(--dim);
		transition: color 0.3s var(--ease-out);
	}
	button.on {
		color: #03110b;
	}
	button:focus-visible {
		outline: 1px dashed var(--cool-b);
		outline-offset: -3px;
	}
	@media (prefers-reduced-motion: reduce) {
		.knob,
		button {
			transition: none;
		}
	}
</style>
