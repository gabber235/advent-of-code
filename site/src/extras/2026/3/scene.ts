/**
 * 2026, day 3, Foggy Forest: the comic panel. A surveyor works a small patch of the tree map in the
 * fog, the way the day's code does. A stake (`V`) hops onto a tree; a cord stretches out from it as a
 * square frame; a peg drops onto each other corner in turn. A peg on a tree holds (the tree lights);
 * a peg on bare ground misses (a red `x`) and the frame goes slack. When all four corners hold, the
 * trees flare, the cord pulls taut and a `+1` floats up.
 *
 * Idle (part 1): upright frames only. Two near misses, then a square of side 2 holds.
 * Hover (part 2): the frame turns on its stake. Upright misses; it swings to a diamond, which holds;
 * it swings on and grows to a square tilted the other way, which holds too. Loops while hovered.
 *
 * The map is made up for the panel; nothing comes from a puzzle input.
 *
 * Core: 21 by 13 cells, a map of 4 by 4 trees and ground, one tree every 6 cells across and 3 down
 * (nearly square on screen; narrow enough for a phone's half width panel at 16 px), with two rows
 * above for the stake and falling pegs. Around it the forest
 * goes on in dim trees, and fog drifts through.
 *
 * | motion (each try)                                   | ms                     |
 * | the stake hops to its tree on an arc                | 0 to 450               |
 * | the frame stretches (idle) or swings (hover)        | 450 long, 900 swinging |
 * | a peg drops on each corner, clockwise               | 420 each               |
 * | miss: the frame dims and slackens                   | 450                    |
 * | hold: four trees flare, cord taut, `+1` rises       | 1400                   |
 * | a loop's last hold lets go: cord reeled in, trees  | its last 400           |
 * | settle, so the loop ends as it starts               |                        |
 *
 * | loop  | tries                                                         | ms   |
 * | idle  | 1 by 1 at (2,1) misses on its 2nd peg; at (1,2) on its 3rd;   | 8360 |
 * |       | 2 by 2 at (0,1) holds                                         |      |
 * | hover | upright 2 at (1,0) misses; swings to a diamond, holds; swings | 8860 |
 * |       | to a 2-1 tilt, holds                                          |      |
 */
import { Canvas, place, quadInOut, scroll } from '#lib/scene.js';
import type { Tone } from '#lib/replay/surface/ascii.js';

export const core = { cols: 21, rows: 13 };
export const PERIOD = 8360;
/** At rest: the 2 by 2 square just after it holds. */
export const STILL = 7300;
export const HOVER = 8860;
/** Under reduced motion, hovered: the diamond, held. */
export const HOVER_STILL = 4200;

/** The made up map: `#` a tree, `.` bare ground. */
const MAP = ['.#.#', '#.##', '###.', '#.##'];
const isTree = (i: number, j: number) => MAP[j]?.[i] === '#';
const SX = 6;
const SY = 3;
const TREE = ['/^\\', ' | '];

type Vec = readonly [number, number];
interface Try {
	pin: Vec;
	/** The frame's first side, from the stake. */
	side: Vec;
	/** For a swing, the side it turns from; without it the frame stretches out from the stake. */
	from?: Vec;
}

const HOP = 450;
const STRETCH = 450;
const SWING = 900;
const PEG = 420;
const SLACK = 450;
const TAUT = 1400;
/** The end of a loop's last hold, where the square lets go (see `frame`). */
const RELEASE = 400;

const IDLE: Try[] = [
	{ pin: [2, 1], side: [1, 0] },
	{ pin: [1, 2], side: [1, 0] },
	{ pin: [0, 1], side: [2, 0] }
];
const SWINGS: Try[] = [
	{ pin: [1, 0], side: [2, 0] },
	{ pin: [1, 0], side: [1, 1], from: [2, 0] },
	{ pin: [1, 0], side: [2, 1], from: [1, 1] }
];

/** The corners after the stake, clockwise on screen: stake + side, then across, then back. */
function corners([px, py]: Vec, [a, b]: Vec): Vec[] {
	return [
		[px + a, py + b],
		[px + a - b, py + b + a],
		[px - b, py + a]
	];
}

/** How a try goes: how many pegs are driven, and whether the square holds. */
function outcome(t: Try) {
	const cs = corners(t.pin, t.side);
	const miss = cs.findIndex(([i, j]) => !isTree(i, j));
	return { pegs: miss < 0 ? 3 : miss + 1, holds: miss < 0 };
}

interface Step extends Try {
	start: number;
	hop: number;
	move: number;
	pegs: number;
	holds: boolean;
	end: number;
	prev: Vec;
}

