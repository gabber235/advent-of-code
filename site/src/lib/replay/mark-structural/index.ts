// The structural marks of the replay kit: `span` (an interval bar) and `pulse` (a signal on an edge).
export { default as Span } from './Span.svelte';
export { spanBox } from './span';
export { default as Pulse } from './Pulse.svelte';
export { along, pulseFade, pulseTrail } from './pulse';
export type { Pt } from './pulse';
