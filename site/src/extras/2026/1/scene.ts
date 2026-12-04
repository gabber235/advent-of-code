/**
 * 2026, day 1, Dusty Shed: the comic panel. The forgotten shed, seen from the side: the old train on
 * the left, a gantry hook on a rail under the roof, the shed floor in the middle and the rusty door on
 * the right. Crates roll in through the door on a roller bed; the hook takes each one and stacks it on
 * its code's pile, so the plentiful codes grow tall. Then a level beam picks the three piles it touches
 * first, and the hook lifts each one whole onto a flat car.
 *
 * Idle (part 1): the beam comes down from above, so the tallest three piles go aboard.
 * Hover (part 2): the beam rises from the floor, so the three lonely single crates at the far end go
 * aboard, and the hook walks the long way past the tall piles for each. Loops while hovered.
 *
 * The crates are made up for the panel; nothing comes from a puzzle input. 12 crates arrive in the
 * order 6 3 6 1 6 3 2 3 9 1 8 3, piling up as 6:3, 3:4, 1:2, 2:1, 9:1, 8:1 (left to right in order
 * of first arrival). Tallest three: 3, 6, 1 (the fourth is 1 tall). Shortest three: 2, 9, 8 (the
 * fourth is 2 tall). The first eight are already piled when the door opens (6:3, 3:3, 1:1, 2:1): 3
 * has just drawn level, but 6 got there first and keeps the glow. The idle loop counts the last four,
 * and 3 takes the lead (the warm pile) only on crate 12, the last.
 *
 * Core: 48 by 14 cells. Row 0 is the rail, rows 1 to 6 the hook's room, rows 7 to 10 the piles, row 11
 * the floor and the car decks, row 12 the wheels, row 13 the track. Column 47 is the shed's end wall,
 * the doorway in it on rows 7 to 10 behind a roller shutter; the hook takes crates at columns 44 to 46,
 * inside the wall. Around it the shed goes on: roof trusses, more track and rail, dim stacks of other
 * containers; outside the door, snow.
 *
 * Motion. The hook is a gantry: its trolley runs along the rail and its hoist winds up and down, one at
 * a time, each move easing in and out at a top speed for what it carries: empty 1.6 cells a frame
 * across and 0.8 rows down, a crate 1.3 and 0.6, a whole pile 1 and 0.4 with a long, heavy start. Each
 * carry lifts just clear of the tallest pile on its way. A pile swings a cell past on the hook when the
 * trolley stops, and the car dips as the pile is set on it. The beam draws rows like a CRT (`_` sits on
 * the tops of the piles it touches; it passes behind the rest).
 *
 * Idle, 10 000 ms (the trip times come from the hook's moves; `IDLE` holds them):
 *
 * | motion                                                              | ms             |
 * | the shutter tugs, then rattles up; light widens; the shed shows     | 0 to 600       |
 * | 4 trips: a crate rolls in, the hook lifts it onto its pile          | 450 to ~4300   |
 * | the beam draws in, then steps down a row per 200 ms; 3, 6, 1 light  | ~4500 to ~5300 |
 * | 3 trips: the hook lifts each lit pile onto a car, far car first     | ~5400 to ~9200 |
 * | the engine puffs, the train jolts a cell and back                   | after the last |
 * | the shutter drops, the shed steps back into the dark; hook parks    | 9400 to 10 000 |
 *
 * Hover, `HOVER` ms; it starts and ends on the lit shed, so coming onto the panel never blacks it out:
 *
 * | motion                                                              | ms             |
 * | the six full piles stand in the light                               | 0 to 300       |
 * | the beam draws in on the floor and steps up a row; 2, 9, 8 light    | 300 to 1300    |
 * | 3 trips of the long walk: each single crate to a car                | 1100 to ~5600  |
 * | hold: the singles warm on the cars, the tall piles dim              | 800            |
 * | the engine puffs, the train jolts                                   | 300            |
 * | the shutter drops; it rattles up again on the piles as they were    | 600, 600       |
 */
import { Canvas } from "#lib/scene.js";
import type { Tone } from "#lib/replay/surface/ascii.js";

export const core = { cols: 48, rows: 14 };
export const PERIOD = 10_000;

