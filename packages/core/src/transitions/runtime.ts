import {
  Easing,
  withDecay,
  withSpring,
  withTiming,
} from 'react-native-reanimated'
import { DEFAULT_TIMING_DURATION, DRIVER_REDUCE_MOTION } from './constants'
import { unwrapEasingFactory } from './easing'
import { springToReanimated } from './spring'
import { type AnimationCallback } from './resolve'
import { type TransitionConfig } from '../types'

/**
 * Worklet-safe single-step animation builder. Mirrors a subset of
 * `resolveTransition` for the UI-thread path where the transition config is
 * picked at gesture-release time, not at render time.
 *
 * Supported: spring / timing / decay / no-animation, single-step only.
 * Not supported: sequences, top-level repeat, easing-function
 * auto-worklet-wrapping (pass an already-worklet easing if you need a custom
 * one — most release transitions don't).
 *
 * Use this from gesture worklets (`useDrag` / `usePan` release callbacks, or
 * any custom `Gesture.Pan().onEnd(() => ...)` worklet) to animate a shared
 * value with an Inertia transition without the JS round-trip that would lose
 * the release velocity.
 *
 * For decay transitions, `toValue` is ignored — decay decelerates from the
 * SV's current position via its own physics. Pass `0` if you don't have one.
 *
 * `callback`, when provided, fires once when the animation settles — the same
 * `(finished) => void` shape Reanimated's `with*` factories accept. It runs on
 * the UI thread, so bridge to JS with `runOnJS(...)` inside it. For
 * `no-animation` the callback fires synchronously with `finished: true`, since
 * a direct assignment has no settle point of its own.
 */
export function buildReleaseAnimation(
  transition: TransitionConfig,
  toValue: number,
  callback?: AnimationCallback,
): unknown {
  'worklet'
  if (transition.type === 'no-animation') {
    if (callback) callback(true, toValue)
    return toValue
  }
  if (transition.type === 'decay') {
    const cfg: {
      velocity: number
      deceleration?: number
      clamp?: [number, number]
      reduceMotion: typeof DRIVER_REDUCE_MOTION
    } = {
      velocity: transition.velocity ?? 0,
      reduceMotion: DRIVER_REDUCE_MOTION,
    }
    if (transition.deceleration !== undefined) {
      cfg.deceleration = transition.deceleration
    }
    if (transition.clamp !== undefined) cfg.clamp = transition.clamp
    return withDecay(cfg, callback as never)
  }
  if (transition.type === 'timing') {
    // Reanimated 4's `Easing.bezier(...)` returns an `EasingFunctionFactory`
    // rather than the function itself. Unwrap so consumers calling
    // `buildReleaseAnimation` from a gesture worklet don't have to.
    const e = transition.easing
    const easingFn = e ? unwrapEasingFactory(e) : Easing.inOut(Easing.ease)
    return withTiming(
      toValue,
      {
        duration: transition.duration ?? DEFAULT_TIMING_DURATION,
        easing: easingFn,
        reduceMotion: DRIVER_REDUCE_MOTION,
      },
      callback as never,
    )
  }
  return withSpring(
    toValue,
    { ...springToReanimated(transition), reduceMotion: DRIVER_REDUCE_MOTION },
    callback as never,
  )
}
