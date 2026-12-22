import { useSyncExternalStore } from 'react'
import { AccessibilityInfo, Platform } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'

const QUERY = '(prefers-reduced-motion: reduce)'

const subscribers = new Set<() => void>()

// `undefined` until the OS reports a change. Until then, the value that
// Reanimated read at app start applies, so the first frame doesn't change and
// a test that mocks Reanimated's `useReducedMotion` keeps its value.
let reported: boolean | undefined
let listening = false

function report(value: boolean): void {
  if (value === reported) return
  reported = value
  subscribers.forEach((notify) => notify())
}

// One listener for the life of the app, never removed: a change while no
// component subscribes still reaches the next one to mount.
function listen(): void {
  if (listening) return
  listening = true
  if (Platform.OS === 'web') {
    if (typeof window === 'undefined' || !window.matchMedia) return
    window
      .matchMedia(QUERY)
      .addEventListener('change', (event) => report(event.matches))
    return
  }
  AccessibilityInfo.addEventListener('reduceMotionChanged', report)
}

export function subscribeOSReducedMotion(notify: () => void): () => void {
  listen()
  subscribers.add(notify)
  return () => {
    subscribers.delete(notify)
  }
}

export const getReportedOSReducedMotion = (): boolean | undefined => reported
const getServerReported = (): undefined => undefined

/**
 * The reduce-motion setting of the OS. It starts at the value that Reanimated
 * read at app start, and follows each change after the first component that
 * calls it mounts.
 */
export function useOSReducedMotion(): boolean {
  const atStart = useReducedMotion()
  const live = useSyncExternalStore(
    subscribeOSReducedMotion,
    getReportedOSReducedMotion,
    getServerReported,
  )
  return live ?? atStart
}
