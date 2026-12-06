<script lang="ts">
	import { Redact, arc, easeInOut, easeOut, shutOff, within } from '#lib/replay/index.js';
	import { ActorTitle, wave, type ActorView, type StageStep } from '#lib/replay/stage/index.js';
	import { eventOf, landsAt } from './staging';
	import { beltLayout, chipFont, keysOf, mid, num, numbers, ovenLayout } from './model';

	/**
	 * `checking`, the queue part 2 works through, as a conveyor belt whose front meets the microwave's
	 * door at the right end. `removeFirst` lifts the front chip off onto the screen and the belt rolls
	 * one place on; `checking += newValue` drops a new chip from the screen onto the belt's far end. A
	 * chunk of values rolls the belt on by that many at once. The treads under the chips move only when
	 * the belt does. On the developer's input the chips are hidden; only how many wait shows.
	 */
	let { view }: { view: ActorView } = $props();

	const i = $derived(view.leaving ? view.prev.index : view.now.index);
	const step = $derived(view.steps[view.now.index]);
	const ev = $derived(step && !view.leaving ? eventOf(step) : null);
	const u = $derived(view.t);
	const lay = $derived(beltLayout(view.size.w, view.size.h));

	/** How many values left the queue's front up to step `k` in part 2 (one per value checked). */
	const removedBy = (steps: readonly StageStep[], k: number) => {
		let n = 0;
		for (let s = 0; s <= k && s < steps.length; s++) {
			const st = steps[s];
			if (st.part !== 2) continue;
			if (st.line === 115) n++;
			else if (st.line === 114 && 'checked' in st.data) n += num(st.data.checked) ?? 0;
		}
		return n;
	};
	const queueAt = (k: number) => {
		const vars = k === view.now.index ? view.now.partVars : k === view.prev.index ? view.prev.partVars : {};
		const list = numbers(vars.checking);
		return { list, size: num(vars['checking.size']) ?? list?.length ?? 0 };
	};
	const now = $derived({ ...queueAt(i), removed: removedBy(view.steps, i) });
	const before = $derived(view.prev.part === 2 ? { ...queueAt(view.prev.index), removed: removedBy(view.steps, view.prev.index) } : { list: [] as number[], size: 0, removed: 0 });
	const advancing = $derived(u < 1 && ev !== null && ['take', 'fan', 'chunk', 'push'].includes(ev));

	const screen = $derived.by(() => {
		const o = view.place('oven');
		if (!o) return null;
		const c = mid(ovenLayout(o.w, o.h, Math.max(1, keysOf(view.steps).length)).screen);
		return { x: o.x + c.x - view.rect.x, y: o.y + c.y - view.rect.y };
	});

	interface Chip {
		id: number;
		x: number;
		y: number;
		alpha: number;
		value: number | null;
		s: number;
		/** Its face's height while it flips to another value (1 at rest). */
		sy?: number;
	}

	/**
	 * Every chip on screen this moment. A chip is the value at its place in the whole queue (`removed`
	 * plus its place), so it keeps one identity while the belt rolls it from slot to slot.
	 */
	const chips = $derived.by((): Chip[] => {
		const out: Chip[] = [];
		const slots = lay.slots;
		const label = (q: { list: number[] | null }, j: number) => q.list?.[j] ?? null;
		const shownNow = Math.min(now.size, slots);
		if (advancing && ev === 'chunk') return chunkChips(label, shownNow);
		if (!advancing) {
			for (let j = 0; j < shownNow; j++) out.push({ id: now.removed + j, ...lay.at(j), alpha: 1, value: label(now, j), s: 1 });
			return out;
		}
		const shift = now.removed - before.removed;
		const roll = easeInOut(within(u, ev === 'fan' ? 0.2 : 0.05, 0.55));
		const shownBefore = Math.min(before.size, slots);
		// The chips that stay roll toward the front.
		for (let j = 0; j < shownBefore; j++) {
			const id = before.removed + j;
			const to = id - now.removed;
			const v = label(before, j);
			if (to >= 0 && to < Math.max(shownNow, 1) + 0 && to < now.size) {
				const a = lay.at(j);
				const b = lay.at(to);
				out.push({ id, x: a.x + (b.x - a.x) * roll, y: a.y, alpha: 1, value: v, s: 1 });
			} else if (to < 0) {
				// Taken off the front: one value lifts onto the screen; a chunk's roll on into the door.
				if (shift === 1 && screen && (ev === 'take' || ev === 'fan')) {
					const f = within(u, 0.02, ev === 'fan' ? 0.25 : 0.78);
					if (f < 1) out.push({ id, ...arc(lay.at(j), screen, easeInOut(f), 30), alpha: 1 - within(f, 0.9, 0.1), value: v, s: 1 - 0.2 * f });
				} else {
					const a = lay.at(j);
					const end = lay.at(-1);
					const k = easeInOut(within(u, 0.05 + 0.015 * Math.min(j, 10), 0.4));
					if (k < 1) out.push({ id, x: a.x + (end.x - a.x) * k, y: a.y, alpha: 1 - k, value: v, s: 1 });
				}
			}
		}
		// The chips new to the belt: dropped from the screen onto its end, or rolled in from the far left in a chunk.
		const pushed = ev === 'push' || ev === 'fan';
		const fresh: number[] = [];
		for (let j = 0; j < shownNow; j++) {
			const id = now.removed + j;
			if (id - before.removed >= 0 && id - before.removed < before.size) continue;
			fresh.push(j);
		}
		fresh.forEach((j, n) => {
			const id = now.removed + j;
			const to = lay.at(j);
			const v = label(now, j);
			if (pushed && screen) {
				const f = ev === 'fan' ? wave(within(u, 0.35, 0.6), n, fresh.length, { flight: 0.4 }) : within(u, 0.05, 0.75);
				if (f > 0) out.push({ id, ...(f < 1 ? arc(screen, to, easeInOut(f), 30) : to), alpha: Math.min(1, f * 4), value: v, s: 0.8 + 0.2 * f });
			} else {
				// They roll in once the chips going into the door have left (by 0.6), so no two chips ever cross.
				const k = easeOut(within(u, 0.6 + 0.015 * Math.min(fresh.length - 1 - n, 10), 0.25));
				// Never from past the rail's far end: one that would start there grows in on the first slot.
				const past = j + Math.min(shift, 4) > slots - 1;
				const from = lay.at(Math.min(j + Math.min(shift, 4), slots - 1));
				if (k > 0) out.push({ id, x: from.x + (to.x - from.x) * k, y: to.y, alpha: k, value: v, s: past ? 0.4 + 0.6 * k : 1 });
			}
		});
		// A value pushed past the slots the belt shows rides off its far end.
		if (pushed && now.size > slots && screen && ev === 'push') {
			const f = within(u, 0.05, 0.75);
			const end = lay.at(slots - 0.4);
			out.push({ id: now.removed + now.size - 1, ...arc(screen, end, easeInOut(f), 30), alpha: 1 - within(f, 0.7, 0.3), value: null, s: 0.8 });
		}
		return out;
	});

	/**
	 * A chunk takes up to 250 values off the front at once; the belt rolls on only `ROLL` places for it
	 * (each chunk of a merged beat adds its own), so every chip still passes the door one at a time,
	 * a place apart, and fades as it goes in. The chips that stay ride the same distance, and new ones
	 * roll on at the far end. A chip that ends on a slot showing another value than it started with
	 * (the queue moved on further than the belt rolled) flips its face half way, like a departure
	 * board's flap, never fading.
	 */
	const ROLL = 3;
	const ROLL_SPAN = { from: 0.05, length: 0.8 };
	/** How many places the belt has rolled by step `k`: one per value taken, `ROLL` at most per chunk. */
	const rolledBy = (steps: readonly StageStep[], k: number) => {
		let n = 0;
		for (let s = 0; s <= k && s < steps.length; s++) {
			const st = steps[s];
			if (st.part !== 2) continue;
			const e = eventOf(st);
			if (e === 'take' || e === 'fan') n++;
			else if (e === 'chunk') n += Math.min(ROLL, Math.max(1, num(st.data.checked) ?? 1));
		}
		return n;
	};
	function chunkChips(label: (q: { list: number[] | null }, j: number) => number | null, shownNow: number): Chip[] {
		const out: Chip[] = [];
		const slots = lay.slots;
		const shownBefore = Math.min(before.size, slots);
		const r = Math.max(1, rolledBy(view.steps, i) - rolledBy(view.steps, view.prev.index));
		const roll = easeInOut(within(u, ROLL_SPAN.from, ROLL_SPAN.length));
		const flip = within(roll, 0.4, 0.2);
		// Going in at the door: a place past the front it has faded out.
		for (let k = 0; k < Math.min(r, shownBefore); k++) {
			const p = k - r * roll;
			if (p > -1) out.push({ id: before.removed + k, ...slotAt(p), alpha: Math.min(1, p + 1), value: label(before, k), s: 1 });
		}
		for (let j = 0; j < shownNow; j++) {
			const p = j + r * (1 - roll);
			const start = j + r;
			const old = start < shownBefore ? label(before, start) : null;
			const fresh = label(now, j);
			const face = start < shownBefore && old !== fresh;
			if (start < shownBefore) {
				out.push({ id: now.removed + j, ...slotAt(p), alpha: 1, value: face && flip < 0.5 ? old : fresh, s: 1, sy: face ? Math.abs(1 - 2 * flip) : 1 });
				continue;
			}
			// A chip new to the belt is set down on the rail's first slot (its far end), never past it: it
			// grows in there while the chip ahead rolls a place on, then rolls on itself. One that starts
			// inside a short belt grows in on its own slot as the roll begins.
			const end = slots - 1;
			const g = start < slots ? within(roll, 0, 0.3) : Math.max(0, Math.min(1, end + 1 - p));
			if (g <= 0) continue;
			const k = g * g;
			out.push({ id: now.removed + j, ...slotAt(Math.min(p, end)), alpha: k, value: fresh, s: 0.4 + 0.6 * k });
		}
		// The queue got shorter than the belt: the chips with no slot left ride on as they fade.
		for (let k = r; k < shownBefore; k++) {
			if (k - r < shownNow) continue;
			out.push({ id: before.removed + k, ...slotAt(k - r * roll), alpha: 1 - roll, value: label(before, k), s: 1 });
		}
		return out;
	}
	/** A place on the belt by slot, between slots too (0 is the front, -1 the door). */
	const slotAt = (p: number) => {
		const a = lay.at(0);
		const b = lay.at(1);
		return { x: a.x + (b.x - a.x) * p, y: a.y };
	};

	/**
	 * The treads move with the belt: on by one place per value taken and by a chunk's few places, the
	 * same distance the chips ride, so they never race across in a frame.
	 */
	const ROLLS = new Set(['take', 'fan', 'chunk']);
	const rolling = $derived(u < 1 && ev !== null && ROLLS.has(ev));
	const rolledNow = $derived(rolledBy(view.steps, i));
	const rolledBefore = $derived(view.prev.part === 2 ? rolledBy(view.steps, view.prev.index) : rolledNow);
	const travel = $derived(rolling ? rolledBefore + (rolledNow - rolledBefore) * easeInOut(ev === 'chunk' ? within(u, ROLL_SPAN.from, ROLL_SPAN.length) : within(u, 0.05, 0.6)) : rolledNow);
	/** Tread spacing divides the slot pitch, so a run of steps skipped at once lands every tread on a tread's place. */
	const gap = $derived(lay.pitch / Math.max(1, Math.round(lay.pitch / 14)));
	const treads = $derived(Math.max(4, Math.ceil(lay.rail.w / gap)));
	const loop = $derived(treads * gap);
	/** The count in the title ticks as the chips land or leave, with the watch (`landsAt`), never as they set off. */
	const counted = $derived(ev !== null && view.prev.part === 2 && u < landsAt(step) ? before.size : now.size);
	const off = $derived(view.leaving ? shutOff(view.t) : null);
	const enter = $derived(view.entering ? easeOut(within(u, 0, 0.8)) : 1);
	const typed = $derived(view.size.w > 320);