/** The pile codes, left to right in order of first arrival, and which pile each crate goes to. */
const CODES = [6, 3, 1, 2, 9, 8];
const ARRIVALS = [0, 1, 0, 2, 0, 1, 3, 1, 4, 2, 5, 1];
/** Crates already piled when the idle loop opens; it counts the rest. */
const FIRST = 8;
/** Crates of pile `i` among the first `k` to arrive. */
const before = (k: number, i: number) =>
  ARRIVALS.slice(0, k).filter((p) => p === i).length;
const FULL = CODES.map((_, i) => before(ARRIVALS.length, i));
/** Part 1 loads the tallest piles, heaviest first; part 2 the singles, left to right. Car 0 is farthest. */
const TALLEST = [1, 0, 2];
const SINGLES = [3, 4, 5];

// Rows, from the top of the core.
const RAIL = 0;
const FLOOR = 11;
const TRACK = 13;
// Columns.
const pileX = (i: number) => 20 + 4 * i;
const carX = (k: number) => 5 + 5 * k;
/** The end wall, with the doorway in it on rows 7 to 10. */
const WALL = 47;
/** The hook's column over a crate waiting inside the door (the crate on columns 44 to 46). */
const PICK = 45;
/** Where a crate rolls in from (outside, off a phone's grid) and the cells it rolls. */
const ROLL_FROM = 50;
const ROLL = ROLL_FROM - (PICK - 1);
/** The hook at rest: high over the door, clear of the wall and every pile. */
const PARK: Pt = [PICK, 2];
/** The beam's columns, across the shed floor. */
const BEAM_FROM = 19;
const BEAM_TO = 43;

type Pt = readonly [number, number];

const easeOut = (x: number) => 1 - (1 - x) ** 3;
const easeIn = (x: number) => x * x * x;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const span = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));

/**
 * The share of a move done `u` ms into it, when it lasts `ms` and speeds up and slows down over `ramp`
 * ms at each end, at an even top speed between: slow in, slow out, and no faster than its top speed.
 */
function travel(u: number, ms: number, ramp: number) {
  if (u <= 0) return 0;
  if (u >= ms) return 1;
  const a = Math.min(ramp, ms / 2);
  const top = 1 / (ms - a);
  if (u < a) return (top / a) * u * u * 0.5;
  if (u > ms - a) return 1 - (top / a) * (ms - u) ** 2 * 0.5;
  return top * (a / 2 + (u - a));
}

/** How fast the hook goes: cells per ms across and rows per ms up or down, and its ramp. */
interface Speed {
  vx: number;
  vy: number;
  ramp: number;
}
const EMPTY: Speed = { vx: 0.1, vy: 0.05, ramp: 60 };
const CRATE: Speed = { vx: 0.08, vy: 0.04, ramp: 90 };
/** A whole pile: heavier the more crates, so it starts slower. */
const pileSpeed = (n: number): Speed =>
  n === 1 ? CRATE : { vx: 0.07, vy: 0.04, ramp: 100 + 25 * n };
/** The hook waits this long to catch or let go of a crate; longer as it takes a pile's weight. */
const GRAB = 60;
const heavyGrab = (n: number) => (n === 1 ? GRAB : 50 + 20 * n);
/** A pile swings a cell past the trolley for this long when it stops. */
const SWAY = 80;

interface Load {
  pile: number;
  n: number;
  tone: Tone;
}
/** One stretch of the hook's path: a move along one axis, or a wait in place. */
interface Seg {
  t0: number;
  t1: number;
  from: Pt;
  to: Pt;
  ramp: number;
  load: Load | null;
  /** The load hangs this many cells to the side (a swing after the trolley stops). */
  sway: number;
}

