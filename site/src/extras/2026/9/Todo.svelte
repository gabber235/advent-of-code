<script lang="ts">
	import { Tape, shutOff } from '#lib/replay/index.js';
	import { ActorTitle, titled, type ActorView } from '#lib/replay/stage/index.js';
	import { queueFold } from './board';

	/**
	 * `todo`, the queue of tiles still to look at, as a strip of chips along the bottom, front on the
	 * left: `removeFirst` takes the front chip off, `todo.add(neighbor)` drops one onto the end, and the
	 * strip grows and shortens. The chips are blank and matched by place: the warm tile on the board
	 * names the one the code holds (named, keyed chips hoisted over each other on every pop, which crowded
	 * a strip that changes on every step). On the developer's input the strip shows at most a few dozen
	 * chips; the title counts them all.
	 */
	let { view }: { view: ActorView } = $props();

	/** The most chips drawn: the count in the title says the rest. */
	const MOST = 40;

	const box = $derived(titled(view.size));
	const size = $derived(Number(view.now.partVars['todo.size'] ?? 0));
	const cells = $derived<string[]>(Array.from({ length: Math.min(MOST, size) }, () => ''));
	const cell = $derived(Math.max(18, Math.min(32, box.body.h - 22)));
	const off = $derived(shutOff(view.leaving ? view.t : 0));
	const rise = $derived(view.entering ? 1 - view.t : 0);
	/** On the developer's input the empty queue folds shut once `solve` samples its tries (`queueFold`): it sinks and fades as the board takes its band. */
	const fold = $derived(queueFold(view));
</script>

<div
	class="todo"
	style:transform="{off.transform} translateY({rise * 24 + fold * 16}px)"
	style:filter={off.filter}
	style:opacity={(view.entering ? Math.min(1, view.t * 2) : off.fade) * (1 - Math.min(1, fold * 2.5))}
	style:visibility={fold >= 1 ? 'hidden' : null}
>
	<ActorTitle name="todo" type="ArrayDeque<Point>" note={size} typeShown={view.size.w > 340} />
	<div class="strip" style:top="{box.body.y}px" style:height="{box.body.h}px">
		<Tape label="the queue of tiles to look at" {cells} text={() => '·'} tone={(_, i) => (i === 0 ? 'warm' : 'cool')} {cell} numbers={false} />
	</div>
</div>

<style>
	.todo {
		position: absolute;
		inset: 0;
		transform-origin: 50% 55%;
	}
	/* The tape measures its own width, so it needs the strip's whole width; it must not shrink either
	   (it clips itself), so its room overflows up over the title instead. */
	.strip {
		position: absolute;
		left: 0;
		right: 0;
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
	}
	.strip > :global(*) {
		width: 100%;
		flex-shrink: 0;
	}
</style>
