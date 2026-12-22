import { createContext, useContext } from 'react'
import { type NamedTransitions } from '../types'
import { useOSReducedMotion } from './osReducedMotion'

/**
 * How descendant Motion primitives should treat reduced-motion preferences.
 *
 * - `'user'` (default): follow the OS accessibility setting. A change while
 *   the app runs applies at once. This is the only value that respects user
 *   choice and is the right default for app-level wrappers.
 * - `'never'`: animate regardless of OS setting. Use sparingly — e.g. for
 *   onboarding transitions you've decided are essential.
 * - `'always'`: never animate, regardless of OS setting. Useful for tests
 *   and snapshots.
 */
export type ReducedMotion = 'user' | 'never' | 'always'

export interface MotionConfigValue {
  reducedMotion: ReducedMotion
  /**
   * Named transitions registered by ancestor `<MotionConfig transitions>`
   * providers, already merged (nearest provider wins per name). Empty with no
   * provider — every name then resolves to the unknown-name fallback.
   */
  transitions: NamedTransitions
}

/**
 * Default config used when a Motion primitive is rendered without a
 * `<MotionConfig>` ancestor. `'user'` means respect the OS setting; no
 * transitions are registered.
 */
export const DEFAULT_MOTION_CONFIG: MotionConfigValue = {
  reducedMotion: 'user',
  transitions: {},
}

export const MotionConfigContext = createContext<MotionConfigValue>(
  DEFAULT_MOTION_CONFIG,
)

/**
 * Read the active `<MotionConfig>` from a descendant. Returns the default
 * (`'user'`) when no provider is present.
 */
export function useMotionConfig(): MotionConfigValue {
  return useContext(MotionConfigContext)
}

/**
 * Read the merged named-transition registry from the nearest `<MotionConfig>`
 * ancestors. This is what the Motion primitives and value-layer hooks consult
 * when a `TransitionName` string is passed where a `TransitionConfig` is
 * accepted; custom animated components (and adapter packages) use it together
 * with `resolveNamedTransition` to support names on their own surface.
 */
export function useNamedTransitions(): NamedTransitions {
  return useMotionConfig().transitions
}

/**
 * Resolve the active reduced-motion mode to a boolean. `'user'` follows the
 * OS setting and re-renders when it changes; `'always'` / `'never'` shortcut.
 * Motion primitives call this to decide whether to swap transitions for
 * `no-animation`.
 */
export function useShouldReduceMotion(): boolean {
  const { reducedMotion } = useMotionConfig()
  const osReduced = useOSReducedMotion()
  if (reducedMotion === 'never') return false
  if (reducedMotion === 'always') return true
  return osReduced
}