/** The hook's path, built a move at a time, with the time each move ends. */
class Hook {
  readonly segs: Seg[] = [];
  load: Load | null = null;
  constructor(
    public t: number,
    public at: Pt,
  ) {}
  move(to: Pt, speed: Speed) {
    const dx = Math.abs(to[0] - this.at[0]);
    const dy = Math.abs(to[1] - this.at[1]);
    if (dx === 0 && dy === 0) return;
    const ms = Math.max(dx / speed.vx, dy / speed.vy) + speed.ramp;
    this.push(ms, to, speed.ramp, 0);
  }
  wait(ms: number, sway = 0) {
    this.push(ms, this.at, 0, sway);
  }
  private push(ms: number, to: Pt, ramp: number, sway: number) {
    this.segs.push({
      t0: this.t,
      t1: this.t + ms,
      from: this.at,
      to,
      ramp,
      load: this.load,
      sway,
    });
    this.t += ms;
    this.at = to;
  }
  /** Where the hook is at `t`, what it carries and how far the load swings. */
  static at(segs: readonly Seg[], t: number, rest: Pt) {
    for (const s of segs) {
      if (t < s.t1) {
        const k = travel(t - s.t0, s.t1 - s.t0, s.ramp);
        const at: Pt = [
          s.from[0] + (s.to[0] - s.from[0]) * k,
          s.from[1] + (s.to[1] - s.from[1]) * k,
        ];
        return t < s.t0
          ? { at: s.from, load: null, sway: 0 }
          : { at, load: s.load, sway: s.sway };
      }
    }
    return { at: rest, load: null, sway: 0 };
  }
}

/** The tallest pile with a crate under columns `a` to `b` (either order), widened by a cell each side. */
function tallest(piles: readonly number[], a: number, b: number) {
  const lo = Math.min(a, b) - 1;
  const hi = Math.max(a, b) + 1;
  let h = 0;
  piles.forEach((n, i) => {
    if (pileX(i) <= hi && pileX(i) + 2 >= lo) h = Math.max(h, n);
  });
  return h;
}

/**
 * Takes the top `n` crates of a stand `top` crates tall at column `x` to column `to`, setting them on a
 * stand `under` crates tall there, clear of `piles` (which no longer hold the load) on the way. The
 * hook first rises clear of the piles it passes to get there. Returns when it caught the load and
 * when it set it down.
 */
function carry(
  hook: Hook,
  piles: readonly number[],
  x: number,
  top: number,
  n: number,
  to: number,
  load: Load,
  under = 0,
) {
  // Empty, to the stand: clear of every pile on the way (the hook one row above a pile's top).
  const pass = Math.min(hook.at[1], 9 - tallest(piles, hook.at[0], x));
  hook.move([hook.at[0], pass], EMPTY);
  hook.move([x, pass], EMPTY);
  hook.move([x, 10 - top], EMPTY);
  hook.wait(heavyGrab(n));
  hook.load = load;
  const grabbed = hook.t;
  // Loaded, to the target: the load's bottom a row clear of every pile between.
  const speed = pileSpeed(n);
  const high = Math.min(10 - top, 9 - tallest(piles, x, to) - n);
  hook.move([x, high], speed);
  hook.move([to, high], speed);
  if (n > 1 && to !== x) hook.wait(SWAY, Math.sign(to - x));
  hook.move([to, 10 - n - under], speed);
  hook.load = null;
  const set = hook.t;
  hook.wait(GRAB);
  return { grabbed, set };
}

interface Trip {
  pile: number;
  /** When the crate starts rolling in, stops in the doorway, is caught, and lands. */
  roll: number;
  rolled: number;
  grabbed: number;
  set: number;
}
interface Loading {
  pile: number;
  car: number;
  grabbed: number;
  set: number;
}

const OPEN = 600;
/** The first crate starts rolling as the shutter clears the doorway. */
const COUNT = 450;
const SHUT = 600;
const ROLL_MS = 420;
const BEAM_STEP = 200;
const PUFF = 500;

