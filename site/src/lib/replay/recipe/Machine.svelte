<script lang="ts" generics="V">
	import type { ComponentProps, Snippet } from 'svelte';
	import Counter from '../meter/Counter.svelte';
	import MachineSpace from '../space/Machine.svelte';
	import type { Hidden } from '../timeline/redact';
	import Scene from './Scene.svelte';

	/**
	 * An interpreter, a VM, a circuit: the Machine space (registers on wheels, the listing with its
	 * program counter and jump arcs, memory as a Tape with its cursor, a pixel screen, typed output) and a
	 * count of steps run. Thin by design: Machine already composes the parts; this adds the meter and the
	 * places to dress it.
	 */
	let {
		registers,
		program = [],
		pc = null,
		memory,
		screen,
		output,
		steps,
		stepsLabel = 'steps',
		label,
		machineProps,
		counterProps,
		meters
	}: {
		registers: Readonly<Record<string, number | Hidden>>;
		program?: readonly string[];
		pc?: number | null;
		memory?: ComponentProps<typeof MachineSpace<V>>['memory'];
		screen?: ComponentProps<typeof MachineSpace<V>>['screen'];
		output?: string;
		/** Steps (instructions, cycles) run so far. */
		steps: number;
		stepsLabel?: string;
		label: string;
		machineProps?: Partial<ComponentProps<typeof MachineSpace<V>>>;
		counterProps?: Partial<ComponentProps<typeof Counter>>;
		meters?: Snippet<[{ steps: number }]>;
	} = $props();
</script>

{#snippet readout()}
	{#if meters}{@render meters({ steps })}{:else}<Counter label={stepsLabel} value={steps} digits={2} {...counterProps} />{/if}
{/snippet}

<Scene meters={readout}>
	<MachineSpace {registers} {program} {pc} {memory} {screen} {output} {label} {...machineProps} />
</Scene>
