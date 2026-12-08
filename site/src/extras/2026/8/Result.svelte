<script lang="ts">
	import { Finish, finishFont, type ActorView } from '#lib/replay/stage/index.js';

	/**
	 * The finish of a part: `password()` returns the word the tray joined. It lands, flares once and
	 * holds, like a word printed on the terminal. Hidden on the developer's input.
	 */
	let { view }: { view: ActorView } = $props();

	const word = $derived(typeof view.actor.value === 'string' ? view.actor.value : null);
	const font = $derived(finishFont(view.size));
</script>

<Finish {view} name="password()" value={word === null ? null : 0} {font} grow>
	{#snippet answer()}<span class="word">{word}</span>{/snippet}
</Finish>

<style>
	.word {
		color: var(--warm-b);
		letter-spacing: 0.04em;
	}
</style>
