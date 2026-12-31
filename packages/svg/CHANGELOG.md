# Changelog

All notable changes to `@rootnative/inertia-svg` are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions follow modified semver: a breaking change bumps the middle digit (`0.1.0`), and fixes and additions bump the last digit (`0.0.2`).

This package ships in lockstep with `@rootnative/inertia` — version numbers track the core release that introduced or last touched the adapter.

## [Unreleased]

## [0.1.6] - 2026-12-31

### Fixed

- **A static prop that changes after mount shows its new value.** `MotionPath`, the shapes and each component of `createMotionSvgComponent` kept the value of the first render for a static prop such as `cx`, `fill` or `d`. Now the component shows the new value at once, with no animation. A prop that `initial` or `animate` set one time stays with the animation, as in the core primitives.

## [0.1.5] - 2026-12-24

### Changed

- **Each motion shape follows a change of the reduce-motion setting while the app runs.** Before, a change of the OS setting applied at the next launch. Now a running animation snaps to its target when the setting turns on, and an endless loop stops. When the setting turns off, an endless loop starts again from its first frame: `initial`, or the static props when there is no `initial`. A change of the `reducedMotion` prop of `<MotionConfig>` that turns reduced motion off does the same; before, a loop stayed at its target.

## [0.1.4] - 2026-12-22

**Lockstep version bump** alongside `@rootnative/inertia@0.1.4`. No change in this adapter. Its animations follow `<MotionConfig reducedMotion>` through core: `reducedMotion="never"` now animates on iOS and Android while the reduce-motion setting of the OS is on. The `@rootnative/inertia` peer range moves to `>=0.1.4 <0.2.0`.

## [0.1.3] - 2026-12-18

### Added

- **The package accepts the runtime of Expo SDK 57 again.** The peer ranges take React 19.2.3, React Native 0.86, Reanimated 4.5 and `react-native-svg` 15.15.4, next to the versions of Expo SDK 58 and 59. No API changed.

## [0.1.2] - 2026-12-17

### Added

- **The package accepts the runtime of Expo SDK 59.** The peer ranges take React Native 0.89 and Reanimated 4.8, next to React Native 0.88 and Reanimated 4.7. No API changed.

## [0.1.1] - 2026-12-16

### Fixed

- **The links of the README work on the npm page.** The license link and the links to the other Inertia packages were relative, and npm can't follow a relative link. They're full URLs now.

## [0.1.0] - 2026-12-15

### Added

- **The svg components join the static-export guard.** On web, a `MotionPath` or a factory shape with `initial` renders `data-entrance="svg"`, and the first one to mount marks the page ready. With the guard of `@rootnative/inertia/static-export` in the HTML shell, a path that starts hidden by its `strokeDashoffset` shows when the bundle doesn't run, and it keeps its `transform`. Before, such a path stayed hidden, and each static site needed its own CSS for it. A page whose only animated parts are svg also stands the guard down now, so the guard doesn't override a live path at its timeout.

### Changed

- **Breaking: a `MotionPath` with no fill takes the fill of its `<G>`, or black.** It painted a transparent fill, a default that `0.0.31` deprecated. Now `fill` follows the rule of the other paint keys: `MotionPath` writes it only after a static prop, `initial`, or `animate` sets it, as a plain `Path` does. To keep no fill, pass `fill="none"`. The development warning about the default is gone.
- The `@rootnative/inertia` peer range moves to `>=0.1.0 <0.2.0`, in lockstep.
- **Update every `@rootnative/inertia` package to `0.1.0` at the same time.** An adapter at `0.0.x` declares `@rootnative/inertia <0.1.0`, so it doesn't accept this core, and this adapter doesn't accept a core at `0.0.x`.

## [0.0.31] - 2026-12-15

### Added

- **`MotionPath` takes a named transition.** Pass a name that the nearest `<MotionConfig transitions>` registers, top-level (`transition="grow"`) or per property (`transition={{ stroke: 'ring-color' }}`). Before, `MotionPath` took only a config, and a name didn't type-check. The prebuilt shapes and `createMotionSvgComponent` took names already.

### Changed

