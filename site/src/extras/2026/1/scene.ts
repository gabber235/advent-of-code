/**
 * 2026, day 1, Dusty Shed: the comic panel. The forgotten shed, seen from the side: the old train on
 * the left, a gantry hook on a rail under the roof, the shed floor in the middle and the rusty door on
 * the right. The hook takes the crates one at a time as they slide in by the door and stacks each on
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
 * fourth is 2 tall). The leader glows: 6 from the first crate, through the tie on crate 8, until 3
 * takes the lead on crate 12.
 *
 * Core: 48 by 14 cells. Row 0 is the rail, rows 1 to 5 the hook's room (a lifted pile hangs in rows 2
 * to 5, clear of every pile), rows 7 to 10 the piles, row 11 the floor and the car decks, row 12 the
 * wheels, row 13 the track. Around it the shed goes on: roof trusses, more track and rail, dim stacks
 * of other containers.
 *
 * Idle, 10 000 ms:
 *
 * | motion                                                          | ms             |
 * | the door swings in, light widens, the shed comes out of the dark | 0 to 700       |
 * | 12 trips: a crate slides in, the hook lifts it to its pile      | 700 to 5500    |
 * | the beam draws in and steps down a row per 200 ms; 3, 6, 1 light | 5500 to 6500   |
 * | 3 trips: the hook lifts each lit pile onto a car, far car first | 6500 to 8600   |
 * | the engine puffs, the train jolts a cell and back               | 8600 to 9100   |
 * | the door shuts, the shed steps back into the dark               | 9100 to 10 000 |
 *
 * Hover, 6600 ms:
 *
 * | motion                                                          | ms           |
 * | the door swings in on the six full piles                        | 0 to 500     |
 * | the beam draws in on the floor and steps up; 2, 9, 8 light      | 500 to 1400  |
 * | 3 trips of the long walk: each single crate to a car            | 1400 to 4100 |
 * | hold: the singles on the cars, the tall piles dim               | 4100 to 5300 |
 * | the engine puffs, the train jolts                               | 5300 to 5700 |
 * | the door shuts                                                  | 5700 to 6600 |
 */
import { Canvas } from "#lib/scene.js";
import type { Tone } from "#lib/replay/surface/ascii.js";

export const core = { cols: 48, rows: 14 };
export const PERIOD = 10_000;
/** At rest: the beam stopped on row 9, the tallest three piles lit, the singles dim below it. */
export const STILL = 6400;
export const HOVER = 6600;
/** Under reduced motion, hovered: the three singles on the cars, the tall piles dimmed. */
export const HOVER_STILL = 4600;

/** The pile codes, left to right in order of first arrival, and which pile each crate goes to. */
const CODES = [6, 3, 1, 2, 9, 8];
const ARRIVALS = [0, 1, 0, 2, 0, 1, 3, 1, 4, 2, 5, 1];
const FULL = CODES.map((_, i) => ARRIVALS.filter((p) => p === i).length);
/** Part 1 loads the tallest piles, heaviest first; part 2 the singles, left to right. Car 0 is farthest. */
const TALLEST = [1, 0, 2];
const SINGLES = [3, 4, 5];

// Rows, from the top of the core.
const RAIL = 0;
const CARRY = 4;
const FLOOR = 11;
const WHEELS = 12;
const TRACK = 13;
const BEAM_TOP = 6;
// Columns.
const pileX = (i: number) => 21 + 4 * i;
const carX = (k: number) => 5 + 5 * k;
const DOOR = 44;
/** Where a crate stops in the doorway, and where it slides in from. */
const IN_X = 45;
const FROM_X = 51;
const ENGINE = 0;
/** The hook's centre column and row at rest, over the near car. */
const PARK: Pt = [carX(2) + 2, 2];

type Pt = readonly [number, number];
type Leg = readonly [Pt, number];

const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
const easeOut = (x: number) => 1 - (1 - x) ** 3;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const span = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));

/** Where a carrier is `u` ms along legs from `start`, each leg eased in and out; and which leg. */
function along(
  start: Pt,
  legs: readonly Leg[],
  u: number,
): { at: Pt; leg: number } {
  let from = start;
  for (let i = 0; i < legs.length; i++) {
    const [to, ms] = legs[i];
    if (u < ms) {
      const k = ease(clamp01(u / ms));
      return {
        at: [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k],
        leg: i,
      };
    }
    u -= ms;
    from = to;
  }
  return { at: from, leg: legs.length };
}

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
  const cap =
    light >= 0.8
      ? 4
      : light >= 0.6
        ? 3
        : light >= 0.4
          ? 2
          : light >= 0.2
            ? 1
            : 0;
  return rank(tone) <= cap ? tone : RAMP[cap];
}