</script>

<div class="belt" style:transform={off?.transform} style:filter={off?.filter} style:opacity={off?.fade ?? 1}>
	<ActorTitle name="checking" type="ArrayDeque<Long>" typeShown={typed} note={counted} />
	<!-- The belt rolls in from the microwave's side as it enters. -->
	<div class="rail" style:left="{lay.rail.x}px" style:top="{lay.rail.y}px" style:width="{lay.rail.w}px" style:height="{lay.rail.h}px" style:clip-path="inset(0 0 0 {(1 - enter) * 100}%)">
		{#each { length: treads } as _, k (k)}
			<!-- Each tread rides the whole loop and only it wraps from the far end to the near one, so the row never steps back as a whole. -->
			<span class="tread" style:left="{(k * gap + ((travel * lay.pitch) % loop)) % loop}px"></span>
		{/each}
	</div>
	{#each chips as c (c.id)}
		{@const text = c.value === null ? null : String(c.value)}
		<span
			class="chip"
			class:front={c.id === now.removed && !advancing}
			style:left="{c.x}px"
			style:top="{c.y}px"
			style:width="{lay.chipW}px"
			style:height="{lay.size}px"
			style:opacity={c.alpha * enter}
			style:font-size="{chipFont(lay.chipW, lay.size, text?.length ?? 3)}px"
			style:transform="translate(-50%, -50%) scale({c.s}, {c.s * (c.sy ?? 1)})"
		>
			{#if text === null}<Redact hidden width={lay.chipW > 30 ? 2 : 1} />{:else}{text}{/if}
		</span>
	{/each}
</div>

<style>
	.belt {
		position: absolute;
		inset: 0;
		transform-origin: 50% 55%;
	}
	.rail {
		position: absolute;
		box-sizing: border-box;
		border-top: 1px solid var(--dim);
		border-bottom: 1px solid var(--line);
		overflow: hidden;
	}
	.tread {
		position: absolute;
		top: 1px;
		bottom: 1px;
		width: 2px;
		background: var(--line);
	}
	.chip {
		position: absolute;
		display: grid;
		place-items: center;
		box-sizing: border-box;
		font-family: var(--pixel);
		line-height: 1;
		color: var(--cool-b);
		border: 1px solid color-mix(in srgb, var(--cool-b) 45%, transparent);
		background: color-mix(in srgb, var(--cool-b) 6%, transparent);
		white-space: nowrap;
		overflow: hidden;
	}
	/* The front of the queue, next into the microwave. */
	.chip.front {
		border-color: var(--warm-a);
		color: var(--warm-a);
	}
</style>
