import { type VariantController } from '../types'

/**
 * The private channel between a `useVariants` controller and the Motion
 * primitives that hold it. Each `transitionTo` call starts a run. A primitive
 * reports when its animation for the run has settled, so the promise of the
 * call can resolve. A hand-written controller has no channel, and its
 * primitives report nothing.
 */
export const VARIANT_RUN = Symbol('inertia.variantRun')

export interface VariantRunChannel {
  /** The id of the newest `transitionTo` call: 0 before the first call. */
  readonly run: number
  /**
   * Add a primitive that holds the controller. The returned function removes
   * it, and counts it as settled for the run in progress.
   */
  hold(holder: object): () => void
  /** The animation of `holder` for run `run` has settled. */
  settle(holder: object, run: number): void
}

export function variantRunChannelOf(
  controller: VariantController | undefined,
): VariantRunChannel | undefined {
  return (controller as { [VARIANT_RUN]?: VariantRunChannel } | undefined)?.[
    VARIANT_RUN
  ]
}
