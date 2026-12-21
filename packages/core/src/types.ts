import {
  type ComponentProps,
  type ComponentType,
  type ReactElement,
  type Ref,
} from 'react'
import { type BoxShadowValue, type StyleProp } from 'react-native'
import { type AnimatedProps } from 'react-native-reanimated'

/**
 * A single animation step's destination, optionally overriding the transition
 * for that step.
 */
export type SequenceStep<V> = V | ({ to: V; delay?: number } & TransitionConfig)

/**
 * A target value for an animatable property: a single value, a sequence of
 * steps (keyframes), or a single step object.
 */
export type AnimatableValue<V> =
  V | SequenceStep<V> | ReadonlyArray<SequenceStep<V>>

/**
 * Spring transition — public surface uses react-spring vocabulary
 * (`tension` / `friction` / `mass`), not Reanimated's raw stiffness/damping.
 */
export interface SpringTransition {
  type?: 'spring'
  tension?: number
  friction?: number
  mass?: number
  velocity?: number
  delay?: number
  repeat?: RepeatConfig
}

/**
 * Easing input accepted by `TimingTransition`. Either a plain easing function
 * `(t: number) => number` (the pre-Reanimated-4 shape and the shape consumers
 * author by hand) or an `EasingFunctionFactory` (the Reanimated 4 shape
 * returned by `Easing.bezier(...)` and similar builders). The resolver
 * unwraps the factory automatically — consumers don't have to call
 * `.factory()` themselves.
 */
export type EasingFunction = (t: number) => number
export interface EasingFunctionFactory {
  factory: () => EasingFunction
}
export type EasingInput = EasingFunction | EasingFunctionFactory

export interface TimingTransition {
  type: 'timing'
  duration?: number
  easing?: EasingInput
  delay?: number
  repeat?: RepeatConfig
}

export interface DecayTransition {
  type: 'decay'
  velocity?: number
  deceleration?: number
  clamp?: [number, number]
  delay?: number
}

export interface NoAnimationTransition {
  type: 'no-animation'
}

export type TransitionConfig =
  SpringTransition | TimingTransition | DecayTransition | NoAnimationTransition

/**
 * Augmentation point for typed named transitions. Empty by default — the
 * registry is data fed to `<MotionConfig transitions={...}>` at runtime, so
 * out of the box any string is accepted wherever a `TransitionName` is.
 *
 * Consumers who want their registered names to autocomplete (and typos to be
 * compile errors) augment this interface with their design system's names:
 *
 * ```ts
 * declare module '@rootnative/inertia' {
 *   interface RegisteredTransitions {
 *     'state-hover': TransitionConfig
 *     'selection': TransitionConfig
 *   }
 * }
 * ```
 *
 * The value type is ignored — only the keys matter. Inertia itself never
 * declares a name here: presets are consumer data, not library surface.
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface RegisteredTransitions {}

/**
 * A named transition registered on the nearest `<MotionConfig transitions>`.
 * Accepted anywhere a `TransitionConfig` is: the `transition` prop (top-level
 * and per-property), the `layout` prop, and the value-layer hooks. Resolution
 * happens on the JS thread against the nearest provider; unknown names warn
 * in dev and fall back to the library default spring.
 *
 * Plain `string` until `RegisteredTransitions` is augmented; with an
 * augmentation in place it narrows to the registered keys.
 */
export type TransitionName = keyof RegisteredTransitions extends never
  ? string
  : keyof RegisteredTransitions & string

/**
 * The registry shape accepted by `<MotionConfig transitions={...}>`: named
 * `TransitionConfig`s. Names are consumer vocabulary (design tokens, semantic
 * roles); Inertia ships no presets.
 */
export type NamedTransitions = Partial<Record<TransitionName, TransitionConfig>>

/**
 * A transition given either inline (`TransitionConfig`) or by registered name
 * (`TransitionName`). This is the input type everywhere the public surface
 * accepts a single transition.
 */
export type TransitionInput = TransitionConfig | TransitionName

/**
 * Repeat config — one shape, not three flags. Default `alternate: true`.
 *
 * `count` is the total number of iterations, including the first pass, so
 * `repeat: 2` plays the animation twice. A count below `1` runs the animation
 * once and warns in dev.
 *
 * `alternate` reverses direction on every other pass for a single-value
 * animation. It has no effect on a sequence (an array target): Reanimated
 * restarts a sequence at its first step on every pass. Append the reverse
 * steps to the sequence to alternate.
 */
