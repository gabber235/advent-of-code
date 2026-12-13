# Tools

## Setup

There is nothing to set up by hand. The root devenv shell prepares a worktree when it starts: it links
`results/` and `.cache/` from the main checkout and installs the site's packages (`devenv.nix`,
`enterShell`). The worktree tools (the T3 app, the agent harness's worktree hook) do not read
`.worktreeinclude`, which is why the shell does it.

Call every script one way, from the worktree root:

```sh
devenv shell -- extras <command> [flags]
```

Inside a devenv shell (`DEVENV_ROOT` is set) drop the `devenv shell --` prefix. The same goes for
`site-build`, `site-test` and `aoc`. The scripts work from any folder in the repository.

## extras

One command for every extras tool; `extras help` lists them, one line each, and `extras help <command>`
gives a command's flags. It sees motion on the site and judges it without a person: frame sheets at
frozen times or at real speed, at both screen sizes, a lint of every element and every picture at rest
and during motion, diff strips, motion charts and a video. Makers use it while polishing; critics use
it for their frame strips. It also reads a frame or a whole panel scene as text with its colours,
prints a replay's run length and pacing, and compares and crops pictures. It lives in
`site/tools/extras/`:

```sh
extras frames <frozen|real> <path> [<path> ...] [flags]   capture and judge pages
extras frames kit [flags]                                 every kit demo
extras scene <year>/<day>                                 a panel scene as text, without a browser
extras pace <year>/<day>                                  a replay's run lengths and pacing
extras image <diff|crop|colours> ...                      pictures, without an image library
extras serve | stop | status                              this worktree's preview
extras help [<command>]                                   every command, or one command's flags
```

`extras-frames` is the older name and still works for now (`extras-frames real ...` is
`extras frames real ...`); write `extras` in anything new.

A capture opens `<path>` on this worktree's preview, runs the `--do` actions, then probes the page at
every frame and takes a picture at every capture time. Time 0 is the moment the last action ran. The
first run installs Chromium into the main checkout's devenv state folder, which every worktree shares.
Every page it opens carries `?frames`, which also stops the site's falling snow (`Crt.svelte`), so no
flake lands in a picture or the lint; the live site keeps its snow.

### The preview

A capture needs no server started by hand. Without `--base`, each call finds this worktree's
preview, rebuilds the site first when a file the build reads changed since the last build (anything
in `site/src` or `site/static`, the site's config, `results/`, or a solution file), and starts the
preview when none runs. The preview is a small static server over `site/build-extras`, on a port
picked from the worktree's path (4200 to 4899), so worktrees never share one. It sees a new build
without a restart.

**Days without results.** The preview's build is the site's own plus a stand-in page for every day
that has extras or a solution (`<year>/days/dayNN/`) but no results file yet, so a day's replay,
emblem and unwrap can be watched on `/<year>/<day>` before the developer benchmarks it. A stand-in
reads the solution files on disk (a day with extras only gets a placeholder code panel), shows no
timings and carries a `stand-in, no results yet` chip. The build writes `site/build-extras`, never
`site/build` (the folder the site deploys) and never `results/`; `site-build` and the deploy make
no stand-in. Never copy or forge a results file to get a day page.

- `extras serve` starts or reuses it and prints its URL, for looking at a page yourself;
  `serve --rebuild` builds first in any case.
- `extras status` says whether it runs and whether the build is current.
- `extras stop` stops it, and closes any capture browser a capture that died left behind (a running
  capture's browser is never touched). Run it before you hand back. `extras stop --all` stops the
  preview of every worktree of the repository, for the session that runs the skill. A preview nobody
  asks for stops by itself after 30 minutes.

Never start `vite preview` for a capture: Vite allows one preview per project, and the extras tools
do not need it. `--base <url>` still points a capture at another server, such as `site-dev`.

### One call, many runs

Give several paths, `--inputs` or `--versions`, and the runs go one after another in one call (one
browser capture at a time), each into its own folder under the call's folder, and the call ends with
`summary.txt` there: one block per run with its findings by severity, when the picture last changed,
and the path of its report, or why it failed. A run that fails does not stop the others; the call then
exits 1.

```sh
extras frames frozen /2026/3 --inputs all --crop .replay --at 0,2000,4000
```

That takes the same three pictures of every traced input of day 3 at both viewports. Each input
traces the parts it was written for (day 2's `example-1` is part 1, `example-5` part 2, `mine` both).
Add `--versions all` to run each input once per code version as well. Keep each run short: a long
call goes in the background with your harness, and you wait for it with the harness's wait tool,
then read `/tmp/extras-frames/2026-3-frozen/summary.txt`. Never poll its folder. Watch a replay
playing in windows (below, "Playing windows"), not whole runs of every input.

A real run of a full replay (60 s, both viewports) records in one call; there is no length limit to
split around. A real run takes about the run's length per viewport to record, then about as long
again to crop, judge and draw its sheets.

### Judge your own motion

Tests and a short report are not a verdict. Before you call motion done:

1. **Read every lint finding**, at rest and during motion (each line says which), at both viewports,
   and give each a verdict: fixed, intended and why, or the lint is wrong. Errors first. "No new
   findings" is not a check, and neither is "no findings": a rule only sees what it measures.
2. **Read the pictures yourself**: the `around findings` sheet, then the `run` sheets, then the diff
   strip and the motion chart. Two blank pictures are pixel identical; a box squeezed into a corner is
   still a picture.
3. For anything that moves on a clock, run `real --seek` once: a freeze hook that misses a clock makes
   every frozen strip lie.

### Modes

- **frozen**: each picture freezes the page at that time through `window.frames.freeze(t)` (below), so
  pictures are exact and do not depend on how fast the machine is. Page timers (`setTimeout`,
  `setInterval`) are held too, so nothing driven by a timer moves between frames. Between pictures the
  page is probed every `--probe-every` ms (16 by default) for the motion rules. Use it to judge poses,
  arcs and overlaps.
- **real**: the real clock. A screencast records the page while it plays and each picture is what was
  on screen at that time; the page is probed on every animation frame. Use it to judge timing, motion
  driven by timers, and when the motion really ends.
- **kit**: every demo on `/kit` at every viewport, on the real clock, with lint and the seek check
  (below).

### Flags

| Flag | What it does |
| --- | --- |
| `--base <url>` | A site already running. Default: this worktree's preview (above). |
| `--inputs <a,b,...>` | Run each path once per replay input (`example-1,mine`); `all` runs every traced input of the day. |
| `--versions <1,2,...>` | Run each of those once per code version (`?version=N`, below); `all` runs every version the day traced. |
| `--do <action>` | Run before capturing; repeat for several, in order. `click:<sel>`, `hover:<sel>`, `waitfor:<sel>`, `wait:<ms>`, `press:<key>`, `seek:<step>` (moves a replay's scrub bar). |
| `--at <ms,...>` | Take pictures at these times. |
| `--every <ms>` `--for <ms>` | A picture every so many ms through `--for`. Defaults: every 80 for 1600 (frozen), every 100 for 2000 (real). `--for run` is the replay's whole run for that page's input and version (the one marked `opens` in `extras pace` unless the path has `?version=`), plus a second. |
| `--probe-every <ms>` | Frozen: the probe step between pictures. Default 16. |
| `--viewports <WxH,...>` | Default `1440x900,390x844`; both every run. |
| `--reduced` | Also capture each viewport under `prefers-reduced-motion`, with the same actions, on the real clock. The report says whether the picture still changed. |
| `--crop <sel>` | Pictures of only this element (scrolled into view first); the lint measures what is inside it. |
| `--stage <sel>` | The box the picture rules (`sparse`, `hard-edge`) judge. Default: the crop. |
| `--text <sel>` | Also write the element as text per picture, with its colours, to `text/<viewport>.txt` (below). |
| `--watch <sel>` | Only these elements (inside the crop) are measured and charted. Default: every element. |
| `--within <sel>` | The box elements may not leave (`escape`). Default: the crop. |
| `--settle <ms>` | Wait after the page loads, before the actions. Default 800. |
| `--jump <px>` | The smallest one frame change that can be a `jump`. Default 3. |
| `--speed <px/ms>` | Report moves faster than this (`fast`). Default 3. |
| `--video` | Real: also write the run as a WebM (`run-<viewport>.webm`), cut to the crop. |
| `--seek` | Real: also compare frozen pictures with the playing ones (seek equals play). |
| `--name <name>` `--out <dir>` | Output folder. Default `/tmp/extras-frames/<first path>-<mode>`; it is emptied first. With several runs, each gets a folder inside it. |

`kit` takes `--only <Name,...>`, `--for` (default 6000), `--every` (default 100), `--viewports`,
`--settle`, `--video`, `--no-seek`, `--parallel <n>` (demos run side by side, default 3), `--base`
and `--out` (default `/tmp/extras-frames/kit`).

CSS selectors only (`--crop`, `--stage`, `--text`, `--watch`, `--within` run inside the page); `--do`
also takes Playwright selectors such as `button:has-text("part 2")`. A `--crop`, `--stage`, `--text`
or `--within` that matches nothing stops the run.

### Output

```
<out>/
  summary.txt                  how each run of the call went (several runs: one folder each, below)
  report.txt                   the report: findings per viewport, most severe first
  report.json                  every finding, every picture's numbers, every option
  sheet-1440x900-1.png         contact sheets, 12 pictures each: first "around findings",
  sheet-1440x900-2.png         then the run spread over two "run" sheets
  diff-1440x900.png            the diff strip
  chart-1440x900.png           the motion chart (also as .svg)
  run-1440x900.webm            with --video
  frames/<viewport>/00080.png  every single picture
  text/<viewport>.txt          with --text
```

The report ends each viewport with `look at:` and the files to open. With several runs, `<out>` holds
`summary.txt` and one folder per run (`<path>-<mode>`), each laid out as above.

### Read a frame as text

To read a frame as text, give `--text` the element: a scene, a replay's stage, a kit demo. Each picture
time gets a block in `text/<viewport>.txt`:

```
--- 1000 ms ---
============T====
   [6] [3]  :   |
colours:
  a  #1b5047       --line      6 chars
  b  #2f7a63       --dim       152 chars
  c  #ffe27a       --warm-a    8 chars
  d  #9ad8ff  40%  ~--cool-b   3 chars, 2 shapes
colour grid:
abbbbbbbbbbbbbbbb
   cdc cdc  b   b
text colours:
  c  span.label  "ex 1"
shape colours:
  d  rect.bar x12
```

- The text is the element's `innerText`, as a reader sees it.
- `colours` gives each colour a letter, its resolved value, its opacity when under 100% (its alpha
  times every ancestor's opacity), and the site palette token it is (`--warm-a`), or nearest to
  (`~--cool-b`, a mixed or faded colour), or `-` when no token is close. The tokens are the custom
  properties on `:root` (`site/src/lib/aurora.css`).
- `colour grid` repeats each preformatted block (an `AsciiGrid`, a `<pre>`) with every character
  replaced by its colour's letter, cell for cell under the text, so a line of the grid reads against
  the same line of the text. Blanks stay blank.
- `text colours` names the colour of every other element with text of its own; `shape colours` counts
  the drawn elements (SVG shapes, filled boxes) by kind and colour.

A single frame is a frozen run at one time: `extras frames frozen /kit/scene --crop .scene --text
.scene --at 1000`. This is the way to check a frame of a page as text; do not write a dump script.

### Read a panel scene as text

A comic panel scene is a pure `frame(t, grid, hover)` (`site/src/lib/scene.ts`), so it needs no
browser: `extras scene <year>/<day>` calls it straight and writes every distinct frame of its idle loop
and its hover loop, at each core of the scene, in the text block above. Each block's header says when
that picture shows and for how long (`21x13 idle 450 to 510 ms (60 ms)`); a letter in the colour grid
stands for a scene tone (`h` for `hot`), and the colour list gives the tone, its palette token and its
hex, as the panel paints it (`AsciiGrid.svelte`, `aurora.css`). The still frames (`STILL`,
`HOVER_STILL`) come first in every file and in the report.

```sh
extras scene 2026/3                       every frame of both loops at each core
extras scene 2026/1 --grid 60x20          also on a bigger panel (the core it would pick, with scenery around)
extras scene 2026/3 --at 0,4200           only these idle times; --hover-at for hover times
```

The report (`report.txt`, also printed) names each loop's pictures and its shortest hold, then two
checks: `SEAM` when `frame(PERIOD)` differs from `frame(0)` (the hover seam is read at one idle time,
so drifting scenery does not count) and `PAST THE GRID` when a frame draws more rows or columns than
its grid (the panel cuts them). Files go to `/tmp/extras-scene/<year>-<day>/` unless `--out` says
otherwise; `--every <ms>` sets the step the loops are read at (default 10). Use it for the scene
maker's and the critic's text check; use `extras frames` on `/kit/scene` for how the panel looks.

### Emblems

`/kit/emblem?year=<year>&day=<day>` draws a day's emblem from its `emblem.json` alone (no results,
no scene): at 1x and 2x of its own grid, at 36 px (the day page header), 40 px, 48 px as the seal on a
panel caption (tilted, with its outline) and 96 px in a panel (with the panel's glow), its loop
playing at 96 px, and beside every other emblem of its year at 96 and 48 px. Without the query it
shows every emblem. Each day's block has the class `emblem-<year>-<day>`:

```sh
extras frames frozen '/kit/emblem?year=2026&day=4' --crop .emblem-2026-4 --at 0
extras frames real '/kit/emblem?year=2026&day=4' --crop .emblem-2026-4 --for 2000
```

### Pace

`extras pace <year>/<day>` prints every replay run of the day, one per traced input and version, as
the kit schedules it at 1x: its length, its steps, how many were cut, and whether it keeps the pace
rules (at most 60 s, every step shown at least 50 ms, no jump to fast), then each chapter's first
step, start, length, steps cut and held, and its fastest, median and slowest step. `(opens)` marks
the version the page plays without `?version=`. These are the numbers `pace.test.ts` checks;
`--input mine` keeps one input and `--json` prints them as JSON. It exits 1 when a run breaks a rule.
Use it for `--for` and `--at` times, and for the plan's pace table.

### Pictures

`extras image` does the checks a picture needs, on any PNG (a frame from `frames/<viewport>/`,
a sheet, a screenshot), writing what it makes to `/tmp/extras-frames/image/` unless `--out` says
otherwise:

- `image diff a.png b.png`: the share of pixels that differ (any channel by more than `--tolerance`,
  default 24), the box around them, and a picture of `b` in grey with the changed pixels in magenta.
- `image crop in.png x,y,w,h --scale 4`: a part of a picture, scaled up by whole pixels to read.
- `image colours in.png [--box x,y,w,h] [--top 12]`: the most used colours with their share and
  nearest palette token; `--at x,y` prints one pixel.

### Reading the sheets, diff strips and charts

- **Contact sheets** hold at most 12 pictures, scaled up so the text in a small crop reads. The first
  sheet shows the pictures around the most severe findings (the one before, at and after each); its
  captions name the rule found near that time. The `run` sheets spread the whole run evenly.
- **The diff strip** shows, for pairs of neighbouring pictures, the later picture dimmed and grey with
  every changed pixel in magenta, captioned with the share that changed. Pairs around findings come
  first, then the busiest. A jump is a magenta outline that appears in one pair and not around it; a
  smooth move is a thin magenta edge in every pair; a still part stays grey. A whole box outlined in
  magenta means the box itself resized.
- **The motion chart** has one row per element (the ones with motion findings, one of each kind, or the
  `--watch` elements, or the ones that move most) and one plot per measure: x, y, width, height,
  opacity over the run, each scaled to its own range, with the times of that element's findings as red
  lines. A jump is a vertical cliff with flat line on both sides; a jerk is a notch, a spike or a line
  that dips before it rises; an animated change is a slope.

### The lint

Each finding is one line: severity, rule, element, what is wrong, the times, and whether it was seen at
rest (the scope did not move since the picture before), during motion, or both. The same finding on
elements of one kind (the bars of a chart) is one line; a child that moves with its parent folds into
the parent's finding. Lines are sorted by severity and frequency and capped at 12 per viewport; the
last line counts the rest, which `report.json` keeps.

Severities: **error** is something a viewer sees as broken; **warn** is probably unintended; **hint**
may well be on purpose.

| Rule | Severity | What it finds | Reads |
| --- | --- | --- | --- |
| `jump` | error (size), warn (place) | A box changes size or place by at least `--jump` px in one frame, moving at least four times as fast as in the frames either side (by speed, so a frame the machine drew late is not a jump), with a measured frame on both sides (the first step after it appears has nothing to compare with), while no animation or transition of position or size runs on it or an ancestor: content snapping to its new size instead of animating. Only what a viewer sees counts: a size jump on an element that paints nothing itself (a group, a wrapper such as `Grow`'s inner box) or whose text changed in that frame (a digit, a line of an ASCII scene) says nothing, but what it pushed aside folds into it and says nothing either. A place jump is only reported on an element that glides along that axis elsewhere in the run: one that only ever moves in jumps (a text cursor hopping cell to cell, a pixel sprite) steps by design. The same holds for the size of an outline (a line, a path): one that only ever changes shape in one go is drawn in steps (a step chart taking its next value, a strike drawn stroke by stroke). A place jump that comes from a size jump in the same frame folds into it (`with N inside or beside it`). An SVG group has no place of its own (its box is the union of its children), so its children report their own jumps. | every frame |
| `jerk` | error, warn | A stutter in a moving box: it reverses at speed and turns back again within two frames, goes back in a frame or two before it moves on (snap, then animate from the old place), or takes one step, the way it moves, over three times the speed of the frames either side. One deliberate turn (the picture tube squeezing shut and opening again, a needle winding up before it swings, a bounce) moves for several frames each way and passes; so does a wrap (a rolling strip starting over, a leg over four times its neighbours). Only for elements that paint or hold text, for a line or path only while it keeps its size (a curve between two moving ends has a box that is no position), and not across a step where its text changed. Place is measured from the parent, so a child does not repeat its parent's move; an SVG group is skipped there, as its box is the union of its children and moves when a sibling grows. On something that moves in most frames (particles, a following camera) it is a warning: `jitters while it keeps moving`. | every frame |
| `sparse` | error, warn | The paint fills under 6% of a 12 by 8 grid over the stage (a few marks in an empty box), or sits in a thin column (at most 5 of 12 columns, 5 or more of 8 rows, under 18% filled); under 12% is a warning, unless the paint spans the stage's width or height (a meter's one row). Also errors: the picture never changes over a kit run, and a blank frame between painted ones (a blank frame inside a fade, the picture tube switching off, is fine). | pictures |
| `hard-edge` | error | A glow or halo that stops at a straight hard edge (a box around it) instead of fading: along a straight line of 10 px or more, a one pixel step from a flat dim side to a glow that keeps rising to a bright core of its own colour, and that shines as far on the core's other side (or stops there too); 40 px in a frame is a finding, which names its longest edge (the frame, the direction, the length and where it starts in the picture's px) so it can be traced. Brightness is compared 3 px apart, the scanline period, so a smooth glow seen through scanlines passes; so do a flat box of another colour beside a bright mark (a wall under a glowing line) and a box of light over the near part of a glow (a ghost copy beside its block). | pictures |
| `idle` | hint | A drawn element (shape, filled box, text) in a small set of peers (at most 12 of its kind) whose paint never changes over the run while at least twice as many of them change as hold still: the odd one out, the third bar that does nothing. In a big collection (cells, ticks, regions), or where many hold still (cells away from the action, edges off the path), that is what they do. | pictures |
| `overlap` | error | Two texts, neither inside the other, cover a fifth of the smaller, at rest or in three pictures or more (labels crossing on their way are fine, and so is one fading out while the other fades in, as in a crossfade from one picture to the next). | pictures |
| `cut` | error | Text visibly cut by an `overflow` ancestor or the viewport (15% to 85% of it shows), in a picture where it held still. Text rolling through a window, a sliver at a window's edge and a line box trimmed by a pixel are fine. | pictures |
| `small` | warn | Text under 10 px as drawn (an SVG's text is scaled by its `viewBox`, HTML text by any CSS scale on it or its ancestors), where it is at its largest (text growing in is small on its way). Text with no letter or digit (the strokes of an ASCII scene) is drawing and is not measured. | pictures |
| `contrast` | warn | Text under 3:1 against the background colours behind it, after its opacity, where it is at its fullest opacity (text fading in or out is dim on its way); in two pictures or more. Transparent text painted by a gradient, and text with no letter or digit, are not measured. | pictures |
| `overflow` | warn | A box with `overflow: visible` whose content is larger than it, where an ancestor does not clip that part away; in two pictures or more. | pictures |
| `escape` | warn | A visible part of an element outside its region: the element marked `data-region="name"` when it has `data-in="name"`, else the crop or `--within` box after it was inside it. Parts cut off by an `overflow` ancestor, invisible elements, and decorations drawn outside from the start do not count. | pictures |
| `vanishes` | warn | A drawn element shows, then cannot be seen (zero size, opacity 0, hidden, gone, or its backface turned away), then shows again, and is gone or back at once on one side: the blink rule ("nothing pops"). A fade out and in, a shrink to nothing and back, and a list keyed by index handing a thing to the next element (it goes on where another element of its kind now is) are not blinks; neither is a cursor blinking on a beat (three blinks or more, as long and as far apart each time). | every frame |
| `fast` | warn | Its centre moves faster than `--speed` in two frames running (one step is a jump or a teleport). Not for an SVG group, whose centre runs off as children join its box; its children report their own. | every frame |
| `seek` | error | Seek equals play: the frozen picture at the moment a playing picture was painted (the screencast frame's own time, which lags its sample time on a busy machine) differs from it by more than 2% of the pixels, at the one time offset (within 160 ms) that fits all compared pictures best, stage on stage (both cut to their stage boxes, centred on each other, as a neighbour of another height stretches or moves the stage) and after the best shift of up to 4 px; `seek-<viewport>.png` shows each moment playing, frozen and the difference. A motion the freeze hook does not hold, such as a `setInterval` beat. | `--seek`, kit |

The motion rules leave out steps a viewer does not see as motion: one taken while the element is
nearly transparent (a particle respawning), and one onto the place another element with the same tag
held the frame before, or would hold by now at the speed it moved (a list keyed by index and
reordered, such as the faces of a voxel scene sorted by depth or particles shifting one element over
when one dies: the elements swap roles, the picture does not move).

Besides findings, each viewport says when the picture last changed (real), when the last finite
animation ends, and under `--reduced` whether the picture still changed and how many animations still
ran.

A finding is a lead, not a verdict: a paper meant to fall off the screen `escape`s, and a blinking
cursor `vanishes`. Look at those pictures before you change anything. When a rule is wrong about a
kind of motion, fix the rule (and add the case to `lint.test.ts` or `pixels.test.ts`), never by
skipping a demo or an element by name.

Mark the regions a piece must stay inside so `escape` can check them:

```svelte
<div class="lane" data-region="lane">
	<span class="packet" data-in="lane">…</span>
</div>
```

### The kit sweep

`extras frames kit` runs every demo on `/kit` (each panel has the class `demo-<Name>`; the picture rules
judge its `.stage`) at both viewports for 6 seconds on the real clock, with the lint and the seek check,
and writes:

```
/tmp/extras-frames/kit/
  report.txt          one ranked table: demo, rule, severity, count, viewports, an example
  report.json         the same rows, and any demo that failed to run
  <Name>/report.txt   that demo's findings per viewport
  <Name>/sheet-*.png  its sheets, diff strips and charts, as for a single run
```

Read the table from the top; open a demo's folder for the pictures. `--only Beam,Tree` reruns some.

### Freezing a page by hand

Any page opened with `?frames` gets `window.frames`, installed by the root layout:

- `await window.frames.freeze(t)` holds every motion at `t` ms since it started: every `Clock`, every
  `Transit` (the move into the current step), the replay `Player`'s step progress, and every CSS
  animation and transition on the page. Animations that had already finished when the hook first saw
  them (entrances long done) stay as they are.
- `await window.frames.freeze(null)` lets the clocks run again.
- `?frames&t=<ms>` opens the page frozen at that time; `/kit?t=<ms>` is short for it on the kit.
- `window.__framesStarted` is when the layout mounted, about when the page's clocks started; the seek
  check uses it to find the frozen time of a playing picture.

The hook does not hold page timers; the tool does that in frozen mode. Motion driven by a timer
therefore stands still in frozen pictures, and the seek check reports it. A demo's step counter should
be a count of time, like `Clock.now`: the kit's `Beat` (space/structural-demo.svelte.ts) reads the
frozen time, so it holds too.

### Replay deep links

A replay opens on an exact moment with `?step=N` (counted from 0, paused, until the reader plays or
steps), `?input=example-N|mine` (every example `aoc trace` wrote) and `?version=N` (the code panel
opens on version N, and the replay plays that version's runs; a version the day did not trace plays
the newest traced one, as a click on the switch does). With `?frames&t=<ms>` it is frozen `t` ms into
the move onto that step.

### Examples

Each line runs as is inside a devenv shell; from outside one, put `devenv shell --` before it.

An unwrap on day 1, frozen, both sizes, cropped to the code panel:

```sh
extras frames frozen /2026/1 --do hover:.present --do click:.present --crop .code --every 80 --for 1800
```

The same at real speed, with the reduced motion check, the seek check and a video:

```sh
extras frames real /2026/1 --do hover:.present --do click:.present --crop .code --reduced --seek --video
```

A replay step: step 40 on the second example, frozen through the move into it, then the same move at
real speed after stepping forward once:

```sh
extras frames frozen '/2026/1?step=40&input=example-2' --crop .replay --every 40 --for 800
extras frames real '/2026/1?step=39&input=example-2' --do click:'button[aria-label="Step forward"]' --crop .replay --every 40 --for 1200
```

### Playing windows

A replay's jumps live in the joins between steps, so it is watched playing, not only one step at a
time. Watch it in short windows: open a few steps before the moment you need, click play, and
capture about 6 to 10 s at real speed. Every join inside the window is on film, and one call finishes
in a few minutes.

```sh
extras pace 2026/2
extras frames real '/2026/2?input=mine&step=38' --do 'click:button[aria-label=Play]' --crop .replay --for 8000
```

`extras pace` gives each chapter's first step and start; use it to pick the step to open on. Without
`?version=` a window plays the version the page opens on (`(opens)` in `extras pace`).

- **Length and pace** come from `extras pace`, never from a capture: it is exact and instant.
- **A fix round or a re-check:** one window per note, opening a step or two before the note's moment
  so the joins into and out of it are seen, at both viewports. Add one window for each other phase
  the change touched, to catch regressions.
- **A first look at a whole piece** (the maker's polish pass, the critic's first round): one window
  per chapter of each input, so every phase is seen playing. Run windows one call at a time, the
  developer's input first, and hand back what is covered when time runs short instead of starting
  more.
- **Never** capture whole runs of every input in one call (`--inputs all --for run`). It takes longer
  than an agent has, and agents cut off mid capture handed back fixes nobody had seen. `--for run` on
  one input is fine when a single run must be seen end to end, started in the background with the
  harness and waited for with its wait tool.

One kit demo, with its text for an ASCII part, and every demo:

```sh
extras frames real /kit --crop .demo-Counter --stage '.demo-Counter .stage' --for 6000 --seek
extras frames frozen /kit --crop .demo-Tape --text .demo-Tape --at 0,500,1000
extras frames kit
```
