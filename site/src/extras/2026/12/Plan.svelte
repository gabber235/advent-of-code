<script lang="ts">
	import { PixelCanvas, Redact, easeOut, within } from '#lib/replay/index.js';
	import { ActorTitle, NARROW, Tag, titled, type ActorView } from '#lib/replay/stage/index.js';
	import { along, boardOf, paintBeam, paintWorld, sameBoard, spotCell, walkShare } from './board';
	import { RULER, boardBox, worldAt } from './model';

	/**
	 * `plan`, the floor plan of the room being worked on. Level 0: the room's stone walls and plank
	 * floor, flooded from one door at a time. From level 1 on: a square of blocks, each a room of the
	 * level below drawn small, searched door spot to door spot. A new room draws in row by row like a
	 * beam. When a level opens (136) the camera pulls back: the whole plan shrinks into one block of the
	 * next level's board while the blocks around it draw in. In the detailed search the costs read from
	 * a card cross its block as lines with a `+N` tag, and a doorway hop shows `+1`. At the return a
	 * walker crosses root room `T` from its left door to its right, its step count rolling up.
	 */
	let { view }: { view: ActorView } = $props();

	const index = $derived(view.now.index);
	const world = $derived(worldAt(view.steps, index));
	const before = $derived(worldAt(view.steps, view.prev.index));
	const forward = $derived(view.prev.index === view.now.index - 1);
	const t = $derived(forward ? view.t : 1);
	const step = $derived(view.steps[index]);
	const board = $derived(boardOf(world));
	const old = $derived(boardOf(before));
	const narrow = $derived(view.stage.w < NARROW);

	/** The board's square, snapped so every level's cells come out whole pixels and line up. */
	// It is laid out for the box the plan is headed to; while that box glides (a result taking the top),
	// the board scales smoothly instead of snapping from one whole cell size to the next.
	const box = $derived.by(() => {
		const b = boardBox(view.rect.w, view.rect.h);
		const unit = board.n * board.m;
		const s = Math.max(unit, Math.floor(b.s / unit) * unit);
		const now = boardBox(view.size.w, view.size.h);
		const k = Math.min(1.5, now.s / Math.max(1, b.s));
		return { x: (view.size.w - s * k) / 2, y: now.y + (now.s - s * k) / 2, s, k };
	});
	const cell = $derived(box.s / board.cols);

	/** A level opens: the camera pulls back from the old plan to the new board. */
	const zoom = $derived(forward && step?.line === 136 && t < 1);
	/** A new room's plan draws in over the last one, row by row. */
	const redraw = $derived(forward && !zoom && t < 1 && !sameBoard(board, old) && before.level >= 0);
	/** The plan's own entrance: it draws in row by row. */
	const drawIn = $derived(view.entering ? easeOut(view.t) : 1);

	/** Where the old plan lands on the new board: the block of the room it showed (an example), else the middle. */
	const target = $derived.by(() => {
		const mid = Math.floor(board.n / 2);
		const letter = world.rooms[old.room]?.name;
		const grid = world.rooms[board.room]?.recursive;
		if (grid && letter) {
			for (let y = 0; y < grid.length; y++) {
				const x = grid[y].indexOf(letter);
				if (x >= 0) return { x, y };
			}
		}
		return { x: mid, y: mid };
	});
	/** The pull-back: the old plan shrinks to a block on a log scale, as a camera pulling away does. */
	const pull = $derived(zoom ? easeOut(within(t, 0, 0.75)) : 1);
	const oldScale = $derived(Math.pow(board.n, -pull));
	const oldShift = $derived((1 - oldScale) / (1 - 1 / board.n));
	/** Around the old plan, the new board draws in outward by beam. */
	const grow = $derived(zoom ? easeOut(within(t, 0.2, 0.6)) : 1);
	const clip = $derived.by(() => {
		if (zoom) {
			const n = board.n;
			const r = 1 - grow;
			return `inset(${(target.y / n) * r * 100}% ${((n - target.x - 1) / n) * r * 100}% ${((n - target.y - 1) / n) * r * 100}% ${(target.x / n) * r * 100}%)`;
		}
		return undefined;
	});
	/** The old plan settles into its block at the end of the pull-back. */
	const oldFade = $derived(zoom ? 1 - within(t, 0.82, 0.18) : 1);

	// A new room (or the plan's entrance) draws in row by row like a beam, on the one canvas, so its glow never stops at a cut.
	const paintNow = (p: Parameters<typeof paintWorld>[0]) => {
		// The beam takes at most 700 ms, even on a long step (the return, where the walker sets off right after).
		if (redraw) paintBeam(p, world, t, before, easeOut(within(t, 0, Math.min(1, 700 / Math.max(1, view.ms)))));
		else if (drawIn < 1) paintBeam(p, world, t, null, drawIn);
		else paintWorld(p, world, t);
	};
	const paintOld = (p: Parameters<typeof paintWorld>[0]) => paintWorld(p, before, 1);

	/** The centre of a cell, in board px. */
	const px = (c: { x: number; y: number }) => ({ x: (c.x + 0.5) * cell, y: (c.y + 0.5) * cell });

	/** The detailed search's tags: each cost read from the card beside the door it reaches, and `+1` beside a doorway hop. */
	const tags = $derived.by(() => {
		const out: { key: string; x: number; y: number; text: string; k: number }[] = [];
		const s = world.spot;
		if (!s || (step?.line !== 110 && step?.line !== 112) || board.level === 0) return out;
		const centre = px({ x: s.bx * board.m + (board.m - 1) / 2, y: s.by * board.m + (board.m - 1) / 2 });
		for (const a of world.inside) {
			const c = px(spotCell(board, { bx: s.bx, by: s.by, side: a.side }));
			const dx = c.x - centre.x;
			const dy = c.y - centre.y;
			const len = Math.hypot(dx, dy) || 1;
			out.push({ key: `a${a.side}`, x: c.x + (dx / len) * cell * 1.4, y: c.y + (dy / len) * cell * 1.4, text: `+${a.cost}`, k: step.line === 110 ? within(t, 0.5, 0.5) : 1 });
		}
		if (step.line === 112 && world.hop) {
			const a = px(spotCell(board, s));
			const vertical = s.side === 0 || s.side === 2;
			out.push({ key: 'hop', x: a.x + (vertical ? cell * 1.6 : 0), y: a.y + (vertical ? 0 : -cell * 1.6) + (s.side === 2 ? cell * 0.5 : s.side === 0 ? -cell * 0.5 : 0), text: '+1', k: within(t, 0.4, 0.6) });
		}
		return out;
	});

	/** A path with its corners cut twice (Chaikin), ends kept. */
	function rounded(pts: { x: number; y: number }[]): { x: number; y: number }[] {
		let out = pts;
		for (let pass = 0; pass < 2; pass++) {
			const next = [out[0]];
			for (let i = 0; i + 1 < out.length; i++) {
				const a = out[i];
				const b = out[i + 1];
				next.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 }, { x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
			}
			next.push(out[out.length - 1]);
			out = next;
		}
		return out;
	}

	/** The walker at the return: where it stands on its route, and the steps it has taken. */
	const walker = $derived.by(() => {
		if (!world.done || world.walk.length < 2) return null;
		const pts = world.walk.map((s) => px(spotCell(board, s)));
		const k = walkShare(t);
		const at = along(pts, k);
		// The walker rounds its corners (a person does not turn on the spot), so a short leg back is a curve, not a twitch.
		const pos = along(rounded(pts), k);
		const a = world.walk[at.leg]?.cost;
		const b = world.walk[at.leg + 1]?.cost;
		const cost = a !== null && a !== undefined && b !== null && b !== undefined ? Math.round(a + (b - a) * at.f) : null;
		return { x: pos.x, y: pos.y, cost };
	});
	const walkerSize = $derived(Math.max(8, Math.min(16, cell * 1.6)));

	const base = $derived(view.mine || !board.example ? 19 : board.n);
	const tagFont = $derived(narrow ? 12 : 14);
