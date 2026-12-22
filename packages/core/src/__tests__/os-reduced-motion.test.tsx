import { useRef, type ReactElement } from 'react'
import { act, render, renderHook } from '@testing-library/react-native'
import { AccessibilityInfo } from 'react-native'
import * as Reanimated from 'react-native-reanimated'
import {
  Motion,
  MotionConfig,
  useAnimation,
  useShouldReduceMotion,
} from '../index'

// The store is module state. Its listener starts at the first subscribe and
// stays, and a reported value stays for the rest of this file. So the first
// test runs before any report, and each test that reports puts back `false`.

type Report = (reduced: boolean) => void

function listenerCalls() {
  // The call type comes from the last overload of `addEventListener`. On some
  // React Native versions that overload accepts only 'announcementFinished'.
  return jest
    .mocked(AccessibilityInfo.addEventListener)
    .mock.calls.filter(([event]) => (event as string) === 'reduceMotionChanged')
}

function reportOS(reduced: boolean): void {
  const report = listenerCalls()[0]?.[1] as Report | undefined
  if (!report) throw new Error('No reduceMotionChanged listener')
  act(() => report(reduced))
}

function probe() {
  const seen: boolean[] = []
  function Probe() {
    seen.push(useShouldReduceMotion())
    return null
  }
  return { Probe, last: () => seen[seen.length - 1] }
}

interface Settled {
  key: string
  finished: boolean
  phase: string
}

describe('reduced motion follows the OS setting', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('starts at the value that Reanimated read at app start', () => {
    jest.spyOn(Reanimated, 'useReducedMotion').mockReturnValue(true)
    const { Probe, last } = probe()
    render(<Probe />)
    expect(last()).toBe(true)
  })

  it('adds one OS listener for all components', () => {
    const { Probe } = probe()
    render(
      <>
        <Probe />
        <Probe />
      </>,
    )
    expect(listenerCalls()).toHaveLength(1)
  })

  it('re-renders a mounted component when the setting changes', () => {
    const { Probe, last } = probe()
    render(<Probe />)
    reportOS(true)
    expect(last()).toBe(true)
    reportOS(false)
    expect(last()).toBe(false)
  })

  it('keeps a change made while nothing is mounted', () => {
    const first = probe()
    render(<first.Probe />).unmount()
    reportOS(true)
    const second = probe()
    render(<second.Probe />)
    expect(second.last()).toBe(true)
    reportOS(false)
  })

  it('ignores the OS setting under `never` and `always`', () => {
    const never = probe()
    const always = probe()
    render(
      <>
        <MotionConfig reducedMotion="never">
          <never.Probe />
        </MotionConfig>
        <MotionConfig reducedMotion="always">
          <always.Probe />
        </MotionConfig>
      </>,
    )
    reportOS(true)
    expect(never.last()).toBe(false)
    expect(always.last()).toBe(true)
    reportOS(false)
    expect(never.last()).toBe(false)
    expect(always.last()).toBe(true)
  })

  it('snaps and stops an endless loop when the setting turns on', () => {
    const withTiming = jest.spyOn(Reanimated, 'withTiming')
    const withRepeat = jest.spyOn(Reanimated, 'withRepeat')
    const settled: Settled[] = []
    render(
      <Motion.View
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ type: 'timing', duration: 800, repeat: 'infinite' }}
        onAnimationEnd={({ key, finished, phase }) =>
          settled.push({ key, finished, phase })
        }
      />,
    )
    expect(withRepeat).toHaveBeenCalled()
    withTiming.mockClear()
    withRepeat.mockClear()
    settled.length = 0

    reportOS(true)

    expect(withTiming).not.toHaveBeenCalled()
    expect(withRepeat).not.toHaveBeenCalled()
    expect(settled).toContainEqual({
      key: 'opacity',
      finished: true,
      phase: 'animation',
    })
    reportOS(false)
  })

  it('animates the next change after the setting turns off', () => {
    const withSpring = jest.spyOn(Reanimated, 'withSpring')
    reportOS(true)
    const view = render(<Motion.View animate={{ opacity: 1 }} />)
    view.rerender(<Motion.View animate={{ opacity: 0.5 }} />)
    expect(withSpring).not.toHaveBeenCalled()

    reportOS(false)
    withSpring.mockClear()
    view.rerender(<Motion.View animate={{ opacity: 0.2 }} />)
    expect(withSpring).toHaveBeenCalled()
  })
})