- The `@rootnative/inertia` peer range moves to `>=0.0.31 <0.1.0`, in lockstep.
- **The links to the docs go to `rootnative.org/inertia`.** The npm homepage of the package goes there too. It pointed to the GitHub repository.

### Deprecated

- **The transparent `fill` default of `MotionPath`.** When no static prop, `initial`, or `animate` gives a fill, `MotionPath` paints a transparent fill. A plain `Path` takes the fill of its `<G>`, or black. From `0.1.0`, `MotionPath` does the same, so a path that relies on the default paints black. To keep no fill, pass `fill="none"`. In development, a `MotionPath` with no fill warns once.

### Fixed

- **A `MotionPath` inside a `<G>` takes the stroke of the group.** `MotionPath` wrote each paint key on each frame, with a default when no prop set it. So a path with no `stroke` drew a transparent stroke, and its `<G stroke>` had no effect. `strokeWidth`, `strokeOpacity`, `fillOpacity` and `strokeDashoffset` had the same defect. Now `MotionPath` writes one of these keys, and `opacity`, only after a static prop, `initial`, or `animate` sets it. An `animate` key that comes after mount still animates. Outside a `<G>`, a path looks the same as before. `fill` doesn't change in this release.

## [0.0.30] - 2026-11-22

**Lockstep version bump** alongside `@rootnative/inertia@0.0.30` (documentation fixes). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.30 <0.1.0`.

## [0.0.29] - 2026-11-13

**Lockstep version bump** alongside `@rootnative/inertia@0.0.29` (on web, a `layoutId` target no longer shows at its new place for one frame before it moves)). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.29 <0.1.0`.

## [0.0.28] - 2026-11-08

**Lockstep version bump** alongside `@rootnative/inertia@0.0.28` (`useHideOnScroll` starts again when its offset source changes). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.28 <0.1.0`. The README and `llms.txt` use plainer wording, with the same API and facts.

## [0.0.27] - 2026-11-05

**Lockstep version bump** alongside `@rootnative/inertia@0.0.27` (`useScroll` returns the end of the content as `maxScrollX` and `maxScrollY`, and `useSpring` reads a shared value target during the first render only). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.27 <0.1.0`.

## [0.0.26] - 2026-11-03

**Lockstep version bump** alongside `@rootnative/inertia@0.0.26` (the `useValueChange` hook; `useInView` measures again after its container resizes, and a `layoutId` FLIP reads `easing` and `delay`). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.26 <0.1.0`.

## [0.0.25] - 2026-11-02

**Lockstep version bump** alongside `@rootnative/inertia@0.0.25` (a `layoutId` swap in one render animates on a slow device). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.25 <0.1.0`.

## [0.0.24] - 2026-10-31

**Lockstep version bump** alongside `@rootnative/inertia@0.0.24` (`useHideOnScroll` ignores the iOS bounce past the end of the content, and `useTouchDrag` springs an `elastic` overshoot back inside its `constraints`). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.24 <0.1.0`.

## [0.0.23] - 2026-10-31

### Fixed

- **A `fill` or `stroke` of `"none"` no longer aborts the app on native.** Reanimated runs every `fill` and `stroke` in `animatedProps` through its color processor on the UI thread, and that processor throws on the SVG `none` keyword. A `MotionCircle` with a static `fill="none"`, the documented progress-ring shape, engaged `fill` from that static prop and sent `none` on every frame. The first frame threw on the UI thread and the app exited with `SIGABRT`: no red box, nothing in the Metro log. `MotionPath` sent the same value from a `fill` or `stroke` seed of `none`. A static `none` with no `initial` and no `animate` for that key now stays a static prop and never enters `animatedProps`. A `none` in a seed or in an `animate` target maps to `TRANSPARENT`, which paints the same nothing. Jest did not catch it because the Reanimated mock does not process colors. Affects every release on Reanimated 4.5 and later (`0.0.11` onward).

### Changed

- The `@rootnative/inertia` peer range moves to `>=0.0.23 <0.1.0`, in lockstep.

## [0.0.22] - 2026-10-29

**Lockstep version bump** alongside `@rootnative/inertia@0.0.22` (`<Presence>` removes a departing child that holds no `Motion.*`). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.22 <0.1.0`.

## [0.0.21] - 2026-10-26