/** A tone stepping along the ramp from one to another over `ms`, a step at a time, never a jump. */
function stepTone(from: Tone, to: Tone, u: number, ms: number): Tone {
  const a = rank(from);
  const b = rank(to);
  if (u >= ms) return to;
  if (u <= 0) return from;
  const i = Math.round(a + (b - a) * (u / ms));
  return i === b ? to : i === a ? from : RAMP[i];
}

/** A light flaring as the beam touches it: up the ramp to hot, then settling warm. */
function flare(u: number): Tone {
  if (u < 0) return "mid";
  if (u < 60) return "warm";
  if (u < 200) return "hot";
  return "warm";
}

interface Load {
  pile: number;
  n: number;
  tone: Tone;
}
interface State {
  light: number;
  /** Crates standing on each pile, and a tone for each crate (bottom first). */
  piles: number[];
  pileTone: (i: number, k: number) => Tone;
  /** What stands on each car. */
  cars: (Load | null)[];
  hook: Pt;
  load: Load | null;
  /** A crate sliding in or waiting in the doorway. */
  arrival: { x: number; pile: number; tone: Tone } | null;
  beam: { row: number; to: number; tone: Tone } | null;
  /** Time into the engine's puff, or null. */
  puff: number | null;
  jolt: number;
}

/** Crates of pile `i` that had landed before trip `k`. */
const before = (k: number, i: number) =>
  ARRIVALS.slice(0, k).filter((p) => p === i).length;
/** The leading pile after `k` crates landed: the tallest, a tie keeps the one that led. */
function leader(k: number) {
  let lead = -1;
  for (let n = 1; n <= k; n++) {
    const p = ARRIVALS[n - 1];
    if (lead < 0 || before(n, p) > before(n, lead)) lead = p;
  }
  return lead;
}

const COUNT_FROM = 700;
const TRIP = 400;
/** A counting trip's legs: rise to the carry row, run to the door, drop, lift, carry, set down. */
function countTrip(k: number) {
  const pile = ARRIVALS[k];
  const prev: Pt =
    k === 0
      ? PARK
      : [pileX(ARRIVALS[k - 1]) + 1, 9 - before(k - 1, ARRIVALS[k - 1])];
  const x = pileX(pile) + 1;
  const legs: Leg[] = [
    [[prev[0], CARRY], 40],
    [[IN_X + 1, CARRY], 60],
    [[IN_X + 1, 9], 60],
    [[IN_X + 1, CARRY], 60],
    [[x, CARRY], 110],
    [[x, 9 - before(k, pile)], 70],
  ];
  return { prev, legs, pile };
}

/**
 * A loading trip: rise to the row that carries this pile clear of everything (its bottom on row 5),
 * run to it, drop onto its top, lift it whole, carry it to the car, set it down.
 */
function loadTrip(
  prev: Pt,
  pile: number,
  n: number,
  car: number,
  ms: readonly number[],
) {
  const high = 5 - n;
  const x = pileX(pile) + 1;
  const cx = carX(car) + 2;
  const legs: Leg[] = [
    [[prev[0], Math.min(prev[1], high)], ms[0]],
    [[x, high], ms[1]],
    [[x, 10 - n], ms[2]],
    [[x, high], ms[3]],
    [[cx, high], ms[4]],
    [[cx, 10 - n], ms[5]],
  ];
  return legs;
}
const LOAD_MS = [60, 90, 100, 120, 190, 120];
const WALK_MS = [60, 250, 100, 100, 290, 90];
const LOAD_TRIP = 700;
const WALK_TRIP = 900;