/** The idle loop's schedule: every move of the hook and when each crate lands. */
const IDLE = (() => {
  const piles = CODES.map((_, i) => before(FIRST, i));
  const hook = new Hook(COUNT, PARK);
  const trips: Trip[] = [];
  for (let k = FIRST; k < ARRIVALS.length; k++) {
    const pile = ARRIVALS[k];
    // To the door: clear of the piles, then down onto the crate. The crate rolls in to stop just
    // before the hook reaches it, once the last one has left the rollers.
    const pass = Math.min(hook.at[1], 9 - tallest(piles, hook.at[0], PICK));
    hook.move([hook.at[0], pass], EMPTY);
    hook.move([PICK, pass], EMPTY);
    const drop = (9 - hook.at[1]) / EMPTY.vy + EMPTY.ramp;
    const free = trips.length ? trips[trips.length - 1].grabbed + 100 : COUNT;
    const rolled = Math.max(free + ROLL_MS, hook.t + drop - 40);
    const roll = rolled - ROLL_MS;
    if (hook.t < rolled - drop + 40) hook.wait(rolled - drop + 40 - hook.t);
    const { grabbed, set } = carry(
      hook,
      piles,
      PICK,
      1,
      1,
      pileX(pile) + 1,
      { pile, n: 1, tone: "mid" },
      piles[pile],
    );
    trips.push({ pile, roll, rolled, grabbed, set });
    piles[pile]++;
  }
  // Out of the beam's way; back down once it has stopped on its last row, under the hook's way.
  hook.move([hook.at[0], 4], EMPTY);
  const beam = hook.t + 80;
  const loadFrom = beam + BEAM_STEP * 4.5;
  if (hook.t < loadFrom) hook.wait(loadFrom - hook.t);
  const loads: Loading[] = [];
  TALLEST.forEach((pile, car) => {
    const n = piles[pile];
    piles[pile] = 0;
    const r = carry(hook, piles, pileX(pile) + 1, n, n, carX(car) + 2, {
      pile,
      n,
      tone: "warm",
    });
    loads.push({ pile, car, ...r });
  });
  const ready = hook.t;
  // Home to the door, quietly, as the engine puffs and the shutter drops.
  hook.wait(100);
  hook.move([hook.at[0], PARK[1]], EMPTY);
  hook.move(PARK, EMPTY);
  return { trips, beam, loads, ready, segs: hook.segs, end: hook.t };
})();

/** At rest: the beam stopped on row 8, the tallest three piles lit, the singles dim below it. */
export const STILL = IDLE.beam + BEAM_STEP * 4.4;

/** The hover loop's schedule: the long walk. */
const HOVER_BEAM = 300;
const WALK = HOVER_BEAM + 800;
const WALKS = (() => {
  const piles = [...FULL];
  const hook = new Hook(WALK, PARK);
  const loads: Loading[] = [];
  SINGLES.forEach((pile, car) => {
    piles[pile] = 0;
    const r = carry(hook, piles, pileX(pile) + 1, 1, 1, carX(car) + 2, {
      pile,
      n: 1,
      tone: "warm",
    });
    loads.push({ pile, car, ...r });
  });
  const hold = hook.t;
  hook.move([hook.at[0], PARK[1]], EMPTY);
  hook.move(PARK, EMPTY);
  return { loads, hold, segs: hook.segs };
})();
const HOLD = 800;
const H_READY = WALKS.hold + HOLD;
const H_SHUT = H_READY + 300;
const H_OPEN = H_SHUT + SHUT;
export const HOVER = H_OPEN + OPEN;
/** Under reduced motion, hovered: the three singles on the cars, the tall piles dimmed. */
export const HOVER_STILL = WALKS.hold + 500;

/** The tone ramp light climbs and falls along, darkest first. */
const RAMP: readonly Tone[] = ["line", "dim", "mid", "warm", "hot"];
const rank = (tone: Tone) =>
  tone === "ice" || tone === "cool"
    ? 3
    : tone === "text"
      ? 2
      : Math.max(0, RAMP.indexOf(tone));

/**
 * A tone as the shed's light lets it show: in the dark everything steps down the ramp to `line`, and
 * the crates (`content`) go from `line` to nothing. Light 0 is the door shut, 1 wide open.
 */
function shade(tone: Tone, light: number, content = false): Tone | null {
  if (content && light < 0.1) return null;
  const cap = Math.min(4, Math.floor(light * 5));
  return rank(tone) <= cap ? tone : RAMP[cap];
}

/** A tone stepping along the ramp from one to another over `ms`, a step at a time, never a jump. */
function stepTone(from: Tone, to: Tone, u: number, ms: number): Tone {
  if (u >= ms) return to;
  if (u <= 0) return from;
  const a = rank(from);
  const b = rank(to);
  const i = Math.round(a + (b - a) * (u / ms));
  return i === b ? to : i === a ? from : RAMP[i];
}

/** A glow flaring from `base` up the ramp to hot and settling back to `rest`, a step at a time. */
function flare(u: number, base: Tone, rest: Tone): Tone {
  if (u < 0) return base;
  if (u < 120) return stepTone(base, "hot", u, 120);
  return stepTone("hot", rest, u - 160, 200);
}

