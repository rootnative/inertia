# Changelog

All notable changes to `@rootnative/inertia` are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions follow modified semver: a breaking change bumps the middle digit (`0.1.0`), and fixes and additions bump the last digit (`0.0.2`).

## [Unreleased]

### Fixed

- **`<Presence>` keeps two lists with the same keys apart.** React asks a key to be unique only within its own list, while `<Presence>` kept every child under one key, so two sibling lists that numbered their children the same way collided and the earlier list did not render. Children are now namespaced by the list they come from.
- **`useGesture` and `useGestureLayer` use a `transition` that changes.** The handlers kept the transition of the first render, also after a new `transition` or a new set of named transitions on `<MotionConfig>`. Now each press, hover and focus reads the current one. The handlers keep their identity.

## [0.1.5] - 2026-12-24

### Added

- **A variant target and `exit` take their own `transition`.** `{ open: { opacity: 1, transition: { type: 'spring' } } }` and `exit={{ opacity: 0, transition: { type: 'timing', duration: 120 } }}`. While the target is active, its `transition` replaces the per-property part of the `transition` prop, whole, with no merge. It takes a config, a registered name, or a map per property. The gesture layers and the `layoutId` FLIP keep the `transition` prop. `<Presence>` holds an exiting child for the length of the exit's own transition. New types: `VariantTarget` and `VariantTransition`; `VariantsMap` takes `VariantTarget` values.
- **`<Presence>` takes `onExitComplete`, `initial` and `mode`.** `onExitComplete` is called after `<Presence>` removes the last exiting child. `initial={false}` starts each child of the first render at its `animate` target; a child that enters later plays its `initial`. `mode="wait"` mounts a new child only after each exiting child is removed, for a swap such as a spinner that gives way to content. The defaults keep the behaviour of before. New type: `PresenceProps`. `PresenceContextValue` has an optional `initial`.

### Changed

- **Reduced motion follows a change of the OS setting while the app runs.** Before, Inertia read the setting one time, at app start, and a change applied at the next launch. Now each component that reads it re-renders. When the setting turns on, a running animation snaps to its target and an endless loop stops. When it turns off, the next change animates, and an endless loop starts again from its `initial` (or from the `from` of `useAnimation`). A change of the `reducedMotion` prop that turns reduced motion off does the same; before, a loop stayed at its target. Inertia starts to listen when the first component that reads the setting mounts. A test that mocks the `useReducedMotion` of Reanimated keeps working: its value applies until the OS reports a change.

## [0.1.4] - 2026-12-22

### Added

- **`initial` and `exit` take a key of `variants`, the same as `animate`.** `<Motion.View variants={variants} initial="closed" animate="open" exit="closed" />` keeps each state of an element in one map. The keys autocomplete, and a typo is a compile error. A key that isn't in `variants` warns one time in development, and the prop then does nothing.
- **You can await `transitionTo` of a `useVariants` controller.** It returns `{ finished }`, a promise, the same as `Animation.finished` on the web: `if (await controller.transitionTo('closed').finished) onClosed()`. `finished` gives `true` when each Motion primitive that holds the controller has settled on the variant, and `false` when a newer `transitionTo` call interrupts it. It never rejects. The return value itself isn't a promise, so `act(() => controller.transitionTo('open'))` in a test stays synchronous. New types: `UseVariantsResult` and `TransitionToResult`. A hand-written `VariantController` still fits the `controller` prop.

### Fixed

- **A detail that opens a second time over the same card FLIPs again.** A `layoutId` source that stays mounted, such as a list card under a detail screen, was a source for the first mount only. That mount took the card's entry away, and the card records its rect again only when the rect changes. So the second open found no source, or the rect of the closed detail itself, and the hero appeared at its final place. Each mounted element now keeps its own entry. A new mount takes the newest mounted element as its source and leaves its entry in place. With no mounted element, the rect recorded on unmount is the source, as before.
- **`<MotionConfig reducedMotion="never">` animates on iOS and Android while the reduce-motion setting of the OS is on.** Reanimated read its own copy of the OS setting when each animation started, so a `never` subtree snapped. Inertia now gives each Reanimated animation that it builds `reduceMotion: never`, and decides reduced motion alone.

### Changed

- **`useTouchDrag` follows `<MotionConfig reducedMotion>`.** Under reduced motion, an `onRelease` transition and the spring back from an `elastic` overshoot land at their target at once. Before, only the OS setting applied, through Reanimated, and the `never` and `always` modes had no effect on a release.
- **`resolveTransition`, `buildReleaseAnimation` and `applyDelay` don't read reduced motion.** On iOS and Android, Reanimated snapped them while the OS setting was on. A direct call now animates in each case. To respect reduced motion, pass `{ type: 'no-animation' }` when `useShouldReduceMotion()` gives `true`, or use `useAnimator` for a write from an event handler.

## [0.1.3] - 2026-12-18

### Added

- **Inertia accepts the runtime of Expo SDK 57 again.** The peer ranges take React 19.2.3, React Native 0.86, Reanimated 4.5 and `react-native-worklets` 0.10, next to the versions of Expo SDK 58 and 59. No API changed. Each range has one more part (`react-native ~0.86.0 || ~0.88.0 || ~0.89.0`), so keep Reanimated and worklets on the versions of one SDK: Reanimated 4.5 needs worklets 0.10. On SDK 57, install Reanimated 4.5.3 or later in a development build or a store build: Reanimated 4.5.0 to 4.5.2 can show a view at its `initial` value after its animation ends. `@rootnative/inertia-gestures` still needs Gesture Handler 3, so it doesn't run on SDK 57.

## [0.1.2] - 2026-12-17

### Added

- **Inertia accepts the runtime of Expo SDK 59.** The peer ranges take React Native 0.89, Reanimated 4.8 and `react-native-worklets` 0.14, next to React Native 0.88, Reanimated 4.7 and worklets 0.13 of Expo SDK 58. No API changed. Each range has one part for each SDK (`react-native ~0.88.0 || ~0.89.0`), so keep Reanimated and worklets on the versions of one SDK: Reanimated 4.8 needs worklets 0.14.

## [0.1.1] - 2026-12-16

### Fixed

- **The links of the README work on the npm page.** The license link and the links to the other Inertia packages were relative, and npm can't follow a relative link. They're full URLs now.
- **The quick start of the README shows its animation.** Its `Motion.View` had no size and no child, so you saw nothing move. It's a 120 × 120 card now, and the example has no unused import.

## [0.1.0] - 2026-12-15

### Added

- **The static-export guard reveals an SVG element and keeps its `transform`.** An element with `data-entrance="svg"` reveals to `opacity: 1` and `stroke-dashoffset: 0`, the end of a fade and of a "draw" entrance. Its `transform` attribute stays, because on an SVG element it sets the place of the shape: the `transform: none` of the default reveal would turn a rotated progress ring. Both `entranceGuardCss()` and `entranceGuardNoscriptCss` have the new rule. The rule for other elements is the same.
- **A custom animated component can join the static-export guard.** `@rootnative/inertia/static-export` exports `ENTRANCE_DATA_SET_KEY`, `SVG_ENTRANCE_VALUE` and `markInertiaReady`. On web, put the marker in the `dataSet` of a component that has `initial`, and call `markInertiaReady()` in its mount effect. The second part matters: on a page with no `Motion.*`, nothing else stands the guard down, and at the timeout its CSS overrides the live values of the component.

### Changed

- **Update every `@rootnative/inertia` package to `0.1.0` at the same time.** An adapter at `0.0.x` declares `@rootnative/inertia <0.1.0`, so it doesn't accept this release of core. The breaking change of this release is in `@rootnative/inertia-svg`: a `MotionPath` with no fill now takes the fill of its `<G>`, or black. See its CHANGELOG.

## [0.0.31] - 2026-12-15

**Lockstep version bump** alongside `@rootnative/inertia-svg`, which fixes the stroke of a `MotionPath` inside a `<G>`, lets `MotionPath` take a named transition, and deprecates the transparent `fill` default of `MotionPath`. See its CHANGELOG. No runtime changes in this package.

### Changed

- **The links to the docs go to `rootnative.org/inertia`.** The npm homepage of the package goes there too. It pointed to the GitHub repository.

### Documentation

- **The docs say that Inertia works in a bare React Native app with no Expo**, on the React Native, Reanimated and worklets versions of the Expo SDK band.

## [0.0.30] - 2026-11-22

### Changed

- **Versions follow modified semver.** From this release on, a breaking change bumps the middle digit (`0.1.0`), and fixes and additions bump the last digit.

### Documentation

- **`useBooleanSpring` honours reduced motion, and the Hooks page now says so.** The page said that it doesn't read `<MotionConfig reducedMotion>`. It calls `useSpring`, which does: under reduced motion, the value goes to its target at once, with no spring. If you wrapped either hook in a reduced-motion check of your own, you can remove that check.
- **`useShouldReduceMotion` reads the OS setting once, at app start.** The Hooks page said that it follows OS changes. A change of the setting while the app runs takes effect at the next launch. A change of the `reducedMotion` prop applies at once.

## [0.0.29] - 2026-11-13

### Fixed

- **On web, a `layoutId` target no longer shows at its new place for one frame before it moves.** The FLIP started from the first `onLayout` of the target, which comes after the first paint. On web it always did, because react-native-web reports layout from a `setTimeout`. So the target was drawn once at its final rect, then jumped back to the source and moved. Now the FLIP starts when the target mounts, if the target can be measured then (on web and on the New Architecture). Otherwise it still starts from the first `onLayout`. On web, the first frame after the swap now shows the target at the source rect. On iOS and Android, the target can still show at its new place for one frame. That frame was there before this release too.

### Documentation

- **The Stagger page shows how to cascade a list whose rows also exit.** `<Stagger>` and `<Presence>` each read their own direct children, so one can't wrap the other around the same list. The recipe gives each `<Presence>` child its own `<Stagger>` with one child and a delay from the index. The rows cascade in, a removed row exits with no delay, and the rows that stay don't replay. No API change.

## [0.0.28] - 2026-11-08

### Fixed

- **`useHideOnScroll` starts again when its offset source changes.** A new `offset` or `maxOffset` rebuilt the reaction, but the hook kept the previous offset and the progress of the old source. So a bar that follows the active list of a tab screen read the switch as one long scroll: a second list that rested lower hid the bar, and one that rested higher did nothing until the user scrolled past the old position. Now the progress returns to 0 on a new source, and the next movement counts from the position of the new offset. The check runs inside the reaction, on the UI thread, so nothing is written during render.

### Documentation

- **The README and `llms.txt` use plainer wording.** The sentences are shorter, and each list item names what it does. The API and the facts are the same.

## [0.0.27] - 2026-11-05

### Added

- **`useScroll` returns the end of the content as `maxScrollX` and `maxScrollY`.** Each one is the largest offset that the content can rest at: the content length plus the end inset, minus the viewport length. It is `Infinity` until the first scroll event. The hook computed the end already for `useHideOnScroll`, but did not return it, so a consumer that had to tell the iOS bounce at the end from a scroll up wrote its own scroll handler. Now clamp the offset to the end in a derived value.

### Fixed

- **`useSpring` reads a shared value target during the first render only.** It read `target.value` on each render, but only the first render used it, as the seed of the output. The Reanimated strict mode reports a read during each render after the first as a warning, so a component that passed a shared value, for example a scroll progress, printed the warning on each of its renders. On native each read was also a synchronous call to the UI thread. Now the hook reads the target once, on mount. The first frame still starts at the target, and the spring does not change.

## [0.0.26] - 2026-11-03

### Added

- **`useValueChange(value, onChange)`.** Calls a JS-thread function when a shared value or a derived value changes, once per change, with the new and the previous value. The reaction runs on the UI thread and schedules the callback with `scheduleOnRN` from `react-native-worklets`. It is the bridge from the value layer back to React state: derive an index, a page or a step on the UI thread, and set state from it. The Jest mock of `react-native-worklets` in `@rootnative/inertia/jest-setup` now exports `scheduleOnRN`, which runs the function at once.

### Fixed