/** Lays tries end to end; a try whose stake moved starts with a hop from the last one's. */
function schedule(tries: Try[]): Step[] {
	let at = 0;
	return tries.map((t, k) => {
		const prev = tries[(k + tries.length - 1) % tries.length].pin;
		const hop = prev[0] === t.pin[0] && prev[1] === t.pin[1] ? 0 : HOP;
		const move = t.from ? SWING : STRETCH;
		const { pegs, holds } = outcome(t);
		const step = { ...t, start: at, hop, move, pegs, holds, prev, end: at + hop + move + pegs * PEG + (holds ? TAUT : SLACK) };
		at = step.end;
		return step;
	});
}
const IDLE_STEPS = schedule(IDLE);
const HOVER_STEPS = schedule(SWINGS);

// Until the replay kit's shared maths (motion/maths.ts) reach main; then import them from #lib/scene.js.
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** A side partway through its move: stretched out from nothing, or turned and grown from `from`. */
function sideAt(step: Step, u: number): Vec {
	const k = quadInOut(u);
	if (!step.from) return [step.side[0] * k, step.side[1] * k];
	const [a0, b0] = step.from;
	const [a1, b1] = step.side;
	const ang = Math.atan2(b0, a0) + (Math.atan2(b1, a1) - Math.atan2(b0, a0)) * k;
	const len = Math.hypot(a0, b0) + (Math.hypot(a1, b1) - Math.hypot(a0, b0)) * k;
	return [Math.cos(ang) * len, Math.sin(ang) * len];
}

/**
 * Draws a straight run of cord between two cells. Along a shallow run each cell is `-` where the cord
 * stays on its row and a slant where it steps to the next; along a steep run, `|` and slants.
 */
function cord(canvas: Canvas, ax: number, ay: number, bx: number, by: number, tone: Tone) {
	const dx = bx - ax;
	const dy = by - ay;
	const n = Math.max(1, Math.round(Math.max(Math.abs(dx), Math.abs(dy))));
	const slant = dx * dy < 0 ? '/' : '\\';
	const shallow = Math.abs(dx) >= Math.abs(dy);
	const at = (s: number) => [Math.round(ax + (dx * s) / n), Math.round(ay + (dy * s) / n)];
	for (let s = 0; s <= n; s++) {
		const [x, y] = at(s);
		const [nx, ny] = at(Math.min(n, s + 1));
		const [px, py] = at(Math.max(0, s - 1));
		const steps = shallow ? ny !== y || py !== y : nx !== x || px !== x;
		canvas.set(x, y, steps && dx !== 0 && dy !== 0 ? slant : shallow ? '-' : '|', tone);
	}
}

