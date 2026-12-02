<script lang="ts">
	import Span from './Span.svelte';
	import { easeIn, easeOut } from '../motion/motion';
	import { phase } from '../space/structural-motion';
	import { Beat } from '../space/structural-demo.svelte';

	// Three things a range does. Top: drawn by the beam, lit, then switched off. Bottom left: two halves
	// slide together and weld into one, with a flash. Bottom right: a range is cut, flashes, and its two
	// halves part. Every bar is drawn in at the start and switched off at the end, so the loop has no cut.
	const beat = new Beat(40, 50);
	const i = $derived(beat.i);
	const draw = $derived(Math.min(1, i / 12));
	const off = $derived(Math.max(0, (i - 28) / 10));
	const flash = (at: number) => (i >= at && i < at + 10 ? 1 - Math.abs(i - (at + 3)) / 7 : 0);

	// The weld: halves meet at x = 90 by beat 14, then one bar flashes.
	const close = $derived(easeIn(phase((i - 4) / 10, 0, 1)));
	const small = $derived(Math.min(1, i / 5));
	const down = $derived(Math.min(1, off));
	const welded = $derived(i >= 14);
	// The cut: at beat 18 the bar parts at x = 225, opening a gap of 12.
	const part = $derived(easeOut(phase((i - 18) / 6, 0, 1)));
	const cut = $derived(i >= 18);
</script>

<svg width="100%" height="64" viewBox="0 0 300 64" role="img" aria-label="interval bars: drawn, welded and cut">
	<Span x={20} y={8} width={260} draw={i < 28 ? draw : 1} off={Math.min(1, off)} label="10..42" />
	{#if welded}
		<Span x={20} y={36} width={140} tone="warm" glow={flash(14)} off={down} label="weld" />
	{:else}
		<Span x={20 - 16 * (1 - close)} y={36} width={70} tone="warm" draw={small} />
		<Span x={90 + 16 * (1 - close)} y={36} width={70} tone="warm" draw={small} />
	{/if}
	{#if cut}
		<Span x={185 - 6 * part} y={36} width={40} tone="ice" glow={flash(18)} off={down} />
		<Span x={225 + 6 * part} y={36} width={55} tone="ice" glow={flash(18)} off={down} />
	{:else}
		<Span x={185} y={36} width={95} tone="ice" draw={small} label="cut" />
	{/if}
</svg>
