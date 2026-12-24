import type { SharedValue } from 'react-native-reanimated'
import { resolveTransition, type TransitionConfig } from '@rootnative/inertia'

function isEndless(cfg: TransitionConfig | undefined): boolean {
  if (!cfg || cfg.type === 'no-animation' || cfg.type === 'decay') return false
  const { repeat } = cfg
  const count = typeof repeat === 'object' ? repeat.count : repeat
  return count === 'infinite' || count === Number.POSITIVE_INFINITY
}

/**
 * Animate `sv` to `target`. Reduced motion leaves a loop at its target, where
 * a turn doesn't move. So with `restartLoops`, an endless loop starts again
 * from `seed`, the value of the first frame.
 */
export function startAnimation<T extends number | string>(
  sv: SharedValue<T>,
  cfg: TransitionConfig | undefined,
  target: T,
  seed: T,
  restartLoops: boolean,
): void {
  if (restartLoops && isEndless(cfg)) sv.value = seed
  sv.value = resolveTransition(cfg, target) as T
}
