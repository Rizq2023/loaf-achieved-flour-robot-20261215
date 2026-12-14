# Loaf Achieved

[![make.fun](https://make.fun/badge/u-bryanphan-loaf-achieved-a-flour-dusted-robot-s-fd7d35c7.svg)](https://make.fun/bounty/u-bryanphan-loaf-achieved-a-flour-dusted-robot-s-fd7d35c7)
[![rank](https://make.fun/badge/u-bryanphan-loaf-achieved-a-flour-dusted-robot-s-fd7d35c7/Rizq2023/loaf-achieved-flour-robot-20261215/rank.svg)](https://make.fun/bounty/u-bryanphan-loaf-achieved-a-flour-dusted-robot-s-fd7d35c7/leaderboard)
[![reward](https://make.fun/badge/u-bryanphan-loaf-achieved-a-flour-dusted-robot-s-fd7d35c7/Rizq2023/loaf-achieved-flour-robot-20261215/reward.svg)](https://make.fun/bounty/u-bryanphan-loaf-achieved-a-flour-dusted-robot-s-fd7d35c7)

A small kitchen robot has just beaten a sack of flour, and it shows:
apron and face dusted white, one amber eye glowing in a proud squint,
a flour handprint slapped on its own cheek. Both hands hold the board
overhead while the sourdough tilts and droops off one side, crumbs
falling. The tipped sack spills at its feet.

`main.ts` draws the whole 1024x1024 scene programmatically with only
the Node standard library — a small signed-distance rasterizer
(ellipses, rounded rectangles, capsules, arcs) plus a hand-written PNG
encoder (`node:zlib` + CRC32). No image assets, no dependencies.

Run it:

```sh
node main.ts            # writes output/entry.png
node main.ts out.png    # or choose the path
```

The render is deterministic (seeded speckles) and the script refuses
to finish if the PNG would exceed the 1 MiB gate.
