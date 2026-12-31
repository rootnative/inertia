# Changelog

All notable changes to `@rootnative/inertia-gestures` are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions follow modified semver: a breaking change bumps the middle digit (`0.1.0`), and fixes and additions bump the last digit (`0.0.2`).

This package ships in lockstep with `@rootnative/inertia` — version numbers track the core release that introduced or last touched the adapter.

## [Unreleased]

## [0.1.6] - 2026-12-31

**Lockstep version bump** alongside `@rootnative/inertia@0.1.6`. No change in this adapter. The `@rootnative/inertia` peer range moves to `>=0.1.6 <0.2.0`.

## [0.1.5] - 2026-12-24

**Lockstep version bump** alongside `@rootnative/inertia@0.1.5`. No change in this adapter. `useDrag`, `useSwipe` and `usePan` follow a change of the reduce-motion setting while the app runs, through core. The `@rootnative/inertia` peer range moves to `>=0.1.5 <0.2.0`.

## [0.1.4] - 2026-12-22

### Changed

- **`useDrag`, `useSwipe` and `usePan` follow `<MotionConfig reducedMotion>`.** Under reduced motion, a release lands at its target at once, and `usePan` stops where the finger leaves it, with no momentum. `onSwipeEnd` still fires, with `finished: true`. Before, only the reduce-motion setting of the OS applied, through Reanimated, and the `never` and `always` modes had no effect on a release.

## [0.1.3] - 2026-12-18

**Lockstep version bump** alongside `@rootnative/inertia@0.1.3`, which accepts Expo SDK 57 again. No change in this adapter, and it doesn't accept Expo SDK 57: it needs Gesture Handler 3, and SDK 57 bundles Gesture Handler 2. The `@rootnative/inertia` peer range moves to `>=0.1.3 <0.2.0`.

## [0.1.2] - 2026-12-17

### Added

- **The package accepts the runtime of Expo SDK 59.** The peer ranges take React Native 0.89 and Reanimated 4.8, next to React Native 0.88 and Reanimated 4.7. No API changed.

## [0.1.1] - 2026-12-16

### Fixed

- **The links of the README work on the npm page.** The license link and the links to the other Inertia packages were relative, and npm can't follow a relative link. They're full URLs now.

## [0.1.0] - 2026-12-15

**Lockstep version bump** alongside `@rootnative/inertia@0.1.0` (a breaking change in `@rootnative/inertia-svg`, and an SVG rule in the static-export guard). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.1.0 <0.2.0`.

### Changed

- **Update every `@rootnative/inertia` package to `0.1.0` at the same time.** An adapter at `0.0.x` declares `@rootnative/inertia <0.1.0`, so it doesn't accept this core, and this adapter doesn't accept a core at `0.0.x`.

## [0.0.31] - 2026-12-15

**Lockstep version bump** alongside `@rootnative/inertia@0.0.31` (fixes and a deprecation in `@rootnative/inertia-svg`). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.31 <0.1.0`.

### Changed

- **The links to the docs go to `rootnative.org/inertia`.** The npm homepage of the package goes there too. It pointed to the GitHub repository.

## [0.0.30] - 2026-11-22

**Lockstep version bump** alongside `@rootnative/inertia@0.0.30` (documentation fixes). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.30 <0.1.0`.

## [0.0.29] - 2026-11-13

**Lockstep version bump** alongside `@rootnative/inertia@0.0.29` (on web, a `layoutId` target no longer shows at its new place for one frame before it moves)). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.29 <0.1.0`.

## [0.0.28] - 2026-11-08

**Lockstep version bump** alongside `@rootnative/inertia@0.0.28` (`useHideOnScroll` starts again when its offset source changes). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.28 <0.1.0`. The README and `llms.txt` use plainer wording, with the same API and facts.

## [0.0.27] - 2026-11-05

**Lockstep version bump** alongside `@rootnative/inertia@0.0.27` (`useScroll` returns the end of the content as `maxScrollX` and `maxScrollY`, and `useSpring` reads a shared value target during the first render only). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.27 <0.1.0`.

## [0.0.26] - 2026-11-03

### Documentation

- **`useDrag` and `usePan` say what a change of `constraints` does.** A new value applies from the next gesture. An element at rest outside the new bounds stays there, and it jumps at the first move of the next gesture. The docs say to write `dragX` / `dragY` (or `panX` / `panY`) when you change the bounds, for example after a rotate changes the width of a measured track.

