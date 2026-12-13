import { band, enter, fill, leave, phase, slot, staging, type StageStep } from '#lib/replay/stage/index.js';
import { roundKeys } from '#lib/replay/timeline/rounds.js';
import type { Round } from '#lib/replay/timeline/schedule.js';
import { LAND, opensLevel } from './model';

/**
 * Day 12 on stage: Santa's folded workshop measured from the inside out. The parse splits the
 * schematic into blocks, clips them into threes and makes a card per room in `ledger`. Level 0 floods
 * each room's floor from each door and writes the steps to the other doors into its card. From level
 * 1 on, the floor plan is a square of blocks, each a whole room of the level below: a search hops
 * door to door, crossing a block for what its card says or stepping through a doorway for 1. Each
 * level the camera pulls back and the rows written drop into the cards. At the end a walker crosses
 * root room `T` from its left door to its right, and that cell is the answer.
 *
 * The slots: the input (and the result) in a band on top, the ledger in a column on the left (a band
 * under the input on a phone), the floor plan in the rest.
 */
export default staging({
	// The schematic takes the right of a wide stage while the parse reads it (thirteen lines a room), the
	// room the plan takes once it leaves, so the ledger beside it keeps its place and size throughout; on
	// a phone it is a deep band on top, as deep as the ledger's foot band leaves (its type is set by this
	// height, the rooms standing in pages across). The result needs only a short band.
	slots: [
		slot('deck', band('right', 0.66, 300, 560), band('top', 0.58, 150, 230)),
		// On a phone the result stands in a column at the left: a band on top would take the height the
		// plan's board needs while the walker crosses it.
		slot('source', band('top', 0.2, 56, 110), band('left', 0.38, 116, 122)),
		// On a phone the ledger keeps the foot of the stage from the parse on: the squares drop into it
		// from the schematic above, and it never moves when the schematic leaves and the plan takes its place.
		slot('side', band('left', 0.32, 180, 280), band('bottom', 0.26, 100, 118)),
		fill('main')
	],
	phases: [
		// Each phase keeps one set of names on every step, so the row never reflows: a variable out of
		// scope on a step shows unset (`·`) in its own slot instead of leaving the row.
		phase('parse', { part: 1, lines: [74, 76, 79, 84, 85] }, [enter('input', 'input', 'deck', { bind: null }), enter('ledger', 'ledger', 'side', { bind: null, from: 'input' })], {
			watch: [
				{ name: 'title', unset: (s) => s.line !== 79 },
				{ name: 'name', unset: (s) => s.line !== 79 && s.line !== 84 },
				{ name: 'rooms', unset: (s) => s.line !== 85 }
			]
		}),
		// `levelZero` opening (127 with its level) holds none of the flood's variables yet: the row stays
		// empty there and the whole set comes in together on the first room. The plan is born from the
		// schematic, so the schematic switches off as the plan draws in where it stood, with no stretch
		// of the stage left to the ledger alone in between.
		phase('level 0', { part: 1, lines: [127, 92, 93, 96] }, [leave('input'), enter('plan', 'plan', 'main', { bind: null, from: 'input' })], {
			watch: [
				{ name: 'room.name', shows: notOpening },
				{ name: 'from', shows: notOpening, unset: (s) => s.line === 127 },
				{ name: 'point', shows: notOpening, unset: (s) => s.line !== 93 },
				{ name: 'steps[room.door(to)]', shows: notOpening, unset: (s) => s.line !== 96 }
			]
		}),
		// The plan's six names, each whole in a slot of its own width (`full`): where the row has no room
		// for the last of them (a phone, and `steps[…]` on a wide stage), they fold whole into the `+N`
		// chip for the phase, never cut and never shortened.
		phase('levels 1 to 9', { part: 1, lines: [136, 132, 119, 106, 110, 112, 121] }, [], {
			watch: [
				{ name: 'room.name', full: true, unset: (s) => s.line === 136 },
				{ name: 'from', full: true, unset: (s) => s.line === 132 || s.line === 136 },
				{ name: 'spot', full: true, unset: (s) => !inNeighbors(s) },
				{ name: 'table[spot.side, to]', full: true, unset: (s) => s.line !== 110 && s.line !== 112 },
				{ name: 'next', full: true, unset: (s) => s.line !== 112 },
				{ name: 'steps[Spot.Door(room.outerBlock(to), to)]', full: true, unset: (s) => s.line !== 121 }
			]
		}),
		phase('return', { part: 1, lines: [137] }, [enter('result', 'result', 'source', { bind: "level['T']!![Direction.Left, Direction.Right]" })], {
			// The answer shows in the watch as it lands in the result, not while the walker still crosses.
			watch: [{ name: "level['T']!![Direction.Left, Direction.Right]", lands: () => LAND }]
		})
	]
});

/** Not the step that opens `levelZero`, before any room is read. */
function notOpening(step: StageStep): boolean {
	return !(step.line === 127 && typeof step.data.level === 'number');
}

/** A step of the detailed search's `neighbors(spot)`. */
function inNeighbors(step: StageStep): boolean {
	return step.line === 106 || step.line === 110 || step.line === 112;
}

/** What a step does, for familiarity and for each move's length. */
export type Event = 'blocks' | 'chunks' | 'header' | 'card' | 'keyed' | 'level' | 'room' | 'table' | 'flood' | 'tile' | 'row' | 'search' | 'settle' | 'arcs' | 'hop' | 'walk';

