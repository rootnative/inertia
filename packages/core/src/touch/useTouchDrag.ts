import { useMemo, useRef } from 'react'
import {
  PanResponder,
  type PanResponderGestureState,
  type PanResponderInstance,
} from 'react-native'
import { useSharedValue, type SharedValue } from 'react-native-reanimated'
import { useShouldReduceMotion } from '../config'
import { buildReleaseAnimation } from '../transitions'
import {
  useTranslateStyle,
  type TranslateStyle,
} from '../values/useTranslateStyle'
import { applyBounds } from './applyBounds'
import type { TransitionConfig } from '../types'

/** A release under reduced motion: the value lands at its target at once. */
const SNAP: TransitionConfig = { type: 'no-animation' }

/**
 * Same drag-result shape as `useDrag` from `@rootnative/inertia-gestures`,
 * minus the `gesture` field (PanResponder spreads handlers, no
 * `<GestureDetector>` wrapper). The shared values + animatedStyle are
 * interchangeable across both hooks; consumers can swap implementations
 * without touching their `useAnimatedStyle` consumers.
 */
export interface UseTouchDragResult {
  /** Spread onto a `View` / `Pressable` to install the pan responder. */
  panHandlers: PanResponderInstance['panHandlers']
  /** Stable animated `transform` style. */
  animatedStyle: TranslateStyle
  /** Live x translation, persistent across gestures. */
  dragX: SharedValue<number>
  /** Live y translation, persistent across gestures. */
  dragY: SharedValue<number>
  /** True while the gesture is active. */
  isDragging: SharedValue<boolean>
}

/**
 * Release transition shape for PanResponder's JS-thread `onRelease`. Mirrors
 * the gesture-handler adapter's `ReleaseTransition` but with `to` typed as
 * required for spring/timing/no-animation (decay omits it).
 */
export type TouchReleaseTransition =
  | (TransitionConfig & { type: 'spring'; to: number })
  | (TransitionConfig & { type: 'timing'; to: number })
  | (TransitionConfig & { type: 'decay' })
  | (TransitionConfig & { type: 'no-animation'; to: number })

export interface TouchReleaseInfo {
  x: number
  y: number
  velocity: { x: number; y: number }
}

export interface TouchReleaseResult {
  x?: TouchReleaseTransition
  y?: TouchReleaseTransition
}

export interface UseTouchDragOptions {
  /**
   * Restrict the drag to one axis. Defaults to `'both'`. When `'x'` is set
   * the y-axis shared value never updates (and vice versa); velocity is
   * still reported on both for `onDragEnd`.
   */
  axis?: 'x' | 'y' | 'both'
  /**
   * Travel bounds (px from resting). Each side is independently optional.
   * Out-of-bounds values clamp to the limit unless `elastic > 0`.
   *
   * A new value applies from the next drag. An element at rest outside the
   * new bounds stays there, and jumps at the first move of the next drag. To
   * move it at once, write `dragX` / `dragY` when you change the bounds, for
   * example after a rotate changes the width of a measured track.
   */
  constraints?: {
    left?: number
    right?: number
    top?: number
    bottom?: number
  }
  /**
   * Rubber-band coefficient applied to overshoot past `constraints`. `0`
   * (default) hard-clamps; `0.2`-`0.4` is a typical Framer-Motion feel. On
   * release, an overshoot springs back to the nearest bound with the release
   * velocity, unless `onRelease` returns a transition for that axis.
   */
  elastic?: number
  /**
   * Fires when the user starts dragging. JS thread.
   */
  onDragStart?: () => void
  /**
   * Fires when the user releases or the gesture terminates. JS thread.
   *
   * Velocity is in px/sec to match the `@rootnative/inertia-gestures` API
   * (PanResponder's native `vx` / `vy` are px/ms; the hook normalizes).
   */
  onDragEnd?: (info: TouchReleaseInfo) => void
  /**
   * Optional release-animation callback. Return per-axis release transitions
   * to animate the SVs to a settled position via Inertia's transition
   * resolver — spring snap-to-tick, decay with bounds, timing settle. Omit
   * an axis (or return nothing) to leave that SV where it landed, or, after
   * an `elastic` overshoot, to spring it back inside `constraints`.
   *
   * Unlike the gesture-handler version, this callback runs on the **JS
   * thread** (PanResponder is JS-only). The returned transitions still drive
   * UI-thread animations via Reanimated — only the decision logic is JS-side.
   */
  onRelease?: (info: TouchReleaseInfo) => TouchReleaseResult | void
}

/**
 * PanResponder-backed drag hook. Pointer-equivalent of `useDrag` from
 * `@rootnative/inertia-gestures`, with two differences:
 *
 *   1. No `react-native-gesture-handler` peer dep required — PanResponder is
 *      built into React Native, so this lives in core.
 *   2. Returns `panHandlers` to spread on a `View` instead of a `gesture` to
 *      plug into `<GestureDetector>`. Not on a `Pressable`: it spreads its
 *      own responder handlers after yours, and they replace the pan handlers.
 *
 * Use this when:
 *   - You want key steps alongside drag (a slider with arrow-key step,
 *     a scrollbar with `PageUp` / `PageDown`). PanResponder composes
 *     cleanly with `onKeyDown`; gesture-handler doesn't surface keyboard.
 *     `onKeyDown` fires on web. On Android it fires only when the app turns
 *     on React Native's `enableKeyEvents` feature flag; iOS sends no key
 *     events.
 *   - You don't want to take `react-native-gesture-handler` as a dependency
 *     (smaller bundle, simpler install).
 *
 * Skip this when:
 *   - You're already using `react-native-gesture-handler` elsewhere (use
 *     `useDrag` from `@rootnative/inertia-gestures` for consistency and
 *     better worklet-thread fidelity on release velocity).
 *   - You need momentum semantics like the gesture-handler `usePan` —
 *     PanResponder's release velocity is JS-thread and slightly less precise.
 *
 * @example
 * ```tsx
 * import { useTouchDrag } from '@rootnative/inertia/touch'
 *
 * function Slider({ ticks }: { ticks: number[] }) {
 *   const drag = useTouchDrag({
 *     axis: 'x',
 *     constraints: { left: 0, right: 280 },
 *     onRelease: (e) => {
 *       const snap = nearestTick(e.x, ticks)
 *       return { x: { type: 'spring', to: snap, velocity: e.velocity.x } }
 *     },
 *   })
 *
 *   return (
 *     <Motion.View
 *       style={[styles.thumb, drag.animatedStyle]}
 *       {...drag.panHandlers}
 *     />
 *   )
 * }
 * ```
 */
