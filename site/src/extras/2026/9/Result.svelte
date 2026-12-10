<script lang="ts">
	import { easeOut, glowLevel, within } from '#lib/replay/index.js';
	import { Finish, type ActorView } from '#lib/replay/stage/index.js';
	import { SUM_LANDS, TAG_LANDS, printerTime } from './board';

	/**
	 * The printer's quote: `printTime()`. Its frame enters with the print pass and rolls the sum up as
	 * each tile's tag lands in it (the tags fly from the board); on the return line it flares once like a
	 * price printed on the terminal and holds. Hidden on the developer's input.
	 */
	let { view }: { view: ActorView } = $props();

	const step = $derived(view.steps[view.now.index]);
	const part = $derived(view.leaving ? view.prev.part : view.now.part);
	const returning = $derived(!view.leaving && (step?.line === 231 || step?.line === 237));
	const name = $derived(part === 2 ? 'return solved.printTime()' : 'deduce(input).printTime()');
	/** It opens on the printer's first step: it lands first, at its starting value, and the printer waits for it. */
	const opening = $derived(view.entering && !view.leaving);
	/** The printer's time in this step (see `printerTime`), from this actor's own beat. */
	const printer = $derived.by(() => {
		const b = view.now.beats.result;
		return opening && b ? printerTime(view.now.beats, true, b.start + view.t * (b.end - b.start)) : view.t;
	});
	/** The sum so far: it takes each print step's value as that step's tag lands in it. */
	const sum = $derived.by(() => {
		if (view.mine) return null;
		// Leaving, it keeps its own part's answer as it fades; the next part's empty sum is not its value.
		if (view.leaving) return Number(view.prev.partVars.result ?? view.prev.partVars.sum ?? 0);
		if (returning) return Number(view.now.partVars.result ?? 0);
		const now = Number(view.now.partVars.sum ?? 0);
		const was = view.prev.part === view.now.part ? Number(view.prev.partVars.sum ?? 0) : 0;
		return printer >= TAG_LANDS ? now : was;
	});
	const land = $derived(opening ? easeOut(within(view.t, 0, SUM_LANDS)) : undefined);
	/**
	 * On the return line the sum is already on the wheels (the last tag landed in it): it stays where it
	 * stands and only flares, a step past full and back, like a price the terminal prints in bold.
	 */
	const flare = $derived(returning ? glowLevel(within(view.t, 0, 0.6)) : undefined);
</script>

<Finish {view} name={name.length * 7.3 + 80 <= view.size.w ? name : 'printTime()'} value={sum} grow {land} {flare} />