### Changed

- The `@rootnative/inertia` peer range moves to `>=0.0.26 <0.1.0`, in lockstep.

## [0.0.25] - 2026-11-02

**Lockstep version bump** alongside `@rootnative/inertia@0.0.25` (a `layoutId` swap in one render animates on a slow device). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.25 <0.1.0`.

## [0.0.24] - 2026-10-31

### Fixed

- **`useDrag` springs an `elastic` overshoot back inside its `constraints` on release.** With `elastic` above 0, a drag past a bound stretched the element past it, and the element stayed there after release until the next drag. The docs promised a Framer Motion feel, and that feel includes the return. Now an axis that lands past `constraints` and gets no transition from `onRelease` springs back to the nearest bound, with the default spring and the release velocity. A transition that `onRelease` returns for an axis still replaces the spring back on that axis, and an axis that lands inside the bounds stays where it landed, as before. `useTouchDrag` in `@rootnative/inertia` gets the same fix.

### Changed

- The `@rootnative/inertia` peer range moves to `>=0.0.24 <0.1.0`, in lockstep.

## [0.0.23] - 2026-10-31

**Lockstep version bump** alongside `@rootnative/inertia@0.0.23` (the `useHideOnScroll` hook, a 0↔1 shared value from the direction of a scroll). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.23 <0.1.0`.

## [0.0.22] - 2026-10-29

**Lockstep version bump** alongside `@rootnative/inertia@0.0.22` (`<Presence>` removes a departing child that holds no `Motion.*`). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.22 <0.1.0`.

## [0.0.21] - 2026-10-26

**Lockstep version bump** alongside `@rootnative/inertia@0.0.21` (`useSpring` and `useInView` no longer cause a Reanimated warning on native). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.21 <0.1.0`.

## [0.0.20] - 2026-10-23

### Changed

- **The supported band is Expo SDK 58.** The peer ranges are `react >=19.3.0 <20.0.0`, `react-native >=0.88.0 <0.89.0`, `react-native-reanimated >=4.7.0 <4.8.0` and `react-native-gesture-handler >=3.3.0 <4.0.0`. SDK 57 stays on `0.0.19`. See the `@rootnative/inertia` entry for the reason.
- **`useDrag`, `useSwipe` and `usePan` build their gesture with the Gesture Handler 3 hook API.** Each hook calls `usePanGesture` on a memoized config instead of the `Gesture.Pan()` builder, which Gesture Handler 3 marks as deprecated. The returned `gesture` is the `PanGesture` of that hook; pass it to `<GestureDetector>` as before. The lifecycle callbacks moved to the new names (`onActivate`, `onUpdate`, `onDeactivate`, `onFinalize`) with no change in when they fire. **Breaking for one case:** the legacy composition helpers (`Gesture.Simultaneous`, `Gesture.Race`, `Gesture.Exclusive`) do not accept a hook gesture. Compose with the Gesture Handler 3 composition hooks instead.

## [0.0.19] - 2026-10-17

**Lockstep version bump** alongside `@rootnative/inertia@0.0.19` (`focusVisible` follows the browser `:focus-visible` on web, and a control that mounts disabled starts at its `useGestureLayer` `disabled` layer). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.19 <0.1.0`.

## [0.0.18] - 2026-10-08

**Lockstep version bump** alongside `@rootnative/inertia@0.0.18` (the config keys of a mixed transition map are now its default, and core exports `transitionForKey`). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.18 <0.1.0`.

## [0.0.17] - 2026-10-03

**Lockstep version bump** alongside `@rootnative/inertia@0.0.17` (an exiting `<Presence>` child now waits for every nested `Motion.*` exit). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.17 <0.1.0`.

## [0.0.16] - 2026-10-03

**Lockstep version bump** alongside `@rootnative/inertia@0.0.16` (the missing-plugin check now runs in production builds, and a `layoutId` source measures its node as it unmounts). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.16 <0.1.0`.

## [0.0.15] - 2026-10-02

