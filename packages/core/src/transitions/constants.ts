import { ReduceMotion } from 'react-native-reanimated'

/**
 * The `reduceMotion` value of each Reanimated driver that Inertia builds
 * (`withSpring`, `withTiming`, `withDecay`, `withSequence`, `withRepeat`,
 * `withDelay`, and the `layout` builder). Inertia makes the reduced-motion
 * decision alone, through `<MotionConfig reducedMotion>`: a gated path
 * resolves to `no-animation` and builds no driver. A driver with no
 * `reduceMotion` reads Reanimated's own copy of the OS setting when it starts,
 * so `reducedMotion="never"` snapped on native while the OS setting was on.
 */
export const DRIVER_REDUCE_MOTION = ReduceMotion.Never

/**
 * Default `duration` for a `timing` transition that does not set one, in ms.
 * Shared by the JS-thread resolver (`resolve.ts`) and the UI-thread builder
 * (`runtime.ts`) so the two paths cannot drift apart.
 */
export const DEFAULT_TIMING_DURATION = 250

/**
 * Default `duration` for a `timing` layout transition (`layout` prop and
 * `layoutId` shared-element legs), in ms. Layout moves cover more distance
 * than a property tween, so the default is longer than
 * `DEFAULT_TIMING_DURATION`.
 */
export const DEFAULT_LAYOUT_DURATION = 300
