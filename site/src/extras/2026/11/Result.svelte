<script lang="ts">
	import { Finish, type ActorView } from '#lib/replay/stage/index.js';

	/**
	 * The finish of a part: part 1 returns where the needle stopped, `fold(2026)`; part 2 the count of
	 * the stack the needle at 2026 lit, `sumOf { it.count }`. It lands, flares once like a reading on the
	 * terminal, and holds. Hidden on the developer's input.
	 */
	let { view }: { view: ActorView } = $props();

	const part = $derived(view.leaving ? view.prev.part : view.now.part);
	const value = $derived(view.actor.value);
	const full = $derived(part === 2 ? 'sumOf { it.count }' : 'fold(2026) { ... }');
	const name = $derived((full.length + 9) * 7.3 + 16 <= view.size.w ? full : part === 2 ? 'sumOf' : 'fold');
</script>

<Finish {view} {name} value={typeof value === 'number' ? value : null} grow />
