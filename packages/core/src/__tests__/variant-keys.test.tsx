import { act, render, screen } from '@testing-library/react-native'
import * as Reanimated from 'react-native-reanimated'
import { Motion, Presence } from '../index'
import { __resetWarnOnceForTests } from '../internal/warnOnce'
import { flushMotion } from '../testing'

// `initial` and `exit` take a key of `variants`, as `animate` does. A plain
// `render` shows the first frame, because the static mock holds each shared
// value at its seed until a second render reads the settled value.

const variants = {
  open: { opacity: 1, translateY: 0 },
  closed: { opacity: 0.25, translateY: 40 },
}

function styleOf(testID: string): Record<string, unknown> {
  const raw = (screen.getByTestId(testID).props as { style?: unknown }).style
  const flat = Array.isArray(raw) ? raw.flat(Infinity) : [raw]
  return Object.assign({}, ...flat.filter(Boolean))
}

function translateYOf(style: Record<string, unknown>): unknown {
  const transform = style.transform as
    Array<Record<string, unknown>> | undefined
  return Object.assign({}, ...(transform ?? [])).translateY
}

beforeEach(() => {
  __resetWarnOnceForTests()
  jest.restoreAllMocks()
})

describe('initial takes a variant key', () => {
  it('starts at the initial variant and settles at the animate variant', () => {
    const ui = (
      <Motion.View
        testID="box"
        variants={variants}
        initial="closed"
        animate="open"
      />
    )
    const result = render(ui)
    expect(styleOf('box').opacity).toBe(0.25)
    expect(translateYOf(styleOf('box'))).toBe(40)

    flushMotion(result, ui)
    expect(styleOf('box').opacity).toBe(1)
    expect(translateYOf(styleOf('box'))).toBe(0)
  })

  it('warns once for a key that isn’t in variants', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    const ui = (
      <Motion.View
        testID="box"
        variants={variants}
        initial={'gone' as never}
        animate="open"
      />
    )
    const result = render(ui)
    flushMotion(result, ui)

    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn).toHaveBeenCalledWith(
      '[inertia] initial="gone" but no matching variant. Did you forget to pass `variants`?',
    )
    expect(styleOf('box').opacity).toBe(1)
  })
})

describe('exit takes a variant key', () => {
  function Card({ show, exit }: { show: boolean; exit: 'closed' | 'gone' }) {
    return (
      <Presence>
        {show ? (
          <Motion.View
            key="card"
            testID="card"
            variants={variants}
            initial="closed"
            animate="open"
            exit={exit as 'closed'}
            transition={{ type: 'timing', duration: 10_000 }}
          />
        ) : null}
      </Presence>
    )
  }

  // The exiting snapshot doesn't render again, so read the exit targets off
  // the drivers. The mock never settles by itself: settle by hand.
  it('animates to the exit variant and holds the child until it settles', () => {
    const withTiming = jest.spyOn(Reanimated, 'withTiming')
    const result = render(<Card show exit="closed" />)
    flushMotion(result, <Card show exit="closed" />)
    expect(styleOf('card').opacity).toBe(1)
    const before = withTiming.mock.calls.length

    result.rerender(<Card show={false} exit="closed" />)

    const exitCalls = withTiming.mock.calls.slice(before)
    expect(exitCalls.map((call) => call[0])).toEqual(
      expect.arrayContaining([0.25, 40]),
    )
    expect(screen.getByTestId('card')).toBeTruthy()

    act(() => {
      for (const call of exitCalls) {
        const settle = call[2] as ((finished?: boolean) => void) | undefined
        settle?.(true)
      }
    })
    expect(screen.queryByTestId('card')).toBeNull()
  })

  it('removes the child at once and warns for a key that isn’t in variants', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
    const result = render(<Card show exit="gone" />)
    flushMotion(result, <Card show exit="gone" />)

    result.rerender(<Card show={false} exit="gone" />)

    expect(screen.queryByTestId('card')).toBeNull()
    expect(warn).toHaveBeenCalledWith(
      '[inertia] exit="gone" but no matching variant. Did you forget to pass `variants`?',
    )
  })
})
