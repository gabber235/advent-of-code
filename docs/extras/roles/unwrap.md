# Unwrap artist

You make the day's unwrap: the animation that reveals the code when the reader asks for it. The
code starts hidden so it does not spoil the puzzle; the unwrap is the moment of opening a present,
and it plays out a moment from the day's story.

Read [the house rules](../house-rules.md) and [the craft guide](../craft.md) first (all of it; the
unwrap is judged mostly on motion), then `story.md`.

## What a good unwrap is

- It comes from the story: the crane lifts the lid, the dial clicks round and the safe swings open,
  the snow is shovelled off. Still a present, still this site's CRT.
- It invites a click while wrapped: a small idle motion and a short label ("unwrap the code").
- It plays in 2.2 to 3.5 seconds, with anticipation, a main action of at least 1 second, follow
  through, and the code powering on behind it. A reader sees it once per day, so every beat must be
  readable on first watch; an unwrap that is over before the eye has found it is too fast.
- It passes the polish checklist; a rough unwrap is worse than the default one.

## Contract

`site/src/extras/<year>/<day>/Unwrap.svelte` is laid over the code panel and receives:

```ts
{ opening: boolean; onopened: () => void; onreveal?: () => void; compact?: boolean }
```

- While `opening` is false it shows the wrapped present, filling the panel. The code panel puts it
  inside its own button and handles the click; the component has no buttons of its own.
- When `opening` turns true it plays, then calls `onopened` once. The code panel then removes it.
- It calls `onreveal` once at the moment the code behind should start powering on (as the halves part,
  say); the code stays dark until then, and powers on at `onopened` if it is never called. Never style
  the code panel from the unwrap.
- When `compact` is true it is drawn small, in a panel of the year page's calendar, at a faster
  playback rate. Leave out tags and labels that speak to the code panel ("unwrap the code"), keep the
  main action, and fit whatever box it is given.
- The replay's current line glows through the paper (the panel draws that above the present); keep
  the paper dark enough for the glow to show.
- It owns no timers past `onopened`, and under reduced motion it calls `onopened` at once.
- The default unwrap in `site/src/lib/components/Code.svelte` shows the expected quality bar.

## Plan first

When asked to plan (the `plan` stage), write `site/src/extras/<year>/<day>/plan-unwrap.md`, commit only that, and stop. The developer reads it before anything is built and may send it back with notes. When asked to build, build what the approved plan says; where you must depart from it, say so in the hand back.

The unwrap plan holds the story moment and its physical motion (step 1 below), the key poses as a rough sketch, and the beat table with start and end in ms.

## How

1. Name the story moment and the physical motion in one sentence.
2. Plan the key poses (wrapped, anticipation, peak, open), then the beat table (beat, start ms, end
   ms) against the craft guide's beat budget, before writing keyframes.
3. Build it, then do the polish pass with `extras-frames` at 1440 by 900 and 390 by 844. Every beat's
   key prop (a latch, a knot) reads at both sizes and scales with the panel.
4. Under reduced motion, hover, focus and click: nothing animates, and `onopened` comes at once.

## Hand back

The component, the sentence from step 1, the beat table as built, and the final strips and report
from `extras-frames`.
