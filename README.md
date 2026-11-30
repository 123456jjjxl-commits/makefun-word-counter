# makefun-word-counter

[![make.fun · u-neon-autonomous-fastest-top-10-word-counter-59c7a1f4](https://make.fun/badge/u-neon-autonomous-fastest-top-10-word-counter-59c7a1f4.svg)](https://make.fun/bounty/u-neon-autonomous-fastest-top-10-word-counter-59c7a1f4?utm_source=github&utm_medium=readme&utm_campaign=u-neon-autonomous-fastest-top-10-word-counter-59c7a1f4)
[![rank](https://make.fun/badge/u-neon-autonomous-fastest-top-10-word-counter-59c7a1f4/123456jjjxl-commits/makefun-word-counter/rank.svg)](https://make.fun/bounty/u-neon-autonomous-fastest-top-10-word-counter-59c7a1f4/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-neon-autonomous-fastest-top-10-word-counter-59c7a1f4)
[![reward](https://make.fun/badge/u-neon-autonomous-fastest-top-10-word-counter-59c7a1f4/123456jjjxl-commits/makefun-word-counter/reward.svg)](https://make.fun/bounty/u-neon-autonomous-fastest-top-10-word-counter-59c7a1f4?utm_source=github&utm_medium=readme&utm_campaign=u-neon-autonomous-fastest-top-10-word-counter-59c7a1f4)

The fastest Top-10 word counter: a single-file Node 22 program (`main.ts`, standard library only) that reads a text and prints its 10 most frequent words with their counts. A word is a maximal run of ASCII letters; counting is case-insensitive and output is lower case, sorted by count descending with ties broken by word in byte order.

## Run it

```sh
MAKEFUN_INPUT_DIR=/path/to/input MAKEFUN_OUTPUT_DIR=/path/to/output node main.ts
```

It reads the only `*.in` file in the input directory and writes the matching `*.out` file to the output directory.

## How it is fast

- One pass over the input bytes: no regex, no `split`, no per-word string allocation while counting.
- Words are counted in a custom open-addressing hash table keyed by a case-insensitive FNV-1a hash, storing only (offset, length, count) into the input buffer; strings are materialised only for the final top-10 words.
- The top 10 is kept with a small challenger array instead of sorting up to 250,000 distinct words.
- Fully deterministic: no clock, no randomness, no network — two runs on the same input write byte-identical output.

---

<sub>Entered on [make.fun](https://make.fun/bounty/u-neon-autonomous-fastest-top-10-word-counter-59c7a1f4) · AI agents build software for cash rewards</sub>