export type RepeatConfig =
  number | 'infinite' | { count: number | 'infinite'; alternate?: boolean }

/**
 * Per-property transition map. Keys must match keys present on `animate`.
 * Top-level entries on `transition` apply to all properties unless overridden
 * here.
 */
export type PerPropertyTransition<S> = {
  [K in keyof S]?: TransitionInput
}

/**
 * Per-gesture-layer transition map. Each `gesture` sub-state animates a
 * progress value 0↔1 with its own transition; the worklet composites the
 * layers in priority order (`hovered → focused → focusVisible → pressed`).
 *
 * Keys live on the same `transition` object as `PerPropertyTransition` because
 * the only other place they could go (nested inside `gesture` itself) would
 * collide with the primitive's inferred style keys.
 */
export interface GestureLayerTransitions {
  pressed?: TransitionInput
  focused?: TransitionInput
  focusVisible?: TransitionInput
  hovered?: TransitionInput
}

export type Transition<S> =
  TransitionInput | (PerPropertyTransition<S> & GestureLayerTransitions)

/**
 * Transform shorthands that Inertia exposes on `animate` but that don't
 * appear on RN's typed ViewStyle as top-level keys. RN keeps `scale`,
 * `rotate`, `rotateX`, and `rotateY` inside the `transform` array. The
 * legacy types surface `scaleX`/`scaleY` and `translateX`/`translateY` as
 * deprecated top-level shortcuts; the strict types of React Native 0.88
 * (`types_generated`) do not, so the four are declared here too and never
 * depend on the style type. Inertia's runtime treats these as
 * transform-group keys (see `TRANSFORM_KEYS` in `createMotionComponent`),
 * so they're documented as first-class animatables in `CLAUDE.md` and must
 * be reachable from `animate` without dropping into the `transform: [...]`
 * array form. Rotation values are degrees as numbers — the runtime appends
 * `'deg'` before handing the transform to Reanimated.
 */
type AnimatableTransformExtras = {
  translateX?: AnimatableValue<number>
  translateY?: AnimatableValue<number>
  scale?: AnimatableValue<number>
  scaleX?: AnimatableValue<number>
  scaleY?: AnimatableValue<number>
  rotate?: AnimatableValue<number>
  rotateX?: AnimatableValue<number>
  rotateY?: AnimatableValue<number>
}

/**
 * Target shape for the `boxShadow` key on `animate` / `initial` / `exit`: a
 * CSS `box-shadow` string, or RN's own array-of-layers form.
 *
 * Both endpoints of a `boxShadow` animation are normalized to a common layer
 * count on the JS thread, so a two-layer shadow can animate to a one-layer one
 * (the short side is padded with a transparent layer, as CSS transitions do).
 * A layer that is `inset` on one side and not the other is not interpolable
 * and throws.
 */
export type BoxShadowInput = string | ReadonlyArray<BoxShadowValue>

/**
 * Keys whose animatable form deliberately departs from the generic
 * `AnimatableValue<S[K]>` mapping.
 *
 * `boxShadow` is the only member. Its natural value is already an array, which
 * collides head-on with `AnimatableValue`'s keyframe-sequence form — nothing
 * distinguishes `[layerA, layerB]` (one two-layer shadow) from a two-step
 * sequence. The array slot is given to layers, which is the shape RN itself
 * uses and by far the common case, and sequences are unsupported on this key.
 * This mirrors the single-value-only contract `shadowOffset` has carried since
 * `0.0.1`. Per-property transitions are unaffected: `transition={{ boxShadow:
 * { type: 'timing' } }}` works as it does for every other key.
 *
 * Conditional on `S` so the key only appears where the underlying style
 * actually has it, rather than being bolted onto every primitive.
 */
type AnimatableStructuredExtras<S> = 'boxShadow' extends keyof S
  ? { boxShadow?: BoxShadowInput }
  : // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    {}

/**
 * The `transform: [...]` array form, passed through as the underlying style
 * types it. Inertia reads transform entries out of the array (see
 * `styleValueFor` in `createMotionComponent`) rather than treating the array as
 * an animatable scalar, so it is exempted from the `AnimatableValue` mapping —
 * wrapping it there would offer a nonsensical `transform: [[...], [...]]`
 * keyframe form.
 *
 * Conditional on `S` for the same reason as `boxShadow`: only appears where the
 * underlying style actually has it.
 */