/** Runs trips end to end from `from`; returns the hook, what it carries, and which piles went aboard. */
function trips(
  time: number,
  from: number,
  start: Pt,
  order: readonly number[],
  ms: readonly number[],
  trip: number,
  tone: (i: number) => Tone,
) {
  let at = start;
  const aboard: (Load | null)[] = [null, null, null];
  for (let j = 0; j < order.length; j++) {
    const pile = order[j];
    const n = FULL[pile];
    const legs = loadTrip(at, pile, n, j, ms);
    const u = time - from - j * trip;
    if (u < trip) {
      const { at: hook, leg } = along(at, legs, Math.max(0, u));
      const carried = leg >= 3 && leg < 6;
      return {
        hook,
        load: carried ? { pile, n, tone: tone(pile) } : null,
        aboard,
        lifted: leg >= 3 ? pile : -1,
        done: j,
      };
    }
    aboard[j] = { pile, n, tone: tone(pile) };
    at = legs[legs.length - 1][0];
  }
  return { hook: at, load: null, aboard, lifted: -1, done: order.length };
}

function idle(t: number): State {
  const light =
    t < 700
      ? easeOut(t / 700)
      : t >= 9100
        ? 1 - ease(span(t, 9100, 10_000))
        : 1;
  const piles = CODES.map(() => 0);
  let hook: Pt = PARK;
  let load: Load | null = null;
  let arrival: State["arrival"] = null;
  let cars: (Load | null)[] = [null, null, null];
  let beam: State["beam"] = null;

  // Counting: how many crates have landed, and the trip under way.
  const k = Math.min(12, Math.max(0, Math.floor((t - COUNT_FROM) / TRIP)));
  for (let p = 0; p < 6; p++) piles[p] = before(k, p);
  let landedAt = -Infinity;
  if (t >= COUNT_FROM && k < 12) {
    const u = t - COUNT_FROM - k * TRIP;
    const { prev, legs, pile } = countTrip(k);
    const { at, leg } = along(prev, legs, u);
    hook = at;
    const slide = clamp01(u / 100);
    if (leg < 3)
      arrival = {
        x: FROM_X - (FROM_X - IN_X) * easeOut(slide),
        pile,
        tone: slide < 0.35 ? "line" : slide < 0.7 ? "dim" : "mid",
      };
    else load = { pile, n: 1, tone: "mid" };
  } else if (t >= COUNT_FROM) {
    // After the last crate: the hook climbs out of the way of the beam.
    const last = countTrip(11);
    const end = last.legs[last.legs.length - 1][0];
    hook = [end[0], end[1] + (1 - end[1]) * ease(span(t, 5500, 5600))];
  }
  if (k > 0) landedAt = COUNT_FROM + k * TRIP;
  const lastPile = k > 0 ? ARRIVALS[k - 1] : -1;
  const lead = leader(k);
  const prevLead = leader(Math.max(0, k - 1));

  // The beam: draws in along row 6, then steps down a row per 200 ms; each pile it reaches lights.
  const lit = [5700, 5900, 6100];
  if (t >= 5500 && t < 6700) {
    const row = Math.min(
      9,
      BEAM_TOP + Math.max(0, Math.floor((t - 5700) / 200) + 1),
    );
    const to = 20 + Math.ceil(24 * span(t, 5500, 5700));
    const tone: Tone =
      t < 6100
        ? "ice"
        : t < 6300
          ? "hot"
          : t < 6500
            ? "ice"
            : stepTone("ice", "line", t - 6500, 200);
    beam = { row, to, tone };
  }

  // Loading: the hook lifts each lit pile onto a car, the farthest car first.
  let lifted = -1;
  if (t >= 5500) {
    const res = trips(
      t,
      6500,
      [pileX(ARRIVALS[11]) + 1, 1],
      TALLEST,
      LOAD_MS,
      LOAD_TRIP,
      () => "warm",
    );
    if (t >= 6500) {
      hook = res.hook;
      load = res.load;
      cars = res.aboard;
      lifted = res.lifted;
      for (const c of cars) if (c) piles[c.pile] = 0;
      if (lifted >= 0) piles[lifted] = 0;
    }
    if (t >= 8600) {
      const end = res.hook;
      hook = [end[0], end[1] + (PARK[1] - end[1]) * ease(span(t, 8600, 8800))];
    }
  }

  const pileTone = (i: number, n: number): Tone => {
    const lightAt = TALLEST.indexOf(i);
    if (t >= 5500 && lightAt >= 0) {
      const u = t - lit[lightAt];
      // The leader is already warm when the beam reaches it; the others step up as it does.
      if (u < 0)
        return i === 1 ? "warm" : stepTone("warm", "mid", t - 5500, 200);
      return flare(u);
    }
    if (t >= 5500) return "mid";
    let tone: Tone = "mid";
    if (i === lead)
      tone =
        lead === prevLead ? "warm" : stepTone("mid", "warm", t - landedAt, 200);
    else if (i === prevLead) tone = stepTone("warm", "mid", t - landedAt, 200);
    // The crate just set down flashes as it lands, a tally ticking.
    if (i === lastPile && n === piles[i] - 1 && t - landedAt < 120)
      tone = "hot";
    return tone;
  };
  // Before 5500 the leader keeps glowing until the beam's turn; 6 hands over to 3 on crate 12.
  const toneAt = (i: number, n: number): Tone => {
    if (t >= 5500 && t < 5700 && i === 0)
      return stepTone("warm", "mid", t - 5500, 200);
    return pileTone(i, n);
  };

  const puff = t >= 8600 && t < 9100 ? t - 8600 : null;
  const jolt = t >= 8700 && t < 8820 ? 1 : 0;
  return {
    light,
    piles,
    pileTone: toneAt,
    cars,
    hook,
    load,
    arrival,
    beam,
    puff,
    jolt,
  };
}