export function useTouchDrag(
  options: UseTouchDragOptions = {},
): UseTouchDragResult {
  const { axis = 'both', constraints, elastic = 0 } = options

  const dragX = useSharedValue(0)
  const dragY = useSharedValue(0)
  const startX = useSharedValue(0)
  const startY = useSharedValue(0)
  const isDragging = useSharedValue(false)

  // Snapshot scalars into local consts so the responder callbacks close over
  // primitives, not the `options` literal — a fresh `options` each render
  // would otherwise force the PanResponder identity to change.
  const lockX = axis !== 'y'
  const lockY = axis !== 'x'
  const left = constraints?.left
  const right = constraints?.right
  const top = constraints?.top
  const bottom = constraints?.bottom
  const elasticCoef = elastic

  // Callbacks are read through a ref at call time, so an inline arrow in
  // `options` does not rebuild the PanResponder every render. PanResponder
  // callbacks run on the JS thread, so a ref read is safe here.
  const callbacksRef = useRef(options)
  callbacksRef.current = options
  // Read at release time too, so a change of `<MotionConfig reducedMotion>`
  // reaches the next release without a new PanResponder.
  const reduceRef = useRef(false)
  reduceRef.current = useShouldReduceMotion()

  const responder = useMemo(
    () => buildResponder(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lockX, lockY, left, right, top, bottom, elasticCoef],
  )

  // Hoisted out of the inline `useMemo` factory to keep the dep list readable
  // and avoid re-declaring closure helpers each render.
  function buildResponder(): PanResponderInstance {
    const handleEnd = (g: PanResponderGestureState) => {
      isDragging.value = false
      const x = dragX.value
      const y = dragY.value
      // PanResponder velocity is px/ms; multiply to match the
      // `@rootnative/inertia-gestures` API (px/sec from gesture-handler).
      const vx = g.vx * 1000
      const vy = g.vy * 1000
      const { onRelease, onDragEnd } = callbacksRef.current
      const reduce = reduceRef.current
      let releasedX = false
      let releasedY = false
      if (onRelease) {
        const result = onRelease({ x, y, velocity: { x: vx, y: vy } })
        if (result) {
          if (result.x && lockX) {
            const toX = 'to' in result.x ? result.x.to : x
            dragX.value = buildReleaseAnimation(
              reduce ? SNAP : result.x,
              toX,
            ) as unknown as number
            releasedX = true
          }
          if (result.y && lockY) {
            const toY = 'to' in result.y ? result.y.to : y
            dragY.value = buildReleaseAnimation(
              reduce ? SNAP : result.y,
              toY,
            ) as unknown as number
            releasedY = true
          }
        }
      }
      // An elastic overshoot that gets no release transition springs back to
      // the nearest bound with the release velocity. Without this it stays
      // stretched past `constraints` until the next drag.
      if (lockX && !releasedX) {
        const restX = applyBounds(x, left, right, 0)
        if (restX !== x) {
          dragX.value = buildReleaseAnimation(
            reduce ? SNAP : { type: 'spring', velocity: vx },
            restX,
          ) as unknown as number
        }
      }
      if (lockY && !releasedY) {
        const restY = applyBounds(y, top, bottom, 0)
        if (restY !== y) {
          dragY.value = buildReleaseAnimation(
            reduce ? SNAP : { type: 'spring', velocity: vy },
            restY,
          ) as unknown as number
        }
      }
      if (onDragEnd) onDragEnd({ x, y, velocity: { x: vx, y: vy } })
    }

    return PanResponder.create({
      // Always claim the start so taps that turn into drags don't slip
      // through to a parent ScrollView. Consumers can compose their own
      // capture predicates by wrapping the returned `panHandlers`.
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        startX.value = dragX.value
        startY.value = dragY.value
        isDragging.value = true
        callbacksRef.current.onDragStart?.()
      },
      onPanResponderMove: (_e, g) => {
        if (lockX) {
          dragX.value = applyBounds(
            startX.value + g.dx,
            left,
            right,
            elasticCoef,
          )
        }
        if (lockY) {
          dragY.value = applyBounds(
            startY.value + g.dy,
            top,
            bottom,
            elasticCoef,
          )
        }
      },
      onPanResponderRelease: (_e, g) => handleEnd(g),
      onPanResponderTerminate: (_e, g) => handleEnd(g),
    })
  }

  const animatedStyle = useTranslateStyle(dragX, dragY)

  return {
    panHandlers: responder.panHandlers,
    animatedStyle,
    dragX,
    dragY,
    isDragging,
  }
}