**Lockstep version bump** alongside `@rootnative/inertia@0.0.21` (`useSpring` and `useInView` no longer cause a Reanimated warning on native). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.21 <0.1.0`.

## [0.0.20] - 2026-10-23

### Changed

- **The supported band is Expo SDK 58.** The peer ranges are `react >=19.3.0 <20.0.0`, `react-native >=0.88.0 <0.89.0`, `react-native-reanimated >=4.7.0 <4.8.0` and `react-native-svg >=15.16.0 <16.0.0`. SDK 57 stays on `0.0.19`. See the `@rootnative/inertia` entry for the reason.

## [0.0.19] - 2026-10-17

**Lockstep version bump** alongside `@rootnative/inertia@0.0.19` (`focusVisible` follows the browser `:focus-visible` on web, and a control that mounts disabled starts at its `useGestureLayer` `disabled` layer). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.19 <0.1.0`.

## [0.0.18] - 2026-10-08

### Fixed

- **The config keys of a transition map are its default.** On `MotionPath` and on every component that `createMotionSvgComponent` builds, `transition={{ type: 'timing', duration: 260, fill: { type: 'spring' } }}` gave `d` (or `r`, `cx`, …) the default spring, because a prop with no entry of its own got nothing. Now that prop uses the config keys of the map, as in core. The lookup is core's new `transitionForKey`.

### Changed

- The `@rootnative/inertia` peer range moves to `>=0.0.18 <0.1.0`, in lockstep. This adapter now imports `transitionForKey`, which core exports from `0.0.18`.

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

- **Breaking: the `react-native-svg` peer range is `>=15.15.0 <16.0.0`.** It was `>=15.0.0` while this package develops against `15.15.4`. SDK 55 bundles `15.15.3`, SDK 56 and 57 bundle `15.15.4`. The floor is what Expo SDK 55 bundles, the oldest SDK the `react-native >=0.83.0 <0.87.0` range admits, and the ceiling is the next major. A range promises every version it admits, and nothing here was ever tested below the dev pin.

- The `@rootnative/inertia` peer range moves to `>=0.0.13 <0.1.0`, in lockstep.

## [0.0.12] - 2026-09-13

**Lockstep version bump** alongside `@rootnative/inertia@0.0.12` (a static-export guard that keeps a pre-rendered page from shipping blank, the `useInView` hook, a `pointerHandlers` bag on `useGesture` for non-interactive surfaces, and `useMotionValue` widened to hold any shared-value type). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.12 <0.1.0`.

## [0.0.11] - 2026-09-09

### Changed

- **Breaking: the peer ranges are narrowed to the Expo SDK 57 band.** `react` is now `>=19.2.3 <20.0.0`, `react-native` is `>=0.83.0 <0.87.0`, and `react-native-reanimated` is `>=4.5.0 <4.6.0`. This adapter tracks the band that `@rootnative/inertia` declares, so the two cannot disagree and no consumer can install a pair that resolves to different runtimes. The reason the band is this narrow is in the core changelog: each peer range resolves on its own, so a range wide enough for both SDK 54 and SDK 57 also admits `react-native 0.81` with Reanimated `4.6`, which cannot install.

  Migration: move the app to Expo SDK 57 (React `19.2.3`, React Native `0.86.3`, Reanimated `4.5.1`, Worklets `0.10.1`). A project on SDK 54 stays on `0.0.10`. `react-native-svg` keeps its own floor, because its version relationship is with the Expo SDK and not with this adapter.

## [0.0.10] - 2026-09-06

### Changed

- **The `@rootnative/inertia` peer range has an upper bound: `>=0.0.9 <0.1.0`.** Pre-`1.0.0`, a minor bump of core is where a breaking change lands, so this adapter must not accept it. Enforced by `check:versions`. Found by the `1.0.0` readiness audit (2026-09-05), Phase 3.

### Added

- A test for the `initial.d` template-mismatch throw. Found by the `1.0.0` readiness audit (2026-09-05), Phase 3.

### Fixed

- **A spring config without a `type` key is now honoured as the top-level transition.** `SpringTransition.type` is optional, so `transition={{ tension: 300, friction: 20 }}` is valid. The adapter's `'type' in transition` check read it as a per-property map, looked up the prop name, found nothing, and ran the library default spring with no warning. The check is now `isTopLevelTransition`, exported from `@rootnative/inertia`, which is the same structural discriminator the core factory uses. Found by the `1.0.0` readiness audit (2026-09-05).

- **An inline `transition` literal no longer restarts the animation on every parent re-render.** The value-driving effects keyed on the `transition` object's identity. The documented call shape passes `transition={{ type: 'timing', duration: 600 }}` inline, so each parent render made a new object, re-fired every effect, and re-assigned the animation from its current value with the full duration; a frequently re-rendering parent never let the animation finish. The effects now key on `stableSig(transition)`, exported from `@rootnative/inertia`, so only a change to the config's content re-resolves. Found by the `1.0.0` readiness audit (2026-09-05).

## [0.0.9] - 2026-08-22

**Lockstep version bump** alongside `@rootnative/inertia@0.0.9` (`useInterpolatedStyle` types its return against the map it was given, so a `style` array no longer needs a cast). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.9`.