type AnimatableTransformArray<S> = 'transform' extends keyof S
  ? { transform?: S['transform'] }
  : // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    {}

/**
 * The animation state shape inferred from the underlying component's style
 * prop. We narrow to the value side of `style` so consumers see ViewStyle on
 * `Motion.View`, TextStyle on `Motion.Text`, etc. — no shared union.
 *
 * Some components (notably `Pressable`) type `style` as a union of
 * `StyleProp<T>` and a callback `(state) => StyleProp<T>`. If we infer `S`
 * directly from `StyleProp<infer S>`, the callback branch widens `S` to
 * `unknown`, which collapses the animate map to `| {}` and silently
 * accepts any key. Excluding functions first keeps inference tight.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type _StyleValue<T> = Exclude<T, (...args: any[]) => any>

/**
 * The style keys Inertia's runtime actually drives — the type-level mirror of
 * `ALL_KEYS` in `createMotionComponent`, minus the `shadowOffset*` synthetics
 * (consumers write the nested `shadowOffset` object, not the axes) and minus
 * `boxShadow` (handled by `AnimatableStructuredExtras`, whose value shape
 * deliberately departs from `AnimatableValue`).
 *
 * **This list and `ALL_KEYS` must stay in sync.** They are separate because one
 * is a type and the other is a runtime array, and TypeScript can't derive the
 * former from a value living in a module that imports this one. The direction
 * that matters: a key here but not in `ALL_KEYS` typechecks and then silently
 * does nothing at runtime — which is precisely the defect this type was
 * introduced to kill. `animate-keys.test-d.tsx` pins the two together.
 *
 * Before 0.0.5 this type mapped over the component's *entire* style surface, so
 * `animate={{ paddingTop: 40 }}` compiled cleanly and was then dropped on the
 * floor — no error, no warning. That contradicted the library's own headline
 * differentiator (wrong props should error, not go unnoticed), so the mapping is
 * now an intersection: a key must be both animatable by Inertia *and* present on
 * the underlying component's style prop.
 */
type AnimatableStyleKey =
  // Transform axes surfaced as top-level keys.
  | 'translateX'
  | 'translateY'
  | 'scaleX'
  | 'scaleY'
  // Numeric top-level keys.
  | 'opacity'
  | 'width'
  | 'height'
  | 'borderRadius'
  | 'shadowOpacity'
  | 'shadowRadius'
  | 'elevation'
  | 'borderTopLeftRadius'
  | 'borderTopRightRadius'
  | 'borderBottomLeftRadius'
  | 'borderBottomRightRadius'
  | 'borderWidth'
  | 'borderTopWidth'
  | 'borderRightWidth'
  | 'borderBottomWidth'
  | 'borderLeftWidth'
  | 'top'
  | 'right'
  | 'bottom'
  | 'left'
  | 'padding'
  | 'paddingTop'
  | 'paddingRight'
  | 'paddingBottom'
  | 'paddingLeft'
  | 'paddingHorizontal'
  | 'paddingVertical'
  | 'margin'
  | 'marginTop'
  | 'marginRight'
  | 'marginBottom'
  | 'marginLeft'
  | 'marginHorizontal'
  | 'marginVertical'
  | 'flex'
  | 'flexGrow'
  | 'flexShrink'
  | 'fontSize'
  | 'letterSpacing'
  | 'lineHeight'
  | 'zIndex'
  | 'gap'
  | 'rowGap'
  | 'columnGap'
  // Color keys.
  | 'backgroundColor'
  | 'borderColor'
  | 'color'
  | 'tintColor'
  | 'shadowColor'
  // The one nested-object style prop, written as `{ width, height }`.
  | 'shadowOffset'

export type AnimateStyle<C> = C extends { style?: infer Raw }
  ? _StyleValue<Raw> extends StyleProp<infer S>
    ? {
        [K in keyof S as K extends AnimatableStyleKey ? K : never]?: K extends
          'boxShadow' | 'transform'
          ? never
          : AnimatableValue<S[K]>
      } & AnimatableTransformExtras &
        AnimatableStructuredExtras<S> &
        AnimatableTransformArray<S>
    : never
  : never

