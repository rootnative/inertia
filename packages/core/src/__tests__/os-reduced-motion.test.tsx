import { act, render } from '@testing-library/react-native'
import { AccessibilityInfo } from 'react-native'
import * as Reanimated from 'react-native-reanimated'
import { Motion, MotionConfig, useShouldReduceMotion } from '../index'

// The store is module state. Its listener starts at the first subscribe and
// stays, and a reported value stays for the rest of this file. So the first
// test runs before any report, and each test that reports puts back `false`.

type Report = (reduced: boolean) => void

function listenerCalls() {
  return jest
    .mocked(AccessibilityInfo.addEventListener)
    .mock.calls.filter(([event]) => event === 'reduceMotionChanged')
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
