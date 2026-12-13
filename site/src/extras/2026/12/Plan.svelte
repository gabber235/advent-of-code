<script lang="ts">
	import { PixelCanvas, Redact, easeOut, flareFilter, glowLevel, within } from '#lib/replay/index.js';
	import { ActorTitle, NARROW, Tag, type ActorView } from '#lib/replay/stage/index.js';
	import { along, boardOf, heldFrame, rounded, inset, paintBeam, paintWorld, sameBoard, spotCell, walkShare } from './board';
	import { DELTA, OPEN, RULER, WALK, boardBox, opened, worldAt } from './model';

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

	/**
	 * The board: its canvases are laid out at a whole number of pixels per cell (`s`, a multiple of every
	 * level's cell count, so the levels line up), then scaled (`k`) to fill the square the box has room
	 * for. Snapping alone left the developer's 57-cell board at 57 px on a phone; scaled, it always
	 * fills its square, and while the box glides it follows smoothly instead of stepping a cell size.
	 */
	/**
	 * A phone's return: the plan keeps the box it had while the walker crosses, and moves into its new one
	 * as the result's column opens on its arrival (`heldFrame`).
	 */
	const held = $derived(narrow && world.done && forward && t < 1 ? heldFrame(view, 'main', opened(t)) : null);
	const size = $derived(held ?? view.size);
	const box = $derived.by(() => {
		const b = boardBox(view.rect.w, view.rect.h, narrow);
		const unit = board.n * board.m;
		const s = Math.max(unit, Math.floor(b.s / unit) * unit);
		const now = boardBox(size.w, size.h, narrow);
		return { x: now.x, y: now.y, s, k: now.s / s, rulerTop: held ? now.rulerTop : b.rulerTop };
	});
	const cell = $derived(box.s / board.cols);
	/**
	 * Room for the phosphor bloom (`PixelCanvas` blurs a copy 5 px) around the board, in px: the canvases
	 * are drawn a px a cell (`inset`) and reach that far past the board's edge, so a lit edge cell (the
	 * developer's search heat on the bottom row) glows out and fades instead of stopping at a hard cut.
	 */
	const GLOW = 14;
	const oldCell = $derived(box.s / old.cols);

	/** A level opens: the camera pulls back from the old plan to the new board. */
	const zoom = $derived(forward && step?.line === 136 && t < 1);
	/** A new room's plan draws in over the last one, row by row. */
	const redraw = $derived(forward && !zoom && t < 1 && !sameBoard(board, old) && before.level >= 0);
	/** How far the beam has written the new plan, in rows: it takes at most 700 ms, even on a long step (the return, where the walker sets off right after). */
	const share = (ms: number) => Math.min(1, ms / Math.max(1, view.ms));
	/**
	 * At the return the last room's search marks die away first (they are no part of `T`), then the beam
	 * writes `T` over that room's bare blocks, so no mark of it ever stands beside a row of `T`.
	 */
	const wipe = $derived(redraw && world.done ? within(t, 0, share(180)) : 0);
	const beam = $derived(redraw ? easeOut(within(t, world.done ? share(180) : 0, share(700))) : 1);
	/**
	 * The plan's own entrance: it draws in row by row, once the schematic it is born from has switched
	 * off to a line (their beat is shared), so the beam never writes over the dying picture.
	 */
	const drawIn = $derived(view.entering ? easeOut(within(view.t, 0.6, 0.4)) : 1);
	/**
	 * The title lights as the beam starts, once the schematic's own title has squeezed into its line
	 * (`shutOff` flattens it by 0.45), so the two never stand in one place; the ruler lights once the
	 * beam has written the board's last row.
	 */
	const titleInk = $derived(view.entering ? within(view.t, 0.55, 0.1) : 1);
	const rulerInk = $derived(view.entering ? within(view.t, 0.9, 0.1) : 1);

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
			// In px of the canvas, which reaches `pad` cells past the board: from the target block alone out to all of it, bloom included.
			const p = GLOW;
			const blk = box.s / n;
			return `inset(${(p + target.y * blk) * r}px ${(p + (n - target.x - 1) * blk) * r}px ${(p + (n - target.y - 1) * blk) * r}px ${(p + target.x * blk) * r}px)`;
		}
		return undefined;
	});
	/** The old plan settles into its block at the end of the pull-back. */
	const oldFade = $derived(zoom ? 1 - within(t, 0.82, 0.18) : 1);

	// A new room (or the plan's entrance) draws in row by row like a beam, on the one canvas, so its glow never stops at a cut.
	const paintNow = (canvas: Parameters<typeof paintWorld>[0]) => {
		const p = inset(canvas, cell, GLOW);
		// The beam takes at most 700 ms, even on a long step (the return, where the walker sets off right after).
		if (redraw) paintBeam(p, world, t, before, beam, narrow, 1 - wipe);
		else if (drawIn < 1) paintBeam(p, world, t, null, drawIn, narrow);
		else paintWorld(p, world, t, narrow);
	};
	const paintOld = (canvas: Parameters<typeof paintWorld>[0]) => paintWorld(inset(canvas, oldCell, GLOW), before, 1);

	/** The centre of a cell, in board px. */
	const px = (c: { x: number; y: number }) => ({ x: (c.x + 0.5) * cell, y: (c.y + 0.5) * cell });

	/** The tags' type, in screen px whatever the board's scale. */
	const tagFont = $derived(narrow ? 12 : 14);
	/**
	 * The detailed search's tags: each cost read from the card stands just outside the door it reaches,
	 * out past the block's edge on that side, so the three never stack and the block stays in view; the
	 * doorway hop's `+1` stands past the facing door, in the next block, on the side no cost uses.
	 */
	const tags = $derived.by(() => {
		const out: { key: string; x: number; y: number; text: string; k: number }[] = [];
		const s = world.spot;
		if (!s || (step?.line !== 110 && step?.line !== 112) || board.level === 0) return out;
		// Half a tag's height and width (two or three glyphs), plus a little air, in board px.
		const clear = (side: number) => (side % 2 === 0 ? tagFont * 0.5 + 3 : tagFont * 0.75 + 4) / box.k + cell * 0.5;
		const outside = (c: { x: number; y: number }, side: number) => ({ x: c.x + DELTA[side][0] * clear(side), y: c.y + DELTA[side][1] * clear(side) });
		for (const a of world.inside) {
			const at = outside(px(spotCell(board, { bx: s.bx, by: s.by, side: a.side })), a.side);
			out.push({ key: `a${a.side}`, ...at, text: `+${a.cost}`, k: step.line === 110 ? within(t, 0.5, 0.5) : 1 });
		}
		if (step.line === 112 && world.hop) {
			const nb = px(spotCell(board, { bx: world.hop.bx, by: world.hop.by, side: (s.side + 2) % 4 }));
			out.push({ key: 'hop', ...outside(nb, s.side), text: '+1', k: within(t, 0.4, 0.6) });
		}
		return out;
	});


	/** The walker at the return: where it stands on its route, and the steps it has taken. */
	const walker = $derived.by(() => {
		if (!world.done || world.walk.length < 2) return null;
		const pts = world.walk.map((s) => px(spotCell(board, s)));
		const k = walkShare(t, narrow);
		const at = along(pts, k);
		// The walker rounds its corners (a person does not turn on the spot), so a short leg back is a curve, not a twitch.
		const pos = along(rounded(pts), k);
		// It steps onto `T`'s board once the beam has written the row it stands on, never onto the last room's.
		if (beam < 1 && Math.round(board.cols * beam) * cell <= pos.y) return null;
		const a = world.walk[at.leg]?.cost;
		const b = world.walk[at.leg + 1]?.cost;
		const cost = a !== null && a !== undefined && b !== null && b !== undefined ? Math.round(a + (b - a) * at.f) : null;
		// Which way it faces (it turns only on a real move sideways) and which foot is down: a step every
		// cell and a half of road walked.
		const ahead = along(rounded(pts), Math.min(1, k + 0.02));
		const left = ahead.x < pos.x - 0.01;
		const road = k * pts.slice(1).reduce((sum, q, i) => sum + Math.hypot(q.x - pts[i].x, q.y - pts[i].y), 0);
		const stride = k > 0 && k < 1 ? Math.floor(road / (cell * 1.5)) % 2 : 0;
		// It stands whole on the board: at an edge door it steps in by half its width, never past the edge.
		const half = (7 * dot) / 2 / box.k + 1;
		return { x: Math.max(half, Math.min(box.s - half, pos.x)), y: Math.max((9 * dot) / box.k, pos.y), cost, left, stride };
	});
	/** The walker's pixel size on screen: three px a pixel on a wide stage, two on a phone. */
	const dot = $derived(narrow ? 2 : 3);
	/** The walker reached the → door: receiving lights up, a door glow stepping up warm and settling. */
	const reach = $derived(narrow ? OPEN : WALK);
	const arrived = $derived(world.done && forward ? glowLevel(within(t, reach, 1 - reach)) : world.done ? 1 : 0);
	const door = $derived(world.done && world.walk.length ? px(spotCell(board, world.walk[world.walk.length - 1])) : null);

	const base = $derived(view.mine || !board.example ? 19 : board.n);
	/** The room the plan shows, by its letter (the code's `room.name`); hidden on the developer's input but for `T`. */
	// While the return's beam writes `T` over the last room, the title names the room most of the board still shows.
	const letter = $derived(world.level >= 0 && (world.room >= 0 || world.done) ? (world.rooms[redraw && world.done && beam < 0.5 ? old.room : board.room]?.name ?? null) : undefined);