## [0.0.8] - 2026-08-16

**Lockstep version bump** alongside `@rootnative/inertia@0.0.8` (`<Stagger>`, parent-owned per-child delays for cascading list entrances, and a settle callback on `buildReleaseAnimation`). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.8`.

## [0.0.7] - 2026-08-14

**Lockstep version bump** alongside `@rootnative/inertia@0.0.7` (`Motion.FlatList`, a virtualized animated scroller, and `gesture={{ pressed }}` responding to a mouse on web). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.7`.

## [0.0.6] - 2026-08-08

**Version bump alongside `@rootnative/inertia@0.0.6`, and this adapter carries half of that release's colour fix.** It seeded its own colour slots from the same unanimatable spelling, so the defect reached `MotionPath` independently of core. The `@rootnative/inertia` peer range moves to `>=0.0.6`.

### Fixed

- **A colour prop engaged only through `animate` now animates.** `fill`, `stroke`, and any key listed in `colorProps` seeded from `'transparent'` when neither a static prop nor `initial` supplied a value — and `'transparent'` is the one CSS colour name Reanimated's `isColor()` rejects, so the slot could not be animated away from. Under `type: 'timing'` the target still arrived when the duration elapsed, hiding it; under the default spring the animation never settled and the colour never appeared. Seeds are now `TRANSPARENT` (`'rgba(0, 0, 0, 0)'`), the same colour in a spelling Reanimated recognises. Affects `MotionPath`'s `fill` / `stroke` and every component built with `createMotionSvgComponent`. See the core changelog for the full mechanism.

## [0.0.5] - 2026-07-31

**Lockstep version bump** alongside `@rootnative/inertia@0.0.5` (40 layout and text-metric keys join the `animate` surface, `AnimateStyle<C>` narrows to reject keys the runtime doesn't drive, and reduced motion is no longer bypassable by a sequence step's own `type`). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.5`.

## [0.0.4] - 2026-07-29

**Lockstep version bump** alongside `@rootnative/inertia@0.0.4` (`boxShadow` on the `animate` surface, plus window-coordinate measurement and a style carry for `layoutId` shared-element transitions). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.4`.

## [0.0.3] - 2026-07-25

**Lockstep version bump** alongside `@rootnative/inertia@0.0.3` (correctness fixes to the resting-value base, `<Presence>` ordering and unmount, endless-repeat completion counters, `useColorCascade`, `useAnimator`, and the `layoutId` registry). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.3`.

## [0.0.2] - 2026-07-24

**Lockstep version bump** alongside `@rootnative/inertia@0.0.2` (the value-layer interpolation hooks). No runtime changes in this adapter; the `@rootnative/inertia` peer range moves to `>=0.0.2`.

## [0.0.1] - 2026-07-23

**First stable release**, in lockstep with `@rootnative/inertia@0.0.1`. `MotionPath` over `react-native-svg` animates `d` (on paths with the same commands), `fill`, `stroke`, `strokeWidth`, the opacities, and `strokeDashoffset`. The `createMotionSvgComponent` factory gives any `react-native-svg` element the same surface, and `MotionCircle`, `MotionRect`, and `MotionLine` are built on it.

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