/** The shutter: how far up it is (0 shut, 1 open) over the opening and the dropping. */
function shutter(t: number, opensAt: number, shutsAt: number) {
  if (t >= shutsAt) {
    // It drops under its own weight, bounces a slat at the bottom, and lands.
    const u = t - shutsAt;
    if (u < SHUT - 140) return 1 - easeIn(u / (SHUT - 140));
    return u < SHUT - 60 ? 0.25 : 0;
  }
  const u = t - opensAt;
  if (u < 0) return 0;
  // A tug a slat up and back, then it rattles up, slowing at the top.
  if (u < 40) return 0;
  if (u < 130) return 0.25;
  if (u < 190) return 0;
  return easeOut(span(u, 190, OPEN));
}

interface State {
  light: number;
  /** Crates standing on each pile, and the tone of each crate (bottom first). */
  piles: number[];
  pileTone: (i: number, k: number) => Tone;
  cars: (Load | null)[];
  /** When the load on each car was set down, for the dip. */
  carSet: number[];
  hook: Pt;
  load: Load | null;
  sway: number;
  /** A crate rolling in or waiting inside the door, and how far the rollers have turned. */
  arrival: { x: number; pile: number } | null;
  rolled: number;
  beam: { row: number; to: number; tone: Tone } | null;
  /** Time into the engine's puff, or null. */
  puff: number | null;
  jolt: number;
  /** The shared clock this state is at, for the dips and flashes. */
  t: number;
}

/** The leading pile after the first `k` crates: the tallest; a tie keeps the one that led. */
function leader(k: number) {
  let lead = -1;
  for (let n = 1; n <= k; n++) {
    const p = ARRIVALS[n - 1];
    if (lead < 0 || before(n, p) > before(n, lead)) lead = p;
  }
  return lead;
}

function idle(t: number): State {
  const open = shutter(t, 0, PERIOD - SHUT);
  const { trips, loads, beam: beamAt } = IDLE;
  // Counting: the crates that have landed, and the one rolling in.
  const landed = trips.filter((tr) => tr.set <= t).length;
  const piles = CODES.map((_, i) => before(FIRST + landed, i));
  let arrival: State["arrival"] = null;
  let rolled = 0;
  for (const tr of trips) {
    const done = ROLL * travel(t - tr.roll, ROLL_MS, 150);
    rolled += done;
    if (t >= tr.roll && t < tr.grabbed)
      arrival = { x: ROLL_FROM - done, pile: tr.pile };
  }
  const { at: hook, load, sway } = Hook.at(IDLE.segs, t, PARK);

  // The beam: draws in along row 5, then steps down a row at a time; each pile it reaches lights.
  let beam: State["beam"] = null;
  const lit = [1, 2, 3].map((r) => beamAt + BEAM_STEP * r);
  if (t >= beamAt && t < beamAt + BEAM_STEP * 5.5) {
    const row = 5 + Math.min(3, Math.floor((t - beamAt) / BEAM_STEP));
    const to =
      BEAM_FROM + Math.ceil((BEAM_TO - BEAM_FROM + 1) * span(t, beamAt, beamAt + BEAM_STEP));
    const flash = lit[2];
    const tone: Tone =
      t < flash
        ? "ice"
        : t < flash + 160
          ? "hot"
          : stepTone("ice", "line", t - flash - 360, 300);
    beam = { row, to, tone };
  }

  // Loading: each lit pile leaves its place as it is lifted and stands on its car once set down.
  const cars: (Load | null)[] = [null, null, null];
  const carSet = [-Infinity, -Infinity, -Infinity];
  for (const l of loads) {
    if (t >= l.grabbed) piles[l.pile] = 0;
    if (t >= l.set) {
      cars[l.car] = { pile: l.pile, n: FULL[l.pile], tone: "warm" };
      carSet[l.car] = l.set;
    }
  }

  // Tones: the leader glows warm through the counting; a crate flashes as it lands; then the beam.
  const lastTrip = landed > 0 ? trips[landed - 1] : null;
  const lead = leader(FIRST + landed);
  const prevLead = leader(FIRST + Math.max(0, landed - 1));
  const sinceLanding = lastTrip ? t - lastTrip.set : Infinity;
  const pileTone = (i: number, k: number): Tone => {
    const at = TALLEST.indexOf(i);
    if (t >= beamAt && at >= 0) {
      const u = t - lit[at];
      // Pile 3 already glows as the leader when the beam reaches it; 6 hands its glow back first.
      const before =
        i === lead ? "warm" : stepTone("warm", "mid", t - beamAt, 200);
      return u < 0 ? (i === lead ? "warm" : before) : flare(u, before, "warm");
    }
    let tone: Tone = "mid";
    if (i === lead)
      tone =
        lead === prevLead ? "warm" : stepTone("mid", "warm", sinceLanding, 300);
    else if (i === prevLead)
      tone = stepTone("warm", "mid", sinceLanding, 300);
    // The crate just set down flashes as it lands, a tally ticking; the one under it glows a step.
    if (lastTrip && i === lastTrip.pile) {
      if (k === piles[i] - 1) return flare(sinceLanding, tone, tone);
      if (k === piles[i] - 2 && sinceLanding < 280)
        return rank(tone) < 3 ? "warm" : tone;
    }
    return tone;
  };

  const puff = t >= IDLE.ready && t < IDLE.ready + PUFF ? t - IDLE.ready : null;
  const jolt = t >= IDLE.ready + 100 && t < IDLE.ready + 220 ? 1 : 0;
  return {
    light: open,
    piles,
    pileTone,
    cars,
    carSet,
    hook,
    load,
    sway,
    arrival,
    rolled,
    beam,
    puff,
    jolt,
    t,
  };
}

