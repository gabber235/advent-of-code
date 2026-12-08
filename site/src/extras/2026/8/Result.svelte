<script lang="ts">
	import { easeOut, glowLevel, within } from '#lib/replay/index.js';
	import { Finish, finishFont, type ActorView } from '#lib/replay/stage/index.js';

	/**
	 * The finish of a part: `password()` returns the word the tray joined. It lands, flares once and
	 * holds, like a word printed on the terminal. Hidden on the developer's input.
	 */
	let { view }: { view: ActorView } = $props();

	const word = $derived(typeof view.actor.value === 'string' ? view.actor.value : null);
	const font = $derived(finishFont(view.size));
	/** Born in the tray's band: its title inks in once the tray's title has gone (no two titles on one spot). */
	const ink = $derived(view.entering ? within(view.t, 0.3, 0.3) : 1);
	/** The answer grows in on the spot the joined word left, once the word has lifted and gone (0.3). */
	const land = $derived(view.entering ? easeOut(within(view.t, 0.28, 0.4)) : 1);
	const flare = $derived(view.entering ? glowLevel(within(view.t, 0.5, 0.5)) : 1);
</script>

<Finish {view} name="password()" value={word === null ? null : 0} {font} {ink} {land} {flare} grow>
	{#snippet answer()}<span class="word">{word}</span>{/snippet}
</Finish>

<style>
	.word {
		color: var(--warm-b);
		letter-spacing: 0.04em;
	}
</style>
