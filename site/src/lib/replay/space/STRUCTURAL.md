# Structural spaces

Import from `space/structural.ts`. Each part has a `<Part>.demo.svelte` shown on `/kit`; pure logic sits in the lower case file of the same name, with tests.

- `Tape.svelte` (`tape.ts`): a 1D list as punched paper tape under a reader head; `follow` scrolls to keep a cursor or window in view, a window moves leading edge first, and with `keyOf` `moves` throws compacted cells in arcs, punches new ones in, drops removed ones out.
- `Ring.svelte` (`ring.ts`): a circular list or dial; the needle winds up, swings past and settles (`turn`: short, cw, ccw or exact for unwrapped turns), ticks glow behind it, and a keyed item that jumps is lifted off the rim and carried round the short way.
- `NumberLine.svelte` (`numberLine.ts`): spans on a linear or log axis with `compact` labels; followed by key, they slide when shifted, part at a sparking cut on `splitSpan` (`key.0`, `key.1`), weld on `mergeSpans`, are drawn in by the beam, and switch off like a picture tube.
- `Stacks.svelte` (`stacks.ts`): columns of crates; given the `move` that led to the current stacks, a crane lifts each crate clear of every resting stack it passes (`flightPose`, the kit's `hoist` and `clearance`), carries it over and drops it with a jolt and dust (crates are hard, so no squash); one trip at a time: crate by crate for `single` grips, one block for `stack` grips.
- `Tree.svelte` (`tree.ts`): a tidy layout (`tidy`, contour packing from both sides, averaged); new nodes sprout from their parent, folded nodes (a cache hit, `collapsed`) pull their branch back in, flash, and show a folded stack.
- `Graph.svelte` (`graph.ts`): a seeded layout computed once per graph, layered for a DAG and force otherwise (turned so its long side runs across); tone changes light nodes up, `pulses` run sparks along edges, and `group` rings clusters that flow together when they merge.
- `Table.svelte` (`table.ts`): a DP table; the current cell's sources light up, arrows are drawn from them, then the value is typed in; `fillOrder` gives row or anti-diagonal order.
- `Buckets.svelte` (`buckets.ts`): hash map bins; items drop in under weight, are plucked out, flip like a split flap when their text changes, and are thrown across when they change box; `bucketOf` is a stable hash for replays without one.
- `Machine.svelte` (`machine.ts`): registers on odometer wheels, a listing with a sliding program counter and jump arcs, memory as a Tape, a pixel CRT with its beam, and typed output.
- `transit.svelte.ts`: `Transit`, the shared clock that turns a state change into `from`, `to` and `t` (still under reduced motion); `toneVar` maps a tone to its Aurora token.
- `structural-motion.ts`: `overshoot`, `anticipate`, `travel`, `phase` and `lift`, easing on top of the core motion helpers.
