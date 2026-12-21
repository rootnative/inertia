import { useMemo, useRef } from 'react'
import { VARIANT_RUN, type VariantRunChannel } from '../internal/variantRun'
import { type TransitionToResult, type UseVariantsResult } from '../types'

/**
 * Build a controller for a variants map. The controller is the imperative
 * escape hatch — pass it to a Motion primitive via `controller={...}` and
 * call `controller.transitionTo('open')` from event handlers, async chains,
 * etc. The hook name mirrors the prop name (`variants`) so the relationship
 * is obvious.
 *
 * `transitionTo` returns `{ finished }`, a promise. It gives `true` when each
 * primitive that holds the controller has settled on the new variant, and
 * `false` when a newer call interrupts it. See `TransitionToResult` for each
 * rule.
 *
 * ```tsx
 * const controller = useVariants(variants, 'closed')
 * async function open() {
 *   if (await controller.transitionTo('open').finished) setOpened(true)
 * }
 * ```
 *
 * The controller is identity-stable across renders. State changes are
 * delivered to subscribers via `subscribe` — Motion primitives subscribe
 * internally and re-resolve `animate` on each transition.
 */
export function useVariants<V extends Readonly<Record<string, object>>>(
  variants: V,
  initial?: keyof V & string,
): UseVariantsResult<keyof V & string> {
  // Pin the variants object reference for the lifetime of the controller.
  // Consumers shouldn't recreate the map on every render anyway, but if they
  // do, the controller still works against the first definition's keys.
  const variantsRef = useRef(variants)

  return useMemo(() => {
    type K = keyof V & string
    const listeners = new Set<(next: K) => void>()
    let current = initial ?? ((Object.keys(variantsRef.current)[0] ?? '') as K)

    // The run of the newest `transitionTo` call. `waiting` holds the
    // primitives that haven't settled on it yet.
    const holders = new Set<object>()
    let run = 0
    let waiting: Set<object> | undefined
    let pending: TransitionToResult | undefined
    let resolvePending: ((finished: boolean) => void) | undefined

    const endRun = (finished: boolean) => {
      const resolve = resolvePending
      waiting = undefined
      pending = undefined
      resolvePending = undefined
      resolve?.(finished)
    }
    const settleHolder = (holder: object) => {
      if (!waiting?.delete(holder)) return
      if (waiting.size === 0) endRun(true)
    }

    const channel: VariantRunChannel = {
      get run() {
        return run
      },
      hold(holder) {
        holders.add(holder)
        return () => {
          holders.delete(holder)
          settleHolder(holder)
        }
      },
      settle(holder, id) {
        if (id === run) settleHolder(holder)
      },
    }

    const controller: UseVariantsResult<K> & {
      [VARIANT_RUN]: VariantRunChannel
    } = {
      get current() {
        return current
      },
      transitionTo(next) {
        if (next === current) return pending ?? settledWith(true)
        if (!(next in variantsRef.current)) {
          if (__DEV__) {
            console.warn(
              `[inertia] useVariants: unknown variant "${String(next)}". Known keys: ${Object.keys(variantsRef.current).join(', ')}`,
            )
          }
          return settledWith(false)
        }
        endRun(false)
        current = next
        run++
        let result: TransitionToResult
        if (holders.size === 0) {
          result = settledWith(true)
        } else {
          waiting = new Set(holders)
          result = {
            finished: new Promise<boolean>((resolve) => {
              resolvePending = resolve
            }),
          }
          pending = result
        }
        for (const fn of listeners) fn(next)
        return result
      },
      subscribe(listener) {
        listeners.add(listener)
        return () => {
          listeners.delete(listener)
        }
      },
      [VARIANT_RUN]: channel,
    }
    return controller
    // Identity-stable controller — only build once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
}

function settledWith(finished: boolean): TransitionToResult {
  return { finished: Promise.resolve(finished) }
}

declare const __DEV__: boolean
