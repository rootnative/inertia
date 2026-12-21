import { act, render, screen } from '@testing-library/react-native'
import { View } from 'react-native'
import * as Reanimated from 'react-native-reanimated'
import { Motion, Presence, type PresenceProps } from '../index'
import { flushMotion } from '../testing'

// The options of `<Presence>`: `onExitComplete`, `initial={false}` and
// `mode="wait"`. The mock never settles an animation by itself, so a test
// that waits for an exit fires the settle callbacks of `withTiming` by hand.

type WithSpy = jest.SpyInstance<unknown, [unknown, unknown, unknown?]>
type SettleCallback = (finished?: boolean) => void

const TIMING = { type: 'timing', duration: 300 } as const

function Item({ id }: { id: string }) {
  return (
    <Motion.View
      testID={id}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0.25 }}
      transition={TIMING}
    />
  )
}

function List({ ids, ...props }: { ids: string[] } & PresenceProps) {
  return (
    <Presence {...props}>
      {ids.map((id) => (
        <Item key={id} id={id} />
      ))}
    </Presence>
  )
}

function opacityOf(testID: string): unknown {
  const raw = (screen.getByTestId(testID).props as { style?: unknown }).style
  const flat = Array.isArray(raw) ? raw.flat(Infinity) : [raw]
  return Object.assign({}, ...flat.filter(Boolean)).opacity
}

/** Settle each `withTiming` run whose target is the exit opacity. */
function settleExits(spy: WithSpy, from = 0): void {
  const callbacks = spy.mock.calls
    .slice(from)
    .filter((call) => call[0] === 0.25)
    .map((call) => call[2] as SettleCallback | undefined)
  act(() => {
    for (const cb of callbacks) cb?.(true)
  })
}

let withTiming: WithSpy

beforeEach(() => {
  jest.restoreAllMocks()
  withTiming = jest.spyOn(Reanimated, 'withTiming') as WithSpy
})

describe('<Presence onExitComplete>', () => {
  it('fires once, after the last exiting child is removed', () => {
    const onExitComplete = jest.fn()
    const view = render(
      <List ids={['a', 'b']} onExitComplete={onExitComplete} />,
    )
    const before = withTiming.mock.calls.length

    view.rerender(<List ids={[]} onExitComplete={onExitComplete} />)
    const exits = withTiming.mock.calls
      .slice(before)
      .filter((call) => call[0] === 0.25)
    expect(exits).toHaveLength(2)

    act(() => (exits[0]![2] as SettleCallback)(true))
    expect(screen.queryByTestId('a')).toBeNull()
    expect(onExitComplete).not.toHaveBeenCalled()

    act(() => (exits[1]![2] as SettleCallback)(true))
    expect(screen.queryByTestId('b')).toBeNull()
    expect(onExitComplete).toHaveBeenCalledTimes(1)
  })

  it('doesn’t fire for a child that comes back during its exit', () => {
    const onExitComplete = jest.fn()
    const view = render(<List ids={['a']} onExitComplete={onExitComplete} />)

    view.rerender(<List ids={[]} onExitComplete={onExitComplete} />)
    view.rerender(<List ids={['a']} onExitComplete={onExitComplete} />)

    expect(screen.getByTestId('a')).toBeTruthy()
    expect(onExitComplete).not.toHaveBeenCalled()
  })

  it('fires for a child that has nothing to animate out', () => {
    const onExitComplete = jest.fn()
    const view = render(
      <Presence onExitComplete={onExitComplete}>
        <View key="plain" testID="plain" />
      </Presence>,
    )

    view.rerender(<Presence onExitComplete={onExitComplete}>{null}</Presence>)

    expect(screen.queryByTestId('plain')).toBeNull()
    expect(onExitComplete).toHaveBeenCalledTimes(1)
  })
})

describe('<Presence initial={false}>', () => {
  it('starts a child of the first render at its animate target', () => {
    render(<List ids={['a']} initial={false} />)
    expect(opacityOf('a')).toBe(1)
  })

  it('keeps the initial of a child that enters later', () => {
    const view = render(<List ids={['a']} initial={false} />)

    view.rerender(<List ids={['a', 'b']} initial={false} />)

    expect(opacityOf('a')).toBe(1)
    expect(opacityOf('b')).toBe(0)
  })

  it('skips the initial of a nested Motion.* in a first-render child', () => {
    render(
      <Presence initial={false}>
        <View key="card">
          <Motion.View
            testID="nested"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          />
        </View>
      </Presence>,
    )
    expect(opacityOf('nested')).toBe(1)
  })

  it('plays the initial by default', () => {
    render(<List ids={['a']} />)
    expect(opacityOf('a')).toBe(0)
  })
})

describe('<Presence mode="wait">', () => {
  it('mounts a new child only after the exiting child is removed', () => {
    const view = render(<List ids={['a']} mode="wait" />)
    const before = withTiming.mock.calls.length

    view.rerender(<List ids={['b']} mode="wait" />)
    expect(screen.getByTestId('a')).toBeTruthy()
    expect(screen.queryByTestId('b')).toBeNull()

    settleExits(withTiming, before)
    expect(screen.queryByTestId('a')).toBeNull()
    expect(screen.getByTestId('b')).toBeTruthy()
  })

  it('mounts the new child at once in the default sync mode', () => {
    const view = render(<List ids={['a']} />)

    view.rerender(<List ids={['b']} />)

    expect(screen.getByTestId('a')).toBeTruthy()
    expect(screen.getByTestId('b')).toBeTruthy()
  })

  it('reverses a child that comes back during its exit', () => {
    const ui = (ids: string[]) => <List ids={ids} mode="wait" />
    const view = render(ui(['a']))
    flushMotion(view, ui(['a']))

    view.rerender(ui(['b']))
    view.rerender(ui(['a']))
    flushMotion(view, ui(['a']))

    expect(screen.getByTestId('a')).toBeTruthy()
    expect(opacityOf('a')).toBe(1)
    expect(screen.queryByTestId('b')).toBeNull()
  })

  it('plays no exit for a held-back child that leaves before it mounts', () => {
    const view = render(<List ids={['a']} mode="wait" />)
    const before = withTiming.mock.calls.length

    view.rerender(<List ids={['b']} mode="wait" />)
    view.rerender(<List ids={['c']} mode="wait" />)
    expect(screen.queryByTestId('b')).toBeNull()

    settleExits(withTiming, before)
    expect(screen.queryByTestId('a')).toBeNull()
    expect(screen.queryByTestId('b')).toBeNull()
    expect(screen.getByTestId('c')).toBeTruthy()
  })
})