export function eventOf(s: StageStep): Event {
	if (opensLevel(s)) return 'level';
	switch (s.line) {
		case 74:
			return 'blocks';
		case 76:
			return 'chunks';
		case 79:
			return 'header';
		case 84:
			return 'card';
		case 85:
			return 'keyed';
		case 127:
		case 132:
			return Array.isArray(s.data.table) ? 'table' : 'room';
		case 92:
			return 'flood';
		case 93:
			return 'tile';
		case 96:
		case 121:
			return 'row';
		case 119:
			return 'search';
		case 106:
			return 'settle';
		case 110:
			return 'arcs';
		case 112:
			return 'hop';
		default:
			return 'walk';
	}
}

/**
 * How long each kind of move needs the first time it plays (`first`, ms), and the least its repeats may
 * take it to (`least`). The pull-back and the walk take their time; a room's table landing in one step
 * (the developer's other rooms) may go fast.
 */
const MOVES: Record<Event, { first: number; least: number; beat?: number }> = {
	blocks: { first: 1800, least: 1500 },
	chunks: { first: 750, least: 600 },
	header: { first: 480, least: 60, beat: 100 },
	card: { first: 600, least: 60, beat: 100 },
	keyed: { first: 650, least: 500 },
	level: { first: 1900, least: 900 },
	room: { first: 850, least: 90, beat: 120 },
	table: { first: 700, least: 60, beat: 100 },
	flood: { first: 1000, least: 120, beat: 140 },
	tile: { first: 420, least: 60, beat: 100 },
	row: { first: 850, least: 90, beat: 120 },
	search: { first: 1100, least: 120, beat: 140 },
	settle: { first: 600, least: 60, beat: 100 },
	arcs: { first: 800, least: 70, beat: 100 },
	hop: { first: 600, least: 60, beat: 100 },
	walk: { first: 4200, least: 4200 }
};

/** The rounds: each room's card pulling out at a level, and each flood or search with its row. */
const roundsOf = (steps: readonly StageStep[]) => {
	let level = -1;
	let room = 0;
	let spot = 0;
	return roundKeys(steps, {
		opens: (s) => {
			// The parse: each room's header and card.
			if (s.line === 79) return `P:${room++}`;
			if (opensLevel(s)) {
				level++;
				room = 0;
				return null;
			}
			if (s.line === 127 || s.line === 132) return `L${level}:${room++}:r`;
			if (s.line === 92 || s.line === 119) {
				spot = 0;
				return `L${level}:${room - 1}:${String(s.data.from)}`;
			}
			// The detailed search: each spot it settles is a round of its own, so a few play in full.
			if (s.line === 106) return `L${level}:${room - 1}:spot${spot++}`;
			return null;
		},
		breaks: (s) => opensLevel(s) || s.line === 85 || s.line === 137
	});
};

/** The groups a merged beat may play as one move: one flood (its door, its tiles, its row), one search, one settled spot. */
const groupsOf = (steps: readonly StageStep[]) => {
	let open = 0;
	return steps.map((s, i) => {
		const ev = eventOf(s);
		if (ev === 'flood' || ev === 'search') open = i;
		if (ev === 'settle') return `s${i}`;
		if (ev === 'arcs' || ev === 'hop') {
			let k = i;
			while (k > 0 && eventOf(steps[k]) !== 'settle') k--;
			return `s${k}`;
		}
		if (ev === 'tile') return `t${i}`;
		if (ev === 'flood' || ev === 'search' || ev === 'row') return `f${open}`;
		return undefined;
	});
};

/** The room `T`, by its place in the parse. */
const rootOf = (steps: readonly StageStep[]) => steps.filter((s) => s.line === 84).findIndex((s) => s.data.name === 'T');

/**
 * Rounds that play in full: `T`'s first flood at level 0 (tile by tile on an example), the first three
 * spots `T`'s search from ← settles at level 1 (the detailed search), the first search of level 2 (the first nesting-doll
 * board), and `T` from ← at level 9, the search the walker's route comes from.
 */
function featured(rounds: readonly Round[], root: number): number[] {
	const out: number[] = [];
	rounds.forEach((r, i) => {
		// A round's key is `L<level>:<room>:<Up|Right|Down|Left|r>:<n>`.
		const [lvText, roomText, what] = String(r.key).slice(1).split(':');
		const lv = Number(lvText);
		const room = Number(roomText);
		const early = lv === 1 && room === root && /^spot[0-2]$/.test(what);
		if ((lv === 0 && room === root && what === 'Up') || early || (lv === 2 && room === 0 && what === 'Up') || (lv === 9 && room === root && what === 'Left')) out.push(i);
	});
	return out;
}

export const pace = (steps: readonly StageStep[]) => {
	const keys = roundsOf(steps);
	const groups = groupsOf(steps);
	const root = rootOf(steps);
	const firstPull = steps.findIndex((s) => s.line === 136);
	return {
		kind: (s: StageStep) => eventOf(s),
		move: (s: StageStep) => MOVES[eventOf(s)],
		round: (_: StageStep, i: number) => keys[i],
		group: (_: StageStep, i: number) => groups[i] ?? keys[i],
		show: (rounds: readonly Round[]) => featured(rounds, root),
		// The walk holds for the walker to cross and the result to land; the first pull-back holds long
		// enough to see the plan become one block, the later ones a little shorter.
		hold: (s: StageStep, i: number) => {
			const ev = eventOf(s);
			if (ev === 'walk') return 4300;
			if (s.line === 136) return i === firstPull ? 1900 : 850;
			return undefined;
		},
		learn: 2
	};
};

/** The runs allowed under 30 s (`extras/pace.test.ts` fails any other short run): none. */
export const short: Record<string, string> = {};
