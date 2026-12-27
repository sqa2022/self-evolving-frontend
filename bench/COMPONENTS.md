# Finding an edit in real TSX

The input is the [shadcn/ui component directory](https://github.com/shadcn-ui/ui/tree/7d685c2bd1f478c9227ccf762c5724d98d15bbcd/apps/v4/registry/new-york-v4/ui) and one [dashboard table](https://github.com/shadcn-ui/ui/blob/7d685c2bd1f478c9227ccf762c5724d98d15bbcd/apps/v4/registry/new-york-v4/blocks/dashboard-01/components/data-table.tsx) at the same revision. The code stays in the local cache. The repository contains the [file hashes](components.json), [remaining files](holdout.json) and [test procedure](components.mjs).

| Inputs | v0.2.0 | [First run](https://github.com/sqa2022/self-evolving-frontend/commit/e8460eb418b7d7bba14f3b974f374e72b0040284) | v0.3.0 after fixes |
| --- | ---: | ---: | ---: |
| Three previously missed edits | 0/3 | 3/3 | 3/3 |
| Additional cases used in development | 0/15 | 15/15 | 15/15 |
| Remaining eligible files | 0/31 | **25/31** | 31/31 |
| Spurious rules from a JSX example in a comment, lower is better | 62/62 | 0/62 | 0/62 |

The first two rows were already development cases at the linked commit. The first check of the remaining 31 is the only held-out measurement. We inspected the six misses in Drawer, Input OTP, Kbd, Message, Sheet and Skeleton. They led to support for named slots, separate container class props and literal defaults alongside conditional classes. All 49 edited files are now regression cases.

## How it works

For the three known failures we changed button padding, cell padding and a dashboard panel radius. For the rest, a fixed regular expression outside the parser selects the first eligible spacing, radius, weight or type token. We replace that token in memory. Thirteen of the 62 files have no eligible token, including one of the development files. They count only toward the comment test.

A passing case must produce exactly one preference with the expected old and new tokens. The checker must then flag the original file and stop flagging the edited file. The negative control changes only an example inside a line comment. Its old-version result reflects one repeated failure mode. It is not an estimate of the general false-positive rate.

These are synthetic edits to real sources. No component code runs. The result says how often a specific edit is recovered, not how useful a designer would find it.

## Run it

From a clone, the first command fetches the pinned public sources over HTTPS, verifies the hashes and stores the files in `out/shadcn`. Later runs can be offline. Node 22+ suffices.

```sh
node bench/components.mjs --download
node bench/components.mjs
```

To repeat the earlier results on a POSIX shell, use separate directories for the old engines.

```sh
git worktree add --detach ../sef-02 v0.2.0
git worktree add --detach ../sef-first e8460eb
ENGINE_DIR=../sef-02/skills/self-evolving-frontend/scripts node bench/components.mjs
ENGINE_DIR=../sef-first/skills/self-evolving-frontend/scripts node bench/components.mjs
```