**Lockstep version bump** alongside `@rootnative/inertia@0.0.15` (a `layoutId` FLIP on web now starts from the source: Inertia reads the DOM rect synchronously instead of waiting on react-native-web's deferred `measureInWindow`). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.15 <0.1.0`.

## [0.0.14] - 2026-09-29

**Lockstep version bump** alongside `@rootnative/inertia@0.0.14` (a mounted `layoutId` source no longer expires, and a new Types page documents every type that the root entry exports). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.14 <0.1.0`.

## [0.0.13] - 2026-09-26

### Changed

- **Breaking: the `react-native-gesture-handler` peer range is `>=2.30.0 <3.0.0`.** It was `>=2.0.0`, an open floor far below the `~2.32.0` this package develops against. The floor is what Expo SDK 55 bundles, the oldest SDK the `react-native >=0.83.0 <0.87.0` range admits, and the ceiling is the next major. A range promises every version it admits, and nothing here was ever tested below the dev pin. SDK 55 bundles `~2.30.0`, SDK 56 `~2.31.1`, SDK 57 `~2.32.0`, so a project on any of them is inside the range. The ceiling excludes RNGH 3, where `Gesture.Pan()` is deprecated and this adapter has not run.

- The `@rootnative/inertia` peer range moves to `>=0.0.13 <0.1.0`, in lockstep.

## [0.0.12] - 2026-09-13

**Lockstep version bump** alongside `@rootnative/inertia@0.0.12` (a static-export guard that keeps a pre-rendered page from shipping blank, the `useInView` hook, a `pointerHandlers` bag on `useGesture` for non-interactive surfaces, and `useMotionValue` widened to hold any shared-value type). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.12 <0.1.0`.

## [0.0.11] - 2026-09-09

### Changed

- **Breaking: the peer ranges are narrowed to the Expo SDK 57 band.** `react` is now `>=19.2.3 <20.0.0`, `react-native` is `>=0.83.0 <0.87.0`, and `react-native-reanimated` is `>=4.5.0 <4.6.0`. This adapter tracks the band that `@rootnative/inertia` declares, so the two cannot disagree and no consumer can install a pair that resolves to different runtimes. The reason the band is this narrow is in the core changelog: each peer range resolves on its own, so a range wide enough for both SDK 54 and SDK 57 also admits `react-native 0.81` with Reanimated `4.6`, which cannot install.

  Migration: move the app to Expo SDK 57 (React `19.2.3`, React Native `0.86.3`, Reanimated `4.5.1`, Worklets `0.10.1`). A project on SDK 54 stays on `0.0.10`. `react-native-gesture-handler` keeps its own floor, because its version relationship is with the Expo SDK and not with this adapter.

## [0.0.10] - 2026-09-06

### Fixed

- **`useDrag` and `useSwipe` no longer rebuild their gesture when an inline callback changes identity.** `onDragStart` / `onDragEnd` (`useDrag`) and `onSwipe` / `onSwipeEnd` (`useSwipe`) were dependencies of the gesture memo, so a callback written inline in the options rebuilt the `Pan` gesture on every render, and `<GestureDetector>` re-attached it. The JS-thread callbacks are now reached through stable wrappers (`useLatestCallback`) that always call the latest function; the worklet callbacks (`onRelease`, `onCommit`) stay direct dependencies because a worklet must capture them as-is. Found by the `1.0.0` readiness audit (2026-09-05), Phase 3.

- **`useSwipe`'s decay `releaseTransition` warning fires once per name, not once per render.** Found by the `1.0.0` readiness audit (2026-09-05), Phase 3.

### Changed

- **The `@rootnative/inertia` peer range has an upper bound: `>=0.0.9 <0.1.0`.** Pre-`1.0.0`, a minor bump of core is where a breaking change lands, so this adapter must not accept it. Enforced by `check:versions`. Found by the `1.0.0` readiness audit (2026-09-05), Phase 3.

- `useDrag`, `usePan`, and `useSwipe` return the `animatedStyle` from core's new `useTranslateStyle`, and `useDrag` applies its constraints through core's exported `applyBounds`. Same behaviour, one implementation. Both come from `@rootnative/inertia`, so this adapter needs the core release that ships them; the lockstep release carries both.

### Added

- Tests for `useDrag`'s `onDragStart` and decay release branch, `usePan`'s `withDecay` config (velocity, deceleration, clamp widening), and gesture identity across inline callback changes.

## [0.0.9] - 2026-08-22

**Lockstep version bump** alongside `@rootnative/inertia@0.0.9` (`useInterpolatedStyle` types its return against the map it was given, so a `style` array no longer needs a cast). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.9`.

## [0.0.8] - 2026-08-16

### Added

- **`useSwipe` snap-back is configurable: `releaseTransition`.** The reset to zero after a release was a hard-coded `withSpring(0)` — it could not join a design-token motion system, and it dropped the release velocity, so a flick that stopped short of the threshold reset as if the finger had been still. The option accepts a spring / timing / no-animation config inline, or a `TransitionName` registered on the nearest `<MotionConfig transitions={...}>`. The release velocity is passed into a spring automatically (unless the config sets `velocity` itself), on both the default spring and a configured one. Decay is excluded — the snap-back always targets zero and decay has no target; a name that resolves to a decay config dev-warns and falls back to the default spring.

- **`useSwipe` commit exit: `onCommit` + `onSwipeEnd`.** The hook always sprang back to zero, which is right for swipe-to-delete and wrong for a card deck — a committed card must continue in the swipe direction and leave the screen, and consumers were rebuilding that with a parallel translation layer, an animation-end handler, and a safety timer. `onCommit` is a UI-thread worklet that fires when the gesture commits and returns per-axis release transitions (the same `ReleaseResult` shape as `useDrag`'s `onRelease`) to run **instead of** the snap-back; an omitted axis or a `void` return snaps back as usual. `onSwipeEnd(direction, { finished })` fires on the JS thread when the committed swipe's release animation settles — the commit exit if one ran, the snap-back otherwise — which is the "card is gone, advance the deck" moment `onSwipe` (fired at release) cannot give. It does not fire for a release that did not commit.

- **`useSwipe` returns `reset()`.** Snaps both shared values back to zero with no animation, cancelling anything in flight. After a commit exit the values stay at the exit target; call `reset()` when the next card takes over the same mounted component. A keyed remount gets fresh values and doesn't need it.

- New exported type: `SnapBackTransition` (the `releaseTransition` shapes). Requires `@rootnative/inertia` >=0.0.8 — the settle callback rides a new third parameter on core's `buildReleaseAnimation`.

## [0.0.7] - 2026-08-14

**Lockstep version bump** alongside `@rootnative/inertia@0.0.7` (`Motion.FlatList`, a virtualized animated scroller, and `gesture={{ pressed }}` responding to a mouse on web). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.7`.

## [0.0.6] - 2026-08-08

**Lockstep version bump** alongside `@rootnative/inertia@0.0.6` (`boxShadow` animates under the default spring transition, and colour keys can animate away from their resting default). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.6`.

## [0.0.5] - 2026-07-31

**Lockstep version bump** alongside `@rootnative/inertia@0.0.5` (40 layout and text-metric keys join the `animate` surface, `AnimateStyle<C>` narrows to reject keys the runtime doesn't drive, and reduced motion is no longer bypassable by a sequence step's own `type`). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.5`.

## [0.0.4] - 2026-07-29

**Lockstep version bump** alongside `@rootnative/inertia@0.0.4` (`boxShadow` on the `animate` surface, plus window-coordinate measurement and a style carry for `layoutId` shared-element transitions). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.4`.

## [0.0.3] - 2026-07-25

**Lockstep version bump** alongside `@rootnative/inertia@0.0.3` (correctness fixes to the resting-value base, `<Presence>` ordering and unmount, endless-repeat completion counters, `useColorCascade`, `useAnimator`, and the `layoutId` registry). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.3`.

## [0.0.2] - 2026-07-24

**Lockstep version bump** alongside `@rootnative/inertia@0.0.2` (the value-layer interpolation hooks). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.2`.

## [0.0.1] - 2026-07-23

**First stable release**, in lockstep with `@rootnative/inertia@0.0.1`. An optional adapter on `react-native-gesture-handler`: `useDrag`, whose `onRelease` worklet returns a transition for each axis (a snap spring, or a decay with bounds), and `useSwipe` and `usePan`. Each one works with any `Motion.*` primitive through `<GestureDetector>`. The core needs no gesture-handler dependency.

[unreleased]: https://github.com/rootnative/inertia/compare/core+gestures+gradients+svg@0.1.6...HEAD
[0.1.6]: https://github.com/rootnative/inertia/releases/tag/core+gestures+gradients+svg@0.1.6
[0.1.5]: https://github.com/rootnative/inertia/releases/tag/core+gestures+gradients+svg@0.1.5
[0.1.4]: https://github.com/rootnative/inertia/releases/tag/core+gestures+gradients+svg@0.1.4
[0.1.3]: https://github.com/rootnative/inertia/releases/tag/core+gestures+gradients+svg@0.1.3
[0.1.2]: https://github.com/rootnative/inertia/releases/tag/core+gestures+gradients+svg@0.1.2
[0.1.1]: https://github.com/rootnative/inertia/releases/tag/core+gestures+gradients+svg@0.1.1
[0.1.0]: https://github.com/rootnative/inertia/releases/tag/core+gestures+gradients+svg@0.1.0
[0.0.31]: https://github.com/rootnative/inertia/releases/tag/core+gestures+gradients+svg@0.0.31
[0.0.30]: https://github.com/rootnative/inertia/releases/tag/core+gestures+gradients+svg@0.0.30
[0.0.29]: https://github.com/rootnative/inertia/releases/tag/core+gestures+gradients+svg@0.0.29
[0.0.28]: https://github.com/rootnative/inertia/releases/tag/core+gestures+gradients+svg@0.0.28
[0.0.27]: https://github.com/rootnative/inertia/releases/tag/core+gestures+gradients+svg@0.0.27
[0.0.26]: https://github.com/rootnative/inertia/releases/tag/core+gestures+gradients+svg@0.0.26
[0.0.25]: https://github.com/rootnative/inertia/releases/tag/core+gestures+gradients+svg@0.0.25
[0.0.24]: https://github.com/rootnative/inertia/releases/tag/core+gestures+gradients+svg@0.0.24
[0.0.23]: https://github.com/rootnative/inertia/releases/tag/core+gestures+gradients+svg@0.0.23
[0.0.22]: https://github.com/rootnative/inertia/releases/tag/core+gestures+gradients+svg@0.0.22
[0.0.21]: https://github.com/rootnative/inertia/releases/tag/core+gestures+gradients+svg@0.0.21
[0.0.20]: https://github.com/rootnative/inertia/releases/tag/core+gestures+gradients+svg@0.0.20
[0.0.19]: https://github.com/rootnative/inertia/releases/tag/core+gestures+gradients+svg@0.0.19
[0.0.18]: https://github.com/rootnative/inertia/releases/tag/core+gestures+gradients+svg@0.0.18
[0.0.17]: https://github.com/rootnative/inertia/releases/tag/core+gestures+gradients+svg@0.0.17
[0.0.16]: https://github.com/rootnative/inertia/releases/tag/core+gestures+gradients+svg@0.0.16
[0.0.15]: https://github.com/rootnative/inertia/releases/tag/core+gestures+gradients+svg@0.0.15
[0.0.14]: https://github.com/rootnative/inertia/releases/tag/core+gestures+gradients+svg@0.0.14
[0.0.13]: https://github.com/rootnative/inertia/releases/tag/core+gestures+gradients+svg@0.0.13
[0.0.12]: https://github.com/rootnative/inertia/releases/tag/core+gestures+gradients+svg@0.0.12
[0.0.11]: https://github.com/rootnative/inertia/releases/tag/core+gestures+gradients+svg@0.0.11
[0.0.10]: https://github.com/rootnative/inertia/releases/tag/core+gestures+gradients+svg@0.0.10
[0.0.9]: https://github.com/rootnative/inertia/releases/tag/core+gestures+gradients+svg@0.0.9
[0.0.8]: https://github.com/rootnative/inertia/releases/tag/core+gestures+gradients+svg@0.0.8
[0.0.7]: https://github.com/rootnative/inertia/releases/tag/core+gestures+gradients+svg@0.0.7
[0.0.6]: https://github.com/rootnative/inertia/releases/tag/core+gestures+gradients+svg@0.0.6
[0.0.5]: https://github.com/rootnative/inertia/releases/tag/core+gestures+gradients+svg@0.0.5
[0.0.4]: https://github.com/rootnative/inertia/releases/tag/core+gestures+gradients+svg@0.0.4
[0.0.3]: https://github.com/rootnative/inertia/releases/tag/core+gestures+gradients+svg@0.0.3
[0.0.2]: https://github.com/rootnative/inertia/releases/tag/core+gestures+gradients+svg@0.0.2
[0.0.1]: https://github.com/rootnative/inertia/releases/tag/core+gestures+gradients+svg@0.0.1
