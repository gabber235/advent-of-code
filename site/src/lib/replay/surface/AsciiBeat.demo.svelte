<script module lang="ts">
	import { cellArc } from '../motion/cellArc';
	import { hoist } from '../motion/hoist';
	import { easeIn, easeOut } from '../motion/motion';
	import type { AsciiFrame, Beat } from './beat';
	import { AsciiScene } from './scene';
	import { AsciiSprite } from './sprite';

	// An elf tosses a parcel over a fence into a cart; a lamp glows on as it lands, the cart rolls away,
	// and the elf pulls the next parcel from the sack. Beats, in ms:
	//
	// | beat                              | start | end  |
	// | cart rolls in (behind the fence)  |     0 | 1400 |
	// | elf crouches, parcel dips         |  1500 | 1800 |
	// | parcel flies (cellArc)            |  1800 | 2700 |
	// | elf follows through, sparks      |  2700 | 3050 |
	// | lamp glows on along the ramp      |  2700 | 3300 |
	// | cart rolls away, lamp fades       |  4400 | 5600 |
	// | elf pulls a parcel from the sack  |  5600 | 6200 |
	//
	// At 0 and at PERIOD the cart is out of frame, the lamp is dark and the elf holds a parcel overhead,
	// so the loop has no seam.
	const cols = 48;
	const rows = 12;
	const PERIOD = 6400;
	const GROUND = rows - 1;

	const elf = new AsciiSprite(
		{
			stand: [' ^ ', ' o ', '/|\\', '/ \\'],
			hold: [' ^ ', '\\o/', ' | ', '/ \\'],
			crouch: ['   ', ' ^ ', '\\o/', '< >'],
			throw: [' ^ ', ' o/', '/| ', '/ \\'],
			bend: ['   ', ' ^ ', ' o\\', '/ \\']
		},
		{ tone: 'text', glyphs: { '^': 'red', o: 'warm' }, solid: true }
	);
	const parcel = new AsciiSprite({ flat: ['[+]'], turned: ['[x]'] }, { tone: 'warm', glyphs: { '+': 'red', x: 'red' } });
	const CART_MASK = ['#        #', ' ######## ', ' ###  ### '];
	const cart = new AsciiSprite(
		{ a: ['\\        /', ' \\______/ ', ' (+)  (+) '], b: ['\\        /', ' \\______/ ', ' (x)  (x) '] },
		{ tone: 'ice', glyphs: { '(': 'line', ')': 'line', '+': 'line', x: 'line' }, masks: { a: CART_MASK, b: CART_MASK } }
	);
	// The fence's gaps are windows: the cart passing behind shows through them, dimmed.
	const fence = new AsciiSprite({ up: ['.-.-.-.', '| | | |', '|_|_|_|'] }, { tone: 'line', masks: { up: ['#######', '#+#+#+#', '#######'] } });
	const sack = new AsciiSprite({ tied: ['.-.', '(_)'] }, { tone: 'mid', solid: true });
	const lamp = new AsciiSprite({ post: ['.-.', '( )', ' | ', ' | ', ' | ', ' | ', '_|_'] }, { tone: 'line' });

	const SACK = { x: 0, y: GROUND - 2 };
	const ELF = { x: 4, y: GROUND - 4 };
	const FENCE = { x: 16, y: GROUND - 3 };
	const LAMP = { x: 43, y: GROUND - 7 };
	const BULB = { x: LAMP.x + 1, y: LAMP.y + 1 };
	const CART_Y = GROUND - 3;
	const CART_REST = 30;
	const CART_IN = -cart.width - 1;
	const CART_OUT = cols + 1;
	/** Overhead: the row above the elf's hat, where a held thing goes. */
	const HELD = { x: ELF.x, y: ELF.y - 1 };
	const LANDED = { x: CART_REST + 3, y: CART_Y };

	/** Everything that stands still, so the flight can be routed over it. */
	function scenery(scene: AsciiScene, cartX: number, cartPose: 'a' | 'b' = 'a') {
		scene.put('back', 0, GROUND, '_'.repeat(cols), { tone: 'line' });
		scene.put('scenery', cartX, CART_Y, cart.pose(cartPose), { behind: 'dim' });
		scene.put('front', SACK.x, SACK.y, sack.pose('tied'));
		scene.put('front', FENCE.x, FENCE.y, fence.pose('up'));
		scene.put('front', LAMP.x, LAMP.y, lamp.pose('post'));
	}
	const still = new AsciiScene(cols, rows);
	scenery(still, CART_REST);
	const FLIGHT = cellArc(HELD, LANDED, { mask: still.mask(), width: parcel.width });

	const FLAKES = Array.from({ length: 10 }, (_, i) => ({ x: (i * 19 + 7) % cols, y: (i * 5) % rows, laps: 1 + (i % 2) }));

	/** How far `t` is through the span `a` to `b`, 0 before and 1 after. */
	const span = (t: number, a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)));

	function frame(t: number): AsciiFrame {
		t = ((t % PERIOD) + PERIOD) % PERIOD;
		const scene = new AsciiScene(cols, rows);
		const u = t / PERIOD;

		// Snow drifts down behind everything, a whole number of laps a loop.
		for (const f of FLAKES) {
			const y = Math.floor(f.y + u * rows * f.laps) % rows;
			const x = (f.x + Math.round(Math.sin((u * f.laps + f.y / rows) * Math.PI * 2)) + cols) % cols;
			scene.put('back', x, y, f.laps > 1 ? '*' : '.', { tone: 'dim', soft: true });
		}

		// The cart rolls in slowing to a stop, and leaves gaining speed under its load.
		const cartX =
			t < 4400 ? CART_IN + (CART_REST - CART_IN) * easeOut(span(t, 0, 1400)) : CART_REST + (CART_OUT - CART_REST) * easeIn(span(t, 4400, 5600));
		const cx = Math.round(cartX);
		scenery(scene, cx, Math.abs(cx) % 2 ? 'b' : 'a');

		// The elf: holding, crouching to throw, following through, standing, then reaching into the sack.
		const pose = t < 1500 ? 'hold' : t < 1800 ? 'crouch' : t < 2950 ? 'throw' : t < 5600 ? 'stand' : t < 5950 ? 'bend' : 'hold';
		scene.put('front', ELF.x, ELF.y, elf.pose(pose, { flipX: pose === 'bend' }));

		// The parcel: overhead, dipping with the crouch, tumbling along the arc, riding the cart, then the
		// next one rising out of the sack and carried overhead.
		if (t < 1500) scene.put('fx', HELD.x, HELD.y, parcel.pose('flat'));
		else if (t < 1800) scene.put('fx', HELD.x, HELD.y + 1, parcel.pose('flat'));
		else if (t < 2700) {
			const k = span(t, 1800, 2700);
			const at = FLIGHT.at(k);
			scene.put('fx', at.x, at.y, parcel.cycle(['flat', 'turned'], k, { laps: 3 }));
		} else if (t < 5600) scene.put('inside', cx + 3, CART_Y, parcel.pose('flat'));
		if (t >= 5650) {
			const p = hoist({ x: SACK.x, y: SACK.y }, HELD, span(t, 5650, 6200), { clear: HELD.y });
			scene.put('inside', Math.round(p.x), Math.round(p.y), parcel.pose('flat'));
		}

		// Sparks fly up off the cart rim as the parcel lands.
		const spark = span(t, 2700, 3050);
		if (spark > 0 && spark < 1)
			for (const side of [-1, 1]) {
				const x = LANDED.x + 1 + side * (2 + Math.round(spark * 2));
				scene.put('fx', x, CART_Y - 1 - Math.round(spark * 2), spark < 0.6 ? '*' : '.', { tone: spark < 0.6 ? 'hot' : 'dim' });
			}

		// The lamp comes on with the landing, glows too bright and settles, and fades as the cart leaves.
		// Even steps: a quarter of the ramp each 150 ms up, each 250 ms down.
		const level = t < 4400 ? span(t, 2700, 3300) : 1 - span(t, 4400, 5400);
		scene.glow('fx', BULB.x, BULB.y, level, level > 0.25 ? 'O' : 'o');

		return scene.frame();
	}

	const demo: Beat = { cols, rows, PERIOD, STILL: 2250, frame };
</script>

<script lang="ts">
	import AsciiBeat from './AsciiBeat.svelte';
</script>

<AsciiBeat beat={demo} label="An elf tosses a parcel over a fence into a cart, and a lamp glows on" />
