# Scene plan: 2026 day 5, Rhythmic Factory

## Panel

`{ "size": "tall", "title": "Rhythmic Factory" }`. Core 21 by 14 cells, the same box as days 3 and 4,
so it should land near 22 px on a desktop and 16 px on a phone (to be measured). One core; no
stacked arrangement is needed.

## Mechanism and twist

- **Mechanism:** an Elf's mitten jabs the microwave's three keys in turn, and each jab is tried on
  every number found in the last round at once: a number the key changes into something new grows a
  branch to it, which lights up on a chart of every number found so far. After three rounds the
  microwave's timer runs out and beeps.
- **Twist (hover):** the timer goes blank, so the rounds keep going, and now the screen is the only
  limit: the chart has room for four digits, and a press that would make a fifth hits the edge and
  does nothing. The rounds stop when nothing new turns up, with every number in reach lit.

## The made up example

Three keys: `[1]` types a 1 on the end, `[0>2]` turns every 0 into a 2, `[2>7]` turns every 2 into
a 7. With these keys the numbers fall on a neat grid: `[1]` always goes one row down (one digit
more) and `[2>7]` one column right. The rows are the digit count, so the grid's bottom row is the
four digit screen's edge.

```
 0                     the blank screen, the start
 1     2  -> 7         `[0>2]` turns 0 into 2; `[2>7]` turns 2 into 7
 11    21 -> 71        `[1]` goes down a row
 111   211 > 711
 1111  2111> 7111      four digits: `[1]` here would need a fifth
```

Checked by hand, one round per press count. Each round presses the three keys in order, and each
press works on the numbers that round started from (the code's loop order in part 1):

| round | key | on | gives |
| --- | --- | --- | --- |
| 1 | `[1]` | 0 | 1, new |
| | `[0>2]` | 0 | 2, new |
| | `[2>7]` | 0 | 0, no change |
| 2 | `[1]` | 1, 2 | 11, 21, new |
| | `[0>2]` | 1, 2 | no change (no zeros) |
| | `[2>7]` | 1, 2 | 1 no change; 7, new |
| 3 | `[1]` | 11, 21, 7 | 111, 211, 71, new |
| | `[0>2]` | all | no change |
| | `[2>7]` | 11, 21, 7 | 21 gives 71, found already (the near miss); others no change |
| 4 (hover) | `[1]` | 111, 211, 71 | 1111, 2111, 711, new |
| | `[0>2]` | all | no change |
| | `[2>7]` | 211 | 711, found already |
| 5 (hover) | `[1]` | 1111, 2111, 711 | 1111 and 2111 refused (five digits); 7111, new |
| | `[0>2]` | all | no change |
| | `[2>7]` | 2111 | 7111, found already |
| 6 (hover) | `[1]` | 7111 | refused; then the other two keys change nothing, and the search ends |

Idle ends with eight numbers found (the staircase above 711); hover fills all twelve plus the start.

## How each press plays

The mitten (`V`, `rose`) rides the row above the keys, which sit in the microwave's top edge above
their own columns (`[1]` over the `1` column). A jab squashes it (`V` to `w`) and the key flares in
its own tone; every branch that key draws takes that tone, so the eye ties link to key: `[1]` `ice`,
`[0>2]` `violet`, `[2>7]` `orchid` (see questions). Numbers of the round are lit `warm`, older ones
settle to `mid`, the start is `mid`. The microwave is `line` with its timer glowing `cool`.

| beat (one press, idle) | ms |
| --- | --- |
| mitten slides to the key (ease out; only when it moves) | 0 to 160 |
| jab: mitten squashes, key flares and steps back down | 160 to 300 |
| each number of the round answers, 70 ms apart left to right: a branch draws in (`Canvas.line` with `share`), the new number types in digit by digit and flares, then lit | 300 to 640 |
| no change: the number dims one step and back after 300 ms (a shrug) | 300 to 600 |
| found already: a dim branch reaches the old number, it pings one step brighter, the branch fades | 300 to 640 |

After each round the numbers of that round settle from `warm` to `mid` and the timer ticks down
(`0:03`, `0:02`, `0:01`, `0:00`, typed), 250 ms.

**Refused (hover only):** a `[1]` branch grows down out of a four digit number into the edge line
under the bottom row; the edge flares `red` under it and steps back, the branch pulls back in, and
the number shrugs. A drawer hitting its stop. Held 400 ms so it reads.

## Loops

**Idle, about 8.6 s.** Rest 300; round 1 (3 presses at 640); tick; round 2; tick; round 3; tick to
`0:00`; the timer beeps (the screen flares and steps down three times, 1000, `STILL` in the middle);
the chart wipes upward a row at a time like a beam clearing (600); the timer retypes `0:03` (200).
Total 300 + 5760 + 750 + 1000 + 600 + 200 = 8610.

**Hover, about 10.4 s, loops.** The timer flicks to `--:--` (500); rounds 1 to 3 replay fast, 280 per
press (2520), since the viewer has just seen them; rounds 4 to 6 at full pace, the refusals held
(about 5100); round settles (720); the run ends and every number flares `warm`, top left to bottom
right, then holds (1000, `HOVER_STILL` in the hold); wipe (600). Total about 10440.

## Still frames

`STILL`: idle at the beep, the staircase lit, `0:00` flaring. `HOVER_STILL`: the whole grid lit, the
timer blank. Rough sketch of `STILL`:

```
           V              mitten, resting over [2>7]
.-[1]--[0>2]-[2>7]--.     keys in the microwave's top edge
| [-@-]     [0:00]  |     turntable spinning; timer
'-------------------'
   0
   |'---.                 [0>2] elbow, violet
   1    2 -> 7            [2>7] arrows, orchid
   |    |    |            [1] drops, ice
   11   21 ->71
   |    |
   111  211

                          empty in idle: the four digit row
   - - - - - - - -        the four digit edge (line tone)
```

Around the core the factory goes on in `line` and `dim`: a back wall of pipes, stamping presses that
drop one row on a 640 ms beat (the press beat, the factory's rhythm), and a conveyor under the edge
drifting with `scroll`. The turntable steps through `-@-` `\@/` `|@|` `/@\` a whole number of turns
per loop. Nothing comes from a puzzle input.

## Kit

Everything needed exists in `#lib/scene.js`: `Canvas` (`line` with `share`, `light`, `sprite`),
`place`, `scroll`, `Beats`, `cubicOut`, `cellGlow`. No new kit part or tool.

## Questions

1. **Hover order.** Part 2's code takes one number at a time off a queue and presses all three keys
   on it; the hover instead keeps the idle's round at a time picture (one jab works on the whole
   round), which finds the same numbers in the same rounds and needs 18 presses instead of 39. Fine,
   or play part 2 number by number (a quick three key roll per number, about 13 rolls)?
2. **The screen.** The plan makes the microwave's screen the press timer (`0:03` down to `0:00`,
   blank on hover) and lets the chart's bottom row stand for the four digit screen. The alternative
   is the screen showing each new number as it is found, at the cost of a second place to look.
3. **Key tones.** `ice`, `violet`, `orchid` for the three keys' branches, the mitten in `rose`
   (`rose` and `orchid` are close in small type, but the mitten never sits beside an `orchid`
   branch). Or the mitten in `text`, if you would rather keep `rose` out of it.

## Developer decisions

1. Hover plays one round at a time, as idle. 2. The microwave screen is the press timer. 3. Mitten in text colour, not rose.