</script>

<!--
	The walker: an elf seen side on, a parcel in its arms, its feet stepping as it goes. Seven by nine
	pixels, drawn crisp; feet stand on the path.
-->
{#snippet elf(stride: number)}
	<svg width={7 * dot} height={9 * dot} viewBox="0 0 7 9" shape-rendering="crispEdges" aria-hidden="true">
		<rect x="2" y="0" width="2" height="1" fill="var(--red-a)" />
		<rect x="1" y="1" width="3" height="1" fill="var(--red-a)" />
		<rect x="1" y="2" width="3" height="2" fill="var(--text)" />
		<rect x="1" y="4" width="3" height="3" fill="var(--cool-mid)" />
		<rect x="3" y="3" width="4" height="3" fill="var(--warm-a)" />
		<rect x="5" y="3" width="1" height="3" fill="var(--red-b)" />
		{#if stride === 0}
			<rect x="0" y="7" width="1" height="2" fill="var(--cool-mid)" />
			<rect x="3" y="7" width="1" height="2" fill="var(--cool-mid)" />
		{:else}
			<rect x="1" y="7" width="1" height="2" fill="var(--cool-mid)" />
			<rect x="2" y="7" width="1" height="2" fill="var(--cool-mid)" />
		{/if}
	</svg>
{/snippet}

<div class="plan" style:transform={held ? `translate(${held.x}px, ${held.y}px)` : null} style:width={held ? `${held.w}px` : null} style:height={held ? `${held.h}px` : null}>
	<!-- In a phone's narrow column at the return the level folds away: the ruler's exponent beside it says it. -->
	<ActorTitle name="room" type={board.level === 0 ? 'mundane' : 'recursive'} typeShown={!narrow} note={world.level >= 0 ? `level ${board.level}` : undefined} noteShown={!narrow || size.w > 240} opacity={titleInk}>
		{#if letter !== undefined}<span class="dim">{' · '}</span><span class="name">{#if letter}{letter}{:else}<Redact hidden width={1} />{/if}</span>{/if}
	</ActorTitle>
	<div class="board" style:left="{box.x}px" style:top="{box.y}px" style:width="{box.s}px" style:height="{box.s}px" style:transform={box.k !== 1 ? `scale(${box.k})` : undefined} data-region="board">
		<div class="layer" style:left="{-GLOW}px" style:top="{-GLOW}px" style:width="{box.s + 2 * GLOW}px" style:height="{box.s + 2 * GLOW}px" style:clip-path={clip}>
			<PixelCanvas cols={box.s + 2 * GLOW} rows={box.s + 2 * GLOW} paint={paintNow} maxCell={1} label="floor plan, level {board.level}" />
		</div>
		{#if zoom}
			<div
				class="layer old"
				style:transform="translate({target.x * (box.s / board.n) * oldShift}px, {target.y * (box.s / board.n) * oldShift}px) scale({oldScale})"
				style:opacity={oldFade}
			>
				<div class="layer" style:left="{-GLOW}px" style:top="{-GLOW}px" style:width="{box.s + 2 * GLOW}px" style:height="{box.s + 2 * GLOW}px">
					<PixelCanvas cols={box.s + 2 * GLOW} rows={box.s + 2 * GLOW} paint={paintOld} maxCell={1} label="the plan before" />
				</div>
			</div>
		{/if}
		{#each tags as tag (tag.key)}
			{#if tag.k > 0}
				<Tag x={tag.x} y={tag.y} size={tagFont / box.k} within={{ w: box.s, h: box.s }} opacity={tag.k} z={4}>{tag.text}</Tag>
			{/if}
		{/each}
		{#if door && arrived > 0}
			<!-- Receiving lights up: the → door glows warm as the walker steps onto it. -->
			<span class="door" style:left="{door.x}px" style:top="{door.y}px" style:width="{cell}px" style:height="{cell}px" style:opacity={Math.min(1, arrived)} style:filter={flareFilter(arrived)}></span>
		{/if}
		{#if walker}
			<span class="walker" style:left="{walker.x}px" style:top="{walker.y}px" style:transform="translate(-50%, -100%) scale({1 / box.k}) scaleX({walker.left ? -1 : 1})">{@render elf(walker.stride)}</span>
			<Tag x={walker.x} y={walker.y - (9 * dot + 12) / box.k} size={tagFont / box.k} within={{ w: box.s, h: box.s }} z={5}>
				{#if walker.cost === null}<Redact hidden width={3} />{:else}{walker.cost}{/if}
			</Tag>
		{/if}
	</div>
	<!--
		The ruler: under the board, or on a phone in the title band. When the box changes shape (the
		result's column opening beside it) the one place fades out as the other fades in.
	-->
	{#each narrow ? [true, false] : [false] as top (top)}
		<div class="ruler" class:narrow={top} class:off={top !== box.rulerTop} style:top={top ? '0px' : `${Math.min(size.h - RULER, box.y + box.s * box.k + 4)}px`} style:height="{top ? 24 : RULER}px">
			{#if board.level === 0}
				<span style:opacity={rulerInk < 1 ? rulerInk : null}>1 tile</span>
			{:else if top}
				<!-- The title band's short form, beside the room's name. -->
				<span>block = {base}<sup>{board.level}</sup></span>
			{:else}
				<span>1 block = {base}<sup>{board.level}</sup> tiles</span>
			{/if}
		</div>
	{/each}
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
	/* On a phone the ruler shares the title band, at its right end, so the board gets the whole body. */
	.ruler {
		transition: opacity 300ms var(--ease-out);
	}
	.ruler.off {
		opacity: 0;
	}
	@media (prefers-reduced-motion: reduce) {
		.ruler {
			transition: none;
		}
	}
	.ruler.narrow {
		left: auto;
		right: 8px;
		justify-content: flex-end;
		font-size: 15px;
	}
	sup {
		font-size: 0.7em;
		color: var(--cool-b);
	}
	.dim {
		color: var(--dim);
	}
	.name {
		color: var(--cool-b);
	}
	.walker {
		position: absolute;
		display: block;
		line-height: 0;
		transform-origin: 50% 100%;
		filter: drop-shadow(0 0 3px color-mix(in srgb, var(--warm-a) 50%, transparent));
		z-index: 4;
	}
	.door {
		position: absolute;
		transform: translate(-50%, -50%);
		background: var(--warm-a);
		box-shadow: 0 0 12px 3px color-mix(in srgb, var(--warm-a) 60%, transparent);
		z-index: 3;
	}
</style>
