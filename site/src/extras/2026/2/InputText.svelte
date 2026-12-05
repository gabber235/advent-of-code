<script lang="ts">
	import { Redact } from '#lib/replay/index.js';
	import { TypedInput, type ActorView } from '#lib/replay/stage/index.js';
	import { takenOf } from './colors';
	import { cellsIn } from './geometry';

	/**
	 * `input`, as the terminal printed it. It types itself in; then the code takes it letter by letter
	 * (the actor born from it, chips or piles, takes each one) and every letter taken stays as a dim
	 * ghost. When the code is done with it, it switches off like a picture tube: down to a bright line,
	 * then a dot, then dark. On the developer's input it is a hidden block.
	 */
	let { view }: { view: ActorView } = $props();

	const text = $derived(typeof view.actor.value === 'string' ? view.actor.value : null);
	const n = $derived(text?.length ?? 0);
	const grid = $derived(cellsIn(n, view, 34));

	/** The actor taking its letters, and how many it has taken: the newest one goes grey as it lifts off. */
	const heir = $derived(view.now.actors.find((a) => a.from?.id === view.actor.id));
	const taken = $derived(view.leaving ? n : takenOf(view.now.vars.program));
	const lifting = $derived(heir ? view.timeOf(heir.id) : 1);
	const gone = (i: number) => i < taken - 1 || (i === taken - 1 && lifting > 0.1);
</script>

<TypedInput {view} count={n} at={grid.at} cell={grid.size} hidden={!text} type="String">
	{#snippet char(i)}
		{@const p = grid.at(i)}
		<span class="ch" class:gone={gone(i)} style:left="{p.x}px" style:top="{p.y}px" style:font-size="{grid.size * 0.95}px">{text?.[i]}</span>
	{/snippet}
	{#snippet secret()}<span class="secret"><Redact hidden width={22} /></span>{/snippet}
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
			color 260ms var(--ease-out),
			opacity 260ms var(--ease-out);
	}
	/* Taken: dim but still readable, so the text reads as the input it was. */
	.ch.gone {
		color: var(--dim);
		text-shadow: none;
	}
	.secret {
		display: block;
		font-size: 30px;
	}
	@media (prefers-reduced-motion: reduce) {
		.ch {
			transition: none;
		}
	}
</style>
