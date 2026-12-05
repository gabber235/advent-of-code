<script lang="ts">
	import { Finish, type ActorView } from '#lib/replay/stage/index.js';
	import { LABEL } from './geometry';

	/**
	 * The finish of a part: the loop is done and `return distance` hands back the answer. The number
	 * drops in and flares once, like a result printed to the terminal. Hidden on the developer's input.
	 */
	let { view }: { view: ActorView } = $props();

	const value = $derived(typeof view.actor.value === 'number' ? view.actor.value : null);
	/** The answer fits the band under the title, however short the band is (a phone). */
	const font = $derived(Math.max(12, Math.min(32, (view.size.h - LABEL) * 0.7)));
</script>

<Finish {view} name="return distance" {value} {font} grow />
