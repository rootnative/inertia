import type { TransitionConfig } from '@rootnative/inertia'

/**
 * The release transition under reduced motion: the value lands at its target
 * at once. A decay release passes the current position as its target, so it
 * stops where the finger left it.
 */
export const SNAP: TransitionConfig = { type: 'no-animation' }
