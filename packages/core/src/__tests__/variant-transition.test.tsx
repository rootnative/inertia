import { act, render, renderHook } from '@testing-library/react-native'
import * as Reanimated from 'react-native-reanimated'
import {
  Motion,
  MotionConfig,
  useVariants,
  type TransitionToResult,
} from '../index'

// `transitionTo` of a `useVariants` controller returns `{ finished }`. The
// mock never settles an animation by itself, so each test fires the settle
// callbacks (the third argument of `withTiming`) by hand. Each call goes
// through the concise `act(() => controller.transitionTo(...))`: the result
// isn't a promise, so `act` stays synchronous.

const VARIANTS = {
  closed: { opacity: 0 },
  open: { opacity: 1 },
  alsoOpen: { opacity: 1 },
}
const TIMING = { type: 'timing', duration: 300 } as const

type SettleCallback = (finished?: boolean) => void
type WithSpy = jest.SpyInstance<unknown, [unknown, unknown, unknown?]>

const PENDING = 'pending' as const

/** The value of `promise` if it has settled, else `'pending'`. */
function peek(promise: Promise<boolean>): Promise<boolean | typeof PENDING> {
  const later = Promise.resolve()
    .then(() => undefined)
    .then(() => PENDING)
  return Promise.race([promise, later])
}

function callbacksSince(spy: WithSpy, from: number): SettleCallback[] {
  return spy.mock.calls
    .slice(from)
    .map((call) => call[2] as SettleCallback | undefined)
    .filter((cb): cb is SettleCallback => cb !== undefined)
}

function settle(callbacks: SettleCallback[]): void {
  act(() => {
    for (const cb of callbacks) cb(true)
  })
}

function controllerFor(initial: keyof typeof VARIANTS = 'closed') {
  return renderHook(() => useVariants(VARIANTS, initial)).result.current
}

let withTiming: WithSpy

beforeEach(() => {
  jest.restoreAllMocks()
  withTiming = jest.spyOn(Reanimated, 'withTiming') as WithSpy
})