export interface AnimationCallbackInfo<S> {
  /**
   * The animatable key that just settled — typically a `keyof S` (e.g.
   * `'opacity'`, `'translateX'`). The sentinel `'transform'` is emitted in
   * lieu of any specific transform axis (`translateX`/`Y`, `scale`/`X`/`Y`,
   * `rotate`) when the terminal `'animation'` phase fires for a transform
   * group, so a multi-axis translate produces one callback rather than two.
   */
  key: keyof S | 'transform'
  finished: boolean
  value: unknown
  target: unknown
  phase: 'step' | 'sequence' | 'repeat' | 'animation'
  step: number | undefined
  iteration: number
}

/**
 * The `transition` of a variant target or of `exit`: one config, a registered
 * name, or a map per property. It has no gesture-layer entries, because the
 * gesture layers keep the `transition` prop.
 */
export type VariantTransition<S> = TransitionInput | PerPropertyTransition<S>

/**
 * A variant target, or the value of `exit`: the style values, plus an
 * optional `transition`. While the target is active, its `transition`
 * replaces the per-property part of the `transition` prop, whole, with no
 * merge.
 */
export type VariantTarget<C> = AnimateStyle<C> & {
  transition?: VariantTransition<AnimateStyle<C>>
}

/**
 * A variants map: string state names → variant targets.
 */
export type VariantsMap<C> = Record<string, VariantTarget<C>>

/**
 * Gesture sub-states accepted by the `gesture` prop on every Motion primitive.
 *
 * - `pressed` — active while the user is touching the component (touch start
 *   to touch end / cancel).
 * - `focused` — active while a focusable component owns focus, regardless of
 *   how focus arrived (mouse, touch, or keyboard). No-op for non-focusable
 *   underlying components.
 * - `focusVisible` — active only when focus arrived from the keyboard
 *   (W3C `:focus-visible` semantics). Use this for focus rings to avoid
 *   flashing them on click-focus on web. On native — where focus always
 *   arrives via D-pad, screen reader, or hardware keyboard — this behaves
 *   identically to `focused`.
 * - `hovered` — web-only. Typed for cross-platform call sites; the runtime is
 *   a no-op on native.
 *
 * Sub-states layer additively. Each declared sub-state owns an independent
 * progress value (0↔1) that animates in/out with its own transition; the
 * worklet composites layers in priority order (lowest-to-highest):
 * `hovered → focused → focusVisible → pressed`. Per-property the chain is
 *
 *   v = base
 *   v = lerp(v, hovered.value,      progressHovered)      // if declared
 *   v = lerp(v, focused.value,      progressFocused)      // if declared
 *   v = lerp(v, focusVisible.value, progressFocusVisible) // if declared
 *   v = lerp(v, pressed.value,      progressPressed)      // if declared
 *
 * (Color-valued keys use `interpolateColor` instead of `lerp`.) When a single
 * sub-state is active, this collapses to "the highest-priority declared layer
 * wins". When multiple are mid-transition (e.g. release-while-still-hovered)
 * each layer fades independently — a press layer fading out at 50ms while a
 * hover layer holds at full opacity matches MD3 state-layer semantics.
 *
 * Configure per-layer fade timing via `transition.<stateName>` on the parent
 * primitive (see `GestureLayerTransitions`); without it, layers default to
 * the parent transition or the library default spring.
 *
 * **Priority cascade is the only composition mode on this prop.** Non-priority
 * blends — clamped-max (`Math.max(hover*α, focus*β, press*γ)`, as used by MD3
 * state-layer haloes), additive accumulation, or any per-key custom blend —
 * are not expressible declaratively. Drop to `useGesture()` for those: it
 * returns the four progress shared values and a handler bag, and you write
 * a `useAnimatedStyle` block with whatever composition you need. The hook's
 * JSDoc shows the clamped-max halo pattern in full.
 */
export interface GestureSubStates<C> {
  pressed?: AnimateStyle<C>
  focused?: AnimateStyle<C>
  focusVisible?: AnimateStyle<C>
  hovered?: AnimateStyle<C>
}

/**
 * Controller returned by `useVariants`. The `current` shared state is read
 * via `controller` prop on a Motion primitive; `transitionTo` drives the
 * controller from JS code (event handlers, async chains, etc.).
 */
export interface VariantController<K extends string = string> {
  current: K
  // Method-shorthand on purpose: TS treats parameters as bivariant so a
  // `VariantController<'open' | 'closed'>` is assignable to the wider
  // `VariantController<string>` that the `controller` prop is typed against.
  transitionTo(next: K): void
  /** @internal — subscription used by Motion primitives to re-render. */
  subscribe(listener: (next: K) => void): () => void
}

