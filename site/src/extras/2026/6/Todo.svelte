<script lang="ts">
	import { Tape, shutOff } from '#lib/replay/index.js';
	import { ActorTitle, titled, type ActorView } from '#lib/replay/stage/index.js';

	/**
	 * `todo`, the queue of lamps still to be asked about, as punched tape along the bottom: front on the
	 * left. `removeFirst` pulls the front chip off, `todo += next` punches one onto the end, and the
	 * strip slides along as it shortens. On the developer's input its chips carry no numbers; the tape is
	 * only as long as the queue.
	 */
	let { view }: { view: ActorView } = $props();

	const box = $derived(titled(view.size));
	const list = $derived(Array.isArray(view.now.partVars.todo) ? (view.now.partVars.todo as number[]) : null);
	const size = $derived(Number(view.now.partVars['todo.size'] ?? 0));
	/** The developer's input: as many blank chips as the queue holds, matched by place. */
	const cells = $derived<(number | null)[]>(list ?? Array.from({ length: size }, () => 0));
	const cell = $derived(Math.max(18, Math.min(30, box.body.h - 22)));
	const off = $derived(shutOff(view.leaving ? view.t : 0));
	const rise = $derived(view.entering ? 1 - view.t : 0);
</script>

<div class="todo" style:transform="{off.transform} translateY({rise * 24}px)" style:filter={off.filter} style:opacity={view.entering ? Math.min(1, view.t * 2) : off.fade}>
	<ActorTitle name="todo" type="ArrayDeque<Int>" note={size} typeShown={view.size.w > 320} />
	<div class="strip" style:top="{box.body.y}px" style:height="{box.body.h}px">
		<Tape
			label="the queue of lamps to ask about"
			{cells}
			keyOf={list ? (v) => v : undefined}
			carry="hoist"
			text={(v) => (list ? String(v) : '·')}
			tone={(_, i) => (i === 0 ? 'warm' : 'cool')}
			{cell}
			numbers={false}
		/>
	</div>
</div>

<style>
	.todo {
		position: absolute;
		inset: 0;
		transform-origin: 50% 55%;
	}
	/* The tape measures its own width, so it needs the strip's whole width, not its content's. It must
	   not shrink either: it clips itself, so a squeezed tape would hide its cells below the hoist room
	   and leave only that empty room in view. Its room overflows up over the title instead. */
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
