<script lang="ts" module>
	/** The share of its entrance the input types itself in over; the rest it stands whole. */
	export const TYPING = 0.8;
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import { within } from '../motion/maths';
	import { shutOff } from '../motion/shutOff';
	import ActorTitle from './ActorTitle.svelte';
	import { TITLE, titled } from './titled';
	import type { ActorView } from './view';

	/**
	 * The puzzle input as the terminal printed it, as an actor: it types itself in (a cursor running
	 * ahead of the text) as it enters, and switches off like a picture tube (`shutOff`) as it leaves.
	 * The day lays its characters out (`at`, `cell`) and draws each one (`char`, given its index, called
	 * only for the ones typed so far), so how the code reads them is the day's own; `over` draws above
	 * them, given how many are typed. On the developer's input (`hidden`) it shows `secret` instead, at
	 * the body's centre, revealed left to right over the same typing.
	 */
	let {
		view,
		count,
		at,
		cell,
		hidden = false,
		name = 'input',
		type,
		band = TITLE,
		cursor = true,
		char,
		over,
		secret
	}: {
		view: ActorView;
		/** How many characters the input has. */
		count: number;
		/** Where character `i` is centred, in the actor's px. */
		at: (i: number) => { x: number; y: number };
		/** A character cell's size in px (the cursor is half as wide and 0.8 as tall). */
		cell: number;
		hidden?: boolean;
		name?: string;
		type?: string;
		/** The title band's height. */
		band?: number;
		cursor?: boolean;
		char: Snippet<[number]>;
		over?: Snippet<[number]>;
		secret?: Snippet;
	} = $props();

	const typing = $derived(view.entering ? within(view.t, 0, TYPING) : 1);
	const shown = $derived(Math.floor(count * typing));
	const off = $derived(shutOff(view.leaving ? view.t : 0));
	const box = $derived(titled(view.size, band));
</script>

<div class="input" style:transform={off.transform} style:filter={off.filter} style:opacity={off.fade}>
	<ActorTitle {name} {type} />
	{#if !hidden}
		{#each { length: shown } as _, i (i)}{@render char(i)}{/each}
		{@render over?.(shown)}
		{#if cursor && view.entering && typing < 1 && count > 0}
			{@const p = at(Math.min(shown, count - 1))}
			<span class="cursor" style:left="{p.x}px" style:top="{p.y}px" style:width="{cell * 0.5}px" style:height="{cell * 0.8}px"></span>
		{/if}
	{:else if secret}
		<div class="secret" style:top="{box.mid.y}px" style:clip-path="inset(0 {100 - typing * 100}% 0 0)">{@render secret()}</div>
	{/if}
</div>

<style>
	.input {
		position: absolute;
		inset: 0;
		transform-origin: 50% 55%;
	}
	.cursor {
		position: absolute;
		transform: translate(-50%, -50%);
		background: var(--cool-a);
		box-shadow: 0 0 8px var(--glow);
	}
	/* Its content's own width (a block wider than half the box still centres), so the reveal sweeps the content, not the box. */
	.secret {
		position: absolute;
		left: 50%;
		width: max-content;
		transform: translate(-50%, -50%);
	}
</style>