describe('transitionTo(...).finished', () => {
  it('resolves true when the primitive settles on the new variant', async () => {
    const controller = controllerFor()
    render(
      <Motion.View
        controller={controller}
        variants={VARIANTS}
        transition={TIMING}
      />,
    )
    settle(callbacksSince(withTiming, 0))
    const before = withTiming.mock.calls.length

    let result: TransitionToResult | undefined
    act(() => {
      result = controller.transitionTo('open')
    })
    expect(await peek(result!.finished)).toBe(PENDING)

    settle(callbacksSince(withTiming, before))
    expect(await result!.finished).toBe(true)
  })

  it('keeps act synchronous with the concise arrow form', () => {
    const controller = controllerFor()
    render(
      <Motion.View
        controller={controller}
        variants={VARIANTS}
        transition={TIMING}
      />,
    )
    const before = withTiming.mock.calls.length

    act(() => controller.transitionTo('open'))

    expect(withTiming.mock.calls.slice(before).map((call) => call[0])).toEqual([
      1,
    ])
  })

  it('waits for each primitive that holds the controller', async () => {
    const controller = controllerFor()
    render(
      <>
        <Motion.View
          controller={controller}
          variants={VARIANTS}
          transition={TIMING}
        />
        <Motion.View
          controller={controller}
          variants={VARIANTS}
          transition={TIMING}
        />
      </>,
    )
    settle(callbacksSince(withTiming, 0))
    const before = withTiming.mock.calls.length

    let result: TransitionToResult | undefined
    act(() => {
      result = controller.transitionTo('open')
    })
    const [first, second] = callbacksSince(withTiming, before)
    expect(second).toBeDefined()

    settle([first!])
    expect(await peek(result!.finished)).toBe(PENDING)
    settle([second!])
    expect(await result!.finished).toBe(true)
  })

  it('resolves true at once when no primitive holds the controller', async () => {
    const controller = controllerFor()
    expect(await controller.transitionTo('open').finished).toBe(true)
  })

  it('resolves true at once under reduced motion', async () => {
    const controller = controllerFor()
    render(
      <MotionConfig reducedMotion="always">
        <Motion.View
          controller={controller}
          variants={VARIANTS}
          transition={TIMING}
        />
      </MotionConfig>,
    )

    let result: TransitionToResult | undefined
    act(() => {
      result = controller.transitionTo('open')
    })
    expect(await peek(result!.finished)).toBe(true)
  })

  it('doesn’t wait for a key with an endless repeat', async () => {
    const controller = renderHook(() =>
      useVariants(
        {
          closed: { opacity: 0, translateX: 0 },
          open: { opacity: 1, translateX: 10 },
        },
        'closed',
      ),
    ).result.current
    render(
      <Motion.View
        controller={controller}
        variants={{
          closed: { opacity: 0, translateX: 0 },
          open: { opacity: 1, translateX: 10 },
        }}
        transition={{
          opacity: TIMING,
          translateX: { ...TIMING, repeat: 'infinite' },
        }}
      />,
    )
    settle(callbacksSince(withTiming, 0))
    const before = withTiming.mock.calls.length

    let result: TransitionToResult | undefined
    act(() => {
      result = controller.transitionTo('open')
    })
    const opacityCallbacks = withTiming.mock.calls
      .slice(before)
      .filter((call) => call[0] === 1)
      .map((call) => call[2] as SettleCallback)
    settle(opacityCallbacks)

    expect(await result!.finished).toBe(true)
  })

  it('counts a primitive that unmounts as settled', async () => {
    const controller = controllerFor()
    const view = render(
      <Motion.View
        controller={controller}
        variants={VARIANTS}
        transition={TIMING}
      />,
    )

    let result: TransitionToResult | undefined
    act(() => {
      result = controller.transitionTo('open')
    })
    expect(await peek(result!.finished)).toBe(PENDING)

    view.unmount()
    expect(await result!.finished).toBe(true)
  })

  it('resolves false when a newer call interrupts it', async () => {
    const controller = controllerFor()
    render(
      <Motion.View
        controller={controller}
        variants={VARIANTS}
        transition={TIMING}
      />,
    )

    let first: TransitionToResult | undefined
    let second: TransitionToResult | undefined
    act(() => {
      first = controller.transitionTo('open')
    })
    act(() => {
      second = controller.transitionTo('closed')
    })

    expect(await first!.finished).toBe(false)
    expect(await peek(second!.finished)).toBe(PENDING)
  })

  it('gives the run in flight for the current key, else true', async () => {
    const controller = controllerFor()
    expect(await controller.transitionTo('closed').finished).toBe(true)

    render(
      <Motion.View
        controller={controller}
        variants={VARIANTS}
        transition={TIMING}
      />,
    )
    let first: TransitionToResult | undefined
    act(() => {
      first = controller.transitionTo('open')
    })
    expect(controller.transitionTo('open')).toBe(first)
  })

  it('resolves false and warns for a key that isn’t in the map', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    const controller = controllerFor()

    const result = controller.transitionTo('gone' as 'open')

    expect(await result.finished).toBe(false)
    expect(controller.current).toBe('closed')
    expect(warn).toHaveBeenCalledTimes(1)
  })

  it('waits for the animation in flight when the new variant has the same values', async () => {
    const controller = controllerFor('closed')
    render(
      <Motion.View
        controller={controller}
        variants={VARIANTS}
        transition={TIMING}
      />,
    )
    act(() => controller.transitionTo('open'))
    const toOpen = callbacksSince(withTiming, 0).slice(-1)

    let result: TransitionToResult | undefined
    act(() => {
      result = controller.transitionTo('alsoOpen')
    })
    expect(await peek(result!.finished)).toBe(PENDING)

    settle(toOpen)
    expect(await result!.finished).toBe(true)
  })
})
