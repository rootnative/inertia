import { useEffect, useRef } from 'react'
import {
  cancelAnimation,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated'
import {
  resolveNamedTransition,
  useNamedTransitions,
  useShouldReduceMotion,
} from '../config'
import {
  repeatIterationsOf,
  resolveTransition,
  stableSig,
} from '../transitions'
import { type TransitionConfig, type TransitionInput } from '../types'

export interface UseAnimationOptions {
  /**
   * The value to start from on mount. The first run then animates
   * `from → target`, and a loop runs from `from` each turn. When reduced
   * motion turns off, an endless loop starts again from it. Read once, on
   * mount; a later change does nothing. Defaults to `target`.
   */
  from?: number
}

function isEndless(cfg: TransitionConfig): boolean {
  if (cfg.type === 'no-animation' || cfg.type === 'decay') return false
  return !Number.isFinite(repeatIterationsOf(cfg.repeat))
}

/**
 * Drive a `SharedValue<number>` toward `target` with **any** transition shape
 * — spring, timing, decay, or no-animation — or a `TransitionName` registered
 * on the nearest `<MotionConfig transitions>`. The general-purpose value-layer
 * hook: reach for it when you need raw `useSharedValue + useEffect + withX`
 * outside the declarative `animate` flow.
 *
 * Re-runs whenever `target` changes shape (`target` is in the dep array) or
 * the transition signature changes (kept stable via JSON-style hashing).
 * Reduced motion (via `<MotionConfig reducedMotion>`) collapses the
 * transition to `no-animation` so the value snaps instead of interpolating.
 *
 * **Spring shorthand.** Prefer [`useSpring`](./useSpring) when you only want
 * spring physics — it accepts the same `tension`/`friction`/`mass` config and
 * also supports a `SharedValue<number>` as the target (UI-thread reactive
 * source). `useAnimation` is JS-thread-driven only.
 *
 * **Start value.** The value starts at `target`, so the first run moves
 * nothing. Pass `{ from }` to start somewhere else: the first run animates
 * `from → target`, like `initial` on a `Motion.*` primitive. `from` is read
 * once, on mount.
 *
 * **Loops.** Repeat is part of `TransitionConfig` and flows through
 * untouched. Reanimated runs each turn of a loop from the value at its
 * start, so a loop needs `from`: `useAnimation(1, loop)` runs from 1 to 1,
 * and `useAnimation(1, loop, { from: 0 })` runs from 0 to 1 each turn.
 *
 * @example
 * ```ts
 * // Toggle progress (Switch / Checkbox / Radio).
 * const progress = useAnimation(isChecked ? 1 : 0, {
 *   type: 'spring',
 *   tension: 380,
 *   friction: 33,
 * })
 *
 * // Float a TextField label when the value becomes non-empty.
 * const floated = useAnimation(hasValue ? 1 : 0, {
 *   type: 'timing',
 *   duration: 150,
 * })
 *
 * // Indeterminate progress slider (loops forever, snaps back): start at 0.
 * const slide = useAnimation(
 *   1,
 *   {
 *     type: 'timing',
 *     duration: 1800,
 *     repeat: { count: 'infinite', alternate: false },
 *   },
 *   { from: 0 },
 * )
 * ```
 */
export function useAnimation(
  target: number,
  transition?: TransitionInput,
  options?: UseAnimationOptions,
): SharedValue<number> {
  const output = useSharedValue<number>(options?.from ?? target)
  const fromRef = useRef(options?.from)
  const reducedLastRunRef = useRef(false)
  const shouldReduceMotion = useShouldReduceMotion()
  const resolved = resolveNamedTransition(transition, useNamedTransitions())
  const cfgSig = stableSig(resolved)

  useEffect(() => {
    const cfg = shouldReduceMotion
      ? ({ type: 'no-animation' } as const)
      : (resolved ?? ({ type: 'spring' } as const))
    // Reduced motion left a loop at its target, where a turn doesn't move.
    const from = fromRef.current
    if (reducedLastRunRef.current && from !== undefined && isEndless(cfg)) {
      output.value = from
    }
    reducedLastRunRef.current = shouldReduceMotion
    output.value = resolveTransition(cfg, target) as never
    // `output` is identity-stable per hook instance.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, cfgSig, shouldReduceMotion])

  // Cancel the in-flight animation on unmount so an infinite-repeat or
  // still-settling `withX` doesn't keep ticking against an orphaned value.
  // `output` is identity-stable per hook instance and owned here.
  useEffect(
    () => () => cancelAnimation(output),
    // `output` is identity-stable per hook instance (Reanimated guarantee).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  return output
}
