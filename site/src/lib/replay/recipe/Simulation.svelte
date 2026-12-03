<script lang="ts" module>
	import type { Ink } from '../mark/tone';
	import type { Pos } from '../space/space';

	/** One mover in a tick: where it was, where it is now, and where it has been (oldest first, ending at `from`). */
	export interface SimAgent {
		key: string | number;
		from: Pos;
		to: Pos;
		trail?: readonly Pos[];
		tone?: Ink;
	}
</script>

<script lang="ts">
	import type { ComponentProps, Snippet } from 'svelte';
	import Agent from '../mark/Agent.svelte';
	import Fill from '../mark/Fill.svelte';
	import Ghost from '../mark/Ghost.svelte';
	import Counter from '../meter/Counter.svelte';
	import Grid2D from '../space/Grid2D.svelte';
	import Scene from './Scene.svelte';

	/**
	 * A tick by tick simulation on a grid (robots, rope, elves, guards): walls, cells lit this tick with
	 * last tick's cells fading as an afterglow, agents hopping from where they were to where they are
	 * with fading trails, and a tick counter. `t` is how far into the tick (`player.progress`).
	 */
	let {
		cols,
		rows,
		wrap = false,
		walls = [],
		cells = [],
		previous = [],
		agents = [],
		t = 1,
		tick,
		label,
		gridProps,
		agentProps,
		counterProps,
		ground,
		agent,
		marks,
		overlay,
		meters
	}: {
		cols: number;
		rows: number;
		wrap?: boolean;
		walls?: readonly Pos[];
		/** Cells lit now (sand, live cells, a lit trail). */
		cells?: readonly (Pos & { ink?: Ink })[];
		/** Cells lit last tick and gone now: drawn as an afterglow. */
		previous?: readonly (Pos & { ink?: Ink })[];
		agents?: readonly SimAgent[];
		t?: number;
		tick: number;
		label: string;
		gridProps?: Partial<ComponentProps<typeof Grid2D>>;
		agentProps?: Partial<ComponentProps<typeof Agent>>;
		counterProps?: Partial<ComponentProps<typeof Counter>>;
		ground?: Snippet<[{ walls: readonly Pos[] }]>;
		/** One agent, in cell units; by default a hopping block with a trail. */
		agent?: Snippet<[{ agent: SimAgent; t: number }]>;
		marks?: Snippet;
		overlay?: Snippet<[{ cellBox: (p: Pos) => string }]>;
		meters?: Snippet<[{ tick: number }]>;
	} = $props();
</script>

{#snippet readout()}
	{#if meters}{@render meters({ tick })}{:else}<Counter label="tick" value={tick} digits={2} {...counterProps} />{/if}
{/snippet}

<Scene meters={readout}>
	<Grid2D {cols} {rows} {wrap} {label} {overlay} {...gridProps}>
		{#if ground}{@render ground({ walls })}{:else}<Fill cells={walls} tone="line" />{/if}
		<Ghost cells={previous} {t} />
		<Fill {cells} tone="ice" />
		{#each agents as a (a.key)}
			{#if agent}{@render agent({ agent: a, t })}{:else}<Agent from={a.from} to={a.to} {t} trail={a.trail} tone={a.tone} {...agentProps} />{/if}
		{/each}
		{@render marks?.()}
	</Grid2D>
</Scene>