function hovered(h: number): State {
  // The loop starts lit; the shutter drops near its end and rattles up again on the reset shed.
  const open =
    h < H_SHUT ? 1 : h < H_OPEN ? shutter(h, 0, H_SHUT) : shutter(h, H_OPEN, Infinity);
  const reset = h >= H_OPEN;
  const piles = [...FULL];
  let beam: State["beam"] = null;
  const lit = [650, 760, 870];
  if (h >= HOVER_BEAM && h < HOVER_BEAM + 1100) {
    const row = h < HOVER_BEAM + 300 ? 10 : 9;
    const to =
      BEAM_FROM + Math.ceil((BEAM_TO - BEAM_FROM + 1) * span(h, HOVER_BEAM, HOVER_BEAM + 200));
    const tone: Tone =
      h < lit[2]
        ? "ice"
        : h < lit[2] + 160
          ? "hot"
          : stepTone("ice", "line", h - lit[2] - 360, 300);
    beam = { row, to, tone };
  }
  const cars: (Load | null)[] = [null, null, null];
  const carSet = [-Infinity, -Infinity, -Infinity];
  let hook: Pt = PARK;
  let load: Load | null = null;
  let sway = 0;
  if (!reset) {
    ({ at: hook, load, sway } = Hook.at(WALKS.segs, h, PARK));
    for (const l of WALKS.loads) {
      if (h >= l.grabbed) piles[l.pile] = 0;
      if (h >= l.set) {
        cars[l.car] = { pile: l.pile, n: 1, tone: "warm" };
        carSet[l.car] = l.set;
      }
    }
  }
  const pileTone = (i: number): Tone => {
    const at = SINGLES.indexOf(i);
    if (reset) return "mid";
    if (at >= 0) return flare(h - lit[at], "mid", "warm");
    return h >= WALKS.hold ? stepTone("mid", "line", h - WALKS.hold, 300) : "mid";
  };
  const puff = h >= H_READY && h < H_READY + 400 ? h - H_READY : null;
  const jolt = h >= H_READY + 100 && h < H_READY + 220 ? 1 : 0;
  return {
    light: open,
    piles,
    pileTone,
    cars,
    carSet,
    hook,
    load,
    sway,
    arrival: null,
    rolled: 0,
    beam,
    puff,
    jolt,
    t: h,
  };
}

const ENGINE_ART = [" n _ ", "/=|o|", "(___)", " O O "];
const CAR_ART = ["[===]", " o o "];
const CAR_DIP = ["[___]", " o o "];

