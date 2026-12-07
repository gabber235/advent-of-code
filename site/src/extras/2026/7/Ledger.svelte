<script lang="ts">
	import { Redact, easeIn, glowLevel, shutOff, steps as stepEase, within } from '#lib/replay/index.js';
	import { ActorTitle, type ActorView } from '#lib/replay/stage/index.js';
	import { world, type Kind } from './model';

	/**
	 * Part 2's ledger along the bottom: `Context().use` opens it, `ctx.mkSolver()` titles it `solver`,
	 * and every `solver.add` types its equation onto the newest line, the count in the title ticking.
	 * Its numbers are reals (`mkReal`), so a midpoint may land halfway between two whole steps.
	 * `solver.check()` stamps it `SATISFIABLE`. On the developer's input an equation shows its shape
	 * only, every name and number hidden.
	 */
	let { view }: { view: ActorView } = $props();

	const index = $derived(view.now.index);
	const w = $derived(world(view.steps).at(index));
	const stepping = $derived(view.prev.index === index - 1 && view.t < 1);
	const font = $derived(Math.max(12, Math.min(17, (view.size.h - 24) / 3.2)));
	const lineH = $derived(Math.round(font * 1.15));
	const room = $derived(Math.max(1, Math.floor((view.size.h - 28) / lineH)));
	const eqs = $derived(w.eqs.slice(-room));
	/** The newest equation types itself in over the step, a character at a time. */
	const typed = (text: string, i: number) => (stepping && i === eqs.length - 1 && w.eqs.at(-1)?.step === index ? text.slice(0, Math.ceil(text.length * stepEase(text.length)(within(view.t, 0, 0.7)))) : text);
	/** An equation's shape on the developer's input: each name or number one hidden block. */
	const SHAPE: Record<Kind, string> = { at: '#_a = #', from: '#_a = #_a + #', between: '2 · #_a = #_a + #_a' };

	const stamped = $derived(w.fixed !== null);
	const stamping = $derived(stamped && stepping && view.steps[index]?.line === 121);
	const press = $derived(stamping ? easeIn(within(view.t, 0, 0.18)) : 1);
	const flare = $derived(stamping ? glowLevel(within(view.t, 0.15, 0.4)) : 1);
	const off = $derived(shutOff(view.leaving ? view.t : 0));
	const rise = $derived(view.entering ? 1 - view.t : 0);
</script>

<div class="ledger" style:transform="{off.transform} translateY({rise * 18}px)" style:filter={off.filter} style:opacity={view.entering ? Math.min(1, view.t * 2) : off.fade}>
	{#if w.ledger === 'titled'}
		<ActorTitle name="solver" type="Solver" note={w.eqCount} typeShown={view.size.w > 300} />
	{:else}
		<ActorTitle name="ctx" type="Context" />
	{/if}
	<span class="real" title="every variable is a real (mkReal)">Real</span>
	<div class="lines" style:font-size="{font}px">
		{#each eqs as eq, i (i)}
			<div class="eq" class:new={i === eqs.length - 1} style:height="{lineH}px">
				{#if eq.text !== null}
					{typed(eq.text, i)}
				{:else}
					{#each SHAPE[eq.kind].replaceAll('a', eq.axis).split('#') as piece, j (j)}{#if j > 0}<Redact hidden width={1} />{/if}{piece}{/each}
				{/if}
			</div>
		{/each}
	</div>
	{#if stamped}
		<span class="stamp" style:transform="translate(0, -50%) rotate(-6deg) scale({1.7 - 0.7 * press})" style:opacity={press} style:filter="brightness({flare})">SATISFIABLE</span>
	{/if}
</div>

<style>
	.ledger {
		position: absolute;
		inset: 0;
		transform-origin: 50% 50%;
	}
	.real {
		position: absolute;
		top: 2px;
		right: 4px;
		font-family: var(--pixel);
		font-size: 15px;
		color: var(--dim);
		border: 1px solid var(--line);
		padding: 0 4px;
	}
	.lines {
		position: absolute;
		left: 8px;
		right: 8px;
		bottom: 2px;
		font-family: var(--pixel);
		line-height: 1;
	}
	.eq {
		display: flex;
		width: max-content;
		max-width: 100%;
		align-items: center;
		gap: 0.3em;
		color: var(--dim);
		white-space: pre;
		overflow: hidden;
	}
	.eq.new {
		color: var(--warm-a);
	}
	/* Pressed onto the ledger's empty right hand side, clear of the equations written on its left, and
	   inside the ledger's box at every size (lower, it hung past the bottom edge on a phone). */
	.stamp {
		position: absolute;
		right: 14px;
		top: 54%;
		transform-origin: 100% 50%;
		font-family: var(--pixel);
		font-size: 20px;
		letter-spacing: 0.08em;
		color: var(--warm-b);
		border: 2px solid var(--warm-b);
		padding: 0 8px;
		background: color-mix(in srgb, var(--bg, #000) 80%, transparent);
		pointer-events: none;
	}
</style>
