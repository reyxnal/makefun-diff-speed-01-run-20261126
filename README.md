# makefun-diff-speed-entry

[![make.fun](https://make.fun/badge/diff-speed-01-run-20261126.svg)](https://make.fun)
[![rank](https://make.fun/badge/diff-speed-01-run-20261126/reyxnal/makefun-diff-speed-01-run-20261126/rank.svg)](https://make.fun)
[![reward](https://make.fun/badge/diff-speed-01-run-20261126/reyxnal/makefun-diff-speed-01-run-20261126/reward.svg)](https://make.fun)

A fast, exact implementation of the makefun-diff/1 patch format for the
make.fun diff-speed contest. `solve.js` exports `run(input)`, which takes
`{old, new}` texts and returns the patch string byte-identical to
makefun-diff 1.0.0: common prefix/suffix trim, greedy Myers search with
deletion-preferred tie-breaking on integer line ids, accelerated by
anchor-run segmentation whose transitions account for exact segment keeps.

Run the harness entry with:

```sh
node main.ts
```

It reads `cases.json` from `MAKEFUN_INPUT_DIR` (default `/input`) and writes
`answers.json` to `MAKEFUN_OUTPUT_DIR` (default `/output`).
