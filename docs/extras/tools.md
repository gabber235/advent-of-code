# Tools

## extras-frames

One command to see motion on the site: frame strips at frozen times or at real speed, at both screen
sizes, with a short report of what looks wrong. Makers use it while polishing; critics use it for their
frame strips. It lives in `site/tools/frames/` and runs from `site/`:

```sh
devenv shell -- extras-frames <frozen|real> <path> [flags]
```

It opens `<path>` on a preview that is already running (default `http://localhost:4179`), runs the
`--do` actions, then captures a frame at every time. Time 0 is the moment the last action ran. The first
run installs Chromium into the devenv state folder.

Build and start a preview first: `devenv shell -- site-build`, then `bunx vite preview --port 4179`.
Restart the preview after every build; it does not see new files.

### Modes

- **frozen**: each frame freezes the page at that time through `window.frames.freeze(t)` (below), so
  frames are exact and do not depend on how fast the machine is. Page timers (`setTimeout`,
  `setInterval`) are held too, so nothing driven by a timer moves between frames. Use it to judge
  poses, arcs and overlaps.
- **real**: the real clock. A screencast records the page while it plays, and each frame is the picture
  on screen at that time. Use it to judge timing: whether a move takes as long as it should, and when
  the motion really ends.

### Flags

| Flag | What it does |
| --- | --- |
| `--base <url>` | The running preview. Default `http://localhost:4179`. |
| `--serve` | Start `vite preview` on the base port for this run and stop it after. Build first. |
| `--do <action>` | Run before capturing; repeat for several, in order. `click:<sel>`, `hover:<sel>`, `waitfor:<sel>`, `wait:<ms>`, `press:<key>`, `seek:<step>` (moves a replay's scrub bar). |
| `--at <ms,...>` | Capture at these times. |
| `--every <ms>` `--for <ms>` | Capture every so many ms through `--for`. Defaults: every 80 for 1600 (frozen), every 100 for 2000 (real). |
| `--viewports <WxH,...>` | Default `1440x900,390x844`; both every run. |
| `--reduced` | Also capture each viewport under `prefers-reduced-motion`, with the same actions, on the real clock. The report says whether the picture still changed. |
| `--crop <sel>` | Capture only this element (scrolled into view first). |
| `--text <sel>` | Also write the element's text per frame to `text/<viewport>.txt`, for ASCII scenes. |
| `--watch <sel>` | Elements the report measures. Default: every element an animation runs on. |
| `--within <sel>` | Report watched elements that leave this element's box. Default: the viewport. |
| `--settle <ms>` | Wait after the page loads, before the actions. Default 800. |
| `--jump <share>` | Report a size change between neighbouring frames above this share of the element's largest size. Default 0.5. Changes under 4 px are ignored. |
| `--speed <px/ms>` | Report moves faster than this. Default 3. |
| `--name <name>` `--out <dir>` | Output folder. Default `/tmp/extras-frames/<path>-<mode>`; it is emptied first. |

CSS selectors only (`--crop`, `--text`, `--watch`, `--within` run inside the page); `--do` also takes
Playwright selectors such as `button:has-text("part 2")`. A `--crop`, `--text` or `--within` that
matches nothing stops the run.

### Output

```
<out>/
  sheet-1440x900.png           every frame, labelled with its time
  sheet-390x844.png
  sheet-1440x900-reduced.png   with --reduced
  frames/<viewport>/00080.png  the single frames
  text/<viewport>.txt          with --text
  report.txt                   the short report
  report.json                  the same, plus every option
```

### The report

One line per finding with the frame times; the same finding on elements of one kind (the bars of a
chart) is one line.

- `vanishes`: the element shows, then cannot be seen (zero size, opacity 0, `visibility: hidden`,
  gone from the page, or its backface turned away under `backface-visibility: hidden`), then shows
  again. This is the blink rule ("nothing pops") checked by script.
- `jumps`: its size changes too much between neighbouring frames.
- `fast`: its centre moves faster than `--speed`.
- `leaves`: it goes outside the viewport or the `--within` box after being inside.
- `animations end by`: when the last finite animation on the page ends.
- `picture last changed at` (real): the last frame whose picture differs from the one before. Ambient
  motion (snow) keeps changing it; crop to the piece to read it.
- `still under reduced motion` or `STILL MOVES under reduced motion` (`--reduced`), and how many
  animations still run.

A finding is a lead, not a verdict: a paper meant to fall off the screen `leaves` it, and a blinking
cursor `vanishes`. Look at those frames on the sheet.

### Freezing a page by hand

Any page opened with `?frames` gets `window.frames`, installed by the root layout:

- `await window.frames.freeze(t)` holds every motion at `t` ms since it started: every `Clock`, every
  `Transit` (the move into the current step), the replay `Player`'s step progress, and every CSS
  animation and transition on the page. Animations that had already finished when the hook first saw
  them (entrances long done) stay as they are.
- `await window.frames.freeze(null)` lets the clocks run again.
- `?frames&t=<ms>` opens the page frozen at that time; `/kit?t=<ms>` is short for it on the kit.

The hook does not hold page timers; the tool does that in frozen mode.

### Replay deep links

A replay opens on an exact moment with `?step=N` (counted from 0, paused, until the reader plays or
steps) and `?input=example-1|example-2|mine`. With `?frames&t=<ms>` it is frozen `t` ms into the move
onto that step.

### Examples

An unwrap on day 1, frozen, both sizes, cropped to the code panel:

```sh
devenv shell -- extras-frames frozen /2026/1 --do hover:.present --do click:.present --crop .code --every 80 --for 1800
```

The same at real speed, with the reduced motion check:

```sh
devenv shell -- extras-frames real /2026/1 --do hover:.present --do click:.present --crop .code --reduced
```

A replay step: step 40 on the second example, frozen through the move into it, then the same move at
real speed after stepping forward once:

```sh
devenv shell -- extras-frames frozen '/2026/1?step=40&input=example-2' --crop .replay --every 40 --for 800
devenv shell -- extras-frames real '/2026/1?step=39&input=example-2' --do click:'button[aria-label="Step forward"]' --crop .replay --every 40 --for 1200
```

A kit demo (each kit panel has the class `demo-<Name>`), with its text for an ASCII part:

```sh
devenv shell -- extras-frames frozen /kit --crop .demo-Particles --at 0,200,400,800,1200,1600
devenv shell -- extras-frames frozen /kit --crop .demo-Tape --text .demo-Tape --at 0,500,1000
```
