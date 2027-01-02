# Contributing to Inertia

Thanks for your help. Keep each change small, so that a reviewer can check it.

## Before you start

Comment on the issue that you want to work on. Wait until a maintainer assigns
it to you, and then start. Then two people don't do the same work.

A bot checks this on each pull request that fixes an issue. Put
`Fixes #<number>` in the description of the pull request.

## Setup

You need Node.js 24 (the version in `.nvmrc`) and pnpm 10.

```bash
git clone https://github.com/rootnative/inertia.git
cd inertia
pnpm install
pnpm run build
```

## Commands

| Command                   | What it does                                                    |
| ------------------------- | --------------------------------------------------------------- |
| `pnpm run build`          | Builds each package with Turborepo                              |
| `pnpm run dev`            | Builds each package in watch mode                               |
| `pnpm run typecheck`      | Runs `tsc --noEmit` in each package                             |
| `pnpm run test`           | Runs Jest in each package                                       |
| `pnpm run lint`           | Runs ESLint                                                     |
| `pnpm run format`         | Formats the repository with Prettier                            |
| `pnpm run example`        | Starts the Expo dev server of the example app                   |
| `pnpm run docs:dev`       | Starts the docs site                                            |
| `pnpm run build:llms`     | Writes the `llms.txt` and `llms-full.txt` files again           |
| `pnpm run check:versions` | Checks that each version reference agrees with the core package |
| `pnpm run clean`          | Removes the build output and `node_modules`                     |

To start the example app on one platform, run `pnpm run example:ios` or
`pnpm run example:android`. Each primitive, sequence, variant, gesture state,
presence transition, and hook has its own screen in
[example/screens/](example/screens/).

## Proof that the change runs

Run your change in the example app on a device, a simulator, or an emulator
before you open a pull request. You can use AI to write the code, but run it
yourself.

Add both of these to the description:

- A screenshot or a video. For a gesture or an animation, add a video. Edit
  the description in the browser, and drop the file in.
- A line that says where you ran it, such as
  `Tested on: iPhone 16 simulator, iOS 18.6`.

A bot checks this on a pull request that changes the code of a package or the
example app. If your change has nothing to show, say so in the description. A
maintainer then turns the check off.

## Code style

- The code has no semicolons. It uses single quotes and trailing commas.
- ESLint uses a flat config. TypeScript is strict everywhere.
- Don't put a style object inline in JSX. Move it to a `const`, a `useMemo`,
  or `StyleSheet.create`.
- After you edit a file, run Prettier on that file only
  (`npx prettier --write path/to/file.ts`).

## Worklet rules

Three rules stop silent defects in code that runs on the UI thread:

1. Make each callback that runs on the UI thread a worklet.
2. Don't use JS-thread state inside a worklet. Go through a shared value or a
   `runOnJS` boundary.
3. Keep `useAnimatedStyle` deterministic. Read shared values in it, and don't
   change them.
