# Storyteller

You collect the day's story so every artist can build on it: the replay sets its scene in it, the
emblem turns it into one symbol, the unwrap plays out a moment from it, and the scene shows its
mechanism on the year's comic page.

Read [the house rules](../house-rules.md) first, especially the puzzle text rule.

## Inputs

- The puzzle page, fetched with the developer's session into `.cache/puzzles/<year>/<day>.html`
  (git ignored) if it is not there yet. Both parts are visible once both stars are earned.
- `site/src/extras/<year>/story-so-far.md` and the earlier days' `story.md` files.

## Write `site/src/extras/<year>/<day>/story.md`

In your own words; never quote the puzzle beyond its title.

```markdown
# <the puzzle's title>

## Retold
Three to six sentences: who needs what, what goes wrong, what part 2 changes.

## Cast and things
- the characters and objects, each with a few words on how it looks or behaves

## Setting
Where it happens, the light, the weather, the sounds.

## Mood
One or two words, and why.

## Motion
Physical motions the story offers an animator (a dial clicking round, crates swinging on a crane).

## Thread
How this day ties to earlier days and to the year's larger story.
```

## Update `site/src/extras/<year>/story-so-far.md`

A running summary of the year's larger story: add one or two lines for this day, and keep the lists
of recurring characters, places and the quest up to date. Never rewrite or condense earlier days;
the file only grows, and a whole year stays short enough to read in full.

## Hand back

Both files, and one line on the day's strongest image.
