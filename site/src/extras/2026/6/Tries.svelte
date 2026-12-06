<script lang="ts">
	import { easeOut, glowLevel, orient, shutOff, within } from '#lib/replay/index.js';
	import { ActorTitle, titled, type ActorView } from '#lib/replay/stage/index.js';
	import { model } from './field';

	/**
	 * The tries: `Orientation.ALL.map { ... }` deals one card per orientation (line 93), each with a
	 * small `L` turned or mirrored as that orientation does; `.single { ... }` then checks them in turn
	 * (line 94), each card getting a warm tick when every anchor lands on its pad or a red cross where
	 * `all` stopped. The winner glows when the code takes it (line 103).
	 */
	let { view }: { view: ActorView } = $props();

	const m = $derived(model(view.steps));
	const box = $derived(titled(view.size));
	const step = $derived(view.steps[view.now.index]);
	const line = $derived(step?.line ?? 0);
	const card = $derived(Number(step?.data?.index ?? -1));
	const beat = $derived(view.prev.index < view.now.index - 1);
	/** How many cards are dealt, and how many checked, by this step. */
	// Before the first card is dealt (line 91, where the tray enters) nothing is dealt or checked yet.
	const dealt = $derived(line === 93 ? card + 1 : line < 93 ? 0 : 8);
	const checked = $derived(line === 94 ? card + 1 : line <= 93 ? 0 : 8);
	const n = 8;
	const gap = 6;
	const w = $derived(Math.max(20, Math.min(56, (box.body.w - gap * (n - 1)) / n, box.body.h - 6)));
	const left = $derived((view.size.w - (w * n + gap * (n - 1))) / 2);
	const top = $derived(box.body.y + (box.body.h - w) / 2);
	const off = $derived(shutOff(view.leaving ? view.t : 0));
	/** The L every card turns: three cells down and one to the right, so a mirror shows. */
	const L = [
		{ x: 0, y: 0 },
		{ x: 0, y: 1 },
		{ x: 0, y: 2 },
		{ x: 1, y: 2 }
	];
	const cells = (i: number) => {
		const c = m.candidates[i];
		if (!c) return [];
		return L.map((p) => {
			const q = orient.apply(c.pose.orientation, { x: p.x - 0.5, y: p.y - 1 });
			return { x: q.x + 1.5, y: q.y + 1.5 };
		});
	};
	const won = (i: number) => m.candidates[i]?.checks?.every((x) => x) === true && (m.candidates[i]?.checks?.length ?? 0) === m.anchors.length;
</script>

<div class="tries" style:transform={off.transform} style:filter={off.filter} style:opacity={off.fade}>
	<ActorTitle name="Orientation.ALL" type="List<Orientation>" typeShown={view.size.w > 360} />
	{#each { length: Math.min(n, Math.max(0, dealt)) } as _, i (i)}
		{@const deal = line === 93 && i === card && !beat ? easeOut(within(view.t, 0, 0.7)) : 1}
		{@const now = (line === 94 || line === 93 || line === 103) && i === card}
		{@const mark = i < checked || (line >= 103 && i <= 7) ? (line === 94 && i === card && !beat ? within(view.t, 0.85, 0.15) : 1) : 0}
		{@const win = line >= 103 && won(i)}
		<div
			class="card"
			class:now
			class:win
			style:left="{left + i * (w + gap)}px"
			style:top="{top}px"
			style:width="{w}px"
			style:height="{w}px"
			style:transform="translateY({(1 - deal) * (box.body.h + 20)}px)"
			style:filter={win && line === 103 ? `brightness(${glowLevel(within(view.t, 0.6, 0.4))})` : null}
		>
			<svg viewBox="0 0 3 3" aria-hidden="true">
				{#each cells(i) as c, j (j)}
					<rect x={c.x - 0.5} y={c.y - 0.5} width="1" height="1" />
				{/each}
			</svg>
			{#if mark > 0}
				<span class="mark" class:ok={won(i)} style:opacity={Math.min(1, mark * 2)}>{won(i) ? '✓' : '✗'}</span>
			{/if}
		</div>
	{/each}
</div>

<style>
	.tries {
		position: absolute;
		inset: 0;
		transform-origin: 50% 55%;
	}
	.card {
		position: absolute;
		box-sizing: border-box;
		border: 1px solid var(--line);
		background: var(--bg);
	}
	.card.now {
		border-color: var(--warm-a);
	}
	.card.win {
		border-color: var(--warm-a);
		box-shadow: 0 0 10px color-mix(in srgb, var(--warm-a) 45%, transparent);
	}
	svg {
		position: absolute;
		inset: 18%;
		width: 64%;
		height: 64%;
	}
	rect {
		fill: var(--cool-mid);
		shape-rendering: crispEdges;
	}
	.card.now rect,
	.card.win rect {
		fill: var(--warm-a);
	}
	.mark {
		position: absolute;
		right: 2px;
		bottom: 0;
		font-family: var(--pixel);
		font-size: 16px;
		line-height: 1;
		color: var(--red-a);
	}
	.mark.ok {
		color: var(--warm-a);
	}
</style>