- **`useInView` measures the element again when its scroll container resizes.** The docs said so, but on native the hook measured the element on mount only. After a rotate, a split view or a fold, the content reflows and the element moves, so an element not yet seen could stay hidden while it was on the screen, or show too early. `Motion.ScrollView` and `Motion.FlatList` now tell the hook when their width or height changes, and the hook measures the element on the next frame. A change of the width alone counts, because it reflows the content too. If the new measurement fails, the hook keeps the last one. On web, `IntersectionObserver` already followed each layout change.
- **`useHideOnScroll` reads no shared value during render.** It seeded its previous offset with `offset.value` while React rendered the component, which the Reanimated strict mode reports as a warning on each render after the first. The first run of its reaction now seeds the previous offset. The progress is the same from the first scroll on.
- **A `layoutId` FLIP reads the `easing` and the `delay` of its transition.** A timing transition on the incoming element set the duration of the FLIP, but the FLIP ran on the default curve of Reanimated, and a `delay` had no effect. Nothing warned, so one config gave two curves: the `layout` prop read the easing, and the FLIP did not. Now the FLIP passes `easing` to `withTiming`, with the same worklet check as the `transition` prop, and a `delay` on a timing or a spring transition holds the element at the source rect before it moves. `repeat` does not apply to a FLIP.

### Documentation

- **`useTouchDrag` says what a change of `constraints` does.** A new value applies from the next gesture. An element at rest outside the new bounds stays there, and it jumps at the first move of the next gesture. The docs say to write `dragX` / `dragY` when you change the bounds, for example after a rotate changes the width of a measured track.
- **`useInView` says that it measures the element where it is drawn, with its transforms.** An entrance that starts the element 24 points lower on the element that holds the ref moves the trigger 24 points later. The hooks page shows how to trigger on the layout box: put the ref on a plain wrapper and animate a child. On web, `IntersectionObserver` also uses the drawn box, so both platforms agree.

## [0.0.25] - 2026-11-02

### Added

- **The Reanimated mock in `@rootnative/inertia/jest-setup` exports `processColor`.** It returns the same processed number as the `processColor` of React Native. `MotionLinearGradient` in `@rootnative/inertia-gradients` calls it on Android, so a test that renders the gradient on the Android path needs it.

### Fixed

- **A `layoutId` swap in one render animates on a slow device.** When one render replaced an element with another of the same `layoutId`, such as a grid card that a detail header replaces, the new element took the source rect on its first layout. On a slow Android phone that layout arrived more than a second after the render, the released rect had expired, and the new element appeared at its final place with no FLIP. The reverse swap, which renders faster, still animated. The new element now takes the source rect when it mounts. React releases the rect of the unmounted source before it runs the effects of the new element in the same render, so the rect is always fresh, however late the first layout arrives. The FLIP still starts at the first layout, from the measured target rect. A rect that a source released in an earlier render still expires after about a second.

### Documentation

- **The `useTouchDrag` docs say where arrow keys work, and the example spreads `panHandlers` on a `View`.** The docs said that `onKeyDown` gives the drag keyboard steps. `onKeyDown` fires on web. On Android, React Native sends key events only when the app turns on its `enableKeyEvents` feature flag, and iOS sends none. The hooks page now says so, and names `accessibilityActions` for screen readers. Its example spread `panHandlers` on a `Pressable`, which spreads its own responder handlers after the caller's, so they replaced the pan handlers and the drag did not move. The example now uses a `View`, and the JSDoc of `useTouchDrag` gives the same rule.

## [0.0.24] - 2026-10-31

### Fixed

- **`useHideOnScroll` keeps a hidden element hidden after the iOS bounce at the end of the content.** On iOS, a fling that reaches the end moves the offset past the end and back. The hook counted the move back as a scroll up, so a hidden bottom bar came back by the length of the bounce: in part for a tall bar, fully for a short one. A slow scroll that stopped at the end did not bounce, so the bar stayed hidden there. Movement past the end now does not count, the same as an overscroll at the top. `useScroll` records the end of the content (the content length plus the end inset, minus the viewport length) for each offset it returns, and `useHideOnScroll` reads it, so no call site changes. For an offset from somewhere else, the new `maxOffset` option takes the end as a shared value. One limit stays on iOS: the scroll event leaves out the safe-area inset that `contentInsetAdjustmentBehavior="automatic"` adds, so with that setting the recorded end is short by that inset, and the last stretch of the content does not count. Pad the content with `contentContainerStyle` instead, or pass `maxOffset`, which replaces the recorded end.
- **`useTouchDrag` springs an `elastic` overshoot back inside its `constraints` on release.** With `elastic` above 0, a drag past a bound stretched the element past it, and the element stayed there after release until the next drag. The docs promised a Framer Motion feel, and that feel includes the return. Now an axis that lands past `constraints` and gets no transition from `onRelease` springs back to the nearest bound, with the default spring and the release velocity. A transition that `onRelease` returns for an axis still replaces the spring back on that axis, and an axis that lands inside the bounds stays where it landed, as before. `useDrag` in `@rootnative/inertia-gestures` gets the same fix.

## [0.0.23] - 2026-10-31

### Added

- **`useHideOnScroll(offset, { distance })`.** A 0↔1 shared value from the direction of a scroll: it rises while the content scrolls down and falls while it scrolls up, one point of scroll for one point of `distance`. Set `distance` to the height of the element that hides and translate the element by it, and the element exits as the user reads on and returns the moment they scroll back: the hide-on-scroll pattern of a bottom app bar or a floating button. The value is 0 at or above the top of the content, so an overscroll bounce leaves the element in place. It accumulates and clamps, runs on the UI thread through a reaction on the offset, and does not snap when the scroll stops. The `UseHideOnScrollOptions` type is exported. `useScroll` is the usual source of the offset; any `SharedValue<number>` works.

## [0.0.22] - 2026-10-29

### Fixed

- **`<Presence>` removes a departing child that holds no `Motion.*`.** `<Presence>` removed an exiting child when every `Motion.*` registered under it had released. A child with no `Motion.*` registered nothing, so nothing released, and the child stayed in the tree for good: a loading placeholder in a plain `View` stayed on screen beside the content that replaced it, with no warning. Such a child is now removed the moment it departs, with no exit animation. A child that holds a `Motion.*` still waits for its exit. A component that calls `usePresence()` now marks its child as one that waits, so a custom consumer with no `Motion.*` inside still gets to call `safeToRemove()` after its own exit. A `usePresence()` call never blocks the `Motion.*` exits. The Presence page states the rule.

## [0.0.21] - 2026-10-26

### Fixed

- **`useSpring` and `useInView` no longer cause a Reanimated warning on native.** Reanimated 4.7 logs "Dependencies should only be used on the web and are always ignored on native" in development when a `useAnimatedReaction` call passes a dependency list. Both hooks passed one, so an app printed the warning once and found no offending code in its own source. The two calls now pass no list, and Reanimated builds the list from the worklet closures on native and on the web. A `useSpring` that swaps its shared-value target still re-registers its reaction. No change in a production build.

## [0.0.20] - 2026-10-23

### Changed

- **The supported band is Expo SDK 58.** The peer ranges are `react >=19.3.0 <20.0.0`, `react-native >=0.88.0 <0.89.0`, `react-native-reanimated >=4.7.0 <4.8.0` and `react-native-worklets >=0.13.0 <0.14.0`. The dev pins, the example app and the docs moved with them. **SDK 57 stays on `0.0.19`**: one range cannot admit both bands, because React 19.2.3 does not pair with React Native 0.88 and worklets 0.10 does not pair with Reanimated 4.7, so a range that admits both also admits pairs that cannot install. Install `@rootnative/inertia@0.0.19` on SDK 57. The README, the installation page and `llms.txt` carry the table of SDK against version. `MotionImage` and the `Motion` namespace now carry an explicit type annotation: React Native 0.88 declares `Image` through a module it does not re-export by name, so the inferred type could not be written in the `.d.ts`. The public types are unchanged.

### Added

- **`useAnimation` takes a start value.** `useAnimation(target, transition, { from })` seeds the value at `from` instead of `target`, so the first run animates `from → target`, like `initial` on a `Motion.*` primitive. A loop needs it: Reanimated runs each turn of a loop from the value at its start, so `useAnimation(1, loop)` ran from 1 to 1, and the 0.0.19 docs routed around that with `useMotionValue(0)` and `useAnimator` in an effect. Now `useAnimation(1, loop, { from: 0 })` is the whole spinner. `from` is read once, on mount. The `UseAnimationOptions` type is exported. The hooks reference and the Reanimated migration guide use the new form; `useAnimator` stays the answer for a loop that starts from an event.

### Fixed

