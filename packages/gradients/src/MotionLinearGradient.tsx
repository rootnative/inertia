import { useEffect, useRef } from 'react'
import { LinearGradient, type LinearGradientProps } from 'expo-linear-gradient'
import {
  Platform,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewProps,
  type ViewStyle,
} from 'react-native'
import Animated, {
  processColor,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated'
import {
  stableSig,
  transitionForKey,
  useShouldReduceMotion,
  type TransitionConfig,
} from '@rootnative/inertia'
import { nativeGradientView } from './nativeGradientView'
import { startAnimation } from './startAnimation'
import { useStaticSync } from './useStaticSync'
import type {
  GradientPoint,
  LinearGradientAnimate,
  LinearGradientPerPropertyTransition,
  LinearGradientTransition,
} from './types'

const AnimatedLinearGradient = Animated.createAnimatedComponent(LinearGradient)

type NativePoint = [number, number]

type NativeLinearGradientProps = {
  colors: number[]
  startPoint: NativePoint
  endPoint: NativePoint
  locations?: readonly number[]
  borderRadii: ViewStyle['borderRadius'][]
  dither?: boolean
  style?: StyleProp<ViewStyle>
}

// Where the native view is available (Android), this component renders it
// itself and animates it directly, in place of the expo-linear-gradient
// wrapper.
const NativeGradientView = nativeGradientView<NativeLinearGradientProps>()
const AnimatedNativeLinearGradient = NativeGradientView
  ? Animated.createAnimatedComponent(NativeGradientView)
  : null
const ANIMATES_NATIVE_VIEW = AnimatedNativeLinearGradient !== null
// The UI thread writes props straight to the native view, which reads
// `startPoint` / `endPoint`. The expo-linear-gradient wrapper reads `start` /
// `end`, and it renders again when an animation settles, because Reanimated
// then hands the values back to React. So on iOS the worklet sends both
// pairs. Web has no native view and keeps `start` / `end` only.
const SENDS_NATIVE_POINTS = Platform.OS !== 'web'

/**
 * Per-corner radii in the order `Path.addRoundRect` takes them, read from the
 * container style the same way the expo-linear-gradient Android wrapper does.
 */
function borderRadiiOf(style: StyleProp<ViewStyle>) {
  const flat = StyleSheet.flatten(style) ?? {}
  const radius = flat.borderRadius ?? 0
  const topLeft = flat.borderTopLeftRadius ?? radius
  const topRight = flat.borderTopRightRadius ?? radius
  const bottomRight = flat.borderBottomRightRadius ?? radius
  const bottomLeft = flat.borderBottomLeftRadius ?? radius
  return [
    topLeft,
    topLeft,
    topRight,
    topRight,
    bottomRight,
    bottomRight,
    bottomLeft,
    bottomLeft,
  ]
}

// On the web, the expo-linear-gradient component is a function component.
// Reanimated cannot write animated props to it: it has no `setNativeProps`
// and no style, so each frame throws and the gradient keeps its first
// colours. The web host below draws the gradient itself, as a CSS
// `background-image` in an animated style, which Reanimated can write.
const DRAWS_CSS_GRADIENT = Platform.OS === 'web'

interface WebGradientProps extends ViewProps {
  colorSvs: SharedValue<string>[]
  locationSvs: SharedValue<number>[]
  hasLocations: boolean
  startX: SharedValue<number>
  startY: SharedValue<number>
  endX: SharedValue<number>
  endY: SharedValue<number>
}

function WebGradient({
  colorSvs,
  locationSvs,
  hasLocations,
  startX,
  startY,
  endX,
  endY,
  style,
  onLayout,
  ...viewProps
}: WebGradientProps) {
  // The angle of a CSS gradient depends on the size of the box, as in the
  // web view of expo-linear-gradient. 1 by 1 is its size before the layout.
  const width = useSharedValue(1)
  const height = useSharedValue(1)

  const gradientStyle = useAnimatedStyle(() => {
    'worklet'
    const stops = new Array<string>(colorSvs.length)
    for (let i = 0; i < colorSvs.length; i++) {
      const color = colorSvs[i]!.value
      if (hasLocations) {
        const location = Math.max(0, Math.min(1, locationSvs[i]!.value))
        stops[i] = `${color} ${location * 100}%`
      } else {
        stops[i] = color
      }
    }
    const px = (endX.value - startX.value) * width.value
    const py = (endY.value - startY.value) * height.value
    const angle = 90 + (Math.atan2(py, px) * 180) / Math.PI
    // `backgroundImage` is a web style. React Native's `ViewStyle` has no
    // key for it.
    return {
      backgroundImage: `linear-gradient(${angle}deg, ${stops.join(', ')})`,
    } as ViewStyle
  })

  const handleLayout = (event: LayoutChangeEvent) => {
    width.value = event.nativeEvent.layout.width
    height.value = event.nativeEvent.layout.height
    onLayout?.(event)
  }

  return (
    <Animated.View
      {...viewProps}
      onLayout={handleLayout}
      style={[style, gradientStyle]}
    />
  )
}

const NO_ANIMATION: TransitionConfig = { type: 'no-animation' }
const DEFAULT_START: GradientPoint = { x: 0, y: 0 }
const DEFAULT_END: GradientPoint = { x: 1, y: 0 }

/**
 * Extract the per-key transition for `key`, falling back to the top-level
 * transition if the user passed `transition` as a single `TransitionConfig`
 * rather than a per-property map. Mirrors the precedence rule used by the
 * core factory: per-key wins, top-level fills, library default below that.
 */
function pickTransition(
  per: LinearGradientTransition | undefined,
  key: keyof LinearGradientPerPropertyTransition,
): TransitionConfig | undefined {
  return transitionForKey(per, key) as TransitionConfig | undefined
}

type AtLeastTwoStrings = readonly [string, string, ...string[]]

export interface MotionLinearGradientProps extends Omit<
  LinearGradientProps,
  'colors' | 'start' | 'end' | 'locations'
> {
  /**
   * Initial color stops, in order. At least two are required. The array's
   * length is **locked at first render** — to change the number of stops,
   * remount with a new `key`.
   */
  colors: AtLeastTwoStrings
  /** Start point in normalized `[0, 1]` coordinates. Defaults to `{x:0,y:0}`. */
  start?: GradientPoint
  /** End point in normalized `[0, 1]` coordinates. Defaults to `{x:1,y:0}`. */
  end?: GradientPoint
  /**
   * Optional stop positions. If supplied at mount, must remain supplied (and
   * the same length as `colors`) for the lifetime of the component.
   */
  locations?: readonly number[]
  /**
   * Initial frame override. When present, the component mounts displaying
   * these values, then animates to `animate` on the next effect. Pass `false`
   * to skip the initial-mount animation entirely.
   */
  initial?: LinearGradientAnimate | false
  /** Target animation state. */
  animate?: LinearGradientAnimate
  /**
   * Transition config — either a single `TransitionConfig` applied to every
   * animated dimension, or a per-property map (`{ colors, start, end,
   * locations }`). Per-property entries win over the top-level transition.
   */
  transition?: LinearGradientTransition
}

declare const __DEV__: boolean

/**
 * Animatable `LinearGradient`. Wraps `expo-linear-gradient`'s `LinearGradient`
 * with declarative `initial` / `animate` / `transition` props.
 *
 * Animatable dimensions:
 * - `colors` — array of color strings, element-wise interpolated. Slot count
 *   is locked at mount.
 * - `start` / `end` — `{ x, y }` points; x and y animate independently.
 * - `locations` — array of stop positions, element-wise interpolated. Locked
 *   to the same length as `colors` (and to its presence at mount).
 *
 * Example:
 * ```tsx
 * <MotionLinearGradient
 *   colors={['#0f172a', '#1e293b']}
 *   animate={{ colors: ['#7c3aed', '#0ea5e9'] }}
 *   transition={{ type: 'timing', duration: 600 }}
 *   style={StyleSheet.absoluteFill}
 * />
 * ```
 */
export function MotionLinearGradient(props: MotionLinearGradientProps) {
  const {
    colors,
    start = DEFAULT_START,
    end = DEFAULT_END,
    locations,
    initial,
    animate,
    transition,
    ...rest
  } = props

  // Slot count is locked at first render; subsequent renders must keep
  // `colors.length` constant so the hook order (one `useSharedValue` per slot
  // below) stays stable. `locations` presence is similarly locked because we
  // allocate its shared-value table on the same path.
  const slotCountRef = useRef(colors.length)
  const hasLocationsRef = useRef(locations !== undefined)
  // Plain boolean for the worklet below. A ref's `.current` must not be read
  // on the UI thread — the worklet runtime clones the ref object once, so a
  // later write would be invisible there. Presence is locked at mount, so the
  // value cannot change after the first render.
  const hasLocations = hasLocationsRef.current

  if (__DEV__) {
    if (slotCountRef.current !== colors.length) {
      throw new Error(
        `[inertia-gradients] colors length changed from ${slotCountRef.current} to ${colors.length} — colors length is locked at mount; remount via key={...} to resize.`,
      )
    }
    if (hasLocationsRef.current !== (locations !== undefined)) {
      throw new Error(
        `[inertia-gradients] locations presence changed — locations must be either always present or always absent (locked at mount).`,
      )
    }
    if (locations !== undefined && locations.length !== slotCountRef.current) {
      throw new Error(
        `[inertia-gradients] locations length (${locations.length}) must match colors length (${slotCountRef.current}).`,
      )
    }
  }

  // `initial: false` means "start at the animate target — no mount animation".
  // `initial: {...}` overrides the static prop with explicit initial values.
  // `initial: undefined` (default) seeds from the static props.
  const seedSource = initial === false ? animate : (initial ?? undefined)
  const seedColors = seedSource?.colors ?? colors
  const seedStart = seedSource?.start ?? start
  const seedEnd = seedSource?.end ?? end
  const seedLocations = seedSource?.locations ?? locations

  // Loop-of-hooks pattern: safe because slotCountRef enforces a constant
  // length. ESLint can't see the invariant, so we suppress per call site.
  const colorSvs: SharedValue<string>[] = []
  for (let i = 0; i < slotCountRef.current; i++) {
    // Slot `i` is in-bounds for `colors` by the length lock, but TS sees a
    // generic `readonly string[]` index so coerce via a non-null fallback.
    // eslint-disable-next-line react-hooks/rules-of-hooks
    colorSvs.push(useSharedValue<string>(seedColors[i] ?? colors[i] ?? ''))
  }

  const startX = useSharedValue(seedStart.x)
  const startY = useSharedValue(seedStart.y)
  const endX = useSharedValue(seedEnd.x)
  const endY = useSharedValue(seedEnd.y)

  const locationSvs: SharedValue<number>[] = []
  for (let i = 0; i < slotCountRef.current; i++) {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    locationSvs.push(useSharedValue<number>(seedLocations?.[i] ?? 0))
  }

  const isDriven = (key: keyof LinearGradientAnimate) =>
    seedSource?.[key] !== undefined || animate?.[key] !== undefined
  useStaticSync(colors.join('|'), isDriven('colors'), () => {
    colorSvs.forEach((sv, i) => {
      sv.value = colors[i] ?? ''
    })
  })
  useStaticSync(`${start.x},${start.y}`, isDriven('start'), () => {
    startX.value = start.x
    startY.value = start.y
  })
  useStaticSync(`${end.x},${end.y}`, isDriven('end'), () => {
    endX.value = end.x
    endY.value = end.y
  })
  useStaticSync(locations?.join('|'), isDriven('locations'), () => {
    locationSvs.forEach((sv, i) => {
      sv.value = locations?.[i] ?? 0
    })
  })

  const reduce = useShouldReduceMotion()
  const reducedLastRunRef = useRef(false)
  const restartsLoops = () => reducedLastRunRef.current && !reduce

  // Serialize targets into scalar keys so effects re-run on value change, not
  // on every parent re-render (a fresh `animate` literal each render is the
  // common case in callers).
  const colorsKey = animate?.colors ? animate.colors.join('|') : ''
  const startKey = animate?.start ? `${animate.start.x},${animate.start.y}` : ''
  const endKey = animate?.end ? `${animate.end.x},${animate.end.y}` : ''
  const locationsKey = animate?.locations ? animate.locations.join('|') : ''

  // Effects below key on this signature, not on the `transition` object. A
  // parent that re-renders with an inline `transition={{ ... }}` literal makes
  // a new object each time; keying on identity re-fired every effect and
  // restarted the in-flight animation from its current value with the full
  // duration. The signature only changes when the config itself changes.
  const transitionSig = stableSig(transition)

  const animateColors = animate?.colors
  const animateStart = animate?.start
  const animateEnd = animate?.end
  const animateLocations = animate?.locations

  useEffect(() => {
    if (!animateColors) return
    const cfg = reduce ? NO_ANIMATION : pickTransition(transition, 'colors')
    for (let i = 0; i < colorSvs.length; i++) {
      const target = animateColors[i] ?? colors[i] ?? ''
      const seed = seedColors[i] ?? colors[i] ?? ''
      startAnimation(colorSvs[i]!, cfg, target, seed, restartsLoops())
    }
    // colorSvs / colors are stable across renders by the length-lock above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colorsKey, reduce, transitionSig])

  useEffect(() => {
    if (!animateStart) return
    const cfg = reduce ? NO_ANIMATION : pickTransition(transition, 'start')
    startAnimation(startX, cfg, animateStart.x, seedStart.x, restartsLoops())
    startAnimation(startY, cfg, animateStart.y, seedStart.y, restartsLoops())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startKey, reduce, transitionSig])

  useEffect(() => {
    if (!animateEnd) return
    const cfg = reduce ? NO_ANIMATION : pickTransition(transition, 'end')
    startAnimation(endX, cfg, animateEnd.x, seedEnd.x, restartsLoops())
    startAnimation(endY, cfg, animateEnd.y, seedEnd.y, restartsLoops())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endKey, reduce, transitionSig])

  useEffect(() => {
    if (!animateLocations) return
    const cfg = reduce ? NO_ANIMATION : pickTransition(transition, 'locations')
    for (let i = 0; i < locationSvs.length; i++) {
      const target = animateLocations[i]
      if (target !== undefined) {
        const seed = seedLocations?.[i] ?? 0
        startAnimation(locationSvs[i]!, cfg, target, seed, restartsLoops())
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locationsKey, reduce, transitionSig])

  // Declared after the effects that read the ref, because effects run in order.
  useEffect(() => {
    reducedLastRunRef.current = reduce
  }, [reduce])

  const animatedProps = useAnimatedProps(() => {
    'worklet'
    // The native Android view reads processed colors only. On iOS the native
    // view converts the strings itself, and on a React render the
    // expo-linear-gradient wrapper processes them.
    const colorsOut = new Array<string | number>(colorSvs.length)
    for (let i = 0; i < colorSvs.length; i++) {
      const color = colorSvs[i]!.value
      colorsOut[i] = ANIMATES_NATIVE_VIEW ? processColor(color) : color
    }
    const out: {
      colors: (string | number)[]
      start?: GradientPoint
      end?: GradientPoint
      startPoint?: NativePoint
      endPoint?: NativePoint
      locations?: number[]
    } = { colors: colorsOut }
    if (SENDS_NATIVE_POINTS) {
      out.startPoint = [startX.value, startY.value]
      out.endPoint = [endX.value, endY.value]
    }
    if (!ANIMATES_NATIVE_VIEW) {
      out.start = { x: startX.value, y: startY.value }
      out.end = { x: endX.value, y: endY.value }
    }
    if (hasLocations) {
      const locsOut = new Array<number>(locationSvs.length)
      for (let i = 0; i < locationSvs.length; i++)
        locsOut[i] = locationSvs[i]!.value
      out.locations = locsOut
    }
    return out
  })

  if (DRAWS_CSS_GRADIENT) {
    // `dither` is an Android option of the native view.
    const { dither: _dither, ...viewProps } = rest
    return (
      <WebGradient
        {...viewProps}
        colorSvs={colorSvs}
        locationSvs={locationSvs}
        hasLocations={hasLocations}
        startX={startX}
        startY={startY}
        endX={endX}
        endY={endY}
      />
    )
  }

  if (AnimatedNativeLinearGradient) {
    const { style, children, dither, ...viewProps } = rest
    return (
      <View {...viewProps} style={style}>
        <AnimatedNativeLinearGradient
          animatedProps={animatedProps as never}
          colors={colors.map((color) => processColor(color))}
          startPoint={[start.x, start.y]}
          endPoint={[end.x, end.y]}
          locations={locations}
          borderRadii={borderRadiiOf(style)}
          dither={dither}
          style={StyleSheet.absoluteFill}
        />
        {children}
      </View>
    )
  }

  return (
    <AnimatedLinearGradient
      // `animatedProps` overrides the static `colors` / `start` / `end` /
      // `locations` each frame; the static props below are the first-render
      // seeds so the gradient renders before the first effect tick. The cast
      // sheds Reanimated's strict-tuple constraint that the worklet's return
      // type can't express — the runtime value is the same shape.
      animatedProps={animatedProps as never}
      colors={colors}
      start={start}
      end={end}
      locations={locations as never}
      {...rest}
    />
  )
}