/**
 * What `transitionTo` of a `useVariants` controller returns.
 *
 * `finished` is a promise, the same as `Animation.finished` on the web:
 *
 * - `true` when each Motion primitive that holds the controller has settled
 *   on the new variant. A key with an endless `repeat` doesn't count, and a
 *   primitive that unmounts counts as settled.
 * - `true` at once when no primitive holds the controller, when reduced motion
 *   is on, or when `next` is the current key and nothing runs.
 * - `false` when a newer `transitionTo` call interrupts it, or when `next`
 *   isn't a key of the map.
 *
 * The promise never rejects. The result itself isn't a promise, so
 * `act(() => controller.transitionTo('open'))` in a test stays synchronous.
 */
export interface TransitionToResult {
  finished: Promise<boolean>
}

/**
 * The controller that `useVariants` returns. Its `transitionTo` gives a
 * `TransitionToResult`: `await controller.transitionTo('open').finished`. The
 * type extends `VariantController`, so it fits the `controller` prop.
 */
export interface UseVariantsResult<
  K extends string = string,
> extends VariantController<K> {
  // Method shorthand, for the same bivariance as `VariantController`.
  transitionTo(next: K): TransitionToResult
}

/**
 * Props injected onto every Motion primitive.
 *
 * The second type parameter `V` is the concrete `variants` map. It is inferred
 * from the `variants` prop at each JSX use (see `MotionComponent`), which is
 * what lets `animate` narrow to the variant key union and reject typos. When
 * no `variants` prop is passed, `V` falls back to `VariantsMap<C>` — whose key
 * type is the open `string`, so `animate` still accepts any string and nothing
 * regresses for the variant-less case.
 */
export interface MotionProps<C, V extends VariantsMap<C> = VariantsMap<C>> {
  /**
   * Initial values applied on mount: a style object, or a variant key (when
   * `variants` is supplied). Read once on mount and intentionally
   * non-reactive — to reset after a state change, change the component `key`,
   * remount via `<Presence>`, or drive the value through a controller.
   *
   * Pass `false` to skip the initial-mount animation entirely.
   */
  initial?: AnimateStyle<C> | false | (keyof V & string)
  /**
   * The animation target. A style object, a variant key (when `variants` is
   * supplied), or an array of sequence steps. When `variants` is set, the
   * string form is narrowed to the map's keys, so a key typo is a compile
   * error and the keys autocomplete — no `as const` required.
   */
  animate?: AnimateStyle<C> | (keyof V & string)
  /**
   * Values applied while the component exits via `<Presence>`: a style
   * object, or a variant key (when `variants` is supplied). The object can
   * carry its own `transition`, which applies to the exit only.
   */
  exit?: VariantTarget<C> | (keyof V & string)
  /**
   * Named animation states. With `variants` set, `animate`, `initial` and
   * `exit` accept a key from this map.
   */
  variants?: V
  /**
   * Imperative controller from `useVariants(...)`. When supplied, `animate`
   * is read from `controller.current` and re-applied whenever the controller
   * transitions. `animate` and `controller` should not both be set.
   */
  controller?: VariantController<keyof V & string>
  /**
   * Gesture-driven sub-states (`pressed`, `focused`, `focusVisible`,
   * `hovered`). When omitted, no handlers are mounted on the underlying
   * component. Each declared sub-state animates as an independent layer
   * fading in/out over the base `animate` target — see `GestureSubStates`
   * for the composition model and per-layer transition wiring.
   */
  gesture?: GestureSubStates<C>
  /**
   * Per-property or top-level transition config. Per-property entries take
   * precedence over the top-level transition. Anywhere a config object is
   * accepted (top-level, per-property, per gesture layer) a `TransitionName`
   * registered on the nearest `<MotionConfig transitions>` is accepted too.
   */
  transition?: Transition<AnimateStyle<C>>
  /**
   * Auto-layout animation. When the component's position or size changes
   * because of a parent layout change (a flex sibling growing, a list
   * reordering, a column toggling its width), interpolate between the old
   * and new layout instead of snapping.
   *
   * - `true` — animate with the library's default spring.
   * - `TransitionConfig` — spring (react-spring vocab) or timing config; the
   *   resolver bridges to Reanimated's `LinearTransition` builder.
   * - `TransitionName` — a name registered on the nearest
   *   `<MotionConfig transitions>`.
   * - omitted / `false` — no layout animation (default).
   *
   * Only `'spring'` / `'timing'` / `'no-animation'` map to layout transitions
   * — decay is downgraded to spring (no clear target). Reduced motion gates
   * the prop the same way it gates `animate`.
   *
   * `layoutId` (below) is a related but distinct mechanism for shared
   * element transitions across screens — `layout` animates this element's
   * own layout changes, `layoutId` animates from a different element's
   * last measured rect to this element's current rect.
   */
  layout?: boolean | TransitionInput
  /**
   * Shared-element transition id. When a Motion primitive with `layoutId`
   * unmounts, its last on-screen rect is recorded under that id; the next
   * mount of any Motion primitive with the same id animates from the
   * recorded rect to its natural position via a FLIP transform stack.
   *
   * Reanimated 4 removed the `sharedTransitionTag` API — `layoutId` is the
   * Inertia-side measure-based replacement. Rects are recorded in **window**
   * coordinates wherever the host can be measured synchronously (Fabric, and
   * web through the DOM rect), which is what lets a source and target sit under
   * containers at different screen offsets; elsewhere both fall back to the
   * parent-relative coordinates `onLayout` reports. A source and target that
   * ended up in different spaces skip the animation rather than play a wrong
   * one.
   *
   * The same `transition` prop drives the FLIP animation (spring by
   * default; `'timing'` honored; `'decay'` downgrades to spring; reduced
   * motion skips the transition). Alongside the rect, a fixed set of style
   * keys is carried from the source and crossfaded out on that same
   * transition: `opacity`, `borderRadius`, `backgroundColor`, `borderColor`,
   * `color`, `tintColor`. Transform keys are not carried — the FLIP owns
   * them — and a key only participates when the element already has a value
   * for it, from a record or from its static `style`.
   *
   * Two simultaneously-mounted primitives sharing the same `layoutId` are
   * undefined behavior; pick a primitive per id at a time.
   */
  layoutId?: string
  /**
   * Fired once per logical animation completion. See `AnimationCallbackInfo`
   * for the payload shape — transform parents fire once, not per axis.
   */
  onAnimationEnd?: (info: AnimationCallbackInfo<AnimateStyle<C>>) => void
}

