import { useMemo } from 'react'
import {
  usePanGesture,
  type PanGesture,
  type PanGestureConfig,
} from 'react-native-gesture-handler'
import {
  ReduceMotion,
  useSharedValue,
  withDecay,
  type SharedValue,
} from 'react-native-reanimated'
import {
  useShouldReduceMotion,
  useTranslateStyle,
  type TranslateStyle,
} from '@rootnative/inertia'
import type { DragConstraints } from './types'

export interface PanOptions {
  /**
   * Translation bounds. Each side is optional; out-of-bounds motion during
   * the active gesture and during the post-release decay is hard-clamped
   * (Reanimated's `withDecay` `clamp` param). Decay-style overshoot is not
   * supported here — for rubber-banded bounds, prefer `useDrag` with
   * `elastic`.
   *
   * A new value applies from the next pan. An element at rest outside the new
   * bounds stays there, and jumps at the first move of the next pan. To move
   * it at once, write `panX` / `panY` when you change the bounds, for example
   * after a rotate changes the size of the measured area.
   */
  constraints?: DragConstraints
  /**
   * Deceleration applied to the post-release momentum. Higher = momentum
   * dies faster. Reanimated default is `0.998`; lower values feel more
   * "slippy". Range: roughly `0.99` (slow) to `0.999` (long glide).
   */
  deceleration?: number
  /**
   * Disable the post-release momentum entirely. Defaults to `false` — pan
   * coasts after release. Set to `true` for a hard stop on release (drag-like
   * behavior).
   */
  disableMomentum?: boolean
}

export interface UsePanResult {
  /** Pan gesture to pass to a `<GestureDetector>`. */
  gesture: PanGesture
  /**
   * Stable animated `transform` style. This owns the whole `transform` key —
   * a second transform style in the same array replaces it rather than merging
   * with it. Nest another animated view, or build one style from `panX` /
   * `panY` with `useInterpolatedStyle`, to add a transform of your own.
   */
  animatedStyle: TranslateStyle
  /** Live x translation, persistent across gestures. */
  panX: SharedValue<number>
  /** Live y translation, persistent across gestures. */
  panY: SharedValue<number>
  /** True while the user is actively panning. Decay phase reads `false`. */
  isPanning: SharedValue<boolean>
}

/**
 * Camera-pan-style drag with momentum on release. Translation persists
 * across separate pan gestures (the next pan starts from the current
 * position, not zero), and on release the translation continues to glide
 * via Reanimated's `withDecay` until friction stops it.
 *
 * Use for map / zoom-canvas / large-image navigation. For dragging an
 * element to a position with no momentum, use `useDrag` instead.
 */
export function usePan(options: PanOptions = {}): UsePanResult {
  const { constraints, deceleration, disableMomentum = false } = options
  // `<MotionConfig reducedMotion>` reaches the release: under reduced motion
  // the pan stops where the finger left it, with no momentum.
  const reduce = useShouldReduceMotion()
  const noMomentum = disableMomentum || reduce

  const panX = useSharedValue(0)
  const panY = useSharedValue(0)
  const startX = useSharedValue(0)
  const startY = useSharedValue(0)
  const isPanning = useSharedValue(false)

  const left = constraints?.left
  const right = constraints?.right
  const top = constraints?.top
  const bottom = constraints?.bottom
  const decel = deceleration

  const config = useMemo<PanGestureConfig>(
    () => ({
      onActivate: () => {
        'worklet'
        startX.value = panX.value
        startY.value = panY.value
        isPanning.value = true
      },
      onUpdate: (e) => {
        'worklet'
        panX.value = clamp(startX.value + e.translationX, left, right)
        panY.value = clamp(startY.value + e.translationY, top, bottom)
      },
      onDeactivate: (e) => {
        'worklet'
        isPanning.value = false
        if (noMomentum) return
        const clampX = boundsTuple(left, right)
        const clampY = boundsTuple(top, bottom)
        panX.value = withDecay(decayConfig(e.velocityX, decel, clampX))
        panY.value = withDecay(decayConfig(e.velocityY, decel, clampY))
      },
      onFinalize: () => {
        'worklet'
        isPanning.value = false
      },
    }),
    [
      left,
      right,
      top,
      bottom,
      decel,
      noMomentum,
      panX,
      panY,
      startX,
      startY,
      isPanning,
    ],
  )

  const gesture = usePanGesture(config)

  const animatedStyle = useTranslateStyle(panX, panY)

  return { gesture, animatedStyle, panX, panY, isPanning }
}

/**
 * Hard-clamp `value` between `min` and `max`. Either bound may be undefined
 * to leave that side unbounded. Worklet — UI thread.
 */
function clamp(
  value: number,
  min: number | undefined,
  max: number | undefined,
): number {
  'worklet'
  if (min !== undefined && value < min) return min
  if (max !== undefined && value > max) return max
  return value
}

/**
 * Build the `clamp` tuple Reanimated's `withDecay` expects, or `undefined`
 * when the axis is unbounded. `withDecay` requires both ends present, so a
 * one-sided constraint is widened with `±Infinity`.
 */
function boundsTuple(
  min: number | undefined,
  max: number | undefined,
): [number, number] | undefined {
  'worklet'
  if (min === undefined && max === undefined) return undefined
  return [min ?? Number.NEGATIVE_INFINITY, max ?? Number.POSITIVE_INFINITY]
}

function decayConfig(
  velocity: number,
  deceleration: number | undefined,
  clamp: [number, number] | undefined,
) {
  'worklet'
  // Inertia decides reduced motion (the gate above), so the driver doesn't
  // read the OS setting a second time.
  const cfg: {
    velocity: number
    deceleration?: number
    clamp?: [number, number]
    reduceMotion: ReduceMotion
  } = {
    velocity,
    reduceMotion: ReduceMotion.Never,
  }
  if (deceleration !== undefined) cfg.deceleration = deceleration
  if (clamp !== undefined) cfg.clamp = clamp
  return cfg
}
