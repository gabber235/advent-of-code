# Meters

Small readouts at the side of a scene. Import from `meter/index.ts`; each has a demo on `/kit`. The pure parts (`meter.ts`) are tested.

- `Counter.svelte`: a whole number on odometer wheels. A small change rolls through every value with carries (`wheels`); a big jump rolls each wheel to its digit in a ripple, blurring while fast (`rollDigits`). Leading zeros stay dim; a wheel gained above `digits` fades in as it turns past zero, never showing a bright leading 0. A hidden value (from `hide`) shows as redacted noise. `tone` takes any Aurora tone name, so two counters side by side can count different things in different colours.
- `Plot.svelte`: a series inked by a chart recorder pen, stepping between readings; new values are drawn from the last point and the paper rescales smoothly when the range grows (`plotPoints` for the plain scaling).
- `Sparkline.svelte`: the same pen, small enough to sit in a line of text.
- `Progress.svelte`: a terminal bar of blocks that light one after another, with the next block blinking.
- `Gauge.svelte`: a dial whose sprung needle swings past the value and settles (`gaugeAngle`); an optional warm zone past `warn`.
- `Tally.svelte`: strokes in groups of five scratched in one by one (`tallyGroups`), or a row of pixel stars that flare as they light.
- `Result.svelte`: the running answer on warm wheels; with `mine` it is always hidden, and a star lights when the run is `final`.
