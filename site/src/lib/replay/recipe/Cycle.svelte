<script lang="ts" generics="S">
	import type { ComponentProps, Snippet } from 'svelte';
	import Counter from '../meter/Counter.svelte';
	import Ring from '../space/Ring.svelte';
	import type { Tone } from '../surface/ascii';
	import Scene from './Scene.svelte';

	/**
	 * Finding where states start to repeat (a loop of moves, a pattern that comes back, the LCM of
	 * loops): the current state in whatever space fits it (`children`), beside a Ring of the states seen
	 * so far, each struck onto the rim as it is first met, with the needle on the current one. Once a
	 * state comes back, `loop` braces the run that repeats and the needle swings back to where it began.
	 * Pin `size` to the most states the run will see, so places never shift as the ring fills.
	 */
	let {
		seen,
		at = null,
		loop = null,
		size,
		step,
		keyOf,
		text = (s) => String(s),
		tone,
		loopLabel = null,
		label,
		ringProps,
		counterProps,
		children,
		meters
	}: {
		/** States in the order they were first met. */
		seen: readonly S[];
		/** Which of `seen` the run is at now. */
		at?: number | null;
		/** The repeating run, once found: from the index in `seen` where it starts, `length` states long. */
		loop?: { start: number; length: number } | null;
		size?: number;
		step: number;
		/** A unique key per state; by default its text. */
		keyOf?: (state: S) => unknown;
		text?: (state: S) => string;
		tone?: (state: S, index: number) => Tone | undefined;
		/** A word on the brace, from the loop's length; none by default, as the period meter shows it. */
		loopLabel?: ((length: number) => string) | null;
		label: string;
		ringProps?: Partial<ComponentProps<typeof Ring<S>>>;
		counterProps?: Partial<ComponentProps<typeof Counter>>;
		/** The current state, in any space. */
		children?: Snippet;
		meters?: Snippet<[{ step: number; seen: number; period: number }]>;
	} = $props();

	const places = $derived(size ?? Math.max(1, seen.length));
	const arc = $derived(loop ? { from: loop.start, to: loop.start + loop.length - 1, tone: 'warm' as const, label: loopLabel?.(loop.length) } : null);
</script>

{#snippet readout()}
	{#if meters}{@render meters({ step, seen: seen.length, period: loop?.length ?? 0 })}{:else}
		<Counter label="step" value={step} digits={2} {...counterProps} />
		<Counter label="period" value={loop?.length ?? 0} tone="warm" {...counterProps} />
	{/if}
{/snippet}

<Scene meters={readout}>
	<div class="frame">
		<div class="pair" class:single={!children}>
			{#if children}<div class="state">{@render children()}</div>{/if}
			<div class="ring">
				<Ring
					size={places}
					items={seen}
					keyOf={keyOf ?? ((s) => text(s))}
					text={(s) => text(s)}
					{tone}
					pointer={at}
					ticks={false}
					{arc}
					{label}
					{...ringProps}
				/>
			</div>
		</div>
	</div>
</Scene>

<style>
	.frame {
		width: 100%;
		container-type: inline-size;
	}
	.pair {
		width: 100%;
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		align-items: center;
		gap: 16px;
	}
	.pair.single {
		grid-template-columns: minmax(0, 1fr);
	}
	.ring {
		width: 100%;
		max-width: 300px;
		justify-self: center;
	}
	@container (max-width: 340px) {
		.pair {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