function hovered(h: number): State {
  const light =
    h < 500 ? easeOut(h / 500) : h >= 5700 ? 1 - ease(span(h, 5700, 6600)) : 1;
  const piles = [...FULL];
  let beam: State["beam"] = null;
  const lit = [700, 850, 1000];
  if (h >= 500 && h < 1600) {
    const row = h < 700 ? FLOOR : FLOOR - 1;
    const to = 20 + Math.ceil(24 * span(h, 500, 700));
    const tone: Tone =
      h < 1000
        ? "ice"
        : h < 1200
          ? "hot"
          : h < 1400
            ? "ice"
            : stepTone("ice", "line", h - 1400, 200);
    beam = { row, to, tone };
  }
  const res = trips(h, 1400, PARK, SINGLES, WALK_MS, WALK_TRIP, () => "warm");
  let hook: Pt = PARK;
  let load: Load | null = null;
  let cars: (Load | null)[] = [null, null, null];
  if (h >= 1400) {
    hook = res.hook;
    load = res.load;
    cars = res.aboard;
    for (const c of cars) if (c) piles[c.pile] = 0;
    if (res.lifted >= 0) piles[res.lifted] = 0;
  }
  if (h >= 4100) {
    const end = res.hook;
    hook = [end[0], end[1] + (PARK[1] - end[1]) * ease(span(h, 4100, 4300))];
  }
  const pileTone = (i: number): Tone => {
    const at = SINGLES.indexOf(i);
    if (at >= 0) return flare(h - lit[at]);
    return h >= 4100 ? stepTone("mid", "line", h - 4100, 300) : "mid";
  };
  const puff = h >= 5300 && h < 5700 ? h - 5300 : null;
  const jolt = h >= 5400 && h < 5520 ? 1 : 0;
  return {
    light,
    piles,
    pileTone,
    cars,
    hook,
    load,
    arrival: null,
    beam,
    puff,
    jolt,
  };
}

const ENGINE_ART = [" n _ ", "/=|o|", "(___)", " O O "];
const CAR_ART = ["[===]", " o o "];