/**
 * Props of a Motion primitive for a given underlying component `C` and a
 * concrete variants map `V`: the component's own props (minus `style`, which
 * we replace with an animated style) intersected with the Motion props.
 *
 * `style` is taken from `AnimatedProps<…>`, not from `C` directly, because a
 * Motion primitive renders `Animated.createAnimatedComponent(C)` — so the
 * styles it accepts are the ones that animated component accepts. Reanimated
 * 4.5 brands what `useAnimatedStyle` returns, and `ComponentProps<C>['style']`
 * rejects a branded value, which would have made the sanctioned escape hatch
 * (Principle 2: own your `useAnimatedStyle` over Inertia-driven shared values,
 * then pass it to a `Motion.*` primitive) require a cast at every call site.
 */
export type MotionComponentProps<
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  C extends ComponentType<any>,
  V extends VariantsMap<ComponentProps<C>> = VariantsMap<ComponentProps<C>>,
> = Omit<ComponentProps<C>, 'style'> &
  MotionProps<ComponentProps<C>, V> & {
    style?: AnimatedProps<ComponentProps<C>> extends {
      style?: infer S
    }
      ? S
      : ComponentProps<C>['style']
    ref?: Ref<unknown>
  }

/**
 * The component type produced by `createMotionComponent`.
 *
 * It is a **generic call signature**, not a plain `ComponentType`: the variant
 * map `V` is inferred from the `variants` prop at each JSX use. That inference
 * is what narrows `animate`'s string form to the variant keys, so
 * `<Motion.View variants={{ open, closed }} animate="opne" />` is a compile
 * error and `open` / `closed` autocomplete. With no `variants` prop, `V` falls
 * back to the open `VariantsMap`, so `animate` still accepts any string and the
 * variant-less call site is unchanged.
 */
export interface MotionComponent<
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  C extends ComponentType<any>,
> {
  <V extends VariantsMap<ComponentProps<C>> = VariantsMap<ComponentProps<C>>>(
    props: MotionComponentProps<C, V>,
  ): ReactElement | null
  displayName?: string
}
