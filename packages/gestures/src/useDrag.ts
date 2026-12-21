import { useMemo } from 'react'
import {
  usePanGesture,
  type PanGesture,
  type PanGestureConfig,
} from 'react-native-gesture-handler'
import {
  runOnJS,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated'
import {
  applyBounds,
  buildReleaseAnimation,
  useShouldReduceMotion,
  useTranslateStyle,
  type TranslateStyle,
} from '@rootnative/inertia'
import { SNAP } from './snap'
import { useLatestCallback } from './useLatestCallback'
import type { DragConstraints, DragOptions } from './types'

export interface UseDragResult {
  /** Pan gesture to pass to a `<GestureDetector>`. */
  gesture: PanGesture
  /**
   * Animated style fragment for the dragged Motion primitive's `style` prop.
   * Stable across renders.
   *
   * This owns the whole `transform` key. Do not stack a second transform style
   * beside it — `transform` is one key in React Native, so the later style
   * replaces this one instead of merging, and the drag silently stops
   * following the finger. Nest another animated view, or build one style from
   * `dragX` / `dragY` with `useInterpolatedStyle`, to add a transform.
   */
  animatedStyle: TranslateStyle
  /** Current x translation in pixels. UI-thread shared value. */
  dragX: SharedValue<number>
  /** Current y translation in pixels. UI-thread shared value. */
  dragY: SharedValue<number>
  /** True while the gesture is active. */
  isDragging: SharedValue<boolean>
}

/**
 * Drag a Motion primitive with `react-native-gesture-handler`'s pan gesture.
 *
 * The hook owns a pair of shared values (`dragX`, `dragY`) and a `Pan`
 * gesture that updates them on the UI thread. The returned `animatedStyle`
 * is a self-contained `transform: [{ translateX }, { translateY }]` fragment;
 * stack it onto the dragged component without colliding with Motion's own
 * `animate` transforms.
 *
 * Usage:
 * ```tsx
 * const drag = useDrag({ axis: 'x', constraints: { left: -100, right: 100 } })
 * return (
 *   <GestureDetector gesture={drag.gesture}>
 *     <Motion.View style={drag.animatedStyle} />
 *   </GestureDetector>
 * )
 * ```
 */
export function useDrag(options: DragOptions = {}): UseDragResult {
  const {
    axis = 'both',
    constraints,
    elastic = 0,
    onDragStart,
    onDragEnd,
    onRelease,
  } = options

  const dragX = useSharedValue(0)
  const dragY = useSharedValue(0)
  const startX = useSharedValue(0)
  const startY = useSharedValue(0)
  const isDragging = useSharedValue(false)

  // Snapshot scalars into local consts so the Pan handlers (worklets) capture
  // primitives, not the closing `options` object — a fresh `options` literal
  // each render would otherwise force a new gesture identity.
  const lockX = axis !== 'y'
  const lockY = axis !== 'x'
  const left = constraints?.left
  const right = constraints?.right
  const top = constraints?.top
  const bottom = constraints?.bottom
  const elasticCoef = elastic
  // `<MotionConfig reducedMotion>` reaches the release: a reduced release
  // lands at once.
  const reduce = useShouldReduceMotion()

  // JS-thread callbacks are read through stable wrappers so an inline arrow
  // in `options` does not rebuild the gesture every render. `onRelease` is a
  // worklet and stays a direct dependency — it must be captured by the
  // gesture worklet as-is, since there is no ref on the UI thread.
  const hasDragStart = onDragStart !== undefined
  const hasDragEnd = onDragEnd !== undefined
  const fireDragStart = useLatestCallback(onDragStart)
  const fireDragEnd = useLatestCallback(onDragEnd)

  const config = useMemo<PanGestureConfig>(
    () => ({
      onActivate: () => {
        'worklet'
        startX.value = dragX.value
        startY.value = dragY.value
        isDragging.value = true
        if (hasDragStart) runOnJS(fireDragStart)()
      },
      onUpdate: (e) => {
        'worklet'
        if (lockX) {
          dragX.value = applyBounds(
            startX.value + e.translationX,
            left,
            right,
            elasticCoef,
          )
        }
        if (lockY) {
          dragY.value = applyBounds(
            startY.value + e.translationY,
            top,
            bottom,
            elasticCoef,
          )
        }
      },
      onDeactivate: (e) => {
        'worklet'
        isDragging.value = false
        const x = dragX.value
        const y = dragY.value
        const vx = e.velocityX
        const vy = e.velocityY
        let releasedX = false
        let releasedY = false
        if (onRelease) {
          const result = onRelease({ x, y, velocity: { x: vx, y: vy } })
          if (result) {
            // Decay ignores `toValue` (it has no target); spring/timing/no-animation
            // use it. Build per axis off the SV's current position when no `to`
            // is given (decay branch), the destination otherwise.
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
        // An elastic overshoot that gets no release transition springs back
        // to the nearest bound with the release velocity. Without this it
        // stays stretched past `constraints` until the next drag.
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
        if (hasDragEnd) {
          runOnJS(fireDragEnd)({ x, y, velocity: { x: vx, y: vy } })
        }
      },
    }),
    [
      lockX,
      lockY,
      left,
      right,
      top,
      bottom,
      elasticCoef,
      reduce,
      hasDragStart,
      hasDragEnd,
      fireDragStart,
      fireDragEnd,
      onRelease,
      dragX,
      dragY,
      startX,
      startY,
      isDragging,
    ],
  )

  const gesture = usePanGesture(config)

  const animatedStyle = useTranslateStyle(dragX, dragY)

  return { gesture, animatedStyle, dragX, dragY, isDragging }
}

export type { DragConstraints, DragOptions }
