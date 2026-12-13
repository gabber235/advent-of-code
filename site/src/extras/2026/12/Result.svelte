<script lang="ts">
	import { easeOut, glowLevel, within } from '#lib/replay/index.js';
	import { Finish, NARROW, type ActorView } from '#lib/replay/stage/index.js';
	import { LAND, RESULT_NARROW, WALK } from './model';

	/**
	 * The finish: `level['T']!![Direction.Left, Direction.Right]`, the steps across root room `T` from
	 * its front door to receiving. Its band opens first while the walker waits, and stays dark while the
	 * walker crosses the plan; as the walker reaches the → door its frame is traced in and its title
	 * printed, then `T`'s ← → cell flies in from the ledger (`Ledger.svelte`), lands, flares once like a
	 * result printed on the terminal, and holds, in the warm of the cell that flew in (the wheels' own
	 * cool green would change the number's colour as it lands). Hidden on the developer's input.
	 */
	let { view }: { view: ActorView } = $props();

	const value = $derived(view.actor.value);
	const narrow = $derived(view.stage.w < NARROW);
	const full = "level['T']!![Left, Right]";
	const name = $derived((full.length + 9) * 7.3 + 16 <= view.size.w ? full : "level['T']");
	// Timed on the whole return step (the ledger's clock), not this actor's own entrance beat, so it
	// keeps step with the walker and the cell flying out of the ledger.
	const T = $derived(view.entering ? view.timeOf('ledger') : 1);
	const draw = $derived(easeOut(within(T, WALK, 0.07)));
	const ink = $derived(within(T, WALK + 0.03, 0.06));
	// The answer prints as the flying cell is used up on landing, never the two at once.
	const land = $derived(easeOut(within(T, LAND, 0.05)));
	const flare = $derived(glowLevel(within(T, LAND, 1 - LAND)));
</script>

<!--
	In a phone's narrow column `part 1 =` stands over the answer instead of beside it, so the column
	still says what the number is, at a size the column holds.
-->
<Finish {view} name={narrow ? 'level' : name} value={typeof value === 'number' ? value : null} arrow={!narrow} font={narrow ? RESULT_NARROW : undefined} {land} {flare} {draw} {ink} tone="warm" grow>
	{#snippet over({ mid, font })}
		{#if narrow}
			<span class="label" style:left="{mid.x}px" style:top="{mid.y - font * 1.05}px" style:font-size="{Math.round(font * 0.8)}px" style:opacity={land}>part {view.now.part ?? 1} =</span>
		{/if}
	{/snippet}
</Finish>

<style>
	.label {
		position: absolute;
		transform: translate(-50%, -50%);
		font-family: var(--pixel);
		color: var(--cool-b);
		white-space: nowrap;
	}
</style>
