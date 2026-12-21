import { useEffect, useMemo, useState } from 'react'
import {
  cancelAnimation,
  useAnimatedReaction,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated'
import {
  lookupNamedTransition,
  useNamedTransitions,
  useShouldReduceMotion,
} from '../config'
import { warnOnce } from '../internal/warnOnce'
import { DRIVER_REDUCE_MOTION } from '../transitions/constants'
import { springToReanimated } from '../transitions/spring'
import {
  type NamedTransitions,
  type SpringTransition,
  type TransitionName,
} from '../types'

/**
 * Animate a shared value toward `target` with spring physics, using the
 * library's react-spring vocabulary (`tension` / `friction` / `mass`).
 *
 * `target` may be a plain number or a `SharedValue<number>`. The plain-number
 * path drives the spring from a JS `useEffect`, so the animation re-runs on
 * every render where `target` changes. The shared-value path drives the
 * spring from a Reanimated reaction on the UI thread, so values produced by
 * gestures, scroll handlers, or other worklets flow through without bouncing
 * back to JS.
 *
 * Both call sites end up at the same `withSpring` invocation; the split is
 * just about which thread observes the source change.
 *
 * `config` also accepts a `TransitionName` registered on the nearest
 * `<MotionConfig transitions>`. Because this hook is spring-only, the name
 * must resolve to a spring config — a name registered as timing / decay /
 * no-animation warns in dev and falls back to the default spring (reach for
 * `useAnimation` when the named transition's type should be honored).
 *
 * Reduced motion (via `<MotionConfig reducedMotion>`) is honoured: the output
 * is assigned the target directly, with no spring, on both paths.
 */
export function useSpring(
  target: number | SharedValue<number>,
  config?: SpringTransition | TransitionName,
): SharedValue<number> {
  const spring = resolveSpringInput(config, useNamedTransitions())
  const shouldReduceMotion = useShouldReduceMotion()
  // Reanimated config is rebuilt only when the public config object changes
  // shape. The worklet path reads this from JS-thread closure capture, which
  // is fine: it's the resolved config that's invariant across UI-thread
  // ticks, not a JS-thread reference that would go stale.
  const reanimConfig = useMemo(
    () => ({
      ...springToReanimated(spring ?? {}),
      reduceMotion: DRIVER_REDUCE_MOTION,
    }),
    // Keyed on the resolved primitive fields rather than the `config` object
    // identity: callers routinely pass a fresh object literal each render, so
    // depending on `config` itself would rebuild the Reanimated config on
    // every render and defeat the memo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [spring?.tension, spring?.friction, spring?.mass, spring?.velocity],
  )

  const isSharedTarget = isSharedValue(target)
  // The seed is read on the first render only: nothing uses it after mount.
  // The Reanimated strict mode warns on a read during each later render, and
  // on native each read is a synchronous call to the UI thread. It allows a
  // read on the first render, and that read starts the first frame at the
  // target, which a seed set by the reaction would not.
  const [initial] = useState(() =>
    isSharedTarget ? target.value : (target as number),
  )
  const output = useSharedValue<number>(initial)

  // Plain-number path. The reaction below is a no-op when `target` is a
  // number, so this effect carries the change. Reading `target` directly in
  // the dep array means React drives the schedule; we don't have to babysit
  // a stale closure.
  useEffect(() => {
    if (isSharedTarget) return
    output.value = shouldReduceMotion
      ? (target as number)
      : withSpring(target as number, reanimConfig)
    // `output` is identity-stable per hook instance (Reanimated guarantee).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSharedTarget, target, reanimConfig, shouldReduceMotion])

  // SharedValue path. `useAnimatedReaction` runs the prepare worklet whenever
  // its returned value changes; we read `.value` off the target SV and pipe
  // it through `withSpring` on the UI thread. When the target is a plain
  // number we never declare a source so the reaction is inert (returns
  // `null`, never fires `react`).
  //
  // No dependency list: Reanimated 4.7 ignores one on native and warns in
  // development. Reanimated builds the list from the closures of the two
  // worklets, so a caller that swaps which shared value drives the spring
  // re-registers the reaction through `source`. A plain-number target maps
  // to `null`, so a changing number does not re-register the inert reaction.
  const source = isSharedTarget ? target : null
  useAnimatedReaction(
    () => {
      'worklet'
      if (source === null) return null
      return source.value
    },
    (next, prev) => {
      'worklet'
      if (next === null || next === prev) return
      output.value = shouldReduceMotion ? next : withSpring(next, reanimConfig)
    },
  )

  // Stop the in-flight spring when the owning component unmounts so its
  // worklet doesn't keep ticking against an orphaned value. `output` is
  // identity-stable per hook instance and owned here, so cancelling on
  // unmount is always safe.
  useEffect(
    () => () => cancelAnimation(output),
    // `output` is identity-stable per hook instance (Reanimated guarantee).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  return output
}

/**
 * Narrow the public `config` input to a spring config. Names resolve against
 * the registry; a name whose registered config isn't a spring can't drive
 * this hook, so it degrades to the default spring with a dev warning.
 */
function resolveSpringInput(
  config: SpringTransition | TransitionName | undefined,
  registry: NamedTransitions,
): SpringTransition | undefined {
  if (typeof config !== 'string') return config
  const cfg = lookupNamedTransition(config, registry)
  if (cfg.type === undefined || cfg.type === 'spring') return cfg
  warnOnce(
    `spring-only:${config}`,
    `[inertia] Named transition "${config}" resolves to type ` +
      `'${cfg.type}', but useSpring / useBooleanSpring are spring-only — ` +
      `falling back to the default spring. Use useAnimation to honor ` +
      `non-spring named transitions.`,
  )
  return undefined
}

function isSharedValue(v: unknown): v is SharedValue<number> {
  // SharedValues are plain objects with a single `value` accessor — there is
  // no public constructor or instanceof check. Reading `'value' in v` on any
  // POJO would also pass, but the hook's call site already narrows the type;
  // this guard exists to dispatch between the two implementation paths, not
  // to validate untrusted input.
  return (
    typeof v === 'object' &&
    v !== null &&
    'value' in (v as Record<string, unknown>)
  )
}