export function frame(t: number, grid: { cols: number; rows: number }, hover: number | null) {
	const canvas = new Canvas(grid.cols, grid.rows);
	/** `oy` is the top row of the map's first trees; two rows above it stay clear for the stake and pegs. */
	const { x: ox, y: oy } = place(grid, core, { dy: 2 });
	/** A map point's anchor cell: the tree's trunk, where cords tie on. */
	const ax = (i: number) => ox + i * SX + 1;
	const ay = (j: number) => oy + j * SY + 1;

	// Fog: bands in the gaps between tree rows, every other gap, drifting about a cell per 300 ms; a
	// whole number of fog lengths per idle loop, so it meets itself at the seam.
	const FOG = '-- -   ---  - . ';
	const drift = scroll(t, FOG.length, { period: PERIOD, ms: 300 });
	for (let y = 0; y < grid.rows; y++) {
		const gap = y - oy - 2;
		if (((gap % 6) + 6) % 6 !== 0) continue;
		const lane = Math.floor(gap / 6);
		const shift = lane % 2 ? -drift : drift;
		for (let x = 0; x < grid.cols; x++) {
			const ch = FOG[(((x - shift + lane * 7) % FOG.length) + FOG.length) % FOG.length];
			if (ch !== ' ') canvas.set(x, y, ch, ch === '.' ? 'dim' : 'line');
		}
	}

	// The forest goes on past the map: dim trees on the same lattice, here and there.
	const iFrom = -Math.ceil(ox / SX) - 1;
	const jFrom = -Math.ceil(oy / SY) - 1;
	for (let j = jFrom; oy + j * SY < grid.rows; j++)
		for (let i = iFrom; ox + i * SX < grid.cols; i++) {
			const inMap = i >= 0 && i < 4 && j >= -1 && j < 4;
			if (inMap || ((i * 73856093) ^ (j * 19349663)) % 7 >= 4) continue;
			canvas.sprite(ox + i * SX, oy + j * SY, TREE, 'line');
		}

	// Which try is playing, and how far into it.
	const steps = hover === null ? IDLE_STEPS : HOVER_STEPS;
	const time = hover === null ? t : hover;
	const step = steps.find((s) => time < s.end) ?? steps[steps.length - 1];
	const u = time - step.start;
	const moveAt = u - step.hop;
	const pegsAt = moveAt - step.move;
	const tailAt = pegsAt - step.pegs * PEG;
	const done = tailAt >= 0;
	const held = done && step.holds;
	const slack = done && !step.holds;
	/**
	 * The loop's last square lets go in its last `RELEASE` ms, so the loop ends as it starts: the cord
	 * steps down and is reeled in, and the trees settle to `mid` (the stake's tree stays lit when the
	 * next try keeps the stake there, as the hover loop does).
	 */
	const release = held && step === steps[steps.length - 1] && tailAt >= TAUT - RELEASE ? tailAt - (TAUT - RELEASE) : null;
	const keepPin = steps[0].hop === 0;

	// The cord: the frame as far as it has stretched or swung.
	const side = sideAt(step, moveAt / step.move);
	if (moveAt > 0) {
		const pts: Vec[] = [step.pin, ...corners(step.pin, side)];
		const tone: Tone =
			release !== null ? (release < 150 ? 'mid' : 'dim') : held ? (tailAt < 900 ? 'hot' : 'warm') : slack ? (tailAt < 200 ? 'red' : 'dim') : 'ice';
		if (!(slack && tailAt > SLACK - 80) && !(release !== null && release >= RELEASE - 80))
			pts.forEach(([i, j], k) => {
				const [ni, nj] = pts[(k + 1) % 4];
				cord(canvas, ax(i), ay(j), ax(ni), ay(nj), tone);
			});
	}

	// The map: bare ground as fog dots, trees in mid; lit corners warm, a flare hot.
	const cs = corners(step.pin, step.side);
	MAP.forEach((row, j) =>
		[...row].forEach((ch, i) => {
			if (ch !== '#') {
				canvas.set(ax(i), ay(j), '.', 'dim');
				return;
			}
			const corner = cs.findIndex(([ci, cj]) => ci === i && cj === j);
			const pinned = step.pin[0] === i && step.pin[1] === j && u >= step.hop;
			const struck = corner >= 0 && pegsAt >= corner * PEG + 170;
			let tone: Tone = 'mid';
			let top = '^';
			if (pinned || struck) tone = 'warm';
			if (struck && pegsAt < corner * PEG + 330) [tone, top] = ['hot', '*'];
			if (held && (pinned || corner >= 0)) [tone, top] = tailAt < 900 ? ['hot', '*'] : ['warm', '^'];
			if (release !== null && (pinned || corner >= 0)) [tone, top] = [pinned && keepPin ? 'warm' : 'mid', '^'];
			canvas.sprite(ox + i * SX, oy + j * SY, TREE, tone);
			canvas.set(ox + i * SX + 1, oy + j * SY, top, tone);
		})
	);

	// The pegs: each falls onto its corner; on ground it turns into a red cross, then sinks.
	for (let k = 0; k < step.pegs; k++) {
		const p = pegsAt - k * PEG;
		if (p < 0) continue;
		const [i, j] = cs[k];
		const tree = isTree(i, j);
		const x = ax(i);
		if (p < 170) canvas.set(x, ay(j) - 3 + Math.floor((p / 170) * (tree ? 2 : 3)), 'o', 'ice');
		else if (!tree && !(slack && tailAt > SLACK - 80)) canvas.set(x, ay(j), 'x', 'red');
	}

	// The stake: hops on an arc from the last tree, then marks its tree from above.
	const hop = step.hop ? clamp01(u / step.hop) : 1;
	const k = quadInOut(hop);
	const sx = ax(step.prev[0]) + (ax(step.pin[0]) - ax(step.prev[0])) * k;
	const sy = ay(step.prev[1]) + (ay(step.pin[1]) - ay(step.prev[1])) * k - 2 - Math.sin(Math.PI * hop) * 2;
	canvas.set(Math.round(sx) - 1, Math.round(sy), ' ');
	canvas.set(Math.round(sx), Math.round(sy), 'V', 'hot');
	canvas.set(Math.round(sx) + 1, Math.round(sy), ' ');

	// The tally: `+1` floats up out of a square that holds.
	if (held && tailAt < 1100) {
		const [a, b] = step.side;
		const cx = ax(step.pin[0] + (a - b) / 2);
		const cy = Math.round(ay(step.pin[1] + (a + b) / 2) - Math.min(2, tailAt / 300));
		[...' +1 '].forEach((ch, d) => canvas.set(Math.round(cx) - 2 + d, cy, ch, tailAt < 700 ? 'hot' : 'warm'));
	}

	return canvas.frame();
}
