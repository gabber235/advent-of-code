<script lang="ts">
	import { Redact } from '#lib/replay/index.js';
	import { TypedInput, type ActorView } from '#lib/replay/stage/index.js';
	import { inputLayout, keysShown } from './model';

	/**
	 * `input`, as the terminal printed it: the buttons in square brackets. It types itself in; in part 1
	 * `Ops.parseOrThrow` takes it a `[...]` at a time, each group lighting warm as it is read and staying
	 * dim once its key has lifted off onto the microwave. When the code is done with it, it switches off
	 * like a picture tube. On the developer's input it is a hidden block.
	 */
	let { view }: { view: ActorView } = $props();

	const text = $derived(typeof view.actor.value === 'string' ? view.actor.value : null);
	const n = $derived(text?.length ?? 0);
	const lay = $derived(inputLayout(text ?? '', view.size.w, view.size.h));

	const step = $derived(view.steps[view.now.index]);
	const parsing = $derived(step?.part === 1 && step.line === 89);
	/** Keys parsed so far (the newest is lifting off this step); in part 2 the parse takes it whole. */
	const parsed = $derived(parsing ? keysShown(view.steps, view.now.index, 0) : step?.part === 2 && !view.entering ? lay.groups.length : 0);
	const reading = $derived(parsing && view.t < 0.55 ? parsed - 1 : -1);
	const groupOf = (i: number) => lay.groups.findIndex((g) => i >= g.from && i <= g.to);
</script>

<TypedInput {view} count={n} at={lay.at} cell={lay.size} hidden={!text} type="String">
	{#snippet char(i)}
		{@const p = lay.at(i)}
		{@const g = groupOf(i)}
		<span class="ch" class:read={g >= 0 && g === reading} class:gone={g >= 0 && g < parsed && g !== reading} style:left="{p.x}px" style:top="{p.y}px" style:font-size="{lay.size}px">{text?.[i]}</span>
	{/snippet}
	{#snippet secret()}<span class="secret"><Redact hidden width={18} /></span>{/snippet}
</TypedInput>

<style>
	.ch {
		position: absolute;
		transform: translate(-50%, -50%);
		font-family: var(--pixel);
		line-height: 1;
		color: var(--text);
		text-shadow: 0 0 6px var(--glow);
		transition:
			color 220ms var(--ease-out),
			text-shadow 220ms var(--ease-out);
	}
	/* The group the parser reads now glows warm, like the key it becomes. */
	.ch.read {
		color: var(--warm-a);
		text-shadow: 0 0 8px color-mix(in srgb, var(--warm-a) 60%, transparent);
	}
	/* Parsed: dim but readable, so the text still reads as the input it was. */
	.ch.gone {
		color: var(--dim);
		text-shadow: none;
	}
	.secret {
		display: block;
		font-size: 26px;
	}
	@media (prefers-reduced-motion: reduce) {
		.ch {
			transition: none;
		}
	}
</style>
