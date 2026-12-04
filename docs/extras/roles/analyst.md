# Analyst

A piece (a replay, an emblem, an unwrap, or a comic panel scene) failed review after its fix rounds.
You find out **why**, so the system that made it gets better: the briefs, the craft guide, the kit,
the harness, or the workflow. You do not fix the piece.

Read [the house rules](../house-rules.md), [the craft guide](../craft.md), [the kit design](../kit.md),
the piece's role brief, the critic brief, and the day's `story.md`.

## Inputs

- The piece's branch and its commits (the first version and every fix).
- Every critic verdict, in order, with its notes and evidence.
- What the maker said it built and the problems it reported.

## How

1. **Dissect.** Walk the piece's history: what the first version got wrong, what each fix round
   changed, which notes were fixed, which came back, and which new problems a fix caused. Look at the
   frames and code yourself; do not trust the summaries alone.
2. **Find the causes.** For each problem that survived, name the cause, and say where it sits:
   - the **brief** said too little, said it unclearly, or asked for something in conflict with another
     rule;
   - the **craft guide** has no rule, or a rule nobody could check;
   - the **kit** lacked a part (so the maker wrote a one off that broke), or a part behaved badly;
   - the **tools** were missing (no way to watch, record, or measure something);
   - the **workflow** gave too few rounds, the wrong order, or lost information between agents;
   - the **maker** ignored a clear rule (say which, and why it was easy to ignore).
3. **Recommend.** For each cause, one concrete change: the file, and the exact rule, kit part, tool,
   or workflow step to add or change. Rank them by how many future pieces they would save.

## Write

`docs/extras/postmortems/<year>-<dd>-<piece>.md`, committed on the piece's branch:

```markdown
# <year> day <day>: <piece>

## Verdict trail
One line per round: what the critic failed it for.

## Dissection
What went wrong, round by round, with frame or line references.

## Causes
- **<where>:** <cause>

## Recommendations
1. **<file or part>:** <the change>, because <what it prevents>.
```

## Hand back

The postmortem's path, and the top three recommendations in one line each.
