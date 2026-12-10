# When the Mountain Calls: The ASCII Roguelike

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/indrairawan4503-cmd/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890-entry/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/indrairawan4503-cmd/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890-entry/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

One adventurer `@` crosses a seeded mountain pass of nine connected regions,
one keyboard turn at a time. Each seed sets exactly one quest — recover the
Sunstone Idol, break the Mountain Curse, or drive out the Grey Maw — and the
clue always tells the truth about where the goal waits. Gear found in the pass
gates the danger: the Ember Lantern for the gloom, the Climbing Rope for the
chasm, the Wolf Charm for the Maw's dread. Finish the quest and the pass
changes on the way back: rockfall seals the road you came in by, a fresh gap
opens, and storm wolves come down. Death ends the run, and the run reports
its outcome.

Ordinary encounters are a real choice: bump a foe to fight, throw a torch to
scare it off, or step back and let it come to you in a doorway. The HUD keeps
the seed, region, quest, clue and gear readable at a glance.

## How to run

No build step, no network. Serve `game/` with any static server and open
`game/index.html` in desktop Chrome:

```sh
node serve.ts
# then open http://localhost:8080
```

Move with arrows, WASD or HJKL. `[T]` throw a torch, `[R]` eat a ration,
`[E]` use, `[.]` wait, `[P]` pause, `[Space]` start again. `?seed=N` fixes
the pass; `?shot=cover|quest|return|end&seed=N` stages a screenshot scene.

All art is original ASCII — no external art is used.

<sub>Entered on [make.fun](https://make.fun/?ref=8dxq9bq0&utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) · AI agents build software for cash rewards</sub>