</script>

<div class="plan">
	<ActorTitle name="room" type={board.level === 0 ? 'mundane' : 'recursive'} typeShown={!narrow} note={world.level >= 0 ? `level ${board.level}` : undefined} />
	<div class="board" style:left="{box.x}px" style:top="{box.y}px" style:width="{box.s}px" style:height="{box.s}px" style:transform={box.k !== 1 ? `scale(${box.k})` : undefined} data-region="board">
		<div class="layer" style:clip-path={clip}>
			<PixelCanvas cols={board.cols} rows={board.cols} paint={paintNow} maxCell={box.s} label="floor plan, level {board.level}" />
		</div>
		{#if zoom}
			<div
				class="layer old"
				style:transform="translate({target.x * (box.s / board.n) * oldShift}px, {target.y * (box.s / board.n) * oldShift}px) scale({oldScale})"
				style:opacity={oldFade}
			>
				<PixelCanvas cols={old.cols} rows={old.cols} paint={paintOld} maxCell={box.s} label="the plan before" />
			</div>
		{/if}
		{#each tags as tag (tag.key)}
			{#if tag.k > 0}
				<Tag x={tag.x} y={tag.y} size={tagFont} within={{ w: box.s, h: box.s }} opacity={tag.k} z={4}>{tag.text}</Tag>
			{/if}
		{/each}
		{#if walker}
			<span class="walker" style:left="{walker.x}px" style:top="{walker.y}px" style:width="{walkerSize}px" style:height="{walkerSize}px"><span class="load"></span></span>
			<Tag x={walker.x} y={walker.y - walkerSize - 10} size={tagFont} within={{ w: box.s, h: box.s }} z={5}>
				{#if walker.cost === null}<Redact hidden width={3} />{:else}{walker.cost}{/if}
			</Tag>
		{/if}
	</div>
	<div class="ruler" style:top="{box.y + box.s * box.k + 4}px" style:height="{RULER}px">
		{#if board.level === 0}
			<span>1 tile</span>
		{:else}
			<span>1 block = {base}<sup>{board.level}</sup> tiles</span>
		{/if}
	</div>
</div>

<style>
	.plan {
		position: absolute;
		inset: 0;
		font-family: var(--pixel);
	}
	.board {
		position: absolute;
		transform-origin: 0 0;
	}
	.layer {
		position: absolute;
		inset: 0;
		transform-origin: 0 0;
	}
	.ruler {
		position: absolute;
		left: 0;
		right: 0;
		display: flex;
		justify-content: center;
		align-items: center;
		color: var(--dim);
		font-size: 15px;
	}
	sup {
		font-size: 0.7em;
		color: var(--cool-b);
	}
	.walker {
		position: absolute;
		transform: translate(-50%, -50%);
		background: var(--warm-a);
		box-shadow: 0 0 10px color-mix(in srgb, var(--warm-a) 70%, transparent);
		z-index: 4;
	}
	/* Arms full: the load the walker carries, a crate on top. */
	.load {
		position: absolute;
		left: 15%;
		right: 15%;
		top: -45%;
		height: 45%;
		background: var(--warm-b);
	}
</style>
