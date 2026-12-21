import { type ReactNode } from 'react'
import {
  PanResponder,
  type GestureResponderEvent,
  type PanResponderCallbacks,
  type PanResponderGestureState,
} from 'react-native'
import { render, renderHook } from '@testing-library/react-native'
import * as Reanimated from 'react-native-reanimated'
import {
  Motion,
  MotionConfig,
  buildReleaseAnimation,
  useSpring,
} from '../index'
import { resolveLayoutTransition } from '../layout'
import { useTouchDrag } from '../touch'

// Inertia makes the reduced-motion decision alone, through
// `<MotionConfig reducedMotion>`: a gated path resolves to `no-animation` and
// builds no driver. A Reanimated driver with no `reduceMotion` reads its own
// copy of the OS setting when it starts, so `reducedMotion="never"` snapped on
// native while the OS setting was on. The Jest mock has no OS gate, so each
// test reads the config that a driver gets, not the value that it returns.

const NEVER = Reanimated.ReduceMotion.Never

function argsAt(spy: jest.SpyInstance, index: number): unknown[] {
  return spy.mock.calls.map((call: unknown[]) => call[index])
}

function Never({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="never">{children}</MotionConfig>
}

function Always({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="always">{children}</MotionConfig>
}

beforeEach(() => {
  jest.restoreAllMocks()
})

describe('each driver leaves reduced motion to Inertia', () => {
  it('gives each per-key driver of a primitive reduceMotion: never', () => {
    const withSpring = jest.spyOn(Reanimated, 'withSpring')
    const withTiming = jest.spyOn(Reanimated, 'withTiming')
    const withDecay = jest.spyOn(Reanimated, 'withDecay')

    render(
      <Never>
        <Motion.View
          initial={{ opacity: 0, scale: 1, translateX: 0 }}
          animate={{ opacity: 1, scale: 1.5, translateX: 100 }}
          transition={{
            opacity: { type: 'timing', duration: 200 },
            scale: { type: 'spring' },
            translateX: { type: 'decay', velocity: 800 },
          }}
        />
      </Never>,
    )

    const configs = [
      ...argsAt(withSpring, 1),
      ...argsAt(withTiming, 1),
      ...argsAt(withDecay, 0),
    ]
    expect(withSpring).toHaveBeenCalled()
    expect(withTiming).toHaveBeenCalled()
    expect(withDecay).toHaveBeenCalled()
    for (const config of configs) {
      expect(config).toMatchObject({ reduceMotion: NEVER })
    }
  })

  it('gives withRepeat and withDelay reduceMotion: never', () => {
    const withRepeat = jest.spyOn(Reanimated, 'withRepeat')
    const withDelay = jest.spyOn(Reanimated, 'withDelay')

    render(
      <Never>
        <Motion.View
          initial={{ opacity: 1 }}
          animate={{ opacity: 0.5 }}
          transition={{ type: 'timing', duration: 100, repeat: 2, delay: 50 }}
        />
      </Never>,
    )

    expect(withRepeat).toHaveBeenCalled()
    expect(withDelay).toHaveBeenCalled()
    for (const value of argsAt(withRepeat, 4)) expect(value).toBe(NEVER)
    for (const value of argsAt(withDelay, 2)) expect(value).toBe(NEVER)
  })

  it('gives a sequence and its instant steps reduceMotion: never', () => {
    const withSequence = jest.spyOn(Reanimated, 'withSequence')
    const withTiming = jest.spyOn(Reanimated, 'withTiming')

    render(
      <Never>
        <Motion.View
          initial={{ opacity: 0 }}
          animate={{
            opacity: [1, { to: 0.5, type: 'no-animation' }, 0.25],
          }}
        />
      </Never>,
    )

    expect(withSequence).toHaveBeenCalled()
    for (const first of argsAt(withSequence, 0)) expect(first).toBe(NEVER)
    const instant = argsAt(withTiming, 1).filter(
      (config) => (config as { duration?: number }).duration === 0,
    )
    expect(instant.length).toBeGreaterThan(0)
    for (const config of instant) {
      expect(config).toMatchObject({ reduceMotion: NEVER })
    }
  })

  it('gives each buildReleaseAnimation driver reduceMotion: never', () => {
    const withSpring = jest.spyOn(Reanimated, 'withSpring')
    const withTiming = jest.spyOn(Reanimated, 'withTiming')
    const withDecay = jest.spyOn(Reanimated, 'withDecay')

    buildReleaseAnimation({ type: 'spring', velocity: 400 }, 100)
    buildReleaseAnimation({ type: 'timing', duration: 200 }, 100)
    buildReleaseAnimation({ type: 'decay', velocity: 400 }, 0)

    expect(withSpring.mock.calls[0]?.[1]).toMatchObject({
      reduceMotion: NEVER,
    })
    expect(withTiming.mock.calls[0]?.[1]).toMatchObject({
      reduceMotion: NEVER,
    })
    expect(withDecay.mock.calls[0]?.[0]).toMatchObject({
      reduceMotion: NEVER,
    })
  })

  it('gives the useSpring driver reduceMotion: never', () => {
    const withSpring = jest.spyOn(Reanimated, 'withSpring')
    const { rerender } = renderHook(
      ({ target }: { target: number }) => useSpring(target),
      { initialProps: { target: 0 }, wrapper: Never },
    )
    rerender({ target: 1 })

    expect(withSpring).toHaveBeenCalled()
    for (const config of argsAt(withSpring, 1)) {
      expect(config).toMatchObject({ reduceMotion: NEVER })
    }
  })

  it('gives both layout builders reduceMotion: never', () => {
    expect(resolveLayoutTransition(true)).toMatchObject({
      reduceMotion: NEVER,
    })
    expect(
      resolveLayoutTransition({ type: 'timing', duration: 200 }),
    ).toMatchObject({ reduceMotion: NEVER })
  })
})

describe('useTouchDrag follows <MotionConfig reducedMotion>', () => {
  // PanResponder runs on the JS thread. Capture its config and call the
  // handlers the way the responder system does.
  function drag(
    create: jest.SpyInstance,
    move: { dx: number; dy: number },
    release: { vx: number; vy: number },
  ) {
    const handlers = create.mock.calls.at(-1)?.[0] as PanResponderCallbacks
    const event = {} as GestureResponderEvent
    const state = (patch: object) =>
      ({ dx: 0, dy: 0, vx: 0, vy: 0, ...patch }) as PanResponderGestureState
    handlers.onPanResponderGrant?.(event, state({}))
    handlers.onPanResponderMove?.(event, state(move))
    handlers.onPanResponderRelease?.(event, state(release))
  }

  it('lands a release transition at once under reduced motion', () => {
    const withSpring = jest.spyOn(Reanimated, 'withSpring')
    const create = jest.spyOn(PanResponder, 'create')
    const { result } = renderHook(
      () =>
        useTouchDrag({
          axis: 'x',
          onRelease: () => ({ x: { type: 'spring', to: 100 } }),
        }),
      { wrapper: Always },
    )

    drag(create, { dx: 30, dy: 0 }, { vx: 0.5, vy: 0 })

    expect(withSpring).not.toHaveBeenCalled()
    expect(result.current.dragX.value).toBe(100)
  })

  it('lands an elastic overshoot on its bound at once under reduced motion', () => {
    const withSpring = jest.spyOn(Reanimated, 'withSpring')
    const create = jest.spyOn(PanResponder, 'create')
    const { result } = renderHook(
      () =>
        useTouchDrag({
          axis: 'x',
          constraints: { left: 0, right: 50 },
          elastic: 0.5,
        }),
      { wrapper: Always },
    )

    drag(create, { dx: 100, dy: 0 }, { vx: 0.5, vy: 0 })

    expect(withSpring).not.toHaveBeenCalled()
    expect(result.current.dragX.value).toBe(50)
  })

  it('springs the release when reduced motion is off', () => {
    const withSpring = jest.spyOn(Reanimated, 'withSpring')
    const create = jest.spyOn(PanResponder, 'create')
    renderHook(
      () =>
        useTouchDrag({
          axis: 'x',
          onRelease: () => ({ x: { type: 'spring', to: 100 } }),
        }),
      { wrapper: Never },
    )

    drag(create, { dx: 30, dy: 0 }, { vx: 0.5, vy: 0 })

    expect(withSpring).toHaveBeenCalledTimes(1)
    expect(withSpring.mock.calls[0]?.[1]).toMatchObject({
      reduceMotion: NEVER,
    })
  })
})