export function frame(
  t: number,
  grid: { cols: number; rows: number },
  hover: number | null,
) {
  const canvas = new Canvas(grid.cols, grid.rows);
  const ox = Math.floor((grid.cols - core.cols) / 2);
  const oy = Math.floor((grid.rows - core.rows) / 2);
  // A hover time outside the loop (a clock held behind the moment the pointer came) wraps into it.
  const s =
    hover === null ? idle(t) : hovered(((hover % HOVER) + HOVER) % HOVER);
  const set = (x: number, y: number, ch: string, tone: Tone | null) => {
    if (tone) canvas.set(ox + x, oy + y, ch, tone);
  };
  const fixture = (tone: Tone) => shade(tone, s.light);
  const content = (tone: Tone) => shade(tone, s.light, true);

  // Snow on the wind outside: a pattern sliding a cell left every 120 ms and a row down every 240.
  const gust = Math.floor(t / 120);
  const snow = (x: number, y: number, every = 61) => {
    const flake =
      (Math.imul(x + gust, 73856093) ^
        Math.imul(y - Math.floor(gust / 2), 19349663)) >>>
      0;
    // Sparse and mostly dim out in the open, so the storm stays behind the shed's action;
    // thicker in the doorway, where the light shows it.
    if (flake % every === 0) set(x, y, "*", "ice");
    else if (flake % every < 3) set(x, y, ".", every < 20 ? "cool" : "dim");
  };

  // The shed goes on to the left: roof trusses, the rail and the track, and dim stacks of other
  // containers. To the right, past the wall, the storm: snow over drifted ground.
  for (let y = 0; y < grid.rows; y++) {
    const cy = y - oy;
    for (let x = 0; x < grid.cols; x++) {
      const cx = x - ox;
      if (cx >= 0 && cx < core.cols && cy >= 0 && cy < core.rows) continue;
      if (cx >= core.cols) {
        if (cy < FLOOR) snow(cx, cy);
        else if (cy === FLOOR) set(cx, cy, "_", "dim");
        else if ((cx * 7 + cy * 13) % 11 === 0) set(cx, cy, ".", "line");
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

  // The wall on the right, with the doorway under it (no lintel, so the hook's cable can reach a
  // crate in the doorway): outside, the snow; the door swings in on its hinge as the light comes.
  for (let y = RAIL + 1; y < 7; y++) set(core.cols - 1, y, "|", fixture("dim"));
  const open = clamp01(s.light);
  const leaf = Math.max(1, Math.round(4 - 3 * open));
  for (let y = 7; y <= 10; y++)
    for (let x = DOOR + leaf; x < DOOR + 4; x++) snow(x, y, 9);
  for (let y = 7; y <= 10; y++)
    for (let x = 0; x < leaf; x++)
      set(DOOR + x, y, x === 0 || x === leaf - 1 ? "|" : "#", fixture("dim"));
  for (let x = DOOR; x < core.cols; x++) set(x, FLOOR, "_", "dim");

  // The light from the door: a wedge across the floor that widens as the door opens, and dust
  // drifting in it.
  const reach = Math.round(open * 22);
  for (let x = 21; x < DOOR; x++) {
    const lit = DOOR - x <= reach;
    set(
      x,
      FLOOR,
      "=",
      lit ? fixture(DOOR - x <= reach / 2 ? "mid" : "dim") : "line",
    );
  }
  if (open > 0.6)
    for (let m = 0; m < 6; m++) {
      const y = 7 + ((m * 5 + Math.floor(t / 900 + m * 0.4)) % 4);
      const room = Math.round((y - 5) * 4 * open);
      const x =
        DOOR - 1 - ((m * 5 + Math.floor(t / 260 + m * 2)) % Math.max(1, room));
      set(x, y, m % 2 ? "." : "'", "dim");
    }

  // The rail, along the roof.
  for (let x = 0; x < core.cols; x++) set(x, RAIL, "=", fixture("dim"));
  // The track under the train, running on to the left.
  for (let x = 0; x < 21; x++) set(x, TRACK, "=", fixture("mid"));

  // The beam: a level line across the piles, behind them.
  if (s.beam)
    for (let x = 20; x < Math.min(s.beam.to, DOOR); x++)
      set(x, s.beam.row, "-", s.beam.tone);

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

  // The train: engine and three flat cars, with whatever stands on them.
  const j = s.jolt;
  canvas.sprite(
    ox + ENGINE + j,
    oy + 9,
    ENGINE_ART,
    (ch) => fixture(ch === "o" ? "warm" : "mid") ?? "line",
  );
  for (let c = 0; c < 3; c++) {
    canvas.sprite(
      ox + carX(c) + j,
      oy + FLOOR,
      CAR_ART,
      fixture("dim") ?? "line",
    );
    const cargo = s.cars[c];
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
      const x = ENGINE + 1 + Math.round(u * u * 3);
      set(
        x,
        y,
        u < 0.3 ? "o" : u < 0.7 ? "O" : ".",
        u < 0.7 ? fixture("text") : fixture("dim"),
      );
    }

  // A crate sliding in by the door.
  if (s.arrival)
    crate(Math.round(s.arrival.x), 10, s.arrival.pile, content(s.arrival.tone));

  // The hook: a trolley on the rail, its cable, the hook, and what hangs from it.
  const hx = Math.round(s.hook[0]);
  const hy = Math.round(s.hook[1]);
  set(hx, RAIL, "T", fixture("mid"));
  for (let y = RAIL + 1; y < hy; y++) set(hx, y, "|", fixture("dim"));
  set(hx, hy, "J", fixture("warm"));
  if (s.load)
    for (let k = 0; k < s.load.n; k++)
      crate(hx - 1, hy + s.load.n - k, s.load.pile, content(s.load.tone));

  return canvas.frame();
}
