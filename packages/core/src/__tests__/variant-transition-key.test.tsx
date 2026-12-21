import { act, fireEvent, render, screen } from '@testing-library/react-native'
import * as Reanimated from 'react-native-reanimated'
import { Motion, MotionConfig, Presence } from '../index'

// A variant target, or `exit`, can carry its own `transition`. While that
// target is active, it replaces the per-key part of the `transition` prop,
// whole. The gesture layers keep the prop. The mock returns each target at
// once, so the tests read the config that each driver gets.

type WithSpy = jest.SpyInstance<unknown, [unknown, unknown, unknown?]>
type SettleCallback = (finished?: boolean) => void

const SPRING = { type: 'spring', tension: 120, friction: 14 } as const

const VARIANTS = {
  closed: { opacity: 0, transition: { type: 'timing', duration: 111 } },
  open: { opacity: 1, transition: { type: 'timing', duration: 222 } },
  half: { opacity: 0.5 },
} as const

function durationsSince(spy: WithSpy, from: number): unknown[] {
  return spy.mock.calls
    .slice(from)
    .map((call) => (call[1] as { duration?: number } | undefined)?.duration)
}

let withTiming: WithSpy
let withSpring: WithSpy

beforeEach(() => {
  jest.restoreAllMocks()
  withTiming = jest.spyOn(Reanimated, 'withTiming') as WithSpy
  withSpring = jest.spyOn(Reanimated, 'withSpring') as WithSpy
})

describe('the transition of a variant target', () => {
  function Box({ state }: { state: keyof typeof VARIANTS }) {
    return (
      <Motion.View
        testID="box"
        variants={VARIANTS}
        animate={state}
        transition={SPRING}
      />
    )
  }

  it('applies the transition of the target that becomes active', () => {
    const view = render(<Box state="closed" />)

    let before = withTiming.mock.calls.length
    view.rerender(<Box state="open" />)
    expect(durationsSince(withTiming, before)).toEqual([222])

    before = withTiming.mock.calls.length
    view.rerender(<Box state="closed" />)
    expect(durationsSince(withTiming, before)).toEqual([111])
  })

  it('falls back to the transition prop for a target with none', () => {
    const view = render(<Box state="closed" />)
    const springs = withSpring.mock.calls.length
    const timings = withTiming.mock.calls.length

    view.rerender(<Box state="half" />)

    expect(withTiming.mock.calls.length).toBe(timings)
    expect(withSpring.mock.calls.length).toBe(springs + 1)
    expect(withSpring.mock.calls.at(-1)?.[1]).toMatchObject({
      stiffness: 120,
      damping: 14,
    })
  })

  it('resolves a registered name', () => {
    const view = render(
      <MotionConfig transitions={{ slow: { type: 'timing', duration: 999 } }}>
        <Motion.View
          variants={{
            a: { opacity: 0 },
            b: { opacity: 1, transition: 'slow' },
          }}
          animate="a"
        />
      </MotionConfig>,
    )
    const before = withTiming.mock.calls.length

    view.rerender(
      <MotionConfig transitions={{ slow: { type: 'timing', duration: 999 } }}>
        <Motion.View
          variants={{
            a: { opacity: 0 },
            b: { opacity: 1, transition: 'slow' },
          }}
          animate="b"
        />
      </MotionConfig>,
    )

    expect(durationsSince(withTiming, before)).toEqual([999])
  })

  it('takes a map per property, whole, with no merge into the prop', () => {
    const variants = {
      a: { opacity: 0, translateX: 0 },
      b: {
        opacity: 1,
        translateX: 40,
        transition: { opacity: { type: 'timing', duration: 333 } },
      },
    } as const
    const view = render(
      <Motion.View
        variants={variants}
        animate="a"
        transition={{ translateX: { type: 'timing', duration: 444 } }}
      />,
    )
    const before = withTiming.mock.calls.length
    const springs = withSpring.mock.calls.length

    view.rerender(
      <Motion.View
        variants={variants}
        animate="b"
        transition={{ translateX: { type: 'timing', duration: 444 } }}
      />,
    )

    // `translateX` gets the library default spring, not the 444 ms of the
    // prop: the target's map replaces the prop's map.
    expect(durationsSince(withTiming, before)).toEqual([333])
    expect(withSpring.mock.calls.length).toBe(springs + 1)
  })

  it('keeps the gesture layers on the transition prop', () => {
    render(
      <Motion.View
        testID="box"
        variants={{
          rest: { opacity: 1, transition: { type: 'timing', duration: 222 } },
        }}
        animate="rest"
        gesture={{ pressed: { opacity: 0.5 } }}
        transition={{ pressed: { type: 'timing', duration: 55 } }}
      />,
    )
    const before = withTiming.mock.calls.length

    fireEvent(screen.getByTestId('box'), 'pressIn')

    expect(durationsSince(withTiming, before)).toEqual([55])
  })

  it('doesn’t resolve again for an equal transition in a new object', () => {
    const ui = () => (
      <Motion.View
        variants={{
          a: { opacity: 1, transition: { type: 'timing', duration: 222 } },
        }}
        animate="a"
      />
    )
    const view = render(ui())
    const before = withTiming.mock.calls.length

    view.rerender(ui())

    expect(withTiming.mock.calls.length).toBe(before)
  })

  it('resolves again when the transition of the active target changes', () => {
    const ui = (duration: number) => (
      <Motion.View
        variants={{
          a: { opacity: 1, transition: { type: 'timing', duration } },
        }}
        animate="a"
      />
    )
    const view = render(ui(222))
    const before = withTiming.mock.calls.length

    view.rerender(ui(333))

    expect(durationsSince(withTiming, before)).toEqual([333])
  })
})

describe('the transition of exit', () => {
  function Card({
    show,
    exit,
  }: {
    show: boolean
    exit: { opacity: number; transition: object }
  }) {
    return (
      <Presence>
        {show ? (
          <Motion.View
            key="card"
            testID="card"
            animate={{ opacity: 1 }}
            exit={exit as never}
            transition={SPRING}
          />
        ) : null}
      </Presence>
    )
  }

  it('runs the exit on its own transition and holds the child until it settles', () => {
    const exit = { opacity: 0, transition: { type: 'timing', duration: 333 } }
    const view = render(<Card show exit={exit} />)
    const before = withTiming.mock.calls.length

    view.rerender(<Card show={false} exit={exit} />)

    expect(durationsSince(withTiming, before)).toEqual([333])
    expect(screen.getByTestId('card')).toBeTruthy()

    act(() => {
      for (const call of withTiming.mock.calls.slice(before)) {
        const settle = call[2] as SettleCallback | undefined
        settle?.(true)
      }
    })
    expect(screen.queryByTestId('card')).toBeNull()
  })

  it('doesn’t hold the child for an endless repeat', () => {
    const exit = {
      opacity: 0,
      transition: { type: 'timing', duration: 100, repeat: 'infinite' },
    }
    const view = render(<Card show exit={exit} />)

    view.rerender(<Card show={false} exit={exit} />)

    expect(screen.queryByTestId('card')).toBeNull()
  })
})