export function frame(
  t: number,
  grid: { cols: number; rows: number },
  hover: number | null,
) {
  const canvas = new Canvas(grid.cols, grid.rows);
  const ox = Math.floor((grid.cols - core.cols) / 2);
  const oy = Math.floor((grid.rows - core.rows) / 2);
  const s = hover === null ? idle(t) : hovered(hover);
  const set = (x: number, y: number, ch: string, tone: Tone | null) => {
    if (tone) canvas.set(ox + x, oy + y, ch, tone);
  };
  const fixture = (tone: Tone) => shade(tone, s.light);
  const content = (tone: Tone) => shade(tone, s.light, true);

  // Snow on the wind outside: a pattern sliding a cell left every 125 ms and a row down every 250.
  // It repeats every 80 cells across and 40 down, so it wraps with the loop and never jumps.
  const gust = Math.floor(t / 125) % 80;
  const snow = (x: number, y: number, every = 61) => {
    const flake =
      (Math.imul((((x + gust) % 80) + 80) % 80, 73856093) ^
        Math.imul((((y - Math.floor(gust / 2)) % 40) + 40) % 40, 19349663)) >>>
      0;
    // Sparse and mostly dim out in the open, so the storm stays behind the shed's action;
    // thicker in the doorway, where the light shows it.
    if (flake % every === 0) set(x, y, "*", "ice");
    else if (flake % every < 3) set(x, y, ".", every < 20 ? "cool" : "dim");
  };

  // The roller bed: from outside, over the threshold, to where the hook takes a crate. Its rollers
  // turn as a crate rolls (a mark on them moves with the crate) and stand still otherwise.
  const ROLLERS_TO = WALL + 7;
  const roller = (x: number) =>
    set(
      x,
      FLOOR,
      (((x + Math.round(s.rolled)) % 3) + 3) % 3 === 0 ? "o" : "-",
      x > WALL ? "dim" : fixture("dim"),
    );

  // The shed goes on to the left: roof trusses, the rail and the track, and dim stacks of other
  // containers. To the right, past the wall, the storm: snow over drifted ground.
  for (let y = 0; y < grid.rows; y++) {
    const cy = y - oy;
    for (let x = 0; x < grid.cols; x++) {
      const cx = x - ox;
      if (cx >= 0 && cx < core.cols && cy >= 0 && cy < core.rows) continue;
      if (cx >= core.cols) {
        if (cy < FLOOR) snow(cx, cy);
        else if (cy === FLOOR) {
          if (cx <= ROLLERS_TO) roller(cx);
          else set(cx, cy, "_", "dim");
        } else if ((cx * 7 + cy * 13) % 11 === 0) set(cx, cy, ".", "line");
        continue;
      }
      if (cy < RAIL) {
        const d = (((cx + cy) % 8) + 8) % 8;
        const e = (((cx - cy) % 8) + 8) % 8;
        if (cy === -1) canvas.set(x, y, "_", "line");
        else if (d === 0) canvas.set(x, y, "/", "line");
        else if (e === 0) canvas.set(x, y, "\\", "line");
      } else if (cy === RAIL) canvas.set(x, y, "=", "line");
      else if (cy === TRACK) canvas.set(x, y, "=", "line");
      else if (cy > TRACK) {
        if ((cx * 7 + cy * 13) % 11 === 0) canvas.set(x, y, ".", "line");
      } else if (cy >= 6 && cy <= FLOOR) {
        // Stacks: a column of crates every 4 cells, of a height that repeats.
        const k = -cx - 2;
        if (k < 0) continue;
        const off = k % 4;
        const height = [2, 4, 1, 3, 5, 1, 4, 2][Math.floor(k / 4) % 8];
        if (off === 3 || FLOOR - cy > height) continue;
        canvas.set(x, y, cy === FLOOR ? "_" : "]#["[off], "line");
      }
    }
  }

  // The end wall, from the roof to the top of the doorway, and the shutter in the doorway: its slats
  // roll up into the box at the top as it opens. Through the open part, the snow.
  const open = clamp01(s.light);
  const slats = Math.round(4 * (1 - open));
  for (let y = RAIL + 1; y < 6; y++) set(WALL, y, "|", fixture("dim"));
  set(WALL, 6, "#", fixture("mid"));
  for (let y = 7; y <= 10; y++) {
    if (y - 7 < slats) set(WALL, y, "=", fixture("dim"));
    else snow(WALL, y, 5);
  }
  for (let x = PICK - 1; x <= ROLLERS_TO; x++) roller(x);

  // The light from the door: a wedge across the floor that widens as the door opens, and dust
  // drifting in it.
  const reach = Math.round(open * 24);
  for (let x = BEAM_FROM + 1; x < PICK - 1; x++) {
    const d = PICK - 1 - x;
    set(x, FLOOR, "=", d <= reach ? fixture(d <= reach / 2 ? "mid" : "dim") : "line");
  }
  // Each mote drifts in from the door a cell per 260 ms along its row, faint as it comes into the
  // light and as it leaves it, so it never pops; the next drift is on another row.
  if (open > 0.6)
    for (let m = 0; m < 6; m++) {
      const room = 8 + 3 * m;
      const step = Math.floor(t / 260) + m * 5;
      const drift = Math.floor(step / room);
      const at = step % room;
      const y = 7 + ((m + drift) % 4);
      const faint = open < 0.9 || at < 2 || at >= room - 2;
      set(PICK - 2 - at, y, m % 2 ? "." : "'", faint ? "line" : "dim");
    }

  // The rail, along the roof.
  for (let x = 0; x <= WALL; x++) set(x, RAIL, "=", fixture("dim"));
  // The track under the train, running on to the left.
  for (let x = 0; x <= BEAM_FROM; x++) set(x, TRACK, "=", fixture("mid"));

  // The beam: a level line drawn behind the piles; `_` lies on the tops of the piles it touches.
  if (s.beam)
    for (let x = BEAM_FROM; x < Math.min(s.beam.to, BEAM_TO + 1); x++)
      set(x, s.beam.row, "_", s.beam.tone);

  // The piles, each a column of stencilled crates.
  const crate = (x: number, y: number, pile: number, tone: Tone | null) => {
    if (!tone) return;
    set(x, y, "[", tone);
    set(x + 1, y, String(CODES[pile]), tone);
    set(x + 2, y, "]", tone);
  };
  s.piles.forEach((n, i) => {
    for (let k = 0; k < n; k++)
      crate(pileX(i), 10 - k, i, content(s.pileTone(i, k)));
  });

  // The train: engine and three flat cars, with whatever stands on them. A car dips as a pile lands.
  const j = s.jolt;
  canvas.sprite(
    ox + 0 + j,
    oy + 9,
    ENGINE_ART,
    (ch) => fixture(ch === "o" ? "warm" : "mid") ?? "line",
  );
  for (let c = 0; c < 3; c++) {
    const cargo = s.cars[c];
    const dip = cargo && cargo.n > 1 && s.t - s.carSet[c] < 120;
    canvas.sprite(
      ox + carX(c) + j,
      oy + FLOOR,
      dip ? CAR_DIP : CAR_ART,
      fixture("dim") ?? "line",
    );
    if (cargo)
      for (let k = 0; k < cargo.n; k++)
        crate(carX(c) + 1 + j, 10 - k, cargo.pile, content(cargo.tone));
  }
  // Steam: two puffs climb from the chimney on an arc, swelling as they cool.
  if (s.puff !== null)
    for (let p = 0; p < 2; p++) {
      const u = (s.puff - p * 150) / 350;
      if (u < 0 || u > 1) continue;
      const y = 8 - Math.floor(u * 3);
      const x = 1 + Math.round(u * u * 3);
      set(
        x,
        y,
        u < 0.3 ? "o" : u < 0.7 ? "O" : ".",
        u < 0.7 ? fixture("text") : fixture("dim"),
      );
    }

  // A crate rolling in through the doorway.
  if (s.arrival) crate(Math.round(s.arrival.x), 10, s.arrival.pile, content("mid"));

  // The hook: a trolley on the rail, its cable, the hook, and what hangs from it.
  const hx = Math.round(s.hook[0]);
  const hy = Math.round(s.hook[1]);
  set(hx, RAIL, "T", fixture("mid"));
  for (let y = RAIL + 1; y < hy; y++) set(hx, y, "|", fixture("dim"));
  set(hx, hy, "J", fixture("warm"));
  if (s.load)
    for (let k = 0; k < s.load.n; k++)
      crate(hx - 1 + s.sway, hy + s.load.n - k, s.load.pile, content(s.load.tone));

  return canvas.frame();
}