- **`translateX`, `translateY`, `scaleX` and `scaleY` no longer depend on the React Native style type.** `AnimateStyle` kept a key only when the style type of the component also had it. The strict types of React Native 0.88 (`types_generated`) drop the four deprecated top-level transform keys, so `animate={{ translateY: 24 }}` failed to compile on an Expo SDK 58 app with "'translateY' does not exist in type", on every `initial`, `animate`, `exit` and `transition` object that used one of the four. The runtime drove them on every React Native. The four now sit next to `scale`, `rotate`, `rotateX` and `rotateY`, which never came from the style type. A type test pins them against a style type with no transform shortcut. No change on React Native 0.86.
- **The docs name the Reanimated patch that stops a blank entrance.** On Reanimated 4.5.0 to 4.5.2, a `Motion` view can show its `initial` value after its animation ends: native keeps a settled value for 2 s only, and React holds the first-render value. When the JS thread does not read the settled value in that window (a stall of more than 1 s, a paused app, a native dialog), the next React commit writes the `initial` value back, so an entrance from `opacity: 0` goes blank with no error. Reanimated 4.5.3 keeps the value until React has it ([software-mansion/react-native-reanimated#9987](https://github.com/software-mansion/react-native-reanimated/pull/9987)). The installation page, the README and `llms.txt` now say to install 4.5.3 or later in a native build, and that Expo Go 57 runs 4.5.1 and keeps the defect. No runtime change: the peer range `>=4.5.0 <4.6.0` already admits 4.5.5.

## [0.0.19] - 2026-10-17

### Fixed

- **`focusVisible` follows the browser's `:focus-visible` on web.** The layer read an input-modality tracker only: keyboard at the start and after a key press, pointer after a pointer press. Chromium differs in one case. After a click that focuses nothing, a focus that a script moves matches `:focus-visible`, and the browser draws its outline. The tracker was in pointer modality, so the layer stayed off. An app that removes the browser outline and draws its own ring then showed no focus indicator at all. Now the focus handler asks the focused element whether it matches `:focus-visible`, in the `gesture` prop, in `useGesture`, and so in `useGestureLayer`. The tracker is the fallback for a call with no event, for a focus event that a script dispatches (it moves no focus), and for a browser that does not support the selector.

  Upgrade: on web, a text input with `gesture={{ focusVisible }}` now shows the layer on a click too, because the browser draws its outline there. If you call a `useGesture` `onFocus` yourself, pass the focus event, or the call uses the fallback. In jsdom, `:focus-visible` matches every focused element, so a test that calls `element.focus()` now always sees the layer; `fireEvent.focus` still uses the fallback.

- **A ⌘, Ctrl or Alt chord no longer counts as keyboard input in the fallback.** The tracker took every key press as keyboard input, so ⌘S in a form, then a script focus, showed a focus ring for a mouse user. The W3C polyfill and Chromium both skip such a chord; Shift alone still counts.

- **A control that mounts disabled no longer springs into its `disabled` layer.** `useGestureLayer` started the `disabled` progress at 0 and then started a spring to 1 in its mount effect. A control that mounted with `disabled: true` painted its `rest` layer on the first frame, then moved to the `disabled` layer. The progress now starts at 1 when the control mounts disabled, so the first frame shows the `disabled` layer. A later change of `disabled` still animates with the configured transition.

- **The docs no longer show a loop that does not move.** The `useAnimation` JSDoc, the hooks reference and the Spinner in the Reanimated migration guide used `useAnimation(1, { …, repeat: { count: 'infinite', alternate: false } })`. `useAnimation` starts its value at `target`, and Reanimated runs each turn of a loop from the value at its start, so each turn ran from 1 to 1 and nothing moved. All three now start a `useMotionValue(0)` with `useAnimator` in an effect, and say why. No runtime change.

### Changed

- **`UseGestureHandlers.onFocus` and `UseGesturePointerHandlers.onFocus` take an optional event.** The type is `(event?: { target?: unknown }) => void`. A spread bag and a call with no argument both still compile.

## [0.0.18] - 2026-10-08

### Fixed

- **The config keys of a transition map are its default, and they no longer warn.** The README said that per-property transitions take precedence over the top-level one, and the type accepted `transition={{ type: 'spring', tension: 120, friction: 18, opacity: { type: 'timing', duration: 320 } }}`. At run time that form did two wrong things. The name resolver read `type: 'spring'` as a registered transition name, so every start logged `Unknown transition name "spring"`. And every key with no entry of its own got the library default spring, so `tension` and `friction` did nothing. Now the config keys of a map are the default for every style key, every gesture layer, the `disabled` layer of `useGestureLayer`, and the `layoutId` FLIP, when the map gives that key no entry. An entry replaces the default whole; the two do not merge. A map with no config key behaves as before.

  Upgrade: a component that uses the mixed form now moves with the config keys of its map, where before it moved with the default spring. Check that motion after the upgrade.

### Added

- **`transitionForKey(transition, key)`** returns the transition that a `transition` prop gives one key: a top-level config or name, the key's own map entry, or the default of a mixed map. The Motion primitives, `useGesture`, `useGestureLayer`, and the svg and gradients adapters all read a map through it, and a custom animated component can too. Documented in the transition utilities page and in `llms.txt`.

### Internal

- **CI no longer measures the bundle size.** `size-limit`, the `.size-limit.cjs` caps of `core` and `gradients`, the `size` scripts, and the CI and release steps that ran them are removed. The core README and the docs home page no longer give size numbers or say that CI checks them. No runtime change.

## [0.0.17] - 2026-10-03

### Fixed

- **A nested `Motion.*` no longer removes an exiting `<Presence>` child early.** Every `Motion.*` inside an exiting child read the same presence context, and the first `safeToRemove` call removed the whole child. A nested `Motion.*` with no `exit`, such as a progress bar or a skeleton inside a dialog, removed the dialog on the first frame of its exit, so the dialog's own exit did not play. A nested `Motion.*` with a shorter `exit` cut the parent's exit. Now `<Presence>` removes the child only when every `Motion.*` inside it has finished its exit, and a `Motion.*` with no `exit` is finished at once. A custom component that calls `usePresence().safeToRemove()` still removes the child at once.

## [0.0.16] - 2026-10-03

### Fixed

- **The missing-plugin check runs in production, and names the bundler-neutral fix.** `ensureReanimatedInstalled` returned before its probe when `__DEV__` was false, so a production build with no worklets plugin showed no error at all. On web that build also does not crash: every animated style stays at its first frame. The check now runs once in every build. Its message no longer names only `babel.config.js` and Metro. It states the rule: `react-native-worklets/plugin` must run on the app source and on `node_modules/@rootnative`, `react-native-reanimated` and `react-native-worklets`, because all three ship raw `'worklet'` directives, and it gives the Metro case and the web-bundler case. A Vite app that ran the plugin on its own source only hit this: the dialog stayed at opacity 0 with an empty console.

- **A `layoutId` source hands over the rect it has as it unmounts, not the rect of its last layout commit.** A transform moves an element without a layout pass, so `onLayout` does not report it. A source that entered with `initial={{ scale: 0.4 }}` and `animate={{ scale: 1 }}` laid out once, mid-entrance, and the next mount consumed that rect. A 96pt tile that flew into a 32pt slot started at scale 1.64 instead of 3. The source now measures its node in the unmount cleanup, which runs while the node is still attached, and falls back to the last layout rect only when the node cannot be measured.

### Documentation

- **The Presence page states what a nested `Motion.*` does to an exiting child.** Every `Motion.*` under an exiting child reads the same context, and the first `safeToRemove` call removes the whole child. A nested `Motion.*` with no `exit` unmounts the child at once, and one with a shorter `exit` cuts the parent's exit. The page gives the rule and the two correct shapes.
- **Installation says that the plugin must run on `node_modules`.** A new section explains why a web bundler without Metro gets no animation, and shows a Vite include list.

## [0.0.15] - 2026-10-02

### Fixed

- **A `layoutId` FLIP on web starts from the source.** react-native-web answers `measureInWindow` from a `setTimeout`, and Inertia accepts only a synchronous answer, so every web rect fell back to parent-relative coordinates. The FLIP still ran, but it started from the target's offset inside its own parent, not from the source. In Chrome, a detail hero grew from 20pt above and left of its own position, not from the card it opened from. On web, Inertia now reads the DOM node's `getBoundingClientRect()`, which is the same window rect that the deferred callback reads. Native keeps `measureInWindow`, because React Native host elements expose `getBoundingClientRect` too.

## [0.0.14] - 2026-09-29

### Fixed

- **A `layoutId` source that is still mounted no longer expires.** The registry gave every entry a one-second TTL, and a mounted element refreshes its entry only from `onLayout`, which fires only when the rect changes. So a list card that laid out once and then sat still was an expired source by the time the user tapped it, and the FLIP into the detail screen silently skipped — the common case, not the edge. On an iOS simulator, no card ever grew into its hero. A mounted owner's entry now carries no expiry, because the owner is there to be re-measured at consume time; the TTL still applies to a rect that `releaseLayout` recorded on unmount, which is the case it was sized for.

### Documentation

- **The layout page says that a native stack push can hide a `layoutId` FLIP on iOS.** The target mounts while the native slide still moves the new screen, so the FLIP does not show. A target screen with `presentation: 'transparentModal'` and `animation: 'none'` shows it. Measured on an iOS simulator. Android is not measured.
- **A Types page lists every type that the root entry exports.** 25 exported types had no mention in the docs or in `llms.txt`, for example `MotionProps`, `VariantsMap`, `RepeatConfig`, and `UseInViewOptions`. The new `API → Types` page describes each one, and `llms.txt` has a matching `## Types` section.

## [0.0.13] - 2026-09-26

**Lockstep version bump** alongside the three adapters, which now bound their third-party peer ranges (see each adapter's CHANGELOG). No runtime changes in this package.

### Internal

- **The release workflows test the packed tarball before they publish.** A `pack` job builds and packs the release candidate, and a `compat` job installs that tarball into every Expo SDK fixture in `rootnative/sdk-compat`. The `release` job needs `compat`, so a candidate that fails on a supported SDK is not published.
- **`eslint-plugin-react-hooks` moves to `7.1.1`**, which adds the React Compiler rules. `react-hooks/immutability` is off for the whole repo, because a Reanimated `SharedValue` is written through `.value` and that write is the whole API of the type. `react-hooks/refs` is off for ten named files only, where a ref that is read or written during render is the design. The reason for each is in `eslint.config.mjs`.

## [0.0.12] - 2026-09-13

### Added

- **A static-export guard, so a pre-rendered page cannot ship blank.** A static export renders the tree on a server, so every `Motion.*` carrying `initial` is written into the HTML at its pre-animation value — `style="opacity: 0"`. That is correct while the bundle loads. It is a blank page for a visitor whose bundle fails, who is on a connection that drops it, or who blocks scripts. Nothing catches it: the build succeeds, the HTML is valid, the page is perfect in development, and no automated check can see it.

  The whole integration is one style block in the HTML shell (`app/+html.tsx` for Expo Router):

  ```tsx
  import {
    entranceGuardCss,
    entranceGuardNoscriptCss,
  } from '@rootnative/inertia/static-export'

  <style dangerouslySetInnerHTML={{ __html: entranceGuardCss() }} />
  <noscript>
    <style dangerouslySetInnerHTML={{ __html: entranceGuardNoscriptCss }} />
  </noscript>
  ```

  **Nothing is added per element.** On web, a `Motion.*` with `initial` writes `data-entrance` itself, and the first one to mount stamps `data-inertia-ready` on `<html>`, which switches the fallback off. The previous shape of this — a marker constant the consumer spread onto every hidden element — was a convention a human had to remember, and forgetting it produced no error, no warning, and no test failure.

  **The ready signal is not optional.** A CSS animation outranks an inline style, so a timeout with no gate would fire on pages where the animation ran perfectly, revealing every element still deliberately hidden: an exit mid-flight, a gesture layer resting at zero opacity, a closed variant. The guard has to be able to tell "the JavaScript never arrived" from "the JavaScript decided this should be hidden".

  The marker condition is "`initial` is set", not "`initial` hides the element". It is cheaper and more honest — any `initial` is by definition a value the element is not meant to rest at — and the fallback's reset is inert for one that was never hidden. `initial={false}`, which opts out of the mount animation, is not marked.

  Exports, all from the new `@rootnative/inertia/static-export` subpath: `entranceGuardCss(options?)` (`options.timeoutMs`, default 4000), `entranceGuardNoscriptCss`, `ENTRANCE_ATTRIBUTE`, `READY_ATTRIBUTE`. The root entry does not re-export them — they are read once by an HTML shell, so an app that never pre-renders carries none of it. Full guidance is on the new "Static export & SSR" docs page and in `llms.txt`.

  Known limit, documented rather than hidden: the fallback reveals to `opacity: 1; transform: none`, so an entrance whose target is a non-default opacity or a permanent transform is revealed at the default instead of its real target. The fallback's only job is to make the content readable, and it runs only on a page where no animation will ever run.

- **`useInView(ref, options?)` — a 0↔1 shared value driven by whether an element is on screen.** The value layer had no source for "the user can see this": `useInterpolatedStyle`, `useShadow` and `useColorCascade` all take a progress value and leave the caller to supply it, and the only supplied source was `useScroll`, which reports a position and nothing about any particular element. So every entrance delay counted from mount, and an element below the fold finished its entrance before the visitor ever reached it. `useInView` closes that: hold a ref, and the returned value moves from `0` to `1` when the element arrives.

  Options are `amount` (how much of the element must show, as a fraction of its own length), `once` (default `true` — hold at `1` after the first sighting), `margin` (grow or shrink the detection box, in points) and `transition` (any transition config or a registered name; reduced motion snaps it).

  On web it uses `IntersectionObserver`. On native there is no such API, so the element must sit inside a `Motion.ScrollView` or a `Motion.FlatList`; both now publish their scroll offset and visible length to their descendants. The element is measured in window coordinates, so nesting depth does not matter. **Outside a scroll container on native the value is `1` from the start and the hook warns once in development** — an element on a fixed screen really is visible, and the animation then behaves exactly as it did before the hook existed.

  The offset is read off the container's animated ref rather than through its `onScroll` prop. That prop holds a single opaque Reanimated handler with no supported way to run two, so a container that claimed it would have silently dropped a consumer's `useScroll` handler, or been dropped by it. Reading off the ref leaves the prop untouched and lets both hooks drive one container.

  Known limit, documented rather than papered over: the element is measured on mount and when the container resizes, not continuously. Content that changes height _above_ an element leaves that element's trigger point stale; remount it if the layout above it moves.

- **`useGesture` returns a second handler bag, `pointerHandlers`, keyed for a plain `View`.** The hook's callbacks are all plain `() => void`; only the _names_ in `handlers` (`onHoverIn`, `onPressIn`, …) tie it to `Pressable`. But its documentation said "spread on a `Pressable`" in all three places a reader looks — the interface doc, the `handlers` field, and the `@example` — so that is what consumers did, including for surfaces that only need hover.

  **That ships dead keyboard stops.** Measured against react-native-web 0.21: a `Pressable` with no `onPress` renders `tabindex="0"`, and it still does with `accessible={false}` **and** `focusable={false}` — neither prop suppresses it. A grid of five hover-lifting cards built that way adds five tab stops that go nowhere, on a page with eighteen real ones. Nothing surfaces it: no warning, no failing test, and it looks right in a browser. Only reading the built HTML shows it.

  `pointerHandlers` is `{ onPointerEnter, onPointerLeave, onFocus, onBlur }` — the same four callbacks **by reference**, so the two bags cannot drift into separate closures. `onPointerEnter` / `onPointerLeave` have been `ViewProps` since React Native 0.71 and react-native-web forwards them to the DOM; `onFocus` / `onBlur` are `ViewProps` too. A `View` carrying them renders no `tabindex` at all.

  **No press pair, deliberately.** A surface with press feedback should be a real control — a `Pressable` with an `onPress` and a role — and that is what `handlers` is for. A test pins the exact key set so a press handler cannot be added later without the decision being revisited.

  Purely additive: `handlers` is unchanged and every existing call site keeps working. New `UseGesturePointerHandlers` type exported from the root barrel. The docs now choose between the two bags by what the surface _is_ rather than by what is being animated.

- **The Jest preset mocks `useAnimatedRef` and `useScrollViewOffset`.** `Motion.ScrollView` and `Motion.FlatList` call both hooks from this release on, so a consumer test that renders either one under `@rootnative/inertia/jest-preset` needs the mocks. `useScrollViewOffset` returns a plain shared value, and a test can write to it to simulate a scroll. (This line was missing from the `0.0.12` entry when it was published.)

### Changed

- **`useMotionValue` holds anything a shared value holds.** Its generic was `T extends number | string`, while its own documentation called it a "thin pass-through over `useSharedValue<T>`" and named no limit. The two had disagreed since the value layer was introduced, and nothing — comment, changelog or test — ever defended the constraint.

  The gap has a cost the docs could not warn about, because they did not describe it. A consumer keeping one array — a Y position per grid cell, read from a scroll worklet by index — cannot put it in a `useMotionValue`, and `@rootnative/inertia/reanimated` does not re-export `useSharedValue` either. So the one value the library could not hold forced the _only_ direct `react-native-reanimated` import in an app otherwise built entirely on Inertia, and the sanctioned interop subpath did not cover it.

  The generic overload is now unconstrained. The two primitive overloads stay exactly as they were, so `useMotionValue(0)` and `useMotionValue('#fff')` still widen to `SharedValue<number>` / `SharedValue<string>` rather than to a literal type, and an explicit type argument still narrows (`useMotionValue<'open' | 'closed'>('open')`). Purely additive: every call that compiled before compiles unchanged.

  Two Reanimated rules now stated in the docs, because a structured shared value is easy to get wrong: it must be **reassigned** to be seen (`arr.value.push(x)` updates nothing), and only numbers and colour strings are animatable, so a structured value is something you write, never something you hand to `withSpring`. `motion-value.test-d.ts` pins array, record and boolean cases — reinstating the constraint fails the typecheck rather than a consumer's app.

### Fixed

- **`useShadow`'s documentation told consumers to build a config that paints two shadows.** Two doc comments were wrong in the same way, and they had real consequences: a reader who followed them would conclude that the fix was to give `@rootnative/core`'s `theme.elevation.level*` tokens a `boxShadow` field. That fixes web by breaking new-architecture native.

  `ShadowConfig.boxShadow` said to "provide `boxShadow` **alongside**" the classic `shadow*` keys when a tween must show on web. That is the one combination to avoid: RN 0.76+ on the new architecture renders `boxShadow` natively too, so a config carrying both applies two shadow systems to one view and whichever it resolves last wins. The `animate` surface already dev-warns on exactly this pairing; the hook's own docs recommended it. It now says to use `boxShadow` _instead of_ the native keys on that platform, and to branch on `Platform.OS`.

  The `useShadow` example was worse, because it did not compile. It showed `from: { boxShadow: theme.elevation.level1 }` with a trailing comment asserting that token is a CSS string. It is not — `@rootnative/core` builds every elevation level from the `shadow*` keys, so the example is a `TS2322` against the sibling package it names. The example now uses literal CSS strings, and says plainly that a design system's elevation token usually needs converting first, pointing at `elevationShadowConfig` in `@rootnative/components`, which does the conversion and the platform branch together.

  Documentation only — no runtime change, and `llms.txt` was already correct on both points.

## [0.0.11] - 2026-09-09

### Changed

- **Breaking: the peer ranges are narrowed to the Expo SDK 57 band.** `react` is now `>=19.2.3 <20.0.0`, `react-native` is `>=0.83.0 <0.87.0`, `react-native-reanimated` is `>=4.5.0 <4.6.0`, and `react-native-worklets` is `>=0.10.0 <0.11.0`. The old ranges advertised a floor that npm rejects. `0.0.10` declares `react-native >=0.81.0` and `react-native-reanimated >=4.0.0`, and the newest Reanimated that range admits requires `react-native 0.83 - 0.87`, so a fresh install can fail with `ERESOLVE`. Nothing in this repository changed when that became true — Reanimated narrowed its own range after the release, which is why a range needs a gate that re-checks it and not only a review at the time it is written.

  The band cannot be wider. Each peer range resolves on its own, so any set that admits both SDK 54 (`react-native 0.81` with Reanimated `4.1`) and SDK 57 (`react-native 0.86` with Reanimated `4.5`) also admits `react-native 0.81` with Reanimated `4.6`, which cannot install. A range promises every combination it permits, not only the combinations that were tested.

  A new `compat.yml` workflow now packs the release candidate and installs it into every Expo SDK fixture in `rootnative/sdk-compat` before the publish, with `enforce-range: true`. The test suite in this repository says nothing about what a consumer can install, and that gap is what let the `0.0.10` range ship.

  Migration: move the app to Expo SDK 57 (React `19.2.3`, React Native `0.86.3`, Reanimated `4.5.1`, Worklets `0.10.1`). A project on SDK 54 stays on `0.0.10`. The dev pins and the example app moved to the same band, so the package now develops against the runtime it declares. `sdk-compat` records SDK 54 as a documented boundary, not as a failure.

- **`@rootnative/inertia/jest-preset` needs `@react-native/jest-preset` in the consuming project.** React Native `0.86` moved its Jest preset into that package and left `react-native/jest-preset` as a shim that re-exports it. The shim declares the new package as an **optional** peer, and no package manager installs an optional peer, so the shim throws a migration error for every consumer who did not add the package by hand. The preset now resolves `@react-native/jest-preset` directly and throws a named error that says what to install, so the failure states this package's requirement instead of surfacing as a React Native migration message. Add it as a devDependency at the version that matches your `react-native`. The docs testing page carries the install step and the new `preset` spelling.

  The package is deliberately **not** a peer dependency here. React Native pins it to an exact version — `0.86.3` requires exactly `@react-native/jest-preset@0.86.3` — so any range declared in this package would advertise versions that cannot install, and the `sdk-compat` range audit fails on it. An exact pin would break on every React Native patch. The version relationship belongs to `react-native`, which already declares it.

### Added

- **Three style types are exported: `ColorStyle`, `TranslateStyle` and `ShadowStyle`.** They are what `useColorTransition`, `useColorCascade`, `useTranslateStyle` and `useShadow` return. Each hook was public while the type of the style object it hands back was not, so a consumer could not name the value in a typed variable, a prop, or a wrapper hook's signature without rebuilding the type by hand.

### Fixed

- **A keyframe array no longer crashes the whole render under reduced motion.** `withSequence` writes a `finished` flag onto every argument it is handed. Reduced motion collapses each step to `no-animation`, and `no-animation` resolves to the bare target rather than an animation object, so `animate={{ translateY: [0, -8, 0] }}` reached `withSequence(0, -8, 0)` and threw `TypeError: Cannot create property 'finished' on number` from inside render. React unmounted the tree, so any consumer using the documented keyframe form — the shape in this package's own `llms.txt` — served a blank page to every visitor with reduce-motion switched on at the OS level. The resolver now settles the property on the last keyframe instead of building a sequence, which is where the sequence would have ended; `repeat` and `delay` were already dropped for `no-animation`, so nothing is left pending. A per-step `{ type: 'no-animation' }` inside a sequence that otherwise animates hit the same throw and now becomes a zero-length timing, keeping its slot in the order.

  Found from a consumer, not from CI, and the reason is worth keeping: **the Jest mock cannot observe this class of bug.** Its `withSequence` is `(...args) => args[args.length - 1]` and its `withTiming` / `withSpring` return their target, so every step looks like a bare value whether the gate is on or off — the existing reduced-motion sequence tests passed against the crashing code. The regression tests therefore assert the one thing that stays observable under the mock: a sequence under the gate never reaches `withSequence` at all. For the same reason the gate is now detected from the resolved config (`no-animation` base), never by inspecting the shape of a resolved step.

## [0.0.10] - 2026-09-06

### Changed

- **`react-native-worklets` is a required peer, not an optional one.** Core imports `isWorkletFunction` from it without a guard in `transitions/easing.ts` and `values/useTransform.ts`, so the package never worked without it. The `optional: true` flag in `peerDependenciesMeta` is removed. A package manager now warns when the peer is missing instead of staying silent. The installation docs already list it as a peer, so no install step changes. Core also declares it as a devDependency, pinned to `~0.5.1` next to Reanimated `~4.1.1`; before, the workspace typecheck passed only because the example app hoisted it. Found by the `1.0.0` readiness audit (2026-09-05).

- **`@testing-library/react-native` is declared as an optional peer (`>=13.0.0`).** The `@rootnative/inertia/testing` entry point imports its `render`, but no field in `package.json` said so. A consumer without the library got a bare module-not-found error from that subpath. It is optional because only that entry point needs it. The docs testing page now names the requirement. Found by the `1.0.0` readiness audit (2026-09-05).

### Removed

- **Breaking: `restSpeedThreshold` and `restDisplacementThreshold` are removed from `SpringTransition`.** Both keys were silently inert on every release since `0.0.1`. They are Reanimated 3 names: Reanimated 4 settles springs on an internal `energyThreshold`, its `SpringConfig` type does not have either key, and its runtime never reads them. Inertia forwarded both into `withSpring`, where they were ignored — a documented public key that did nothing, which is the defect class the `0.0.5` type narrowing exists to prevent. Found by the pre-`1.0.0` review of the transition vocabulary.

  Migration: delete the two keys from any spring config. Their removal cannot change animation behavior, because they never had any. If a settle knob is needed later, Reanimated 4's `overshootClamping` / `energyThreshold` are the candidates, as a non-breaking addition.

### Fixed

- **`repeat: 0` (and any count below 1) runs the animation once instead of forever.** Reanimated's `withRepeat` reads a count of `0` or less as endless, and the resolver forwarded the count as given, so `repeat: 0` — the natural way to write "do not repeat" from a variable — looped without end. Counts below `1` are now treated as "run once", warn once in dev, and are not forwarded. `onAnimationEnd`'s iteration counter and `<Presence>`'s settle gate use the same rule through the new `repeatIterationsOf` helper, so the three cannot disagree. Found by the `1.0.0` readiness audit (2026-09-05), Phase 3.

- **`repeat.alternate` is no longer forwarded for a sequence, and an explicit `alternate: true` on a sequence warns.** Reanimated's `reverse` flag only swaps the wrapped animation's target, which a `withSequence` ignores — every pass restarts at the first step — so the flag never alternated a sequence. The resolver now passes `reverse: false` for sequences, the `RepeatConfig` docs state the limit, and the sequences page shows the working form: write the reverse steps into the sequence. Found by the `1.0.0` readiness audit (2026-09-05), Phase 3.

- **`<Presence>` no longer releases an exiting child early when its animation run is replaced mid-exit.** The settle counter that gates `safeToRemove` counted every callback, including the `finished: false` callbacks Reanimated fires for animations that a later effect run replaced. If the value-driving effect re-ran during an exit (a controller change, a reduce-motion flip), the replaced run drained its own counter and unmounted the child while the new run was still animating. Each run is now a token: the effect's cleanup marks the run done, and a superseded run's callbacks are ignored. Pinned by `phase3-audit.test.tsx`, which fails against the previous implementation. Found by the `1.0.0` readiness audit (2026-09-05), Phase 3.

- **An `onAnimationEnd` handler added after mount is wired without waiting for the next animation change.** The callback factory skips callback installation when there is no handler and nothing to settle. A handler that went from `undefined` to defined on a later render was read through a ref, but no callback existed to read it, so it stayed silent until `animate` or `transition` changed. The effect is now also keyed on the handler's presence (not its identity — a changing handler still costs nothing). Found by the `1.0.0` readiness audit (2026-09-05), Phase 3.

- **`useSpring` and `useBooleanSpring` honour reduced motion.** Under `<MotionConfig reducedMotion>` both hooks assign the target to the output directly, with no spring, on the plain-number path and the shared-value path. They were the only value-layer hooks that ignored the setting. Found by the `1.0.0` readiness audit (2026-09-05), Phase 3.

- **Dev warnings fire once per misconfiguration, not once per render.** The unknown-variant warning (`animate="open"` with no matching variant), the unknown named-transition warning, the `<Presence>` keyless-child warning, the `useSpring` spring-only warning, and the `useInterpolatedStyle` range-length warning all went through a bare `console.warn` in render or in a per-render resolver, so a single mistake flooded the console. All now use `warnOnce`, keyed per distinct misconfiguration. `useSwipe`'s decay `releaseTransition` warning in `-gestures` is guarded the same way. Found by the `1.0.0` readiness audit (2026-09-05), Phase 3.

- **`useTouchDrag` no longer rebuilds its `PanResponder` when an inline callback changes identity.** `onDragStart` / `onDragEnd` / `onRelease` were dependencies of the responder memo, so `onRelease={(e) => ...}` written inline rebuilt the responder on every render. The callbacks are now read through a ref at call time; the responder depends only on the axis, constraint, and elastic scalars, and it always calls the latest callback. Found by the `1.0.0` readiness audit (2026-09-05), Phase 3.

- **`useShadow`, `useTransform`, and `useGestureLayer` no longer rebuild their worklet for inline literals.** `useShadow` re-parsed the `boxShadow` pairs on every render, `useTransform` captured a fresh `inputRange` / `outputRange` array, and `useGestureLayer` keyed its per-key table on the identity of each `states` layer object. Each render with inline literals — the documented way to call all three — produced a new UI-thread closure. All three now memoise on a structural signature (`stableSig`). Found by the `1.0.0` readiness audit (2026-09-05), Phase 3.

- **`sideEffects: false` is now true.** The `focusVisible` input-modality tracker attached its web `document` listeners at import time, which is a side effect the package declared it did not have. The listeners now attach from a mount effect of the first component that tracks `focusVisible` (the `gesture` prop or `useGesture`). Mount time is early enough: the click that focuses an element lands on an element that is already mounted, so the preceding `mousedown` is observed. `installFocusVisibility` is exported from `./gestures` for the same purpose. Found by the `1.0.0` readiness audit (2026-09-05), Phase 3.

- **A key added to `animate` after mount now animates on native.** The `useAnimatedStyle` worklet read the active key set through plain `useRef` objects. `react-native-worklets` clones a captured plain object once, when the worklet is first serialised, and in dev it freezes the original, so later writes to `.current` were dropped with a `Tried to modify key 'current'` warning. The worklet only ever saw the mount-time set: a parent that changed `animate={{ opacity: 1 }}` to `animate={{ opacity: 1, translateX: 120 }}` drove the `translateX` shared value, but the element did not move. The set now crosses to the UI thread through a shared value that is rewritten once per growth. The Jest mock runs the worklet on the JS thread and never showed the defect; it was confirmed and fixed against an Android emulator. Found by the `1.0.0` readiness audit (2026-09-05).

- **`useSpring` follows a swapped `SharedValue` target.** The UI-thread reaction listed only the target kind and the spring config as dependencies, and an explicit list replaces Reanimated's closure-derived one. A caller that changed which shared value drives the spring kept the reaction wired to the first one. The current target is now in the list; a plain-number target maps to `null` there, so a changing number does not re-register the inert reaction. Found by the `1.0.0` readiness audit (2026-09-05).

### Added

- **`useTranslateStyle(x, y)` is exported from the root barrel.** The `transform: [{ translateX }, { translateY }]` animated style that `useTouchDrag`, `useDrag`, `usePan`, and `useSwipe` all return; the four hooks now share this one implementation. Use it directly when a custom gesture owns its own translation values. Documented in `docs/docs/api/hooks.md`. Found by the `1.0.0` readiness audit (2026-09-05), Phase 3.

- **`applyBounds(value, min, max, elastic)` is exported from the root barrel.** The worklet-safe clamp with optional rubber-band overshoot that `useTouchDrag` and `-gestures`' `useDrag` apply their `constraints` and `elastic` options through; the two hooks carried identical private copies. Documented in `docs/docs/api/hooks.md`. Found by the `1.0.0` readiness audit (2026-09-05), Phase 3.

- **`isTopLevelTransition(value)` is exported from the root barrel.** It is the structural discriminator the factory uses to tell a single `TransitionConfig` from a per-property map: every key must be a known config field. Custom animated components that accept both shapes need the same test; `'type' in transition` is wrong because `SpringTransition.type` is optional. The three adapter packages had that bug and now use this export; see `docs/docs/api/transition-utilities.md`.

- **`stableSig(value)` is exported from the root barrel.** It is the order-independent structural signature the factory already keys its `transition` effects on. Custom animated components built on `resolveTransition` need the same thing: an inline `transition` literal is a new object every render, so an effect keyed on its identity restarts the animation each time the parent renders. The three adapter packages now use it for exactly that; see `docs/docs/api/transition-utilities.md`.

- **Three types that already appeared in exported signatures are now exported.** `GestureLayerTransitions` (the per-layer form of a gesture `transition`; from the root and from `@rootnative/inertia/gesture-layer`), `CallbackFactory` (the third parameter of `resolveAnimatableValue`), and `MotionComponentProps` (the props of a `Motion.*` primitive for a given component, for typing a wrapper). Pinned by `__type-tests__/public-types.test-d.tsx`. Found by the `1.0.0` readiness audit (2026-09-05).

- **Dev warning when `controller` and `animate` are set on the same primitive.** The controller drives the animation and `animate` is ignored; that precedence was documented but silent. It now warns once in dev.

### Documentation

- `useVariants` documents that the controller pins the variants map from the first render, and that later renders passing a different map object do not re-key it.

- `RepeatConfig` and the sequences page document the count rule (total iterations, minimum `1`) and the `alternate` limit for sequences. `useSpring` documents that it honours reduced motion.

### Internal

- The adapter peer range on `@rootnative/inertia` now has an upper bound: `>=<version> <next-minor>` instead of `>=<version>`. Pre-`1.0.0`, a minor bump is where a breaking change lands, so an adapter at `0.0.x` must not accept core `0.1.0`. `scripts/check-versions.mjs` check 2 and both release workflows compute the same bound. Found by the `1.0.0` readiness audit (2026-09-05), Phase 3.

- Duplicated code consolidated: `mapExtrapolation` (was in `useTransform` and `useInterpolatedStyle`) lives in `values/extrapolation.ts`; `DEFAULT_TIMING_DURATION` (250 ms, was declared in both `resolve.ts` and `runtime.ts`) and `DEFAULT_LAYOUT_DURATION` (300 ms, was a literal in two layout files) live in `transitions/constants.ts`; `buildReleaseAnimation` unwraps an `EasingFunctionFactory` through the same worklet helper `ensureWorkletEasing` uses (`unwrapEasingFactory`). Found by the `1.0.0` readiness audit (2026-09-05), Phase 3.

- Tests added for the gaps the audit listed: `useVariants().transitionTo` driving a primitive, the `Motion.Image` runtime path, `useDrag`'s `onDragStart` and decay branch, `usePan`'s `withDecay` config, `MotionLinearGradient`'s locations-presence throw, and `MotionPath`'s `initial.d` mismatch throw.

## [0.0.9] - 2026-08-22

### Changed

- **`useInterpolatedStyle` types its return against the map it was given, so a `style` array no longer needs a cast.** The hook returned `ReturnType<typeof useAnimatedStyle>`, which resolves to Reanimated's `DefaultStyle` — the union `ViewStyle | ImageStyle | TextStyle`. Assigning that union to a single style works, but a **style array** checks every member, and `TextStyle` is not assignable to `ViewStyle` (`cursor` is `string` there and `CursorValue` here). So the documented, dominant call shape — a transform/opacity fragment spread into `style={[base, fragment]}` — was a type error, and consumers cast it away.

  The return is now `InterpolatedStyle<K>`, computed from the map's own keys: view keys satisfy `StyleProp<ViewStyle>`, text-metric keys (`fontSize`, `lineHeight`, `letterSpacing`) satisfy `StyleProp<TextStyle>`, `tintColor` satisfies `StyleProp<ImageStyle>`, and transform keys collapse into the single `transform` array the worklet emits. The narrowing is exact rather than permissive — a text-only fragment is still rejected from a `ViewStyle` slot, pinned in both directions by `__type-tests__/interpolated-style.test-d.tsx`.

  Types only: no runtime change, and no bundle-size change. Removing a now-unnecessary `as ViewStyle` is safe; the cast remains harmless if left in place. `InterpolatedStyle` is exported from the root barrel.

## [0.0.8] - 2026-08-16

### Added

- **`<Stagger>` — parent-owned delays for a cascading list entrance.** Wrapping a list in `<Stagger interval={60}>` assigns each child a delay of `delay + position * interval` milliseconds, applied to the declarative animations (the `initial` → `animate` mount and any later `animate` change) of every `Motion.*` primitive in that child's subtree. No child computes `index * ms` itself, which removes the two structural problems of the per-child form: a list that filters or reorders staggers from stale indices, and the cascade cannot be turned off in one place. Positions re-derive from render order every render, `from="last"` reverses the cascade, and `enabled={false}` zeroes every delay — pass `enabled={revealed}` and the reveal cascades while the hide animates together.

  The delay wraps each key's fully resolved animation exactly once, on the JS thread — never merged into the base transition config, which a keyframe sequence would re-apply per step. It composes with the child's own `transition.delay` (the two add). It deliberately does not delay `gesture` sub-state feedback (press feedback delayed by list position reads as lag), `<Presence>` exits (a positional delay holds `safeToRemove` — and therefore the unmount — hostage to the cascade), or reduced-motion snaps (a deferred snap is still choreography).

  `<Stagger>` renders no host view — only per-child context providers, so it composes with any layout. Custom animated components built on `resolveTransition` / `resolveAnimatableValue` can participate through the new `useStaggerDelay()` hook, and `applyDelay(animation, ms)` is now exported alongside the other transition utilities.

  The shape follows Framer Motion's `staggerChildren` / `delayChildren`, renamed to `interval` / `delay` because the component's own name already says "children".

- **`buildReleaseAnimation` accepts a settle callback.** A third, optional `callback` parameter — the same `(finished) => void` shape Reanimated's `with*` factories accept — is forwarded to the underlying `withSpring` / `withTiming` / `withDecay` call and fires once when the animation settles. For `no-animation` it fires synchronously with `finished: true`, since a direct assignment has no settle point of its own. Existing two-argument call sites are unchanged.

  This is the primitive behind `useSwipe`'s new `onSwipeEnd` in `@rootnative/inertia-gestures`: a gesture-release worklet can now learn when its release animation has finished without polling a shared value. The `AnimationCallback` type is exported from the root barrel alongside it.

## [0.0.7] - 2026-08-14

### Added

- **`Motion.FlatList` — a virtualized animated scroller.** Reachable from the `Motion` namespace, as the named export `MotionFlatList`, and through the new `@rootnative/inertia/flat-list` subpath.

  It closes a gap that forced a real architectural compromise on consumers: `useScroll`'s `onScroll` is a worklet handler, which only functions on a Reanimated animated component, and until now the only animated scroller was `Motion.ScrollView` — which mounts every row. A long list could virtualize (a plain `FlatList`, no animation) or animate from scroll position (`Motion.ScrollView`, every row mounted), not both. Nothing about `useScroll` was ever specific to `ScrollView`; the primitive was simply missing.

  Animation props apply to the scroll **container**, matching `Motion.ScrollView`. Rows animate via a `Motion.*` primitive inside `renderItem`, which is what makes scroll-driven row effects work. The `layout` prop animates the list frame; Reanimated's `itemLayoutAnimation` is forwarded untouched for per-row layout animation.

  Typing keeps both inference paths that a naive wrapper loses. `createMotionComponent<C>` returns a non-generic component, so `data` / `renderItem` would collapse to `any` — the item type is restored with a generic call signature, the same fix Reanimated applies to its own `Animated.FlatList`. The variants map is a **second** generic on that one signature, so `animate="typo"` against a `variants` prop stays a compile error here exactly as on every other primitive; declaring only the item generic would have silently dropped that narrowing on this primitive alone.

  Built on Reanimated's `Animated.FlatList` rather than RN's `FlatList`, which supplies the `CellRendererComponent` injection behind `itemLayoutAnimation` and defaults `scrollEventThrottle` to 1 — so a `useScroll` handler reports every frame with no extra prop.

  **Bundle cost: 9.10 kB for the new subpath, +0.04 kB on the root entry**, and nothing on existing subpaths. The cheapest primitive added so far: it is almost entirely the shared factory, adding no parser, no interpolation, and no worklet branch.

### Fixed

- **`gesture={{ pressed: … }}` now responds to a mouse on web.** On any primitive that isn't a `Pressable` — a plain `Motion.View`, `Motion.Text`, `Motion.Image` — the pressed layer never engaged under a desktop click. It has been inert on web since the `gesture` prop shipped in `0.0.1`.

  The cause is which events the layer was wired to. `pressed` was driven by `onTouchStart` / `onTouchEnd` plus `onPressIn` / `onPressOut`. The press pair only exists on `Pressable`-style hosts, and react-native-web forwards `onTouchStart` to the DOM as a real `touchstart` listener — which a mouse never fires. So `Motion.Pressable` worked (it has the press path) while every other primitive had no live path at all for a pointer that isn't a finger.

  The layer now also listens on `onPointerDown` / `onPointerUp` / `onPointerCancel`, which react-native-web forwards and which cover mouse, pen, and touch alike. `pressed` means "any pointer" on every platform. `onPointerCancel` is included so a browser-initiated takeover (a scroll or drag beginning mid-press) releases the layer instead of leaving it stuck on.

  A web touch emits both `touchstart` and `pointerdown`; both set the same flag to the same value, so the overlap is idempotent rather than a double-toggle. React Native has no pointer props, so the added handlers are inert on iOS and Android. `hovered`, `focused`, and `focusVisible` were never affected — their events are forwarded on every primitive.

  **Bundle cost: +0.06 kB (+0.7%) per primitive subpath**, 9.05 → 9.11 kB brotlied, +0.04 kB on the root entry. No `size-limit` cap moved. Handlers are still mounted only when `pressed` is declared, so the gesture-less path is unchanged.

### Internal

- **`pressed-modalities.test.tsx` asserts each input modality separately.** Every pre-existing gesture test fires `pressIn` — the one path that already worked on every platform — which is why a six-release gap in the touch and pointer paths went unseen. The new file drives touch, pointer, and press independently, plus the cancel path, the both-events-at-once overlap, composition with a consumer's own pointer handlers, and the guarantee that no pointer handler is mounted when `pressed` isn't declared.

## [0.0.6] - 2026-08-08

**Defect release: two animations that never ran.** Both trace to one assumption about what Reanimated accepts as an animatable value, and both were hidden by the same thing — `type: 'timing'` snaps to its target when the duration elapses, so a total interpolation failure still produced the right end state. `animate={{ boxShadow }}` was inert under the default spring; every colour key was inert when it rested at its default, which is the far more common path. Neither is caught by a mocked test suite, so this release also adds a test file that runs Reanimated's real drivers.

### Fixed

- **`animate={{ boxShadow }}` now animates under `type: 'spring'`** — the library default, and the documented recommendation, so `animate={{ boxShadow }}` with no `transition` prop at all was the broken path. The key worked under `type: 'timing'` and was inert under spring, from its introduction in `0.0.4` until now.

  The cause was the shape of the value handed to Reanimated. Its animation drivers walk a structured value by dispatching on each leaf's runtime shape, but the two container branches are **not symmetrical** (`animation/util.ts`): `objectOnStart` re-assigns the decorated `onStart` onto each child, so a child that is itself an object or a colour is dispatched again, recursively — while `arrayOnStart` does not, handing every element straight to the scalar spring/timing maths. `boxShadow`'s payload was an array of layer objects, so each layer was evaluated as `object - object` → `NaN`.

  Why only spring broke: `withTiming` snaps to its target once the duration elapses, whatever the interpolation produced along the way, so the shadow still arrived and the fault stayed hidden. `withSpring` decides it has settled via `isAnimationTerminatingCalculation`, and every comparison against `NaN` is false — so the animation never finished, the shared value held `'[object Object]NaN'` indefinitely, `onAnimationEnd` never fired, and the frame loop never stopped.

  The payload is now keyed by index (`{ 0: layer, 1: layer }`), which routes it down the object branch where the recursion works and each layer's colour reaches the RGBA-channel path. The change is internal: `animate={{ boxShadow }}` accepts the same CSS string and `BoxShadowValue[]` forms, endpoint padding is unchanged, and `onAnimationEnd`'s `value` is still reported as a layer list.

- **Colour keys can now animate away from their resting default.** `'transparent'` is the one CSS colour name Reanimated's `isColor()` rejects — its colour table maps the keyword to `undefined` while every other name maps to a packed integer. A value that fails that gate but is still a string falls to the prefix-number-suffix branch built for values like `'100%'`, producing `'transparentNaN'` and, under spring, never settling.

  `'transparent'` was Inertia's resting default for `backgroundColor`, `borderColor`, `color`, `tintColor`, and `shadowColor`, so `<Motion.View animate={{ backgroundColor: '#4f46e5' }} />` on an element with no static colour and no `initial` never animated. All five defaults are now `'rgba(0, 0, 0, 0)'` — the identical colour, recognised by the gate — and the keyword is rewritten to it wherever it would enter a colour slot: `initial`, `animate` (including keyframe sequences and `{ to }` steps), and the static `style` a never-driven key rests at.

  Only values handed to `withSpring` / `withTiming` are affected. `interpolateColor` parses the keyword correctly, so the `gesture` cascade, the `layoutId` style carry, and `useShadow` were never affected and keep the consumer's own spelling.

  **Visible difference:** a colour key resting at its default now renders `'rgba(0, 0, 0, 0)'` where it used to render `'transparent'`. Same colour, but a snapshot test asserting the literal string will need updating.

- **`boxShadow`'s transparent padding layer** — added when the two endpoints have different layer counts — used the same keyword, so a single padding layer was enough to hang a whole shadow animation. It is now `'rgba(0, 0, 0, 0)'`.

### Added

- **`TRANSPARENT`** — the colour a custom animated component should seed a colour shared value with when it has no other source. Exported alongside `resolveTransition` and the other building blocks for custom components, because the obvious choice (`'transparent'`) is the one spelling Reanimated cannot animate away from, and nothing about the failure points at the cause.

**Bundle cost: +0.13 kB (+1.5%) per primitive subpath**, 8.92 → 9.05 kB brotlied, +0.18 kB on the root entry (12.10 → 12.28 kB). No `size-limit` cap moved. The payload reshape is close to free — one index-keying pass on the JS thread and one loop in the worklet, replacing an array that crossed over by reference — and most of the delta is the colour normalization, which has to run on four separate paths into a slot.

### Internal

- **`reanimated-drivers.test.ts` runs Reanimated's real animation drivers**, imported by deep path, instead of the static mock the rest of the suite uses. Both defects above were invisible to that mock — `withSpring` and `withTiming` are the identity function there, so the payload Inertia produced looked correct in every assertion while being unanimatable in fact. The new file drives Reanimated's own `onStart` / `onFrame` protocol (the one its `valueSetter` runs) and asserts that leaves converge, that a spring settles, and that mid-flight frames carry numbers. It also pins the two upstream behaviours the fixes work around, so a Reanimated upgrade that changes either fails loudly rather than silently leaving dead workarounds behind.

## [0.0.5] - 2026-07-31

**Correctness release for the `animate` type surface.** The 40 layout and text-metric style keys that typechecked but were silently dropped at runtime now either animate or fail to compile. No API removals; the type narrowing is technically breaking for code that passed a never-driven key, but that code was already a no-op.

### Added

- **Layout numerics are animatable.** Forty keys join the `animate` surface, all riding the existing generic numeric path — one shared value each, resolved on the JS thread, emitted through the same branch as `opacity`:

  | Group             | Keys                                                                                                            |
  | ----------------- | --------------------------------------------------------------------------------------------------------------- |
  | Per-corner radius | `borderTopLeftRadius`, `borderTopRightRadius`, `borderBottomLeftRadius`, `borderBottomRightRadius`              |
  | Border width      | `borderWidth`, `borderTopWidth`, `borderRightWidth`, `borderBottomWidth`, `borderLeftWidth`                     |
  | Absolute inset    | `top`, `right`, `bottom`, `left`                                                                                |
  | Padding           | `padding`, `paddingTop`, `paddingRight`, `paddingBottom`, `paddingLeft`, `paddingHorizontal`, `paddingVertical` |
  | Margin            | `margin`, `marginTop`, `marginRight`, `marginBottom`, `marginLeft`, `marginHorizontal`, `marginVertical`        |
  | Flex sizing       | `flex`, `flexGrow`, `flexShrink`                                                                                |
  | Gap               | `gap`, `rowGap`, `columnGap`                                                                                    |
  | Stacking          | `zIndex`                                                                                                        |
  | Text metrics      | `fontSize`, `letterSpacing`, `lineHeight` — `Motion.Text` only, since they live on `TextStyle`                  |

  Every one of these previously **typechecked and then did nothing**: `AnimateStyle<C>` mapped over the component's entire inferred style, so `animate={{ paddingTop: 40 }}` compiled cleanly, allocated nothing, and never appeared in the rendered style. The `Motion.Text` case was the sharpest — the docs told consumers to hand-roll `useAnimatedStyle` for `fontSize` while the type-test asserted `fontSize` was accepted, so the two halves of the contract actively disagreed. Sequences, `{ to }` step objects, per-property transitions, `gesture` sub-states, `exit`, variants, and the `layoutId` resting logic all work on the new keys with no special-casing.

  **These drive real layout, so they reflow every frame.** Prefer `scale` / `translate*` for pure motion — those composite without touching layout. Reach for these when the layout genuinely changes: a drawer sliding via `left`, a card squaring off one corner as it expands, a pane resize via `flex`. The Fabric jitter caveat that has always applied to `width` / `height` on non-`flex: 1` containers applies here too.

  **Resting values behave as they have since `0.0.3`.** A key declared only in a `gesture` sub-state, an `exit` target, or a non-active variant joins the active set, so the worklet emits it every frame including at rest — and since the animated style merges _after_ `style`, a non-identity resting default would silently stomp the consumer's layout. The existing style-scan handles this: such a key rests at whatever `StyleSheet.flatten(style)` says, falling back to the type default only when the style is silent. All 40 defaults are `0`, which is RN's own unset value for each, so a key that does fall back lands where the element already was. Guarded by four dedicated cases in `animatable-keys.test.tsx` alongside the existing `style-resting.test.tsx`.

  **Bundle cost: +0.11 kB (+1.3%) per primitive subpath**, 8.80 → 8.91 kB brotlied, +0.08 kB on the root entry. No `size-limit` cap moved. Nearly free because the factory's per-key machinery was already generic: the only structural change was replacing 23 hand-written `useSharedValue` calls in `useAnimatableSharedValues` with a loop over `ALL_KEYS`, which offset almost the entire cost of the 40 new table entries. Hook order stays stable because `ALL_KEYS` is a module-level `as const` whose length is fixed at module evaluation.

### Changed

- **`animate` now rejects style keys Inertia doesn't drive, at compile time.** `AnimateStyle<C>` is narrowed to an intersection of the component's style keys and the set the runtime actually animates, so `animate={{ alignItems: 'center' }}` is a type error instead of a silent no-op. This restores the library's headline differentiator — the first row of the sharp-edges table promises that wrong props error rather than going unnoticed — which the previous whole-style mapping had quietly broken for every non-animatable key.

  **Technically breaking, practically not:** code that passed one of these keys stops compiling, but it was already doing nothing at runtime, so nothing that worked before stops working. Fixing a break means either deleting the key or moving it to the static `style` prop, which is where it belonged.

  Two categories are rejected on purpose. **Enum-valued keys** (`position`, `overflow`, `alignItems`, `flexDirection`, `display`) have no interpolable midpoint. **`minWidth` / `maxWidth` / `minHeight` / `maxHeight` / `aspectRatio`** are excluded for a subtler reason worth recording: their unset state isn't a number, so there is no value they could rest at when declared only in a `gesture` sub-state or a non-active variant — any numeric default would change the layout the instant the key activated, which is exactly the `0.0.3` resting-value regression. Animate `width` / `height` instead, or drop to the value-layer hooks. Per-primitive gating is unchanged and still enforced: `tintColor` stays Image-only, and the text metrics are rejected on `Motion.View` and `Motion.Image`.

  `AnimatableStyleKey` (the new type) and `ALL_KEYS` (the runtime array) are necessarily separate declarations — one is a type, the other a value in a module that imports it — so the pairing is pinned by tests on both sides: `__type-tests__/animate-keys.test-d.tsx` (23 compile-time assertions) proves the type accepts and rejects the right keys, and `__tests__/animatable-keys.test.tsx` (17 cases) proves every accepted key reaches the rendered style. A key added to one but not the other fails one of the two.

### Fixed

- **Reduced motion is no longer bypassed by a sequence step that declares its own `type`.** `<MotionConfig reducedMotion="always">` (and the `'user'` default under an OS reduce-motion setting) swaps every per-key transition for `{ type: 'no-animation' }`, but `mergeTransition` in `resolveSequence.ts` let a step-declared `type` win outright over the base whenever the two differed — so `animate={{ translateX: [0, { to: 100, type: 'timing', duration: 200 }, 0] }}` still called `withTiming` for a user who had asked the OS for no motion. Both sequence arrays and the single `{ to, ...override }` form were affected, for every step type.

  A `no-animation` base is now treated as a **ceiling rather than a default**: it short-circuits the merge before the step-type rule runs. That rule is unchanged and still correct for ordinary bases — mixing a spring base's `tension` into a timing override produces garbage, which is why it exists.

  This contradicted the contract stated in `createMotionComponent.tsx`, which had promised since the gate was written that reduced motion "overrides every per-key transition (and any nested sequence-step transition)". The code was the half that was wrong.

  **Why it went unnoticed:** `reduced-motion.test.tsx` asserted only on per-key transitions, where the base reaches Reanimated unmodified — sequence steps were the one path that could talk its way past the gate, and nothing covered them. Three cases now do, including a `reducedMotion="never"` positive control so a future regression can't pass by asserting nothing. Dropping a step `delay` alongside the type matches how the rest of the resolver already treats this transition type (`delayOf` and `repeatOf` both return `undefined` for `no-animation`), so a snap is never deferred or repeated anywhere in the library.

  The common case is a progress indicator: an inline-typed snap-back step inside an infinite keyframe loop. A component that does not mount the `Motion.View` at all under reduced motion still renders best, and is unaffected. No bundle-size change (one early-return branch; primitives stay at 8.9 kB against the 10.3 kB cap).

## [0.0.4] - 2026-07-29

**Feature release.** The three deferred items the `0.0.3` audit left on the roadmap land together: `boxShadow` joins the declarative `animate` surface, and `layoutId` shared-element transitions gain window-coordinate measurement and a style carry. No breaking changes; the three adapters are lockstep-bumped with no runtime changes of their own.

### Added

- **`boxShadow` is now an animatable property on the `animate` surface.** The cross-platform CSS shadow form joins the declarative surface alongside the native `shadow*` keys, accepting either a CSS string (`'0px 4px 8px rgba(0,0,0,0.3)'` — the shape design systems store elevation tokens in) or React Native's own `BoxShadowValue[]`, whose lengths may be numbers or px strings. The key was already accepted at compile time and silently ignored at runtime, because `AnimateStyle<C>` maps over every key of the inferred style and RN's `ViewStyle` has carried `boxShadow` since 0.76 — so this makes an accepted key work rather than widening the type surface. Endpoints are normalized on the JS thread once per change and padded to a common layer count, so **layer counts may differ between `initial` and `animate`**: the short side gains transparent zero layers and the surplus layer fades rather than popping, matching CSS transition semantics. Every length and color interpolates per layer. `inset` is carried as a **static** per-layer flag rather than interpolated (there is no meaningful midpoint between an inner and an outer shadow, and a boolean driven down Reanimated's numeric path yields `0` mid-flight — a number where native expects a boolean); both endpoints may use it freely, but a layer that is `inset` on one side only throws, as it already did in `useShadow`. Only px and unitless lengths are accepted; `em` / `%` / `rem` throw rather than animating from a `NaN`. New `BoxShadowInput` type exported from the root barrel. Guarded by `boxShadow.test.tsx` (22 cases) and seven compile-time assertions in `animate.test-d.tsx`.

  Worth knowing if you go looking at the implementation: the target has to reach Reanimated as the **structured array**, not the CSS string. `withSpring` / `withTiming` dispatch on the runtime shape of the value, and a box-shadow string is not a color, so it lands in the prefix-number-suffix branch built for values like `'100%'` and would pull a single number out of a four-value shadow. The array form instead recurses into each layer and animates every leaf. All string parsing therefore happens on the JS thread, and the worklet only emits what the slot already holds — no frame-time string or structural work.

  Two deliberate limits, both matching the single-value contract `shadowOffset` has carried since `0.0.1`. **Sequences are unsupported on this key**: `boxShadow: [a, b]` means one two-layer shadow, not a two-step keyframe sequence, because nothing distinguishes the two shapes structurally and the array form is the one RN itself uses. Per-property transitions are unaffected. **`boxShadow` is not accepted inside `gesture` sub-states**: compositing a layer stack through the priority cascade would put per-layer, per-field interpolation on the UI thread for every primitive whether or not it animates a shadow. It dev-warns and is ignored — drive it from `animate` (optionally via a variant keyed off the same state), or interpolate it yourself with `useShadow`. Animating `boxShadow` alongside the native `shadow*` keys on one element also dev-warns: that applies two shadow systems at once and whichever the view resolves last wins.

  **Bundle cost, measured:** +1.61 kB (+24%) per primitive subpath — 6.63 kB → 8.24 kB brotlied — and +0.82 kB on the root entry, which was already carrying the shadow parser via `useShadow`. The `size-limit` caps were raised deliberately to keep the ~25% band the config has always claimed; the full accounting, including the alternatives that were measured and rejected, is in `.size-limit.cjs`.

- **`layoutId` shared-element transitions now carry style across, not just the rect.** A hero card that changes background colour, corner radius, or opacity between screens used to snap on those props while its frame animated — the most visible half of the transition arriving instantly. The source element's values for `opacity`, `borderRadius`, `backgroundColor`, `borderColor`, `color`, and `tintColor` are now snapshotted alongside its rect and crossfaded out over the same transition that drives the FLIP, so the arriving element starts wearing its counterpart's style and ends wearing its own. Nothing to configure: it rides the existing `layoutId` + `transition` props.

  **Which keys carry, and why not more.** Transform keys are deliberately excluded — they are the FLIP's job, and carrying them too would apply the same displacement twice. So is `shadowColor`, despite being a colour key: crossfading one of the four native shadow props over geometry that snapped looks worse than letting the whole shadow snap together. There is no configuration surface for the list and no `layoutStyles` prop; if you need a key that isn't carried, drive it from `animate` on both sides.

  **A key only participates when the element already has a value for it** — from `animate` / `initial` / a variant / `gesture`, or from the static `style`, read through `StyleSheet.flatten` the same way undriven resting values are. Values are never invented: activating a key the element says nothing about would rest it at the generic type default, and for `color` on a `Motion.Text` that inherits its colour from a parent, that default is `'transparent'` — invisible text on an element the consumer only asked to move. This is the same failure mode as the `0.0.3` resting-value regression, approached from the other side. A key the source carried but the target has no value for is ignored, and vice versa.

  **A still-mounted source is read live**, for the same reason its rect is re-measured: values move without a layout pass (an animation settling, a theme swap), so the stored snapshot is a floor rather than the truth. Once the source has unmounted, the snapshot taken at release is all that remains. Reduced motion and `transition={{ type: 'no-animation' }}` snap, matching the rect path — and a source and target in mismatched coordinate spaces skip the style carry along with the FLIP, since half a shared-element transition reads as a glitch rather than as graceful degradation. On the mount that consumes a source, the carry composites _above_ the base value, so it overrides `initial` for the carried keys on that mount.

  Cheap by construction: one progress shared value drives however many keys are carried, and the blend reuses the worklet's existing lerp / `interpolateColor` branches — the same ones the `gesture` cascade uses — sitting one priority above every gesture layer. At rest the pair is `(null, 0)`, so a primitive that isn't mid-transition pays a single comparison. **Bundle cost: +0.56 kB (+6.8%) per primitive subpath**, 8.24 → 8.80 kB brotlied, +0.59 kB root; the `size-limit` caps did not move. Workspace-internal API changes (none of it is exported from the package root): `consumeLayout` returns `{ rect, remeasure?, styles?, readStyles? }`, `registerLayout` takes an optional style reader, `releaseLayout` takes an optional snapshot, and `useSharedLayout` returns a `carry` binding alongside `flip`. Guarded by 16 new cases in `sharedLayout.test.tsx`.

### Changed

- **`layoutId` shared-element rects are now measured in window coordinates.** Rects came from `onLayout`, which reports **parent-relative** coordinates, so a source and target sitting under containers at different screen offsets produced a FLIP short by exactly that offset — the element flew in from the wrong place. Rects are now measured with `measureInWindow` on the host node, which is what makes nested-parent setups line up. Where a synchronous measurement isn't available the parent-relative rect is used instead, so behavior is unchanged rather than broken; each entry records which space it is in, and a source and target that ended up in _different_ spaces skip the animation rather than play a wrong one.

  **Synchronous or not at all**, and this is a design decision rather than a limitation. `measureInWindow` resolves synchronously on Fabric (a JSI call), asynchronously on the legacy architecture (over the bridge), and **never** on a detached node — `ReactFabricHostComponent.measureInWindow` looks the node up and simply returns when it's missing, and the Jest host mock behaves the same way. Awaiting the callback would put the same element in window space on one platform and parent space on another, and since the two aren't comparable, a source stored in one and a target measured in the other would silently cancel the transition. Reading the result synchronously or treating it as unavailable keeps the space coherent: fixed on Fabric, unchanged on legacy, never intermittent. A late callback is deliberately dropped. A measurement that is zero-sized or non-finite is also rejected — trusting it would fling the element in from the top-left corner, which is worse than not animating.

  **A still-mounted source is re-measured when the target lays out.** This is the other half of the change, and without it window coordinates would have been a net regression. `onLayout` does not fire when an _ancestor_ scrolls, so a stored window rect drifts as the user scrolls a list while a parent-relative rect would have stayed valid — meaning the most common shared-element case (scroll a list of photos, tap one) would have been offset by the scroll distance. A registry entry now carries a re-measure hook while its owner is mounted, which a stack navigator's outgoing screen still is at the moment the incoming one lays out. `releaseLayout` drops the hook, since a detached node measures to nothing. Remaining caveat: if the navigator has already begun translating the outgoing screen, the re-measurement catches it mid-transition — bounded by how far the transition has progressed, far smaller than an unbounded scroll offset.

  Also fixed while here: **the four FLIP shared values now cancel on unmount.** The `0.0.2` unmount-cancel pass covered the value-layer hooks and the factory's per-key values but missed these. Workspace-internal API changes (none of it is exported from the package root): `SharedRect` gains a required `space` field, `consumeLayout` returns a source object instead of a bare rect, `registerLayout` takes an optional re-measure hook, and a new `__setSharedLayoutMeasurer` test hook joins `__setSharedLayoutClock`. Guarded by 12 new cases in `sharedLayout.test.tsx` (49 in total for this release, counting the style carry below).

## [0.0.3] - 2026-07-25

### Fixed

- **Properties mentioned only by `gesture` / `exit` / a non-current variant no longer stomp the static `style`.** A key touched by any of those joins the animated key set — the worklet has to know about it so the layer or branch can drive it later — but until something actually drove it, it rested at a generic default and the animated style, which merges _after_ `style`, silently overrode the element's own stylesheet. `<Motion.View style={styles.field} gesture={{ focused: { borderColor: '#4f46e5' } }} />` rendered `borderColor: 'transparent'` on the very first frame, before any interaction; `exit={{ width: 0 }}` collapsed the element to zero width while it was still on screen; a `width` present in one variant branch collapsed the element whenever a different branch was active. Affected every property whose default isn't an identity — `width`, `height`, `borderRadius`, `shadowOpacity`, `shadowRadius`, `elevation`, `shadowOffset`, and all five color keys. Transforms and `opacity` were unaffected, which is why this survived so long: their defaults (`0` / `1`) happen to be no-ops. Undriven properties now rest at the value the static `style` sets — read through `StyleSheet.flatten`, so style arrays and registered stylesheet IDs resolve, transform entries are read out of the `transform` array, `shadowOffset` decomposes into both axes, and unit-suffixed rotations (`'45deg'`, `'0.5rad'`) convert to the plain degrees the shared value holds — falling back to the type default only when the style is silent too. Gesture layers now blend from that style-derived base and return to it on release. The base also tracks a `style` that changes after mount (a theme swap no longer gets pinned to the value captured at mount). Non-numeric style values such as `width: '100%'` are deliberately not seeded into numeric slots, since a later `withTiming` can't interpolate them. Values a record has already driven are untouched: switching to a variant branch that omits a key still leaves it where the previous branch put it. Guarded by `style-resting.test.tsx` (18 cases).

- **`<Presence>` children now animate out in place instead of jumping to the end of their siblings.** The render list was built as "every present entry, then every exiting entry". React reconciles that array by key, so appending physically moved the node: removing the middle of a three-row list rendered `a, c, b` and the departing row visibly jumped to the bottom before it had finished fading. Absolutely-positioned overlays — popovers, sheets, toasts, the cases `<Presence>` gets used for most and the ones the existing tests covered — never showed it; every list and column did. Exiting entries are now spliced back in at the position they held, anchored immediately after their nearest surviving predecessor (or at the front if there isn't one), so adjacent departures keep their relative order and siblings added or reordered mid-exit are placed around them. `<Presence>` remembers the full previous render order, including entries that were already exiting, since an exiting child is by definition absent from `children`. Note for anyone touching this code: the ordering pass has to read the exiting map that the _current_ render computed, not the `useState` value — on the render that first detects a departure the state update hasn't applied yet, and using the stale map drops the child from the remembered order entirely on the following render, losing the exit animation rather than merely misplacing it. Guarded by `Presence.order.test.tsx` (12 cases; 7 fail against the previous implementation).

- **An endless (`repeat: 'infinite'`) animation no longer blocks completion counters.** A callback is only promoted to the terminal `'animation'` phase once `iteration >= totalIterations - 1`, which is unreachable against `Infinity`. Two counters were gated behind that check and both broke in the presence of an endless animation. **(1) The transform group** — a multi-axis transform coalesces its terminal callbacks into one `onAnimationEnd({ key: 'transform' })`, counting the participating axes and firing when the last settles. An endless axis pinned that count above zero forever, so `animate={{ translateX: 100, translateY: 50 }}` with `transition={{ translateX: { repeat: 'infinite' }, translateY: {} }}` settled `translateY`, decremented the counter, and fired **nothing** — the completion was silently swallowed. Endless axes are now excluded from the group, so the finite axes still report; when every transform axis is endless no terminal callback fires at all, which is correct since nothing finishes. **(2) `<Presence>`'s settle counter** — the same unreachable check gated `safeToRemove`, so an endless exit animation left the child **mounted forever**. A top-level `transition={{ repeat: 'infinite' }}` is inherited by `exit`, so a pulsing element inside `<Presence>` would never unmount — a permanent leak, not just a missed callback. Exit keys that can never settle are no longer counted: finite keys still gate the unmount, and if every exiting property is endless the child is released immediately. Scope the repeat to one property (`transition={{ opacity: { repeat: 'infinite' } }}`) when you want a loop _and_ a normal exit. Guarded by `endless-repeat.test.tsx` (8 cases; 4 fail against the previous implementation).

- **`useColorCascade` now notices when a layer's `progress` shared value is swapped.** The layer chain is memoized on a structural signature — key, base colour, layer count, layer colours — which can't contain the shared values themselves because they're objects, and they were excluded from change detection entirely. Swapping _which_ value drives a layer while its colour stayed the same therefore did nothing: the worklet went on reading the old shared value, and driving the one no longer referenced by any layer still moved the colour. A conditionally-sourced progress (`{ progress: isError ? errorSpring : hoverSpring, color }`) silently animated off the wrong input. Shared-value references are now compared directly and the array is rebuilt only when one actually differs, so the swap rewires the worklet while a fresh-but-equal `layers` literal still produces no new UI-thread closure.

- **`useAnimator()` is now identity-stable by construction, as documented.** Its JSDoc, the hooks reference, and the `0.0.2` changelog all promised an identity-stable setter safe to drop into memoized handlers, and all three explained it as reading the registry "live inside the body" — but the implementation listed `[registry, shouldReduceMotion]` as `useCallback` dependencies, so a provider republishing its `transitions` map or a reduced-motion change handed back a new function and churned every handler built on it. It stayed stable only by accident of `<MotionConfig>` memoizing. Both values now genuinely live in refs read at call time, which also makes writes resolve against the registry current _when the event fires_ rather than the one captured at render.

- **The `layoutId` measure registry now evicts expired entries.** Rects only ever left the module-level map through `consumeLayout` / `peekSharedLayout`, so a `layoutId` that unmounted and was never remounted kept its entry for the lifetime of the process. Harmless for a handful of hero images; a slow leak for per-item ids in a long-lived list (`layoutId={`photo-${item.id}`}`), where the release is never consumed. Writes now run an expiry sweep, amortized to at most one full scan per TTL window so a burst of layout events doesn't become a burst of scans. Sweeping a still-mounted element's entry is safe — it re-registers on its next `onLayout`, and unmount re-publishes the rect with a fresh TTL either way.

## [0.0.2] - 2026-07-24

### Added

- **`useAnimator()` — imperative writes that resolve named transitions and respect reduced motion.** The imperative counterpart to `useAnimation`: returns an identity-stable `(value, to, transition?)` setter to call from event handlers (hover-in, focus, press) rather than from an effect. It closes the two footguns of the hand-written `value.value = resolveTransition(config, to)` escape hatch: a registered `TransitionName` now resolves through the nearest `<MotionConfig transitions>` (a bare `resolveTransition` can't reach the context registry, so imperative call sites otherwise rebuild configs the provider already owns), and the write routes through the same `no-animation` reduced-motion downgrade `useAnimation` applies (raw `resolveTransition` writes silently bypass `<MotionConfig reducedMotion>` — a correctness fix). Not a new animation API — the hooks-layer equivalent of `useMotionValue` + `resolveTransition`, minus the footguns. New `Animator` type exported from the root barrel.
- **`useColorCascade(rest, layers, options?)` — priority-ordered layered color crossfade.** Composites a stack of color layers over a base `rest` color; each layer carries its own `progress` shared value and blends toward its color as that progress rises, later layers winning over earlier ones (the values-layer form of the `gesture` prop's fixed-priority cascade, Decision 5). Exactly equivalent to the hand-chained nested-`interpolateColor` shape `focus(error(hover(rest)))`, collapsed into one hook and one worklet — the shape a text field hand-writes for its label color, filled indicator, and outlined border. `options.key` reuses `ColorStyleKey` (default `backgroundColor`). Memoized on a colors+key signature so an equal-but-fresh `layers` literal produces no new UI-thread closure. Color-only by design; cascade a numeric key via `useInterpolatedStyle` + `useTransform` max. `useColorTransition` remains the single-layer fast path. New `ColorCascadeLayer` / `UseColorCascadeOptions` types exported from the root barrel.

### Changed

- **A prop-less `Motion.*` primitive is now a zero-cost plain host.** An instance carrying none of the animation-driving props (`initial` / `animate` / `exit` / `transition` / `variants` / `controller` / `gesture` / `layout` / `layoutId` / `onAnimationEnd`) previously still allocated the full animated body — ~25 per-key shared values, four gesture-progress shared values, gesture `useState`s, and a `useAnimatedStyle` worklet — every render. It now renders straight through `Animated.createAnimatedComponent(Component)` with `style` / `ref` / `onLayout` forwarded and no animation allocation, so a prop-less `Motion.View` is a genuine drop-in for `Animated.View` when hosting an animated-style fragment from `useColorTransition` / `useShadow` / `useInterpolatedStyle` / `useColorCascade` (no `/reanimated` import needed — closes proposal item 5). The plain host stays `<Presence>`-aware (it self-removes on exit via a context read + unmount effect, no worklet). Adding an animation prop opts the instance back into the full body; because the two paths are distinct component types, crossing that boundary remounts the element (give it a stable `key` if the remount matters). New guard test (`plain-host.test.tsx`) pins that a prop-less primitive calls neither `useSharedValue` nor `useAnimatedStyle`.
- **Value hooks and the `Motion.*` factory now cancel in-flight animations on unmount.** `useMotionValue`, `useSpring`, `useBooleanSpring`, and `useAnimation` — and every per-key / gesture-layer shared value inside a `Motion.*` primitive — register an unmount cleanup that calls `cancelAnimation` on the shared value they own. Previously a mid-flight (or `repeat: 'infinite'`) `withSpring` / `withTiming` / `withDecay` kept ticking its worklet for frames after the owning component was gone; consumers who cared had to import `cancelAnimation` from the `/reanimated` interop subpath and hand-write the effect. The shared values are identity-stable and component-owned, so cancelling on unmount is always safe. `cancelAnimation` stays exported from the interop subpath for _mid-life_ cancellation — this change only covers the unmount case. Behavior change (no API change).

## [0.0.1] - 2026-07-23

**First stable release**, with the declarative core (primitives, per-property transitions, sequences/keyframes, unified `repeat`, variants, `gesture` prop, `<Presence>`, `<MotionConfig>` with reduced-motion + named transitions), the value-layer hooks, the `layout` prop and rect-only `layoutId` shared-element transitions, and the `inertia-gestures` / `inertia-gradients` / `inertia-svg` adapter packages (released in lockstep).

### Added

- **`useShadow` now interpolates CSS `boxShadow`.** The classic `shadow*`/`elevation` keys never reach the web renderer, so a `useShadow` elevation crossfade silently dropped its shadow on web — the platform where hover, its most common driver, matters most. `ShadowConfig` gains `boxShadow?: string | BoxShadowLayer[]`: pass the CSS string form design systems store elevation tokens in (px lengths only; parsed once on the JS thread, `cubicBezier`-style — malformed tokens throw at setup rather than warning) or structured layers mirroring RN's `BoxShadowValue`. Multi-layer shadows interpolate per layer with CSS-transition padding semantics (shorter side padded with invisible layers; a genuine `inset` mismatch throws); blur clamps at 0 under springy overshoot. Emitted as a `boxShadow` style string — passed through as CSS by react-native-web and rendered natively on RN 0.76+ new architecture; keep `shadow*`/`elevation` alongside it for old-arch native. New `BoxShadowLayer` type exported from the root.

[unreleased]: https://github.com/rootnative/inertia/compare/core+gestures+gradients+svg@0.1.5...HEAD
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
