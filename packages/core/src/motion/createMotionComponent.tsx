import {
  type ComponentType,
  forwardRef,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import Animated, {
  cancelAnimation,
  interpolateColor,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated'
import { Platform, StyleSheet, type LayoutChangeEvent } from 'react-native'
import {
  lookupNamedTransition,
  resolveNamedTransitionProp,
  useNamedTransitions,
  useShouldReduceMotion,
} from '../config'
import { installFocusVisibility, isFocusVisible } from '../gestures'
import {
  ENTRANCE_DATA_SET_KEY,
  markInertiaReady,
} from '../staticExport/internal'
import {
  layersToPayload,
  normalizeBoxShadow,
  payloadToLayers,
  prepareBoxShadowAnimation,
  type BoxShadowPayload,
  type SplitBoxShadow,
} from '../internal/boxShadow'
import {
  normalizeAnimatableColor,
  normalizeAnimatableColorTarget,
  TRANSPARENT,
} from '../internal/color'
import {
  variantRunChannelOf,
  type VariantRunChannel,
} from '../internal/variantRun'
import { warnOnce } from '../internal/warnOnce'
import {
  resolveLayoutTransition,
  type LayoutProp,
  type SharedStyleSnapshot,
  useSharedLayout,
} from '../layout'
import { useMotionPresence } from '../presence'
import { useStaggerDelay } from '../stagger'
import {
  applyDelay,
  isTopLevelTransition,
  repeatIterationsOf,
  resolveAnimatableValue,
  resolveTransition,
  stableSig,
  transitionForKey,
  type CallbackFactory,
} from '../transitions'
import { ensureReanimatedInstalled } from './installCheck'
import {
  type AnimatableValue,
  type AnimateStyle,
  type AnimationCallbackInfo,
  type GestureSubStates,
  type MotionComponent,
  type BoxShadowInput,
  type MotionProps,
  type Transition,
  type TransitionConfig,
  type VariantController,
  type VariantsMap,
} from '../types'

/**
 * The transform keys that `animate` takes. Expanding this set is a
 * mechanical change — add the key here, decide whether it lives inside
 * `transform`, and wire it through `buildAnimatedStyle` below.
 */
const TRANSFORM_KEYS = [
  'translateX',
  'translateY',
  'scale',
  'scaleX',
  'scaleY',
  'rotate',
  'rotateX',
  'rotateY',
] as const

// Rotation keys land in the transform array as `{ rotate: '45deg' }` / `{
// rotateX: '45deg' }` etc. — Reanimated needs the unit-suffixed string form.
// We hold the underlying shared value as a plain number (degrees) and wrap
// in the worklet so the resolver pipeline stays uniform with the other
// numeric transform keys.
const ROTATION_KEYS = new Set<string>(['rotate', 'rotateX', 'rotateY'])

const NUMERIC_TOP_LEVEL_KEYS = [
  'opacity',
  'width',
  'height',
  'borderRadius',
  'shadowOpacity',
  'shadowRadius',
  'elevation',
  // ─── Added in 0.0.5 ──────────────────────────────────────────────────────
  //
  // Every key below rides the generic numeric path: one shared value, resolved
  // on the JS thread, emitted by the worklet through the same `out[key] = v`
  // branch as `opacity`. None needs a new interpolation mode, so the cost is
  // the shared value plus a `DEFAULT_RESTING` entry.
  //
  // The load-bearing constraint is the resting default, not the plumbing. A
  // key declared only in `gesture` / `exit` / a non-active variant rests at
  // `DEFAULT_RESTING` unless the static `style` names it, and the animated
  // style merges *after* `style` — so a non-identity default silently stomps
  // the layout. That is the `0.0.3` P0 class, and it is why the sizing and
  // spacing keys below default to `0` only in the sense RN itself does (an
  // unset `padding` *is* 0); `minWidth`/`maxWidth`/`aspectRatio` are
  // deliberately excluded — their "unset" is not a number, so no default can
  // stand in for it without changing layout on activation.
  //
  // Per-corner radii. Animating one corner is common (a card expanding into a
  // sheet keeps its top corners and squares off the bottom); `borderRadius`
  // alone can't express it.
  'borderTopLeftRadius',
  'borderTopRightRadius',
  'borderBottomLeftRadius',
  'borderBottomRightRadius',
  // Border widths. `borderWidth` is the common case; the per-edge keys matter
  // for underline-style focus affordances (`borderBottomWidth` on a field).
  'borderWidth',
  'borderTopWidth',
  'borderRightWidth',
  'borderBottomWidth',
  'borderLeftWidth',
  // Absolute-position insets. Bread-and-butter for drawers, tooltips, and
  // anything pinned to an edge that slides in.
  'top',
  'right',
  'bottom',
  'left',
  // Spacing. Padding animates the box from the inside (a button growing its
  // hit area on press); margin shifts it within its parent's flow.
  'padding',
  'paddingTop',
  'paddingRight',
  'paddingBottom',
  'paddingLeft',
  'paddingHorizontal',
  'paddingVertical',
  'margin',
  'marginTop',
  'marginRight',
  'marginBottom',
  'marginLeft',
  'marginHorizontal',
  'marginVertical',
  // Flex sizing. `flex` / `flexGrow` interpolate the split between siblings —
  // the idiomatic RN way to animate a pane resize without measuring.
  'flex',
  'flexGrow',
  'flexShrink',
  // Text metrics. `TextStyle`-only at the type level (`AnimateStyle<C>` gates
  // them per primitive), but the runtime table is shared across primitives —
  // an unused slot is one ref, same as `tintColor` has always been.
  'fontSize',
  'letterSpacing',
  'lineHeight',
  // Stacking. Integer-valued in practice, and interpolating it mid-flight is
  // rarely what you want, but a `no-animation` transition on `zIndex` is the
  // clean way to reorder at a step boundary in a sequence.
  'zIndex',
  // Gap. Row/column gaps animate a list's density without touching children.
  'gap',
  'rowGap',
  'columnGap',
] as const

// Color-valued keys. Reanimated's value setter detects color strings and
// interpolates between their packed RGBA representations natively in
// `withSpring` / `withTiming` — so the resolver path is identical to numeric
// keys; only the shared-value seed and the resting default differ.
//
// `tintColor` is Image-only, but allocated unconditionally here: the
// per-primitive type system (`AnimateStyle<C>`) is what gates which keys
// `animate` accepts at compile time. An unused shared value is a single ref;
// allocating it everywhere keeps hook order stable and the factory generic.
const COLOR_KEYS = [
  'backgroundColor',
  'borderColor',
  'color',
  'tintColor',
  'shadowColor',
] as const

// Synthetic axes for the `shadowOffset: { width, height }` nested-object style
// prop. RN doesn't surface these as top-level keys; the worklet recomposes
// `shadowOffset` from the two synthetic SVs before emitting the style. The
// consumer's animate value (`shadowOffset: { width, height }`) decomposes into
// these at the activation / value-driving boundary; consumers don't write
// these keys directly.
const SHADOW_OFFSET_KEYS = ['shadowOffsetWidth', 'shadowOffsetHeight'] as const

// Keys whose shared value holds a structure rather than a scalar. `boxShadow`
// is the only one: its slot carries the layers keyed by index, which
// Reanimated's animation drivers recurse into, animating each leaf number and
// color independently (`objectOnStart` in Reanimated's `animation/util.ts`).
//
// Index-keyed and not an array, which is load-bearing — Reanimated recurses
// into objects but not into arrays. See `BoxShadowPayload` for the mechanism
// and for what it looked like when this was an array (`0.0.4`/`0.0.5`: dead
// under the default spring, silently correct-looking under timing).
//
// Passing the CSS string through instead would NOT work either — a box-shadow
// string isn't a color, so it lands in Reanimated's prefix-number-suffix
// branch, which is built for values like '100%' and would pull a single number
// out of a four-value shadow. All string parsing therefore happens on the JS
// thread, once per change, in `internal/boxShadow.ts`.
const STRUCTURED_KEYS = ['boxShadow'] as const

// Keys a shared-element transition (`layoutId`) carries from the source
// element to the target, crossfading them alongside the rect FLIP. Everything
// here is either a scalar or a color, so the worklet's existing lerp /
// `interpolateColor` branches handle it with no new machinery.
//
// Transform keys are deliberately absent: they are the FLIP's job, and
// carrying them too would apply the same displacement twice.
//
// So is `shadowColor`, despite being a color key. Carrying one of the four
// native shadow props crossfades a shadow's *color* over geometry that snapped
// — a worse result than letting the whole shadow snap together. (It would also
// pull `shadowColor` into the active set on any `layoutId` element whose style
// declares it, tripping the `boxShadow`-with-native-`shadow*` warning for a
// consumer who never asked for either.)
const SHARED_STYLE_KEYS = [
  'opacity',
  'borderRadius',
  'backgroundColor',
  'borderColor',
  'color',
  'tintColor',
] as const

/**
 * Per-effect transform-group coordinator. Counts how many transform-axis
 * terminal callbacks are still pending; when the last one fires, the
 * factory emits a single coalesced `onAnimationEnd({ key: 'transform' })`
 * instead of N per-axis callbacks. Mutated by the dispatch closure.
 */
type TransformGroup = { remaining: number }

const ALL_KEYS = [
  ...TRANSFORM_KEYS,
  ...NUMERIC_TOP_LEVEL_KEYS,
  ...COLOR_KEYS,
  ...SHADOW_OFFSET_KEYS,
  ...STRUCTURED_KEYS,
] as const
type AnimatableKey = (typeof ALL_KEYS)[number]
type TransformKey = (typeof TRANSFORM_KEYS)[number]
type ShadowOffsetKey = (typeof SHADOW_OFFSET_KEYS)[number]

const TRANSFORM_KEY_SET = new Set<AnimatableKey>(TRANSFORM_KEYS)
const COLOR_KEY_SET = new Set<AnimatableKey>(COLOR_KEYS)
const SHADOW_OFFSET_KEY_SET = new Set<AnimatableKey>(SHADOW_OFFSET_KEYS)
const STRUCTURED_KEY_SET = new Set<AnimatableKey>(STRUCTURED_KEYS)
const SHARED_STYLE_KEY_SET = new Set<AnimatableKey>(SHARED_STYLE_KEYS)

/**
 * What a per-key shared value can hold. Scalars for every key except
 * `boxShadow`, whose slot carries the index-keyed layer payload (see
 * `STRUCTURED_KEYS`).
 */
type AnimatableSlotValue = number | string | BoxShadowPayload

/**
 * The keys one instance animates plus the three flags the worklet branches
 * on. Grown monotonically on the JS thread and mirrored to the UI thread
 * through a shared value — see `activeSetSV` in the factory.
 */
type ActiveKeySet = {
  keys: readonly AnimatableKey[]
  hasTransform: boolean
  hasShadowOffset: boolean
  hasBoxShadow: boolean
}

/**
 * Resting `boxShadow` — no shadow at all. Frozen and hoisted so every
 * primitive shares one reference and an untouched slot never allocates.
 */
const NO_BOX_SHADOW: BoxShadowPayload = Object.freeze({})

const GESTURE_LAYER_NAMES = [
  'hovered',
  'focused',
  'focusVisible',
  'pressed',
] as const
type GestureLayerName = (typeof GESTURE_LAYER_NAMES)[number]
const GESTURE_LAYER_NAME_SET = new Set<string>(GESTURE_LAYER_NAMES)

// Stable style object applied while a Motion primitive is mid-exit so taps
// fall through. Hoisted so every render shares the same reference and
// Reanimated's style merging treats it as a no-op when present.
const EXITING_POINTER_EVENTS_STYLE = { pointerEvents: 'none' } as const

const DEFAULT_RESTING: Record<AnimatableKey, AnimatableSlotValue> = {
  translateX: 0,
  translateY: 0,
  scale: 1,
  scaleX: 1,
  scaleY: 1,
  rotate: 0,
  rotateX: 0,
  rotateY: 0,
  opacity: 1,
  width: 0,
  height: 0,
  borderRadius: 0,
  shadowOpacity: 0,
  shadowRadius: 0,
  elevation: 0,
  // 0.0.5 keys. Every one of these is 0 because that is RN's own unset value
  // for it — an element with no `paddingTop` has 0 padding, no `borderWidth`
  // has none, no `top` is unpinned at 0 within its positioning context. So a
  // key that reaches its resting default lands where the element already was.
  //
  // The exception worth naming: `flex` / `flexGrow` / `flexShrink` do NOT have
  // 0 as a universal identity (`flexShrink` defaults to 1 on the web, and RN's
  // own default differs by axis). They are still 0 here, because the style-scan
  // in the resting pass reads the real value off the static `style` whenever it
  // is declared — and a consumer animating flex without declaring it is asking
  // for the from-0 growth, which is the readable interpretation.
  borderTopLeftRadius: 0,
  borderTopRightRadius: 0,
  borderBottomLeftRadius: 0,
  borderBottomRightRadius: 0,
  borderWidth: 0,
  borderTopWidth: 0,
  borderRightWidth: 0,
  borderBottomWidth: 0,
  borderLeftWidth: 0,
  top: 0,
  right: 0,
  bottom: 0,
  left: 0,
  padding: 0,
  paddingTop: 0,
  paddingRight: 0,
  paddingBottom: 0,
  paddingLeft: 0,
  paddingHorizontal: 0,
  paddingVertical: 0,
  margin: 0,
  marginTop: 0,
  marginRight: 0,
  marginBottom: 0,
  marginLeft: 0,
  marginHorizontal: 0,
  marginVertical: 0,
  flex: 0,
  flexGrow: 0,
  flexShrink: 0,
  fontSize: 0,
  letterSpacing: 0,
  lineHeight: 0,
  zIndex: 0,
  gap: 0,
  rowGap: 0,
  columnGap: 0,
  // Fully transparent black is the only safe universal default for colors: it
  // works as an initial seed for any color animation (no jarring opaque flash
  // on mount when `initial` is omitted) and interpolates cleanly into any
  // opaque target.
  //
  // Spelled `rgba(0, 0, 0, 0)` and NOT `'transparent'`, which is not optional.
  // Reanimated's color-name table maps `transparent` to `undefined`, so it is
  // the one named color `isColor()` rejects — a slot resting at the keyword
  // takes the prefix-number-suffix branch on its next animation and produces
  // `NaN` instead of a color. See `TRANSPARENT` in `internal/boxShadow.ts`.
  backgroundColor: TRANSPARENT,
  borderColor: TRANSPARENT,
  color: TRANSPARENT,
  tintColor: TRANSPARENT,
  shadowColor: TRANSPARENT,
  shadowOffsetWidth: 0,
  shadowOffsetHeight: 0,
  boxShadow: NO_BOX_SHADOW,
}

// Both lookups run after the factory has resolved registered transition
// names into concrete configs (`resolveNamedTransitionProp`), so the
// `TransitionInput` values on the map forms are narrowed to `TransitionConfig`
// here — a string can no longer reach these call sites at runtime.
function transitionFor<S>(
  prop: keyof S,
  transition: Transition<S> | undefined,
): TransitionConfig | undefined {
  if (!transition) return undefined
  if (typeof transition === 'string') return undefined
  if (isTopLevelTransition(transition)) return transition
  // Gesture-layer keys (`pressed`, `hovered`, …) live on the same map as
  // per-property keys; skip them when looking up a property transition so a
  // user who wires `transition.pressed` doesn't accidentally apply that to a
  // style key named `pressed` (none currently exist, but keep the lookup
  // honest).
  if (GESTURE_LAYER_NAME_SET.has(prop as string)) return undefined
  return transitionForKey(transition, prop as string) as
    TransitionConfig | undefined
}

function gestureLayerTransitionFor<S>(
  layer: GestureLayerName,
  transition: Transition<S> | undefined,
): TransitionConfig | undefined {
  if (!transition) return undefined
  if (typeof transition === 'string') return undefined
  return transitionForKey(transition, layer) as TransitionConfig | undefined
}

/**
 * Factory that wraps a React Native primitive as a `Motion.*` component.
 *
 * The generic `C` flows through `MotionProps`, so `animate` / `initial` /
 * `exit` / `transition` all infer from `C`'s `style` prop. There is no
 * shared `ViewStyle & TextStyle & ImageStyle` fallback.
 */
// `ComponentType<any>` is React's canonical "accept any component" idiom.
// `unknown` doesn't work — props need to widen to whatever `C` actually accepts
// at the call site. The two `any` uses below are deliberate.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function createMotionComponent<C extends ComponentType<any>>(
  Component: C,
): MotionComponent<C> {
  ensureReanimatedInstalled()

  const AnimatedComponent = Animated.createAnimatedComponent(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    Component as ComponentType<any>,
  )

  type Props = React.ComponentProps<C> & MotionProps<React.ComponentProps<C>>

  // Plain-host fast path. When an instance carries none of the animation-
  // driving props, it needs no shared values, no `useAnimatedStyle` worklet,
  // no gesture state, and no layout wiring — it is just the underlying
  // `Animated.createAnimatedComponent(Component)` with `style`/`ref`/`onLayout`
  // forwarded through. Rendering that directly (instead of the full animated
  // body) keeps a prop-less `Motion.View` a zero-cost pass-through: same host,
  // no per-render animation allocations (Principle 3 — one host concept, no
  // separate "plain" alias). Because `PlainHost` and `MotionAnimated` are
  // distinct component types, React keeps each one's hook list consistent; an
  // instance that gains (or loses) an animation prop after mount crosses the
  // boundary and remounts, which is the correct behavior for that rare edge.
  const PlainHost = forwardRef<unknown, Props>(function PlainHost(props, ref) {
    const { style, ...rest } = props as Props & { style?: unknown }

    // Same dev guard as the animated body: a `style` function is the Pressable
    // render-prop API, which Inertia doesn't support (see the animated path).
    if (__DEV__ && typeof style === 'function') {
      throw new Error(
        '[inertia] `style` must be a style object or array of style objects, ' +
          'not a function. The function-form `style={(state) => ...}` Pressable ' +
          'API is not supported — use `gesture.pressed` (or `gesture.focused`, ' +
          'etc.) to drive state-dependent styling instead.',
      )
    }

    // Presence coordination. A prop-less child inside <Presence> has no exit
    // animation, so it must signal `safeToRemove` immediately once it starts
    // exiting — otherwise it lingers in the snapshot forever. This is two
    // context reads plus two effects: no shared values and no worklet. `null`
    // when there is no <Presence> ancestor.
    const presence = useMotionPresence()
    const isExiting = presence !== null && presence.isPresent === false
    const safeToRemoveRef = useRef<(() => void) | undefined>(undefined)
    safeToRemoveRef.current = presence?.safeToRemove
    useEffect(() => {
      if (isExiting) safeToRemoveRef.current?.()
    }, [isExiting])

    return (
      <AnimatedComponent
        ref={ref as never}
        {...(rest as object)}
        style={style}
      />
    )
  })
  PlainHost.displayName = `MotionPlain(${Component.displayName ?? Component.name ?? 'Component'})`

  const MotionAnimated = forwardRef<unknown, Props>(
    function MotionAnimated(props, ref) {
      const {
        initial: initialProp,
        animate,
        exit,
        transition: transitionProp,
        variants,
        controller,
        gesture,
        layout: layoutProp,
        layoutId,
        onAnimationEnd,
        style,
        onLayout: userOnLayout,
        dataSet: userDataSet,
        ...rest
      } = props as Props & {
        style?: unknown
        layout?: LayoutProp | string
        layoutId?: string
        onLayout?: (event: LayoutChangeEvent) => void
        dataSet?: Record<string, string | number | boolean>
      }

      // <Presence> contract: when an ancestor flips `isPresent` to false the
      // child stays rendered until `safeToRemove` is called, giving the exit
      // animation time to play. `null` when there is no <Presence> ancestor.
      const presence = useMotionPresence()
      const isExiting = presence !== null && presence.isPresent === false
      // `<Presence initial={false}>` skips `initial` on its first render, so
      // the element starts at its `animate` target. Read once, at this mount:
      // a `Motion.*` that mounts later plays its own `initial`.
      const [presenceSkipsInitial] = useState(() => presence?.initial === false)
      const initial = presenceSkipsInitial ? false : initialProp

      // ─── Static-export guard (web only) ──────────────────────────────────
      //
      // A pre-render writes this element's `initial` values into its own
      // `style` attribute, so an entrance from `opacity: 0` ships as a blank
      // element to any visitor whose bundle never runs. Mark it, so the
      // stylesheet from `@rootnative/inertia/static-export` can reveal it.
      //
      // The condition is "`initial` is set", not "`initial` hides it". That is
      // both cheaper and more honest: any `initial` is by definition a value
      // the element is not meant to rest at, and the guard's reset is inert
      // for one that was never hidden.
      const marked =
        Platform.OS === 'web' && initial !== undefined && initial !== false
      const dataSet = useMemo(
        () =>
          marked
            ? { ...userDataSet, [ENTRANCE_DATA_SET_KEY]: 'true' }
            : userDataSet,
        [marked, userDataSet],
      )

      // Mount is the moment the client takes over from the server-rendered
      // HTML, which is exactly when the guard must stand down. Once per
      // document, off web it does nothing.
      useEffect(() => {
        markInertiaReady()
      }, [])

      // Resolve registered transition names (from the nearest <MotionConfig
      // transitions>) into concrete configs before anything downstream touches
      // the props. Resolution is JS-thread and identity-preserving when no
      // names are present; when names resolve, the registry entries are stable
      // objects, so every signature-keyed memo below stays warm.
      const namedTransitions = useNamedTransitions()
      const transition = resolveNamedTransitionProp(
        transitionProp as Transition<Record<string, unknown>> | undefined,
        namedTransitions,
      )
      const layout: LayoutProp =
        typeof layoutProp === 'string'
          ? lookupNamedTransition(layoutProp, namedTransitions)
          : layoutProp

      // Function-form `style={(state) => ...}` is the Pressable render-prop API.
      // Inertia drives press/focus state through `gesture.*` and merges its own
      // animated style; a function passed here lands inside a style array where
      // the underlying component never invokes it, so the resulting styles are
      // silently dropped. Throw loudly in dev rather than ship the footgun.
      if (__DEV__ && typeof style === 'function') {
        throw new Error(
          '[inertia] `style` must be a style object or array of style objects, ' +
            'not a function. The function-form `style={(state) => ...}` Pressable ' +
            'API is not supported — use `gesture.pressed` (or `gesture.focused`, ' +
            'etc.) to drive state-dependent styling instead.',
        )
      }

      // Resolved reduced-motion preference for this subtree. When true, every
      // per-key transition is replaced with `no-animation` below, so values
      // snap to target without interpolation. In 'user' mode it follows the OS
      // setting live: a change re-runs the value-driving effect through
      // `baseSig`, so a running loop snaps and stops, and starts again from
      // `initial` when reduced motion turns off.
      const shouldReduceMotion = useShouldReduceMotion()

      // Per-child delay assigned by the nearest <Stagger> ancestor; 0 outside
      // one. Applied in the value-driving effect, not here: the effect's
      // closure reads the value current at the render that starts an
      // animation, and a delay change alone must not re-trigger anything —
      // so it is deliberately absent from the effect's deps.
      const staggerDelay = useStaggerDelay()

      // Pin the latest `onAnimationEnd` in a ref so the worklet callback always
      // dispatches against the current closure without re-resolving the
      // animation graph. Worklets can read refs via `runOnJS`.
      const onAnimationEndRef = useRef(onAnimationEnd)
      onAnimationEndRef.current = onAnimationEnd

      // Resolve `animate` against `variants` / `controller`. The controller's
      // `current` wins when both are set (typed contract: don't mix
      // `controller` and `animate` — controller drives the animation in that
      // mode). When `animate` is a string and `variants` exist, look it up.
      const variantKey = useControllerKey(controller)
      const variantRun = useVariantRunReport(controller)
      const resolvedAnimate = resolveAnimateInput(
        animate as AnimateStyle<unknown> | string | undefined,
        variants as VariantsMap<unknown> | undefined,
        variantKey,
      )

      const animateRecord = (resolvedAnimate ?? {}) as InternalAnimateRecord
      const initialRecord =
        initial && initial !== false
          ? (resolveVariantInput(
              'initial',
              initial as AnimateStyle<unknown> | string,
              variants as VariantsMap<unknown> | undefined,
            ) as InternalInitialRecord | undefined)
          : undefined
      const exitRecord = exit
        ? (resolveVariantInput(
            'exit',
            exit as AnimateStyle<unknown> | string,
            variants as VariantsMap<unknown> | undefined,
          ) as InternalAnimateRecord | undefined)
        : undefined

      // A variant target, or `exit`, can carry its own `transition`. While
      // that target is active, it replaces the per-key part of the
      // `transition` prop, whole. The gesture layers and the `layoutId` FLIP
      // keep the prop.
      const targetTransition =
        isExiting && exitRecord?.transition !== undefined
          ? exitRecord.transition
          : animateRecord.transition
      const keyTransition =
        targetTransition === undefined
          ? transition
          : resolveNamedTransitionProp(targetTransition, namedTransitions)

      // Gesture sub-state activation tracked as JS state. Activation flips drive
      // the per-layer progress shared values (0↔1); they intentionally do NOT
      // re-run the value-driving effect — gesture sub-state targets live on the
      // worklet's composition chain, not on the base `animate` SV.
      const [pressed, setPressed] = useState(false)
      const [focused, setFocused] = useState(false)
      const [focusVisible, setFocusVisible] = useState(false)
      const [hovered, setHovered] = useState(false)

      // The set of keys this instance animates is a *monotonically growing*
      // union, recomputed every render and expanded when a render introduces a
      // key not seen before. It never shrinks. Two requirements meet here:
      //
      //   1. Variants and gesture sub-states contribute the union across *all*
      //      their branches up front — a key touched by any variant must be
      //      active so the worklet picks it up when the controller transitions
      //      to a branch the base `animate` never mentions.
      //   2. A literal `animate` object is reactive: a parent that changes
      //      `animate={{ opacity: 1 }}` to `animate={{ opacity: 1, scale: 2 }}`
      //      after mount must get `scale` animating. Freezing the set at first
      //      render silently dropped the new key (its SV updated, but the
      //      worklet — which iterates this set — never read it).
      //
      // Growing-only keeps the worklet stable: the set object only changes on
      // the renders that actually add a key. The worklet reads it through a
      // shared value (`activeSetSV`, below), so an expansion crosses to the UI
      // thread once per growth and nothing churns frame-to-frame.
      const hasLayoutId = layoutId !== undefined

      // The static `style`, flattened at most once per render and only when
      // something asks for it. Two readers: the shared-element key scan just
      // below, and the resting-value pass further down. A plain `animate`-only
      // instance triggers neither and never pays for the flatten.
      let flatStyle: Record<string, unknown> | undefined
      let flatStyleRead = false
      const getFlatStyle = () => {
        if (!flatStyleRead) {
          flatStyleRead = true
          flatStyle = StyleSheet.flatten(style as never) as
            Record<string, unknown> | undefined
        }
        return flatStyle
      }

      const touched = new Set<AnimatableKey>()
      collectTouchedKeys(touched, animateRecord)
      if (initialRecord) collectTouchedKeys(touched, initialRecord)
      if (variants) {
        for (const variant of Object.values(variants) as object[]) {
          if (!variant) continue
          collectTouchedKeys(touched, variant as Record<string, unknown>)
        }
      }
      if (gesture) {
        for (const subState of [
          gesture.pressed,
          gesture.focused,
          gesture.focusVisible,
          gesture.hovered,
        ] as Array<object | undefined>) {
          if (!subState) continue
          collectTouchedKeys(touched, subState as Record<string, unknown>)
        }
      }
      if (exitRecord) collectTouchedKeys(touched, exitRecord)

      // Shared-element style carry: a `layoutId` element crossfades the carried
      // keys from its counterpart, so those keys have to be in the active set
      // for the worklet to emit them at all.
      //
      // Only keys this element already has a value for join — from a record
      // above, or from the static style. Never invented: activating a key with
      // no source value rests it at `DEFAULT_RESTING`, and for `color` on a
      // `Motion.Text` that inherits its colour from a parent, that default is
      // `'transparent'` — invisible text on an element the consumer only asked
      // to move. Same failure mode as the `0.0.3` P0, reached from the other
      // side.
      if (hasLayoutId) {
        const flat = getFlatStyle()
        if (flat) {
          for (const key of SHARED_STYLE_KEYS) {
            if (touched.has(key)) continue
            if (styleValueFor(flat, key) !== undefined) touched.add(key)
          }
        }
      }

      const activeSetRef = useRef<ActiveKeySet | null>(null)
      // Expand the active set only when this render touched a key we haven't
      // recorded yet. When nothing new appears we keep the existing object
      // identity so the JS-side readers below see a stable value.
      const prevActive = activeSetRef.current?.keys ?? null
      let grew = prevActive === null
      if (!grew && prevActive) {
        for (const k of touched) {
          if (!prevActive.includes(k)) {
            grew = true
            break
          }
        }
      }
      if (grew) {
        const merged = new Set<AnimatableKey>(prevActive ?? [])
        for (const k of touched) merged.add(k)
        const keys = ALL_KEYS.filter((k) => merged.has(k))
        activeSetRef.current = {
          keys,
          hasTransform: keys.some((k) => TRANSFORM_KEY_SET.has(k)),
          hasShadowOffset: keys.some((k) => SHADOW_OFFSET_KEY_SET.has(k)),
          hasBoxShadow: keys.includes('boxShadow'),
        }
        // Animating `boxShadow` alongside the native `shadow*` keys puts two
        // shadow systems on one element; whichever the underlying view resolves
        // last wins, and the result reads as a bug rather than a choice.
        // Checked here rather than per render — the active key set is what
        // decides it, and this block only runs when that set grows.
        if (
          __DEV__ &&
          activeSetRef.current.hasBoxShadow &&
          keys.some((k) => k !== 'boxShadow' && k.startsWith('shadow'))
        ) {
          warnOnce(
            'boxShadow-with-native-shadow',
            '[inertia] `boxShadow` is animated alongside the native `shadow*` ' +
              'keys on the same element, which applies two shadow systems at ' +
              'once. Pick one: `boxShadow` for the cross-platform CSS form, or ' +
              'the native `shadow*` keys.',
          )
        }
      }
      const activeKeys = activeSetRef.current!.keys

      // The worklet's copy of the active set. It must be a shared value, not
      // the ref above: react-native-worklets clones a captured plain object
      // once, when the worklet is first serialised, and in dev it freezes the
      // original so later writes to `.current` are dropped with a warning. A
      // ref read inside the worklet therefore only ever sees the mount-time
      // set, and a key added after mount drives its shared value but never
      // reaches the screen (Worklet rule 2). The Jest mock runs the worklet on
      // the JS thread, so only a device shows the difference. The write lives
      // in an effect because Reanimated's strict mode warns on a shared-value
      // write during render; it is declared before the value-driving effects
      // below, so the grown set reaches the UI thread in the same commit as
      // the first animation of the new key.
      const activeSetSV = useSharedValue<ActiveKeySet>(activeSetRef.current!)
      const activeSet = activeSetRef.current!
      useEffect(() => {
        if (activeSetSV.value !== activeSet) activeSetSV.value = activeSet
      }, [activeSetSV, activeSet])

      // Which keys a record actually drives *right now*. Everything else in
      // the active set is there only because a gesture sub-state, an `exit`
      // target, or a variant branch that isn't current mentions it. Those must
      // rest at whatever the static `style` says — the animated style merges
      // AFTER `style`, so resting them at `DEFAULT_RESTING` silently stomps it
      // (`borderColor` → 'transparent', `width` → 0, and so on for every key
      // whose default isn't an identity). Transforms and `opacity` hid this
      // bug for a long time: their defaults happen to be no-ops.
      const drivenNow = new Set<AnimatableKey>()
      collectTouchedKeys(drivenNow, animateRecord)
      if (initialRecord) collectTouchedKeys(drivenNow, initialRecord)
      if (isExiting && exitRecord) collectTouchedKeys(drivenNow, exitRecord)

      // Monotonic, like the active set. Once a record has driven a key we stop
      // syncing it to the style, so transitioning to a variant that doesn't
      // mention the key leaves it where the previous variant put it — the
      // existing semantic — instead of snapping back to the style value.
      const everDrivenRef = useRef<Set<AnimatableKey>>(new Set())
      for (const k of drivenNow) everDrivenRef.current.add(k)

      // Resting values pulled off the static `style`, for active keys nothing
      // has driven. Gated so the common `animate`-only instance never flattens
      // a style it has no use for.
      const everDriven = everDrivenRef.current
      const styleResting: Partial<Record<AnimatableKey, AnimatableSlotValue>> =
        {}
      // `boxShadow`'s resting value is two halves (animated layers + static
      // inset flags), so it can't ride the scalar map above.
      let styleRestingShadow: SplitBoxShadow | null = null
      if (activeKeys.some((k) => !everDriven.has(k))) {
        const flat = getFlatStyle()
        if (flat) {
          for (const key of activeKeys) {
            if (everDriven.has(key)) continue
            if (key === 'boxShadow') {
              const raw = flat.boxShadow as BoxShadowInput | undefined
              if (raw !== undefined) {
                styleRestingShadow = normalizeBoxShadow(raw)
                styleResting.boxShadow = layersToPayload(
                  styleRestingShadow.layers,
                )
              }
              continue
            }
            const v = styleValueFor(flat, key)
            // A static `style` may legitimately say `'transparent'`; the slot
            // it seeds must not, or the next animation off that value dies.
            if (v !== undefined) {
              styleResting[key] = COLOR_KEY_SET.has(key)
                ? normalizeAnimatableColor(v)
                : v
            }
          }
        }
      }

      // Seed the `boxShadow` slot once, at mount, on the same precedence chain
      // every other key uses (`initial` → `animate` → static style → default).
      // Held in a ref rather than recomputed per render because resolving it
      // may parse a CSS string, and the value is only ever read on the mount
      // pass.
      const boxShadowSeedRef = useRef<SplitBoxShadow | null>(null)
      if (boxShadowSeedRef.current === null) {
        const source =
          initial === false
            ? animateRecord.boxShadow
            : (initialRecord?.boxShadow ?? animateRecord.boxShadow)
        boxShadowSeedRef.current =
          source !== undefined
            ? normalizeBoxShadow(source)
            : (styleRestingShadow ?? { layers: [], insets: null })
      }

      const sharedValues = useAnimatableSharedValues((key) => {
        if (key === 'boxShadow') {
          return layersToPayload(boxShadowSeedRef.current!.layers)
        }
        // Shadow offset synthetics seed from the corresponding axis on the
        // `shadowOffset: { width, height }` source — the consumer doesn't write
        // `shadowOffsetWidth` / `shadowOffsetHeight` directly. Fall back to the
        // static style, then the generic resting default, when neither initial
        // nor animate touched it.
        if (SHADOW_OFFSET_KEY_SET.has(key)) {
          const axis = shadowOffsetAxisFor(key as ShadowOffsetKey)
          if (initial === false) {
            return (
              shadowOffsetAxisValue(animateRecord.shadowOffset, axis) ??
              styleResting[key] ??
              DEFAULT_RESTING[key]
            )
          }
          return (
            shadowOffsetAxisValue(
              initialRecord?.shadowOffset as
                { width?: number; height?: number } | undefined,
              axis,
            ) ??
            shadowOffsetAxisValue(animateRecord.shadowOffset, axis) ??
            styleResting[key] ??
            DEFAULT_RESTING[key]
          )
        }
        // Colors are normalized on the way in: `initial` and `animate` are
        // consumer strings and may say `'transparent'`, which Reanimated
        // cannot animate *away from* (see `internal/color.ts`). The two
        // fallbacks below are already normalized.
        if (initial === false) {
          const a = animateRecord[key]
          const seed = restValue(a) ?? styleResting[key] ?? DEFAULT_RESTING[key]
          return COLOR_KEY_SET.has(key) ? normalizeAnimatableColor(seed) : seed
        }
        const seed =
          initialRecord?.[key] ??
          restValue(animateRecord[key]) ??
          styleResting[key] ??
          DEFAULT_RESTING[key]
        return COLOR_KEY_SET.has(key) ? normalizeAnimatableColor(seed) : seed
      })

      // Keep never-driven keys tracking the *live* static style. The seed above
      // only runs at mount, but the animated style emits these keys on every
      // frame — so without this a `style` that changes afterwards (a theme
      // swap, a conditional colour) would stay invisible for any key some
      // gesture / exit / variant branch happens to mention. Direct assignment,
      // not an animation: this is a static value, not a target.
      // Static `inset` flags for the layers currently in the `boxShadow` slot,
      // parallel to `sharedValues.boxShadow`. Kept out of the animated payload
      // because Reanimated would drive the boolean down its numeric path and
      // hand native a number mid-flight; see `AnimatedBoxShadowLayer`. `null`
      // whenever no layer is inset, which lets the worklet emit the animated
      // array with no per-frame reassembly at all.
      const boxShadowInsets = useSharedValue<boolean[] | null>(
        boxShadowSeedRef.current.insets,
      )

      const styleRestingSig = stableSig(styleResting)
      useEffect(() => {
        for (const key of activeKeys) {
          if (everDrivenRef.current.has(key)) continue
          sharedValues[key].value = (styleResting[key] ??
            DEFAULT_RESTING[key]) as never
          if (key === 'boxShadow') {
            boxShadowInsets.value = styleRestingShadow?.insets ?? null
          }
        }
        // `styleResting` is rebuilt each render; its signature is the real dep.
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [styleRestingSig])

      // One progress SV per gesture layer, allocated unconditionally for hook
      // stability. Each layer's progress animates 0↔1 with its own transition
      // when its activation flips; the worklet reads them when compositing.
      // Initial value is 0 — even if a sub-state is somehow active on mount,
      // the activation effect below will animate it to 1 on the next tick.
      const pressedProgress = useSharedValue(0)
      const focusedProgress = useSharedValue(0)
      const focusVisibleProgress = useSharedValue(0)
      const hoveredProgress = useSharedValue(0)

      // Cancel any in-flight gesture-layer springs on unmount, matching the
      // per-key guard in `useAnimatableSharedValues`. Each SV is identity-stable.
      useEffect(
        () => () => {
          cancelAnimation(pressedProgress)
          cancelAnimation(focusedProgress)
          cancelAnimation(focusVisibleProgress)
          cancelAnimation(hoveredProgress)
        },
        // The progress SVs are identity-stable per hook instance.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [],
      )

      // Mirror gesture targets into a UI-runtime-resident shared value so the
      // animated-style worklet can read the latest layer values without having
      // to capture `gesture` directly (which would re-register the worklet on
      // every render where the consumer passes a fresh literal). The signature
      // dependency means we only push to the SV when targets actually change —
      // the SV ref itself is stable across renders.
      //
      // The resolved value is a layer-keyed map of primitive endpoints (numbers
      // or color strings); sequence/`{ to }` step shapes on a sub-state collapse
      // to their final endpoint via `targetEndValue` because a gesture layer
      // describes a steady target, not a keyframe sequence.
      const gestureSV = useSharedValue<ResolvedGestureLayers | null>(
        resolveGestureLayers(gesture),
      )
      const gestureTargetsSig = stableSig(gesture)
      useEffect(() => {
        gestureSV.value = resolveGestureLayers(gesture)
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [gestureTargetsSig])

      // The base record drives the per-key shared values. Gesture sub-state
      // targets are intentionally NOT merged here — they layer on top in the
      // worklet. Exit values still take precedence over `animate` while exiting
      // because the base SV is what <Presence> waits on to settle.
      const baseRecord =
        isExiting && exitRecord
          ? { ...animateRecord, ...exitRecord }
          : animateRecord
      const baseSig =
        stableSig(baseRecord) +
        (isExiting ? '|exit' : '') +
        (shouldReduceMotion ? '|rm' : '')
      const transitionSig = stableSig(keyTransition)
      // The callback factory skips callback installation when there is no
      // `onAnimationEnd` and nothing to settle, so a handler that appears
      // after mount needs the effect to run again. Keyed on presence, not
      // identity: a changing handler is read through `onAnimationEndRef`.
      const hasAnimationEnd = onAnimationEnd !== undefined

      // Stable ref to the live `safeToRemove` so the effect's settle-counter
      // closure can reach the latest <Presence> binding without retriggering.
      const safeToRemoveRef = useRef<(() => void) | undefined>(undefined)
      safeToRemoveRef.current = presence?.safeToRemove

      const reducedLastRunRef = useRef(false)

      useEffect(() => {
        variantRun.inFlight = 0
        // Exit fast-path: nothing to animate (or no exit prop), tell <Presence>
        // immediately so the unmount isn't gated on a phantom animation.
        if (
          isExiting &&
          (!exitRecord || Object.keys(exitRecord).length === 0)
        ) {
          safeToRemoveRef.current?.()
          return
        }

        // A loop that reduced motion snapped sits at its target, and a run
        // from the target to the target doesn't move. So when reduced motion
        // turns off, each endless key starts again from its `initial`.
        const restartLoops =
          reducedLastRunRef.current && !shouldReduceMotion && !isExiting
        reducedLastRunRef.current = shouldReduceMotion
        const initialValueOf = (key: AnimatableKey): unknown => {
          const value = SHADOW_OFFSET_KEY_SET.has(key)
            ? shadowOffsetAxisValue(
                initialRecord?.shadowOffset as
                  { width?: number; height?: number } | undefined,
                shadowOffsetAxisFor(key as ShadowOffsetKey),
              )
            : initialRecord?.[key]
          if (value === undefined) return undefined
          return COLOR_KEY_SET.has(key)
            ? normalizeAnimatableColor(value)
            : value
        }

        // Count the keys that settle: <Presence> waits for them on exit, and
        // a `useVariants` controller waits for them on `transitionTo`. Under
        // reduced motion each key snaps, so a variant run has nothing to wait
        // for.
        const trackSettle =
          isExiting || (variantRun.channel !== undefined && !shouldReduceMotion)

        // `done` doubles as the run token. When this effect re-runs, the
        // cleanup below sets it, so the callbacks of the superseded animations
        // — which Reanimated fires with `finished: false` as they are replaced
        // — cannot drain this run's counter and release <Presence> early.
        // `counting` holds the release until the loop has counted each key: a
        // `no-animation` key settles while the loop runs.
        let pending = 0
        let done = false
        let counting = true
        const finish = () => {
          done = true
          if (isExiting) safeToRemoveRef.current?.()
          flushVariantRun(variantRun)
        }
        const onSettle = () => {
          if (done) return
          pending--
          variantRun.inFlight = Math.max(pending, 0)
          if (pending <= 0 && !counting) finish()
        }

        // Per-key transition resolution, hoisted out of the loop below so the
        // transform-group count can ask about a key's config before the loop
        // reaches it. Reduced motion overrides every per-key transition (and
        // any nested sequence-step transition) with `no-animation`, which the
        // resolver turns into a direct value assignment. Sequences still
        // iterate but each step settles instantly, matching the "snap to final
        // state" expectation.
        const configFor = (key: AnimatableKey): TransitionConfig | undefined =>
          shouldReduceMotion
            ? ({ type: 'no-animation' } as const)
            : transitionFor(
                SHADOW_OFFSET_KEY_SET.has(key)
                  ? ('shadowOffset' as keyof typeof baseRecord)
                  : key,
                keyTransition,
              )

        // <Stagger> delay for this run, wrapped around each key's fully
        // resolved animation via `applyDelay` — once per animation, never
        // merged into the base config (a sequence applies a base `delay` per
        // step, which would stretch the whole sequence by N × delay). Composes
        // with a consumer's own `transition.delay`, which `resolveTransition`
        // has already applied inside.
        //
        // Deliberately 0 while exiting (an exit delayed by list position holds
        // <Presence>'s unmount hostage to the cascade) and under reduced
        // motion (a snap must not be deferred — same contract as `delayOf`
        // returning `undefined` for `no-animation`).
        const runStagger =
          shouldReduceMotion || isExiting || staggerDelay <= 0
            ? 0
            : staggerDelay

        // Count transform axes participating in this effect run so the factory
        // can coalesce their terminal callbacks into a single transform-group
        // event. `undefined` when no transform axis is animating, which lets
        // the factory skip the coalescing branch entirely.
        //
        // Endless axes are excluded. A `repeat: 'infinite'` axis never reaches
        // the terminal `'animation'` phase, so counting it would pin
        // `remaining` permanently above zero — a sibling axis with a finite
        // transition would settle, decrement, and have its completion silently
        // swallowed. An axis that never finishes simply isn't part of the group
        // that does.
        let transformPending = 0
        for (const k of ALL_KEYS) {
          if (!TRANSFORM_KEY_SET.has(k) || baseRecord[k] === undefined) continue
          if (!reachesTerminalPhase(configFor(k))) continue
          transformPending++
        }
        const transformGroup: TransformGroup | undefined =
          transformPending > 0 ? { remaining: transformPending } : undefined

        for (const key of ALL_KEYS) {
          // Structured keys don't go through `resolveAnimatableValue` — their
          // target is already an array, which that resolver would read as a
          // keyframe sequence.
          if (key === 'boxShadow') {
            const shadowTarget = baseRecord.boxShadow
            if (shadowTarget === undefined) continue
            const cfg = configFor('boxShadow')
            if (
              restartLoops &&
              !reachesTerminalPhase(cfg) &&
              initialRecord?.boxShadow !== undefined
            ) {
              const seed = normalizeBoxShadow(initialRecord.boxShadow)
              sharedValues.boxShadow.value = layersToPayload(seed.layers)
              boxShadowInsets.value = seed.insets
            }
            if (trackSettle && reachesTerminalPhase(cfg)) pending++
            driveBoxShadow(
              sharedValues.boxShadow,
              boxShadowInsets,
              shadowTarget,
              cfg,
              runStagger,
              makeKeyCallbackFactory(
                'boxShadow',
                sharedValues.boxShadow,
                // The declared target, not the padded one — the padding is an
                // implementation detail of getting Reanimated to interpolate.
                shadowTarget,
                onAnimationEndRef,
                { stepCount: 1, totalIterations: totalIterationsOf(cfg) },
                trackSettle ? onSettle : undefined,
                undefined,
              ),
            )
            continue
          }
          // Shadow offset synthetics read their target from the nested
          // `shadowOffset: { width, height }` source on `baseRecord` — the
          // animate / exit record never has `shadowOffsetWidth` etc. on it
          // directly. The synthetic transition follows the same `shadowOffset`
          // top-level transition entry (no per-axis split).
          const target: AnimatableValue<number | string> | undefined =
            SHADOW_OFFSET_KEY_SET.has(key)
              ? shadowOffsetAxisValue(
                  baseRecord.shadowOffset,
                  shadowOffsetAxisFor(key as ShadowOffsetKey),
                )
              : baseRecord[key]
          if (target === undefined) continue
          const cfg = configFor(key)
          // <Presence> waits on this counter before unmounting, so only count
          // keys that can actually settle. An endless exit animation (a
          // `repeat: 'infinite'` transition inherited by `exit`, e.g. a pulsing
          // element inside <Presence>) would otherwise never call
          // `safeToRemove` and the child would stay mounted forever. Finite
          // keys still gate the unmount; if every exit key is endless, the
          // post-loop `pending === 0` release fires immediately.
          if (trackSettle && reachesTerminalPhase(cfg)) pending++
          const factory = makeKeyCallbackFactory(
            key,
            sharedValues[key],
            targetEndValue(target),
            onAnimationEndRef,
            {
              stepCount: stepCountOf(target),
              totalIterations: totalIterationsOf(cfg),
            },
            trackSettle ? onSettle : undefined,
            TRANSFORM_KEY_SET.has(key) ? transformGroup : undefined,
          )
          // Normalized for the driver only, and after `targetEndValue` above:
          // `onAnimationEnd` reports the target the consumer declared, not our
          // rewriting of it. A color target of `'transparent'` animates fine
          // — Reanimated dispatches on the *source* — but under
          // `'no-animation'` (and so under reduced motion) it is assigned
          // straight into the slot, and the next animation would start from a
          // value that can't be parsed.
          if (restartLoops && !reachesTerminalPhase(cfg)) {
            const from = initialValueOf(key)
            if (from !== undefined) sharedValues[key].value = from as never
          }
          sharedValues[key].value = applyDelay(
            resolveAnimatableValue(
              COLOR_KEY_SET.has(key)
                ? normalizeAnimatableColorTarget(target)
                : target,
              cfg,
              factory,
            ),
            runStagger,
          ) as never
        }

        // No exit-targeted keys (only `animate` keys present, no `exit`)
        // → release immediately rather than wait for animations that aren't
        // headed toward an exit value.
        counting = false
        variantRun.inFlight = Math.max(pending, 0)
        if (pending <= 0) finish()
        return () => {
          done = true
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [baseSig, transitionSig, hasAnimationEnd])

      // Owe a report for each new `transitionTo` run of a `useVariants`
      // controller. Declared after the value-driving effect, so that effect
      // has counted the keys of the new variant first. A variant whose values
      // match the current target starts no animation, and reports when the
      // animation in flight settles.
      const variantRunId = variantRun.channel?.run
      useEffect(() => {
        if (!variantRunId) return
        variantRun.owed = variantRunId
        flushVariantRun(variantRun)
      }, [variantRunId, variantRun])

      // Per-layer progress: when a sub-state activation flips, animate its
      // progress SV 0↔1 with the layer's own transition (or the parent
      // transition / library default, in priority order). On exit we snap every
      // layer to 0 instantly so the unmount-bound base SV isn't fighting a
      // stale layer contribution mid-fade.
      //
      // The `declared` flag short-circuits the effect when the consumer hasn't
      // wired the corresponding sub-state — so a Motion primitive without a
      // `gesture` prop (or with only some sub-states declared) makes zero extra
      // `withSpring` / `withTiming` calls on mount.
      useGestureLayerProgress(
        pressedProgress,
        pressed,
        gesture?.pressed != null,
        'pressed',
        transition,
        isExiting,
        shouldReduceMotion,
      )
      useGestureLayerProgress(
        focusedProgress,
        focused,
        gesture?.focused != null,
        'focused',
        transition,
        isExiting,
        shouldReduceMotion,
      )
      useGestureLayerProgress(
        focusVisibleProgress,
        focusVisible,
        gesture?.focusVisible != null,
        'focusVisible',
        transition,
        isExiting,
        shouldReduceMotion,
      )
      useGestureLayerProgress(
        hoveredProgress,
        hovered,
        gesture?.hovered != null,
        'hovered',
        transition,
        isExiting,
        shouldReduceMotion,
      )

      // Shared-element transition wiring. `useSharedLayout` allocates FLIP
      // shared values (identity at rest), measures via the merged `onLayout`,
      // and on first-mount snaps the FLIP transform to a source rect popped
      // from the registry. The worklet below appends those entries to the
      // transform array so they compose with the user's animate transforms —
      // multiple `translateX` entries sum, multiple `scaleX` entries multiply,
      // which is exactly the FLIP semantic.
      //
      // The style half rides the same wiring: `readStyles` lets a later mount
      // (or our own unmount) snapshot the carried keys straight off the shared
      // values, and the worklet below crossfades a consumed snapshot out over
      // whatever this element resolves to. Reached through a ref inside the
      // hook, so building it inline here costs nothing downstream.
      const readSharedStyles = () => {
        if (!hasLayoutId) return undefined
        const out: SharedStyleSnapshot = {}
        let any = false
        for (const key of activeKeys) {
          if (!SHARED_STYLE_KEY_SET.has(key)) continue
          const v = sharedValues[key].value
          // Structured slots can't be carried, and a key nothing ever gave a
          // value to has nothing to hand over.
          if (typeof v !== 'number' && typeof v !== 'string') continue
          out[key] = v
          any = true
        }
        return any ? out : undefined
      }

      const sharedLayout = useSharedLayout({
        layoutId,
        userRef: ref,
        // No map has a `layout` key, so a map gives the FLIP its default.
        transition: transitionForKey(transition, 'layout') as
          TransitionConfig | undefined,
        shouldReduceMotion,
        userOnLayout,
        readStyles: readSharedStyles,
      })
      const flip = sharedLayout.flip
      const carry = sharedLayout.carry

      const animatedStyle = useAnimatedStyle(() => {
        const activeSet = activeSetSV.value
        const activeKeys = activeSet.keys
        const hasTransform = activeSet.hasTransform
        const hasShadowOffset = activeSet.hasShadowOffset
        const hasBoxShadow = activeSet.hasBoxShadow
        const out: Record<string, unknown> = {}
        const transform: Array<Record<string, unknown>> = []
        // shadow-offset reassembly buffers. The two synthetic axis SVs feed in
        // here and the recomposed `{ width, height }` object lands on `out`
        // after the loop so RN gets a single `shadowOffset` style prop.
        let shadowOffsetW = 0
        let shadowOffsetH = 0

        // Read each progress SV exactly once so the chain below sees a coherent
        // snapshot for this frame. Reading them on the UI thread is cheap.
        const ph = hoveredProgress.value
        const pf = focusedProgress.value
        const pfv = focusVisibleProgress.value
        const pp = pressedProgress.value

        // Shared-element style carry. Both reads are cheap and the pair rests
        // at (null, 0), so a primitive that isn't mid-transition — which is
        // every primitive, almost all of the time — pays one comparison.
        const carried = carry.snapshot.value
        const pc = carry.progress.value

        const layers = gestureSV.value
        // Locals are suffixed `Layer` so they don't shadow the outer `pressed` /
        // `focused` / `focusVisible` / `hovered` JS-state booleans — Reanimated's
        // worklet closure tracker would otherwise pick those up as captured
        // dependencies and re-register the worklet on every activation flip.
        const hoveredLayer = layers ? layers.hovered : null
        const focusedLayer = layers ? layers.focused : null
        const focusVisibleLayer = layers ? layers.focusVisible : null
        const pressedLayer = layers ? layers.pressed : null

        for (const key of activeKeys) {
          // `boxShadow` is emitted after the loop: its value is a layer array,
          // which none of the scalar compositing below can act on. Gesture
          // sub-states are rejected for this key upstream, so there is no
          // layer contribution to skip past either.
          if (key === 'boxShadow') continue
          let v = sharedValues[key].value
          const isColor = COLOR_KEY_SET.has(key)

          // Composite gesture layers in priority order (lowest first). Each
          // active layer pulls the value toward its pre-resolved primitive
          // endpoint by `progress`; numeric keys lerp, color keys go through
          // Reanimated's RGBA `interpolateColor`. We skip layers with progress
          // 0 to avoid an `interpolateColor(0, ...)` call that would parse the
          // target color string for no visible effect.
          if (hoveredLayer && ph > 0 && hoveredLayer[key] !== undefined) {
            const t = hoveredLayer[key]
            v = isColor
              ? interpolateColor(ph, [0, 1], [v as string, t as string])
              : (v as number) + ((t as number) - (v as number)) * ph
          }
          if (focusedLayer && pf > 0 && focusedLayer[key] !== undefined) {
            const t = focusedLayer[key]
            v = isColor
              ? interpolateColor(pf, [0, 1], [v as string, t as string])
              : (v as number) + ((t as number) - (v as number)) * pf
          }
          if (
            focusVisibleLayer &&
            pfv > 0 &&
            focusVisibleLayer[key] !== undefined
          ) {
            const t = focusVisibleLayer[key]
            v = isColor
              ? interpolateColor(pfv, [0, 1], [v as string, t as string])
              : (v as number) + ((t as number) - (v as number)) * pfv
          }
          if (pressedLayer && pp > 0 && pressedLayer[key] !== undefined) {
            const t = pressedLayer[key]
            v = isColor
              ? interpolateColor(pp, [0, 1], [v as string, t as string])
              : (v as number) + ((t as number) - (v as number)) * pp
          }

          // Shared-element carry sits above every gesture layer: the element
          // is arriving from somewhere else, and where it came from outranks
          // how it is being touched right now. `pc` runs 1 → 0, so the first
          // frame shows the source's value and the last shows this element's
          // own — including whatever the layers underneath contributed.
          //
          // Transform keys never appear in a snapshot (the FLIP owns them), so
          // this can't double-apply displacement.
          if (carried !== null && pc > 0) {
            const s = carried[key]
            if (s !== undefined) {
              v = isColor
                ? interpolateColor(pc, [0, 1], [v as string, s as string])
                : (v as number) + ((s as number) - (v as number)) * pc
            }
          }

          if (TRANSFORM_KEY_SET.has(key)) {
            transform.push(
              ROTATION_KEYS.has(key) ? { [key]: `${v}deg` } : { [key]: v },
            )
          } else if (key === 'shadowOffsetWidth') {
            shadowOffsetW = v as number
          } else if (key === 'shadowOffsetHeight') {
            shadowOffsetH = v as number
          } else {
            out[key] = v
          }
        }
        // Shared-element FLIP transforms append after the user's transform
        // entries so they compose multiplicatively in the same `transform`
        // array — separate style entries with `transform` keys would
        // last-write-wins, which is what we explicitly avoid here. At rest
        // (dx, dy, sx, sy) = (0, 0, 1, 1) so the contribution is a no-op
        // when no shared-element transition is active.
        if (hasLayoutId) {
          transform.push({ translateX: flip.dx.value })
          transform.push({ translateY: flip.dy.value })
          transform.push({ scaleX: flip.sx.value })
          transform.push({ scaleY: flip.sy.value })
        }
        if (hasTransform || hasLayoutId) out.transform = transform
        if (hasShadowOffset) {
          out.shadowOffset = { width: shadowOffsetW, height: shadowOffsetH }
        }
        if (hasBoxShadow) {
          // The slot holds the layers keyed by index (Reanimated recurses into
          // objects, not arrays — see `BoxShadowPayload`); RN wants an array,
          // so this is where the two shapes meet.
          const payload = sharedValues.boxShadow.value as BoxShadowPayload
          const insets = boxShadowInsets.value
          // Fast path — no inset layer anywhere, so each layer crosses over by
          // reference and only the array itself is allocated.
          if (insets === null) {
            out.boxShadow = payloadToLayers(payload)
          } else {
            const withInset = []
            for (let i = 0; payload[i] !== undefined; i++) {
              withInset.push({ ...payload[i], inset: insets[i] })
            }
            out.boxShadow = withInset
          }
        }
        return out
      })

      // Exiting children are tap-deaf: the next press should fall through to
      // whatever is underneath, not re-trigger a soon-to-unmount node. This is
      // the moti #297 fix and a `0.0.1` acceptance criterion. RN 0.71+ deprecates
      // `pointerEvents` as a prop in favor of the style key, so we merge it
      // alongside the animated style instead of spreading as a prop.
      const mergedStyle = useMemo(
        () =>
          (isExiting
            ? [style, animatedStyle, EXITING_POINTER_EVENTS_STYLE]
            : [style, animatedStyle]) as unknown,
        [style, animatedStyle, isExiting],
      )

      const gestureHandlers = useGestureHandlers(
        gesture,
        rest as Record<string, unknown>,
        setPressed,
        setFocused,
        setFocusVisible,
        setHovered,
      )

      // Resolve the `layout` prop into a Reanimated `LinearTransition` builder.
      // Memoized on the value's stable signature so a fresh `layout={true}` or
      // `layout={{ ... }}` literal each render doesn't rebuild the builder. When
      // reduced motion is active we pass `undefined` — see `resolveLayout` for
      // why we don't pass a duration-0 builder instead.
      const layoutSig = stableSig(layout)
      const layoutTransition = useMemo(
        () =>
          shouldReduceMotion ? undefined : resolveLayoutTransition(layout),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [layoutSig, shouldReduceMotion],
      )

      return (
        <AnimatedComponent
          ref={sharedLayout.setRef as never}
          {...(rest as object)}
          {...gestureHandlers}
          dataSet={dataSet}
          onLayout={sharedLayout.onLayout}
          layout={layoutTransition}
          style={mergedStyle}
        />
      )
    },
  )

  MotionAnimated.displayName = `Motion(${Component.displayName ?? Component.name ?? 'Component'})`

  // Dispatch: route prop-less instances to the zero-cost `PlainHost`, and
  // anything carrying an animation prop to the full `MotionAnimated` body.
  const Motion = forwardRef<unknown, Props>(function Motion(props, ref) {
    if (hasMotionProps(props as Record<string, unknown>)) {
      return <MotionAnimated ref={ref} {...props} />
    }
    return <PlainHost ref={ref} {...props} />
  })

  Motion.displayName = `Motion(${Component.displayName ?? Component.name ?? 'Component'})`

  return Motion as unknown as MotionComponent<C>
}

/**
 * The props that make a `Motion.*` instance actually animate. If none are
 * present, the instance is a plain animated host (see `PlainHost`). A `style`
 * function is intentionally excluded — it throws in dev and is not an
 * animation driver; a plain host forwards a static `style` object untouched.
 */
const MOTION_PROP_KEYS = [
  'initial',
  'animate',
  'exit',
  'transition',
  'variants',
  'controller',
  'gesture',
  'layout',
  'layoutId',
  'onAnimationEnd',
] as const

function hasMotionProps(props: Record<string, unknown>): boolean {
  for (const key of MOTION_PROP_KEYS) {
    if (props[key] !== undefined) return true
  }
  return false
}

type SharedValueMap = Record<AnimatableKey, SharedValue<AnimatableSlotValue>>

/**
 * Allocate one shared value per animatable key in `ALL_KEYS` and return a
 * **stable** map — same object reference across every render.
 *
 * Stability matters: `useAnimatedStyle` derives its dep array from
 * `Object.values(updater.__closure)`. Our worklet captures `sharedValues`,
 * so a fresh object literal each render would change that dep, fire
 * Reanimated's effect, and re-bind the worklet on the UI thread on every
 * render — the exact cost design principle 8 calls out. The shared values themselves
 * are stable across renders (Reanimated's `useSharedValue` is a `useRef`
 * under the hood), so snapshotting the wrapping object once is safe.
 *
 * Hooks are called by iterating `ALL_KEYS`, which is a module-level `as const`
 * array — its length and order are fixed at module evaluation, so the hook
 * sequence is identical on every render of every instance. That satisfies
 * rules-of-hooks exactly as a hand-written list does, and it is what keeps this
 * function from growing a line per key: the 0.0.5 additions took the table from
 * 23 keys to 63, and 63 near-identical `useSharedValue` lines is both a bigger
 * bundle and a standing invitation to add a key in one list but not the other
 * (the failure mode is a `sharedValues[key]` of `undefined` inside the worklet,
 * which is exactly how the first draft of that change broke).
 *
 * The ESLint exhaustive-deps rule can't see through the loop, hence the
 * disable — the invariant it would check for us is asserted above instead.
 *
 * Unused shared values are cheap; the worklet skips them via `activeSetSV`.
 * Color keys are seeded with the initial color string so Reanimated's value
 * setter recognizes the slot as a color from the first `withSpring` /
 * `withTiming` call.
 */
function useAnimatableSharedValues(
  init: (key: AnimatableKey) => AnimatableSlotValue,
): SharedValueMap {
  const entries: [AnimatableKey, SharedValue<AnimatableSlotValue>][] = []
  for (const key of ALL_KEYS) {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    entries.push([key, useSharedValue<AnimatableSlotValue>(init(key))])
  }

  const ref = useRef<SharedValueMap | null>(null)
  if (ref.current === null) {
    const map = {} as SharedValueMap
    for (const [key, sv] of entries) map[key] = sv
    ref.current = map
  }

  // Cancel every in-flight per-key animation when the primitive unmounts, so
  // a mid-flight (or infinite-repeat) `withSpring` / `withTiming` doesn't keep
  // ticking its worklet against orphaned shared values. This mirrors the
  // value-layer hooks' unmount guard (`useMotionValue` / `useSpring` /
  // `useAnimation`). The SV map is identity-stable per instance.
  const map = ref.current
  useEffect(
    () => () => {
      for (const key in map) {
        cancelAnimation(map[key as AnimatableKey])
      }
    },
    // `map` is identity-stable per hook instance.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )
  return ref.current
}

/**
 * Build a per-key `CallbackFactory` for the resolver. Each step in a sequence
 * (or the single animation, when `value` isn't an array) gets its own
 * Reanimated callback; when it settles on the UI thread, the callback bridges
 * to JS via `runOnJS` and invokes the user's `onAnimationEnd` with a fully
 * populated `AnimationCallbackInfo`.
 *
 * Phase resolution lives here, on the JS thread. The resolver hands us a
 * coarse rawPhase (`'step'` for any sequence step, `'animation'` for a
 * single-shot terminal); we map that onto the public phase set
 * (`'step' | 'sequence' | 'repeat' | 'animation'`) using `meta` and the
 * iteration counter. `iteration` resets per effect run because the factory
 * is constructed fresh inside the effect.
 */
function makeKeyCallbackFactory(
  key: string,
  sharedValue: SharedValue<AnimatableSlotValue>,
  // Widened past the scalar surface for `boxShadow`, whose declared target is
  // a CSS string or a layer array. Reaches the consumer as
  // `AnimationCallbackInfo.target`, which is `unknown`.
  target: number | string | BoxShadowInput | undefined,
  onAnimationEndRef: {
    current: ((info: AnimationCallbackInfo<unknown>) => void) | undefined
  },
  meta: { stepCount: number; totalIterations: number },
  onSettle?: () => void,
  transformGroup?: TransformGroup,
) {
  if (!onAnimationEndRef.current && !onSettle) return undefined

  // Shared across this animation graph's callbacks (one per sequence step,
  // or one for a single-shot). Mutated when a full pass completes.
  const state = { iteration: 0 }

  const isTransformKey = TRANSFORM_KEY_SET.has(key as AnimatableKey)

  const dispatch = (
    rawPhase: 'step' | 'animation',
    step: number | undefined,
    finished: boolean,
    // Widened for `boxShadow`, whose settled value is a layer array. Surfaces
    // on `AnimationCallbackInfo.value`, which is `unknown` either way.
    value: AnimatableSlotValue | undefined,
  ) => {
    const isLastIteration = state.iteration >= meta.totalIterations - 1
    let phase: 'step' | 'sequence' | 'repeat' | 'animation'
    let isTerminal = false

    if (rawPhase === 'step') {
      const isLastInPass = step !== undefined && step === meta.stepCount - 1
      if (!isLastInPass) {
        phase = 'step'
      } else if (isLastIteration) {
        phase = 'animation'
        isTerminal = true
      } else {
        phase = 'sequence'
      }
    } else if (isLastIteration) {
      phase = 'animation'
      isTerminal = true
    } else {
      phase = 'repeat'
    }

    const reportedIteration = state.iteration
    if (phase === 'sequence' || phase === 'repeat') state.iteration++

    // `boxShadow`'s slot is keyed by index so Reanimated will recurse into it;
    // that is an internal shape, and the consumer gets the layer list.
    const reportedValue =
      key === 'boxShadow' && value !== undefined
        ? payloadToLayers(value as BoxShadowPayload)
        : value

    const fn = onAnimationEndRef.current
    if (fn) {
      // Transform-group coalescing: a multi-axis translate / scale /
      // rotate animation should fire onAnimationEnd ONCE for the logical
      // transform, not once per axis. We only coalesce the terminal
      // `'animation'` phase — `step`/`sequence`/`repeat` events fire
      // per-axis since each is its own logical event. Released per-axis
      // for a single-axis case too, with `key: 'transform'` for
      // consistency.
      if (isTransformKey && transformGroup && phase === 'animation') {
        transformGroup.remaining--
        if (transformGroup.remaining <= 0) {
          fn({
            key: 'transform' as never,
            finished,
            value: reportedValue,
            target,
            phase,
            step,
            iteration: reportedIteration,
          })
        }
      } else {
        fn({
          key: key as never,
          finished,
          value: reportedValue,
          target,
          phase,
          step,
          iteration: reportedIteration,
        })
      }
    }
    // Settle hooks fire per-axis on the terminal phase — <Presence> waits
    // for *every* exiting property to settle before unmounting, so we
    // intentionally do not coalesce these (the transform-group coalesce
    // is purely a user-callback ergonomic).
    if (onSettle && isTerminal) onSettle()
  }

  return (rawPhase: 'step' | 'animation', step: number | undefined) => {
    // Reanimated invokes the callback with only `finished` (see
    // valueSetter.js:24,40,51 in 4.x) — `current` is never passed. Read the
    // shared value inside the worklet; by the time the callback fires the
    // final/clamped value has already been written to it.
    const cb = (finished?: boolean) => {
      'worklet'
      runOnJS(dispatch)(rawPhase, step, !!finished, sharedValue.value)
    }
    return cb
  }
}

/**
 * Internal shape of the `animate` / `exit` record after the cast, widened to
 * include the `shadowOffset: { width, height }` nested-object source. The
 * nested object decomposes into the `shadowOffsetWidth` / `shadowOffsetHeight`
 * synthetic axes downstream; consumers don't see the synthetics.
 *
 * Contract since `0.0.1`: `shadowOffset` accepts a single `{ width, height }`
 * literal (no sequences, no `{ to }` step objects, no array keyframes).
 * Sequence forms on the nested axes can land later if real consumers ask.
 */
type ScalarKey = Exclude<AnimatableKey, (typeof STRUCTURED_KEYS)[number]>

type InternalAnimateRecord = Partial<
  Record<ScalarKey, AnimatableValue<number | string>>
> & {
  shadowOffset?: { width?: number; height?: number }
  // Structured keys depart from `AnimatableValue` — see `STRUCTURED_KEYS`.
  // Kept out of the mapped half above so the two don't intersect into an
  // uninhabitable `AnimatableValue<number | string> & BoxShadowInput`.
  boxShadow?: BoxShadowInput
  // The `transition` of a variant target or of `exit`. Not a style key: the
  // per-key loop reads `ALL_KEYS` only, so it never animates this.
  transition?: Transition<Record<string, unknown>>
}

type InternalInitialRecord = Partial<Record<ScalarKey, number | string>> & {
  shadowOffset?: { width?: number; height?: number }
  boxShadow?: BoxShadowInput
}

/**
 * Resolve a `shadowOffsetWidth` / `shadowOffsetHeight` synthetic key to the
 * axis it represents on the nested-object source.
 */
function shadowOffsetAxisFor(key: ShadowOffsetKey): 'width' | 'height' {
  return key === 'shadowOffsetWidth' ? 'width' : 'height'
}

/**
 * Read a single axis off a `shadowOffset: { width, height }` source. Returns
 * `undefined` when the source is absent or the axis isn't set, so callers can
 * fall back to the next source in the precedence chain.
 */
function shadowOffsetAxisValue(
  source: { width?: number; height?: number } | undefined,
  axis: 'width' | 'height',
): number | undefined {
  return source?.[axis]
}

/**
 * Drive the `boxShadow` slot toward a new target.
 *
 * Two things make this different from the scalar path:
 *
 *  1. **Both endpoints are padded to a common layer count first.** Reanimated's
 *     array driver iterates the *current* value's indices and pairs each with
 *     `toValue[i]`, so a target with a different layer count either strands
 *     leaves at `toValue: undefined` or never animates the extras. When the
 *     padding changes the slot's shape, we snap it to the padded base before
 *     starting the animation — otherwise the animation would begin from a
 *     differently-shaped value and the pairing would be lost again.
 *  2. **`inset` travels separately**, in its own slot, because Reanimated
 *     would drive the boolean down the numeric path.
 */
function driveBoxShadow(
  slot: SharedValue<AnimatableSlotValue>,
  insetSlot: SharedValue<boolean[] | null>,
  target: BoxShadowInput,
  cfg: TransitionConfig | undefined,
  staggerDelay: number,
  factory: CallbackFactory | undefined,
): void {
  const currentLayers = payloadToLayers(slot.value as BoxShadowPayload)
  const { from, to, insets } = prepareBoxShadowAnimation(
    { layers: currentLayers, insets: insetSlot.value },
    target,
  )
  insetSlot.value = insets
  if (from.length !== currentLayers.length) slot.value = layersToPayload(from)
  // `resolveTransition` is typed for the scalar surface it was written for;
  // Reanimated itself accepts the structured target and recurses into it.
  // The stagger wrap sits outside, same as the scalar path — this key can't
  // be a sequence, but keeping the delay out of `cfg` keeps one rule.
  slot.value = applyDelay(
    resolveTransition(
      cfg,
      layersToPayload(to) as unknown as number,
      factory?.('animation', undefined),
    ),
    staggerDelay,
  ) as AnimatableSlotValue
}

/**
 * Read an animatable key's resting value out of a **flattened style object**.
 *
 * Used for keys that are in the active set but that no record drives — they
 * have to rest wherever the static `style` put them, because the animated
 * style merges after `style` and would otherwise override it.
 *
 * Three shapes need unwrapping: transform keys live inside the `transform`
 * array rather than at the top level, `shadowOffset*` synthetics decompose
 * from the nested object, and rotations are unit-suffixed strings on a style
 * but plain degrees in our shared values.
 *
 * Type-narrow deliberately: only numbers are accepted for numeric slots, so a
 * `width: '100%'` is left to `DEFAULT_RESTING` rather than seeded into a slot
 * that a later `withTiming` would try to interpolate as a number.
 */
function styleValueFor(
  flat: Record<string, unknown>,
  key: AnimatableKey,
): number | string | undefined {
  if (SHADOW_OFFSET_KEY_SET.has(key)) {
    return shadowOffsetAxisValue(
      flat.shadowOffset as { width?: number; height?: number } | undefined,
      shadowOffsetAxisFor(key as ShadowOffsetKey),
    )
  }
  if (TRANSFORM_KEY_SET.has(key)) {
    const list = flat.transform
    if (!Array.isArray(list)) return undefined
    for (const entry of list) {
      if (!entry || typeof entry !== 'object') continue
      const v = (entry as Record<string, unknown>)[key]
      if (v === undefined) continue
      if (ROTATION_KEYS.has(key)) return parseAngleDegrees(v)
      return typeof v === 'number' ? v : undefined
    }
    return undefined
  }
  const v = flat[key]
  if (COLOR_KEY_SET.has(key)) {
    return typeof v === 'string' || typeof v === 'number' ? v : undefined
  }
  return typeof v === 'number' ? v : undefined
}

/**
 * Style rotations are unit-suffixed strings (`'45deg'`, `'0.5rad'`); the shared
 * value behind a rotation key holds plain degrees. Anything we can't convert
 * confidently returns `undefined` so the caller falls back to the resting
 * default instead of guessing at a unit.
 */
function parseAngleDegrees(v: unknown): number | undefined {
  if (typeof v === 'number') return v
  if (typeof v !== 'string') return undefined
  const deg = /^(-?\d*\.?\d+)deg$/.exec(v)
  if (deg) return Number(deg[1])
  const rad = /^(-?\d*\.?\d+)rad$/.exec(v)
  if (rad) return (Number(rad[1]) * 180) / Math.PI
  return undefined
}

/**
 * Populate `touched` with the `AnimatableKey`s mentioned in `record`. Direct
 * matches (e.g. `opacity`, `width`) come from the key iteration; the nested
 * `shadowOffset` source decomposes into the two `shadowOffset*` synthetics.
 */
function collectTouchedKeys(
  touched: Set<AnimatableKey>,
  record: Record<string, unknown>,
): void {
  for (const k of ALL_KEYS) {
    if (k in record) touched.add(k)
  }
  if ('shadowOffset' in record && record.shadowOffset) {
    const so = record.shadowOffset as { width?: unknown; height?: unknown }
    if (so.width !== undefined) touched.add('shadowOffsetWidth')
    if (so.height !== undefined) touched.add('shadowOffsetHeight')
  }
}

/**
 * Number of sequence steps in an animatable value. `1` for plain values and
 * single-step `{ to }` objects; the array length for keyframe arrays.
 */
function stepCountOf(v: AnimatableValue<number | string> | undefined): number {
  if (Array.isArray(v)) return v.length
  return 1
}

/**
 * Total number of iterations the animation will run, including the initial
 * pass. `1` when there is no `repeat`; `Number.POSITIVE_INFINITY` for
 * `'infinite'`. Decay and `no-animation` configs cannot repeat — both return
 * `1` so the iteration counter stays at 0.
 */
function totalIterationsOf(cfg: TransitionConfig | undefined): number {
  if (!cfg || cfg.type === 'no-animation' || cfg.type === 'decay') return 1
  // Shares the resolver's count rule, so a `repeat: 0` that the resolver
  // treats as "run once" is also counted as one iteration here.
  return repeatIterationsOf(cfg.repeat)
}

/**
 * Whether an animation built from `cfg` will ever reach its terminal
 * `'animation'` phase. Everything finite does; `repeat: 'infinite'` never
 * does, because `dispatch` only promotes a callback to the terminal phase once
 * `iteration >= totalIterations - 1`, and that comparison is unreachable
 * against `Infinity`.
 *
 * Anything counting pending completions must exclude endless animations, or
 * the counter never drains: one endless transform axis swallowed every sibling
 * axis's `onAnimationEnd`, and one endless `exit` key left a `<Presence>` child
 * mounted forever because `safeToRemove` was gated behind it.
 */
function reachesTerminalPhase(cfg: TransitionConfig | undefined): boolean {
  return Number.isFinite(totalIterationsOf(cfg))
}

/**
 * Pull a single end-value out of an `AnimatableValue` for the
 * `AnimationCallbackInfo.target` field. Plain numbers/strings come through;
 * the last sequence step's `to`/value is used for arrays; `{ to }` step
 * objects use `to`. Returns `undefined` for unrecognized shapes.
 */
function targetEndValue(
  v: AnimatableValue<number | string> | undefined,
): number | string | undefined {
  if (v === undefined) return undefined
  if (typeof v === 'number' || typeof v === 'string') return v
  if (Array.isArray(v)) {
    return v.length > 0
      ? targetEndValue(v[v.length - 1] as AnimatableValue<number | string>)
      : undefined
  }
  if (typeof v === 'object' && v !== null && 'to' in v) {
    const to = (v as { to: unknown }).to
    return typeof to === 'number' || typeof to === 'string' ? to : undefined
  }
  return undefined
}

/**
 * Subscribe to a `VariantController` and return its `current` key. Returns
 * `undefined` when no controller is provided so callers can fall back to a
 * literal `animate` value.
 */
function useControllerKey(
  controller: VariantController | undefined,
): string | undefined {
  const [, setTick] = useState(0)
  useEffect(() => {
    if (!controller) return
    const unsub = controller.subscribe(() => setTick((n) => n + 1))
    return unsub
  }, [controller])
  return controller?.current
}

/**
 * What a primitive owes the `transitionTo` promise of a `useVariants`
 * controller. The object is also the primitive's token in the run channel.
 */
interface VariantRunReport {
  /** `undefined` for a hand-written controller, or with no controller. */
  channel: VariantRunChannel | undefined
  /** Keys of the latest value-driving run that haven't settled yet. */
  inFlight: number
  /** The newest run that this primitive hasn't reported yet. */
  owed: number | undefined
}

function useVariantRunReport(
  controller: VariantController | undefined,
): VariantRunReport {
  const channel = variantRunChannelOf(controller)
  const report = useRef<VariantRunReport>({
    channel,
    inFlight: 0,
    owed: undefined,
  }).current
  report.channel = channel
  // An unmount, or a new controller, counts as settled for the run in
  // progress.
  useEffect(() => channel?.hold(report), [channel, report])
  return report
}

/** Report the owed run once no key of the latest run is in flight. */
function flushVariantRun(report: VariantRunReport): void {
  if (report.owed === undefined || report.inFlight > 0) return
  const owed = report.owed
  report.owed = undefined
  report.channel?.settle(report, owed)
}

/**
 * Resolve the effective `animate` target from the public-prop tuple.
 *
 * Precedence: `controller.current` (when controller is set) > string-keyed
 * `animate` looked up in `variants` > literal `animate` object > `undefined`.
 */
function resolveAnimateInput(
  animate: AnimateStyle<unknown> | string | undefined,
  variants: VariantsMap<unknown> | undefined,
  controllerKey: string | undefined,
): AnimateStyle<unknown> | undefined {
  if (controllerKey !== undefined && animate !== undefined) {
    warnOnce(
      'controller-and-animate',
      '[inertia] Both `controller` and `animate` are set on the same ' +
        'primitive. The controller drives the animation and `animate` is ' +
        'ignored — remove one of the two.',
    )
  }
  if (controllerKey !== undefined && variants && controllerKey in variants) {
    return variants[controllerKey]
  }
  if (animate === undefined) return undefined
  return resolveVariantInput('animate', animate, variants)
}

/**
 * Resolve `animate`, `initial` or `exit`: a string is a key of `variants`, and
 * anything else is the target itself. An unknown key warns once in dev and
 * resolves to `undefined`, so the prop does nothing.
 */
function resolveVariantInput(
  prop: 'animate' | 'initial' | 'exit',
  input: AnimateStyle<unknown> | string,
  variants: VariantsMap<unknown> | undefined,
): AnimateStyle<unknown> | undefined {
  if (typeof input !== 'string') return input
  if (variants && input in variants) return variants[input]
  warnOnce(
    `missing-variant:${prop}:${input}`,
    `[inertia] ${prop}="${input}" but no matching variant. Did you forget to pass \`variants\`?`,
  )
  return undefined
}

declare const __DEV__: boolean

/**
 * Pick the resting/initial-frame value out of an `AnimatableValue`. Plain
 * numbers and color strings come through unchanged; sequence arrays use their
 * first element; `{ to }` step objects use `to`. Unresolvable shapes return
 * `undefined` so the caller can fall back to `DEFAULT_RESTING`.
 */
function restValue(
  v: AnimatableValue<number | string> | undefined,
): number | string | undefined {
  if (v === undefined) return undefined
  if (typeof v === 'number' || typeof v === 'string') return v
  if (Array.isArray(v)) {
    return v.length > 0
      ? restValue(v[0] as AnimatableValue<number | string>)
      : undefined
  }
  if (typeof v === 'object' && v !== null && 'to' in v) {
    const to = (v as { to: unknown }).to
    return typeof to === 'number' || typeof to === 'string' ? to : undefined
  }
  return undefined
}

/**
 * Per-layer resolved targets: each declared gesture sub-state collapses to a
 * map of primitive endpoints (numbers or color strings), already passed
 * through `targetEndValue` so the worklet can use them directly without
 * inspecting `AnimatableValue` shapes on the UI thread.
 */
type ResolvedGestureLayers = {
  pressed?: Record<string, number | string>
  focused?: Record<string, number | string>
  focusVisible?: Record<string, number | string>
  hovered?: Record<string, number | string>
}

function resolveGestureLayers(
  gesture: GestureSubStates<unknown> | undefined,
): ResolvedGestureLayers | null {
  if (!gesture) return null
  const out: ResolvedGestureLayers = {}
  for (const layer of GESTURE_LAYER_NAMES) {
    const subState = gesture[layer]
    if (!subState) continue
    const resolved: Record<string, number | string> = {}
    for (const key of ALL_KEYS) {
      // Structured keys have no place in the layer cascade: compositing them
      // would mean per-layer, per-field interpolation on the UI thread for
      // every primitive, whether or not it animates a shadow. Rejected for
      // now rather than half-supported — a silently-ignored `boxShadow` in a
      // `gesture` sub-state is exactly the class of bug this library exists
      // to avoid, so say so.
      if (STRUCTURED_KEY_SET.has(key)) {
        if (
          __DEV__ &&
          (subState as Record<string, unknown>)[key] !== undefined
        ) {
          warnOnce(
            `gesture-structured-${layer}-${key}`,
            `[inertia] \`${key}\` is not supported inside \`gesture.${layer}\` ` +
              'and will be ignored. Drive it from `animate` (optionally via a ' +
              'variant keyed off the same state), or interpolate it yourself ' +
              'with `useShadow`.',
          )
        }
        continue
      }
      // Shadow offset synthetics decompose from the nested `shadowOffset:
      // { width, height }` source on the sub-state, the same as on `animate`.
      if (SHADOW_OFFSET_KEY_SET.has(key)) {
        const axis = shadowOffsetAxisFor(key as ShadowOffsetKey)
        const so = (
          subState as { shadowOffset?: { width?: number; height?: number } }
        ).shadowOffset
        const v = shadowOffsetAxisValue(so, axis)
        if (v !== undefined) resolved[key] = v
        continue
      }
      const raw = (subState as Record<string, unknown>)[key]
      if (raw === undefined) continue
      const t = targetEndValue(raw as AnimatableValue<number | string>)
      if (t !== undefined) resolved[key] = t
    }
    out[layer] = resolved
  }
  return out
}

/**
 * Drive a single gesture layer's progress shared value 0↔1 with its own
 * transition. Resolution priority for the layer config:
 * `transition.<layerName>` → top-level `transition` → library default spring.
 * On exit, snap to 0 instantly so the unmount-bound base SV finishes its exit
 * animation without a stale layer pulling the value off-target.
 *
 * The hook is invoked unconditionally (one call per layer) so hook order
 * stays stable even when `gesture` adds or removes sub-states across renders.
 */
function useGestureLayerProgress<S>(
  progress: SharedValue<number>,
  active: boolean,
  declared: boolean,
  layer: GestureLayerName,
  transition: Transition<S> | undefined,
  isExiting: boolean,
  shouldReduceMotion: boolean,
): void {
  const layerCfgSig = stableSig(gestureLayerTransitionFor(layer, transition))
  useEffect(() => {
    if (!declared) return
    if (isExiting) {
      progress.value = 0
      return
    }
    const target = active ? 1 : 0
    const cfg = shouldReduceMotion
      ? ({ type: 'no-animation' } as const)
      : (gestureLayerTransitionFor(layer, transition) ??
        ({ type: 'spring' } as const))
    progress.value = resolveTransition(cfg, target) as never
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, declared, isExiting, shouldReduceMotion, layerCfgSig])
}

type GestureHandlers = Record<string, (event: unknown) => void>

/**
 * Build the touch / focus / hover handler props for a gesture-enabled Motion
 * primitive. Returns an empty object when `gesture` is undefined so the
 * component renders identically to the gesture-less path (zero overhead).
 *
 * Existing user-supplied handlers on the same events are composed: the user's
 * handler runs first, then the internal state setter. We pull user handlers
 * out of `rest` rather than overwriting them.
 */
function useGestureHandlers(
  gesture: GestureSubStates<unknown> | undefined,
  rest: Record<string, unknown>,
  setPressed: (next: boolean) => void,
  setFocused: (next: boolean) => void,
  setFocusVisible: (next: boolean) => void,
  setHovered: (next: boolean) => void,
): GestureHandlers {
  // Deps key on declared-ness, not object identity — a fresh `gesture={...}`
  // literal each render must not rebuild handlers if the same sub-states are
  // declared.
  const hasPressed = gesture?.pressed ? 1 : 0
  const hasFocused = gesture?.focused ? 1 : 0
  const hasFocusVisible = gesture?.focusVisible ? 1 : 0
  const hasHovered = gesture?.hovered ? 1 : 0
  // The web modality listeners attach on the first mount that tracks
  // `focusVisible` — see `focusVisibility.ts` for why mount time is early
  // enough and why import time is not an option.
  useEffect(() => {
    if (hasFocusVisible) installFocusVisibility()
  }, [hasFocusVisible])
  return useMemo(() => {
    if (!gesture) return {}
    const handlers: GestureHandlers = {}
    if (gesture.pressed) {
      handlers.onTouchStart = compose(rest.onTouchStart, () => setPressed(true))
      handlers.onTouchEnd = compose(rest.onTouchEnd, () => setPressed(false))
      handlers.onTouchCancel = compose(rest.onTouchCancel, () =>
        setPressed(false),
      )
      // Pressable / TouchableOpacity expose press hooks above the touch layer;
      // forward to those when present so wrapping consumers stay consistent.
      handlers.onPressIn = compose(rest.onPressIn, () => setPressed(true))
      handlers.onPressOut = compose(rest.onPressOut, () => setPressed(false))
      // Web pointer events. `onTouchStart` reaches the DOM as a real
      // `touchstart` listener under react-native-web, which a mouse never
      // fires — so without these a plain `Motion.View` (anything that isn't a
      // Pressable, i.e. has no `onPressIn` path) was inert under a desktop
      // click while `Motion.Pressable` worked. Pointer events cover mouse, pen
      // and touch, so `pressed` means "any pointer" on every platform.
      //
      // A web touch fires `touchstart` *and* `pointerdown`; both set the same
      // boolean to the same value, so the overlap is idempotent, not a
      // double-toggle. React Native has no pointer props, so these are inert
      // on native and cost nothing there.
      handlers.onPointerDown = compose(rest.onPointerDown, () =>
        setPressed(true),
      )
      handlers.onPointerUp = compose(rest.onPointerUp, () => setPressed(false))
      // Fires when the browser takes over the gesture (scroll, drag start) —
      // without it the pressed layer would stick on after the pointer is gone.
      handlers.onPointerCancel = compose(rest.onPointerCancel, () =>
        setPressed(false),
      )
    }
    // Mount onFocus/onBlur if either focus sub-state is declared. The two flags
    // are independent: `focused` always tracks focus; `focusVisible` only
    // engages when the focus shows a ring (W3C `:focus-visible` semantics,
    // decided by the browser for the event's target on web). On native the
    // modality is always `'keyboard'`, so the two flags move together.
    if (gesture.focused || gesture.focusVisible) {
      handlers.onFocus = compose(rest.onFocus, (event) => {
        if (gesture.focused) setFocused(true)
        if (gesture.focusVisible && isFocusVisible(event)) {
          setFocusVisible(true)
        }
      })
      handlers.onBlur = compose(rest.onBlur, () => {
        if (gesture.focused) setFocused(false)
        if (gesture.focusVisible) setFocusVisible(false)
      })
    }
    if (gesture.hovered) {
      // Web-only events. RN-Web 0.72+ accepts these on View; native ignores
      // them so the cost is zero on iOS / Android.
      handlers.onMouseEnter = compose(rest.onMouseEnter, () => setHovered(true))
      handlers.onMouseLeave = compose(rest.onMouseLeave, () =>
        setHovered(false),
      )
    }
    return handlers
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    hasPressed,
    hasFocused,
    hasFocusVisible,
    hasHovered,
    rest.onTouchStart,
    rest.onTouchEnd,
    rest.onTouchCancel,
    rest.onPressIn,
    rest.onPressOut,
    rest.onPointerDown,
    rest.onPointerUp,
    rest.onPointerCancel,
    rest.onFocus,
    rest.onBlur,
    rest.onMouseEnter,
    rest.onMouseLeave,
  ])
}

function compose(
  user: unknown,
  ours: (event: unknown) => void,
): (event: unknown) => void {
  if (typeof user !== 'function') return ours
  return (event: unknown) => {
    ;(user as (event: unknown) => void)(event)
    ours(event)
  }
}

// Suppress the implicit any-return of the rotate ternary's union shape.
// `TransformKey` is exported only to keep the type readable in d.ts.
export type { TransformKey }
