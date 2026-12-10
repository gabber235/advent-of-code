<script lang="ts">
	import { easeOut, glowLevel, within } from '#lib/replay/index.js';
	import { Finish, type ActorView } from '#lib/replay/stage/index.js';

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
	/** The sum so far: it lands late in each print step, as that step's tags arrive. */
	const sum = $derived.by(() => {
		if (view.mine) return null;
		if (returning) return Number(view.now.partVars.result ?? 0);
		const now = Number(view.now.partVars.sum ?? 0);
		const was = view.prev.part === view.now.part ? Number(view.prev.partVars.sum ?? 0) : 0;
		return view.t >= 0.85 || view.entering ? now : was;
	});
	const playing = $derived(view.prev.index === view.now.index - 1);
	const land = $derived(returning && playing ? easeOut(within(view.t, 0, 0.4)) : undefined);
	const flare = $derived(returning && playing ? glowLevel(within(view.t, 0.2, 0.7)) : undefined);
</script>

<Finish {view} name={name.length * 7.3 + 80 <= view.size.w ? name : 'printTime()'} value={sum} grow {land} {flare} />