describe('a loop that reduced motion snapped', () => {
  const loop = { type: 'timing', duration: 800, repeat: 'infinite' } as const
  const once = { type: 'timing', duration: 800 } as const

  afterEach(() => {
    jest.restoreAllMocks()
  })

  // The mock drivers return their target, so the end value can't show a
  // restart. Each shared value logs its writes instead.
  function recordWrites() {
    const logs: unknown[][] = []
    jest.spyOn(Reanimated, 'useSharedValue').mockImplementation(((
      initial: unknown,
    ) => {
      const ref = useRef<{ value: unknown } | null>(null)
      if (ref.current === null) {
        let value = initial
        const log: unknown[] = []
        logs.push(log)
        ref.current = {
          get value() {
            return value
          },
          set value(next) {
            log.push(next)
            value = next
          },
        }
      }
      return ref.current
    }) as never)
    return {
      clear: () => logs.forEach((log) => (log.length = 0)),
      written: () => logs.filter((log) => log.length > 0),
    }
  }

  function snapThenRelease(element: ReactElement) {
    const writes = recordWrites()
    render(element)
    reportOS(true)
    writes.clear()
    reportOS(false)
    return writes.written()
  }

  it('starts an endless loop again from `initial` when the setting turns off', () => {
    const written = snapThenRelease(
      <Motion.View
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={loop}
      />,
    )
    expect(written).toEqual([[0, 1]])
  })

  it('leaves a finite animation at its target', () => {
    const written = snapThenRelease(
      <Motion.View
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={once}
      />,
    )
    expect(written).toEqual([[1]])
  })

  it('leaves a loop with no `initial` at its target', () => {
    const written = snapThenRelease(
      <Motion.View animate={{ opacity: 1 }} transition={loop} />,
    )
    expect(written).toEqual([[1]])
  })

  function writesOfUseAnimation(options?: { from: number }): number[] {
    const { result } = renderHook(() => useAnimation(1, loop, options))
    reportOS(true)
    const log: number[] = []
    let value = result.current.value
    Object.defineProperty(result.current, 'value', {
      get: () => value,
      set: (next: number) => {
        log.push(next)
        value = next
      },
    })
    reportOS(false)
    return log
  }

  it('starts a loop of `useAnimation` again from `from`', () => {
    expect(writesOfUseAnimation({ from: 0 })).toEqual([0, 1])
  })

  it('leaves a loop of `useAnimation` with no `from` at its target', () => {
    expect(writesOfUseAnimation()).toEqual([1])
  })
})

describe('reduced motion on web', () => {
  type Change = (event: { matches: boolean }) => void

  it('listens to the `prefers-reduced-motion` media query', () => {
    const changes: Change[] = []
    const matchMedia = jest.fn(() => ({
      addEventListener: (_type: string, onChange: Change) =>
        changes.push(onChange),
    }))
    const scope = globalThis as { matchMedia?: unknown }
    const previous = scope.matchMedia
    scope.matchMedia = matchMedia
    const notify = jest.fn()
    const reported: (boolean | undefined)[] = []

    // The index of `react-native` requires `Platform` lazily, at each read.
    // After `isolateModules` returns, that read gets the main registry's
    // `Platform`, so the store must run inside the callback.
    jest.isolateModules(() => {
      const { Platform } = require('react-native')
      Object.defineProperty(Platform, 'OS', {
        value: 'web',
        configurable: true,
      })
      const store: typeof import('../config/osReducedMotion') = require('../config/osReducedMotion')
      store.subscribeOSReducedMotion(notify)
      reported.push(store.getReportedOSReducedMotion())
      changes[0]?.({ matches: true })
      reported.push(store.getReportedOSReducedMotion())
    })
    scope.matchMedia = previous

    expect(matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)')
    expect(reported).toEqual([undefined, true])
    expect(notify).toHaveBeenCalledTimes(1)
  })
})
