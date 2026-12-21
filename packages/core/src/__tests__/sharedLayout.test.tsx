import { act, render, renderHook } from '@testing-library/react-native'
import { type ReactElement } from 'react'
import { Platform } from 'react-native'
import * as Reanimated from 'react-native-reanimated'
import { Motion } from '../motion'
import { flushMotion } from '../testing'
import {
  __setSharedLayoutClock,
  __setSharedLayoutMeasurer,
  __sharedRegistrySize,
  clearSharedRegistry,
  consumeLayout,
  type MeasuredRect,
  measureWindowRect,
  peekSharedLayout,
  registerLayout,
  releaseLayout,
  SHARED_LAYOUT_TTL_MS,
  type SharedRect,
  type SharedStyleSnapshot,
  useSharedLayout,
} from '../layout'

const boxStyle = { width: 50, height: 50 }

/** Parent-relative rect, the shape `onLayout` reports. */
function par(x: number, y: number, width: number, height: number): SharedRect {
  return { x, y, width, height, space: 'parent' }
}

/** Window rect, the shape `measureInWindow` reports. */
function win(x: number, y: number, width: number, height: number): SharedRect {
  return { x, y, width, height, space: 'window' }
}

/**
 * Fire the rendered Motion primitive's `onLayout` with a synthetic
 * nativeEvent.
 *
 * With no measurer stubbed, the Jest host nodes have no `measureInWindow`, so
 * the hook records the parent-relative coords from this event and everything
 * stays in `'parent'` space — which is what most of the cases below want.
 */
function fireLayout(
  node: { props: Record<string, unknown> },
  rect: { x: number; y: number; width: number; height: number },
) {
  const onLayout = node.props.onLayout as ((event: unknown) => void) | undefined
  act(() => {
    onLayout?.({ nativeEvent: { layout: { ...rect } } })
  })
}

/**
 * Stub window measurement with a queue consumed in call order, and return the
 * list of nodes it was asked about.
 *
 * Order is deterministic: an element measures itself when it mounts with a
 * claimed source, else during its own `onLayout`, and only then asks a
 * still-mounted source to re-measure. It measures itself again on unmount.
 */
function stubMeasurements(...queue: Array<MeasuredRect | undefined>) {
  let i = 0
  const seen: unknown[] = []
  __setSharedLayoutMeasurer((node) => {
    seen.push(node)
    return queue[i++]
  })
  return seen
}

/** First leg of each FLIP `withSequence` is `withTiming(delta, duration: 0)`. */
function flipSnapValues(withTiming: jest.SpyInstance): number[] {
  return withTiming.mock.calls
    .filter((call) => (call[1] as { duration?: number })?.duration === 0)
    .map((call) => call[0] as number)
}

/**
 * Freeze every `withSequence` at its **first** leg — the instantaneous snap to
 * the source value.
 *
 * The static mock otherwise collapses a sequence to its final leg, which is the
 * resting state: correct, but it shows nothing about the transition. Holding the
 * snap frame is how a style crossfade becomes observable at all, since progress
 * sits at 1 and every carried key renders at the source's value.
 */
function freezeAtSnapFrame(): void {
  jest
    .spyOn(Reanimated, 'withSequence')
    // The first argument is the `reduceMotion` of the sequence, and the
    // second is the snap leg.
    .mockImplementation((...args: unknown[]) => args[1] as never)
}

/** Flattened style of a rendered node, style-array and all. */
function getStyle(node: {
  props: { style?: unknown }
}): Record<string, unknown> {
  const raw = node.props.style
  const flat = Array.isArray(raw) ? raw.flat(Infinity) : [raw]
  return Object.assign({}, ...flat.filter(Boolean))
}

/**
 * Mount a target, hand it a layout, then re-render so `useAnimatedStyle`
 * re-reads the shared values the layout pass just wrote. Returns the target's
 * style at that moment.
 */
function styleAfterLayout(
  ui: ReactElement,
  rect: { x: number; y: number; width: number; height: number },
): Record<string, unknown> {
  const view = render(ui)
  fireLayout(view.getByTestId('el') as never, rect)
  flushMotion(view, ui)
  return getStyle(view.getByTestId('el') as never)
}

beforeEach(() => {
  clearSharedRegistry()
  __setSharedLayoutClock(undefined)
  __setSharedLayoutMeasurer(undefined)
  jest.restoreAllMocks()
})

afterEach(() => {
  __setSharedLayoutMeasurer(undefined)
})

describe('sharedRegistry', () => {
  it('register/peek/consume — happy path', () => {
    registerLayout('hero', par(10, 20, 100, 200))
    expect(peekSharedLayout('hero')).toEqual(par(10, 20, 100, 200))
    expect(consumeLayout('hero')?.rect).toEqual(par(10, 20, 100, 200))
  })

  it('a released rect is consumed once', () => {
    releaseLayout('hero', par(10, 20, 100, 200))
    expect(consumeLayout('hero')?.rect).toEqual(par(10, 20, 100, 200))
    expect(consumeLayout('hero')).toBeUndefined()
  })

  it('a mounted owner stays a source after a consume', () => {
    // The card stays mounted under the detail. It doesn't register again
    // unless its rect changes, so a consume must not take its entry away.
    const card = {}
    registerLayout('hero', par(0, 0, 50, 50), undefined, undefined, card)
    expect(consumeLayout('hero', {})?.rect).toEqual(par(0, 0, 50, 50))
    expect(consumeLayout('hero', {})?.rect).toEqual(par(0, 0, 50, 50))
  })

  it('a consume skips the caller’s own entry', () => {
    const owner = {}
    registerLayout('hero', par(0, 0, 50, 50), undefined, undefined, owner)
    expect(consumeLayout('hero', owner)).toBeUndefined()
  })

  it('a mounted owner wins over a released rect', () => {
    const card = {}
    const detail = {}
    registerLayout('hero', par(0, 0, 50, 50), undefined, undefined, card)
    registerLayout('hero', par(0, 100, 200, 150), undefined, undefined, detail)
    releaseLayout('hero', par(0, 100, 200, 150), undefined, detail)
    expect(consumeLayout('hero', {})?.rect).toEqual(par(0, 0, 50, 50))
  })

  it('the owner that registered last is the source', () => {
    const card = {}
    const detail = {}
    registerLayout('hero', par(0, 0, 50, 50), undefined, undefined, card)
    registerLayout('hero', par(0, 100, 200, 150), undefined, undefined, detail)
    // A new layout of the card keeps its place in the order.
    registerLayout('hero', par(0, 10, 50, 50), undefined, undefined, card)
    expect(consumeLayout('hero', {})?.rect).toEqual(par(0, 100, 200, 150))
    expect(peekSharedLayout('hero')).toEqual(par(0, 100, 200, 150))
  })

  it('releaseLayout removes only its own owner’s entry', () => {
    const card = {}
    const detail = {}
    registerLayout('hero', par(0, 0, 50, 50), undefined, undefined, card)
    registerLayout('hero', par(0, 100, 200, 150), undefined, undefined, detail)
    releaseLayout('hero', par(0, 100, 200, 150), undefined, detail)
    expect(__sharedRegistrySize()).toBe(2)
    releaseLayout('hero', par(0, 0, 50, 50), undefined, card)
    expect(__sharedRegistrySize()).toBe(1)
    expect(consumeLayout('hero')?.rect).toEqual(par(0, 0, 50, 50))
  })

  it('expired released entries are dropped on consume', () => {
    let now = 1000
    __setSharedLayoutClock(() => now)
    releaseLayout('hero', par(0, 0, 10, 10))
    now += SHARED_LAYOUT_TTL_MS + 1
    expect(consumeLayout('hero')).toBeUndefined()
    // peek also treats expired as missing
    releaseLayout('hero', par(1, 1, 1, 1))
    now += SHARED_LAYOUT_TTL_MS + 1
    expect(peekSharedLayout('hero')).toBeUndefined()
  })

  it('a mounted owner’s entry does not expire', () => {
    // A list card lays out once and then sits still: `onLayout` never fires
    // again, so the entry is never refreshed. It must still be a valid source
    // a minute later, because the owner is there to be re-measured.
    let now = 1000
    __setSharedLayoutClock(() => now)
    const remeasure = jest.fn()
    registerLayout('hero', win(0, 0, 10, 10), remeasure)
    now += SHARED_LAYOUT_TTL_MS * 60
    expect(peekSharedLayout('hero')).toEqual(win(0, 0, 10, 10))
    // A write for another id runs the sweep; the live entry survives it.
    releaseLayout('other', par(1, 1, 1, 1))
    expect(consumeLayout('hero')?.remeasure).toBe(remeasure)
  })

  it('releaseLayout overwrites the entry with a fresh TTL', () => {
    let now = 1000
    __setSharedLayoutClock(() => now)
    registerLayout('hero', par(0, 0, 0, 0))
    now += SHARED_LAYOUT_TTL_MS - 1
    releaseLayout('hero', par(5, 5, 5, 5))
    now += SHARED_LAYOUT_TTL_MS - 1 // still within the fresh TTL
    expect(peekSharedLayout('hero')).toEqual(par(5, 5, 5, 5))
  })

  it('different ids are isolated', () => {
    registerLayout('a', par(1, 1, 1, 1))
    registerLayout('b', par(2, 2, 2, 2))
    expect(consumeLayout('a')?.rect).toEqual(par(1, 1, 1, 1))
    expect(consumeLayout('b')?.rect).toEqual(par(2, 2, 2, 2))
  })

  it('carries a mounted owner’s remeasure hook through consume', () => {
    const remeasure = jest.fn()
    registerLayout('hero', win(0, 0, 10, 10), remeasure)
    expect(consumeLayout('hero')?.remeasure).toBe(remeasure)
  })

  it('releaseLayout drops the remeasure hook', () => {
    // The node is on its way out; measuring a detached view yields zeros, so
    // the stored rect is all a later consumer should get.
    registerLayout('hero', win(0, 0, 10, 10), jest.fn())
    releaseLayout('hero', win(0, 0, 10, 10))
    expect(consumeLayout('hero')?.remeasure).toBeUndefined()
  })
})

describe('Motion.* — layoutId integration', () => {
  it('no-op when no source rect is in the registry', () => {
    const withSpring = jest.spyOn(Reanimated, 'withSpring')
    const view = render(
      <Motion.View testID="el" layoutId="hero" style={boxStyle} />,
    )
    fireLayout(view.getByTestId('el') as never, {
      x: 100,
      y: 100,
      width: 50,
      height: 50,
    })
    // No source — no FLIP withSpring calls.
    expect(withSpring).not.toHaveBeenCalled()
    // Registry holds the latest rect so a future remount can FLIP from it.
    expect(peekSharedLayout('hero')).toEqual(par(100, 100, 50, 50))
  })

  it('consumes a source rect on first layout and kicks off FLIP', () => {
    const withSpring = jest.spyOn(Reanimated, 'withSpring')
    const withSequence = jest.spyOn(Reanimated, 'withSequence')
    registerLayout('hero', par(0, 0, 50, 50))

    const view = render(
      <Motion.View testID="el" layoutId="hero" style={boxStyle} />,
    )
    fireLayout(view.getByTestId('el') as never, {
      x: 100,
      y: 100,
      width: 100,
      height: 100,
    })

    // Four withSequence(snap, withSpring(toIdentity)) pairs — dx, dy, sx, sy.
    expect(withSequence).toHaveBeenCalledTimes(4)
    expect(withSpring).toHaveBeenCalledTimes(4)
  })

  it('leaves reduced motion to Inertia on each FLIP driver', () => {
    // A driver with no `reduceMotion` reads the OS setting itself, so a FLIP
    // under `<MotionConfig reducedMotion="never">` snapped on native.
    const never = Reanimated.ReduceMotion.Never
    const withSpring = jest.spyOn(Reanimated, 'withSpring')
    const withTiming = jest.spyOn(Reanimated, 'withTiming')
    const withSequence = jest.spyOn(Reanimated, 'withSequence')
    registerLayout('hero', par(0, 0, 50, 50))

    const view = render(
      <Motion.View testID="el" layoutId="hero" style={boxStyle} />,
    )
    fireLayout(view.getByTestId('el') as never, {
      x: 100,
      y: 100,
      width: 100,
      height: 100,
    })

    expect(withSequence).toHaveBeenCalledTimes(4)
    for (const call of withSequence.mock.calls) expect(call[0]).toBe(never)
    for (const call of [...withSpring.mock.calls, ...withTiming.mock.calls]) {
      expect(call[1]).toMatchObject({ reduceMotion: never })
    }
  })

  it('a timing FLIP passes easing and delay to the second leg', () => {
    const withTiming = jest.spyOn(Reanimated, 'withTiming')
    const withDelay = jest.spyOn(Reanimated, 'withDelay')
    const easing = (t: number) => {
      'worklet'
      return t * t
    }
    registerLayout('hero', par(0, 0, 50, 50))

    const view = render(
      <Motion.View
        testID="el"
        layoutId="hero"
        style={boxStyle}
        transition={{ type: 'timing', duration: 420, easing, delay: 100 }}
      />,
    )
    fireLayout(view.getByTestId('el') as never, {
      x: 100,
      y: 100,
      width: 100,
      height: 100,
    })

    // The second leg of each of the four FLIP sequences.
    const legs = withTiming.mock.calls.filter(
      (call) => (call[1] as { duration?: number })?.duration === 420,
    )
    expect(legs).toHaveLength(4)
    // Jest runs no Babel worklet plugin, so `ensureWorkletEasing` wraps the
    // function. The wrapper calls through, so assert on the curve.
    for (const call of legs) {
      const leg = (call[1] as { easing?: (t: number) => number }).easing
      expect(leg?.(0.5)).toBe(0.25)
    }
    expect(withDelay).toHaveBeenCalledTimes(4)
    expect(withDelay.mock.calls[0]?.[0]).toBe(100)
  })

  it('a spring FLIP passes delay to the second leg', () => {
    const withDelay = jest.spyOn(Reanimated, 'withDelay')
    registerLayout('hero', par(0, 0, 50, 50))

    const view = render(
      <Motion.View
        testID="el"
        layoutId="hero"
        style={boxStyle}
        transition={{ type: 'spring', delay: 80 }}
      />,
    )
    fireLayout(view.getByTestId('el') as never, {
      x: 100,
      y: 100,
      width: 100,
      height: 100,
    })

    expect(withDelay).toHaveBeenCalledTimes(4)
    expect(withDelay.mock.calls[0]?.[0]).toBe(80)
  })

  it('a FLIP with no delay does not call withDelay', () => {
    const withDelay = jest.spyOn(Reanimated, 'withDelay')
    registerLayout('hero', par(0, 0, 50, 50))

    const view = render(
      <Motion.View
        testID="el"
        layoutId="hero"
        style={boxStyle}
        transition={{ type: 'timing', duration: 300 }}
      />,
    )
    fireLayout(view.getByTestId('el') as never, {
      x: 100,
      y: 100,
      width: 100,
      height: 100,
    })

    expect(withDelay).not.toHaveBeenCalled()
  })

  it('reduced motion skips the FLIP animation', () => {
    jest.spyOn(Reanimated, 'useReducedMotion').mockReturnValue(true)
    const withSpring = jest.spyOn(Reanimated, 'withSpring')
    const withSequence = jest.spyOn(Reanimated, 'withSequence')
    registerLayout('hero', par(0, 0, 50, 50))

    const view = render(
      <Motion.View testID="el" layoutId="hero" style={boxStyle} />,
    )
    fireLayout(view.getByTestId('el') as never, {
      x: 100,
      y: 100,
      width: 100,
      height: 100,
    })

    expect(withSpring).not.toHaveBeenCalled()
    expect(withSequence).not.toHaveBeenCalled()
  })

  it('only the first layout consumes a source rect', () => {
    const withSpring = jest.spyOn(Reanimated, 'withSpring')
    registerLayout('hero', par(0, 0, 50, 50))

    const view = render(
      <Motion.View testID="el" layoutId="hero" style={boxStyle} />,
    )
    const node = view.getByTestId('el')
    fireLayout(node as never, { x: 100, y: 100, width: 100, height: 100 })
    expect(withSpring).toHaveBeenCalledTimes(4)

    // A second layout (resize, prop change) shouldn't re-trigger FLIP.
    // Re-seed to prove the consume guard, not a missing source, is the gate.
    registerLayout('hero', par(200, 200, 50, 50))
    fireLayout(node as never, { x: 100, y: 100, width: 110, height: 110 })
    expect(withSpring).toHaveBeenCalledTimes(4)
  })

  it('unmount releases the latest measured rect under the same id', () => {
    const view = render(
      <Motion.View testID="el" layoutId="hero" style={boxStyle} />,
    )
    fireLayout(view.getByTestId('el') as never, {
      x: 100,
      y: 100,
      width: 50,
      height: 50,
    })
    expect(peekSharedLayout('hero')).toEqual(par(100, 100, 50, 50))

    view.unmount()
    expect(peekSharedLayout('hero')).toEqual(par(100, 100, 50, 50))
  })

  it('forwards user-supplied onLayout and ref alongside the internal ones', () => {
    const userOnLayout = jest.fn()
    const userRef = jest.fn()
    const view = render(
      <Motion.View
        testID="el"
        layoutId="hero"
        ref={userRef as never}
        onLayout={userOnLayout}
        style={boxStyle}
      />,
    )
    expect(userRef).toHaveBeenCalled()

    fireLayout(view.getByTestId('el') as never, {
      x: 1,
      y: 2,
      width: 3,
      height: 4,
    })
    expect(userOnLayout).toHaveBeenCalledTimes(1)
  })
})

describe('Motion.* — layoutId omitted', () => {
  it('does not touch the registry when layoutId is omitted', () => {
    const view = render(<Motion.View testID="el" style={boxStyle} />)
    fireLayout(view.getByTestId('el') as never, {
      x: 100,
      y: 100,
      width: 50,
      height: 50,
    })
    expect(peekSharedLayout('hero')).toBeUndefined()
  })
})

// The reason item B exists. Parent-relative rects only compose when the source
// and target share an outer container; when their containers sit at different
// window offsets, every delta is short by exactly that offset. These cases pin
// the window-coordinate path that fixes it.
describe('layoutId — window coordinates', () => {
  it('computes the FLIP from window coords across differently-offset parents', () => {
    const withTiming = jest.spyOn(Reanimated, 'withTiming')
    // Source lived in a container 100px down the screen: parent-relative
    // (10, 10) is window (10, 110).
    registerLayout('hero', win(10, 110, 50, 50))
    // Target's container sits 400px down: parent-relative (10, 10) is window
    // (10, 410).
    stubMeasurements({ x: 10, y: 410, width: 100, height: 100 })

    const view = render(
      <Motion.View testID="el" layoutId="hero" style={boxStyle} />,
    )
    fireLayout(view.getByTestId('el') as never, {
      x: 10,
      y: 10,
      width: 100,
      height: 100,
    })

    // Centres: source (35, 135), target (60, 460) → delta (-25, -325).
    // Against the parent-relative implementation this was (-25, -25): the
    // 300px difference between the two containers was invisible.
    const snaps = flipSnapValues(withTiming)
    expect(snaps[0]).toBe(-25)
    expect(snaps[1]).toBe(-325)
  })

  it('records window coords in the registry when measurement succeeds', () => {
    stubMeasurements({ x: 10, y: 410, width: 100, height: 100 })

    const view = render(
      <Motion.View testID="el" layoutId="hero" style={boxStyle} />,
    )
    fireLayout(view.getByTestId('el') as never, {
      x: 10,
      y: 10,
      width: 100,
      height: 100,
    })

    expect(peekSharedLayout('hero')).toEqual(win(10, 410, 100, 100))
  })

  it('falls back to parent coords when the node cannot be measured', () => {
    // No `measureInWindow` on the host (the default in Jest, and the real
    // situation for any host that does not implement it).
    const view = render(
      <Motion.View testID="el" layoutId="hero" style={boxStyle} />,
    )
    fireLayout(view.getByTestId('el') as never, {
      x: 10,
      y: 10,
      width: 100,
      height: 100,
    })

    expect(peekSharedLayout('hero')).toEqual(par(10, 10, 100, 100))
  })

  it('treats a zero-sized measurement as unusable', () => {
    // Detached / not-yet-laid-out nodes report zeros rather than failing.
    // Trusting that would fling the element in from the top-left corner.
    stubMeasurements({ x: 0, y: 0, width: 0, height: 0 })

    const view = render(
      <Motion.View testID="el" layoutId="hero" style={boxStyle} />,
    )
    fireLayout(view.getByTestId('el') as never, {
      x: 10,
      y: 10,
      width: 100,
      height: 100,
    })

    expect(peekSharedLayout('hero')).toEqual(par(10, 10, 100, 100))
  })

  it('skips the FLIP when source and target are in different spaces', () => {
    const withSpring = jest.spyOn(Reanimated, 'withSpring')
    const withSequence = jest.spyOn(Reanimated, 'withSequence')
    // Source only ever got a parent-relative rect; target measures in window
    // space. The two are not comparable — the delta would be off by the
    // parent's window offset, so no animation is better than a wrong one.
    registerLayout('hero', par(10, 10, 50, 50))
    stubMeasurements({ x: 10, y: 410, width: 100, height: 100 })

    const view = render(
      <Motion.View testID="el" layoutId="hero" style={boxStyle} />,
    )
    fireLayout(view.getByTestId('el') as never, {
      x: 10,
      y: 10,
      width: 100,
      height: 100,
    })

    expect(withSpring).not.toHaveBeenCalled()
    expect(withSequence).not.toHaveBeenCalled()
  })
})

// Window coordinates are more fragile than parent-relative ones in one
// specific way: `onLayout` does not fire when an ANCESTOR scrolls, so a stored
// window rect goes stale as the user scrolls a list — where a parent-relative
// rect would have stayed valid. The mitigation is to re-measure the source at
// consume time whenever it is still mounted, which in a stack navigator it is.
describe('layoutId — source re-measure at consume time', () => {
  it('prefers a fresh source measurement over the stored rect', () => {
    const withTiming = jest.spyOn(Reanimated, 'withTiming')
    // Stored rect is from before the user scrolled 200px up.
    const remeasure = jest.fn(() => win(10, 110, 50, 50))
    registerLayout('hero', win(10, 310, 50, 50), remeasure)
    stubMeasurements({ x: 10, y: 410, width: 100, height: 100 })

    const view = render(
      <Motion.View testID="el" layoutId="hero" style={boxStyle} />,
    )
    fireLayout(view.getByTestId('el') as never, {
      x: 10,
      y: 10,
      width: 100,
      height: 100,
    })

    expect(remeasure).toHaveBeenCalledTimes(1)
    // Fresh source centre (35, 135) vs target (60, 460) → dy -325. The stale
    // stored rect would have given -125.
    expect(flipSnapValues(withTiming)[1]).toBe(-325)
  })

  it('falls back to the stored rect when the re-measure yields nothing', () => {
    const withTiming = jest.spyOn(Reanimated, 'withTiming')
    // Source unmounted between consume and the re-measure — a detached node
    // measures to nothing.
    const remeasure = () => undefined
    registerLayout('hero', win(10, 310, 50, 50), remeasure)
    stubMeasurements({ x: 10, y: 410, width: 100, height: 100 })

    const view = render(
      <Motion.View testID="el" layoutId="hero" style={boxStyle} />,
    )
    fireLayout(view.getByTestId('el') as never, {
      x: 10,
      y: 10,
      width: 100,
      height: 100,
    })

    // Stored source centre (35, 335) vs target (60, 460) → dy -125.
    expect(flipSnapValues(withTiming)[1]).toBe(-125)
  })

  it('a mounted element offers itself for re-measure', () => {
    // End-to-end: the element publishes a remeasure hook alongside its rect,
    // so a later mount can ask it for a current position.
    stubMeasurements({ x: 10, y: 410, width: 100, height: 100 })

    const view = render(
      <Motion.View testID="el" layoutId="hero" style={boxStyle} />,
    )
    fireLayout(view.getByTestId('el') as never, {
      x: 10,
      y: 10,
      width: 100,
      height: 100,
    })

    expect(typeof consumeLayout('hero')?.remeasure).toBe('function')
  })

  it('cancels its driven values on unmount', () => {
    // Tested on the hook rather than through a primitive: the factory cancels
    // ~two dozen of its own values too, which would bury the handful this hook
    // owns. They were missed by the `0.0.2` unmount-cancel pass.
    //
    // Five: the four FLIP transforms plus the style-carry progress. The carried
    // snapshot itself is assigned, never animated, so there is nothing on it
    // to cancel.
    const spy = jest.spyOn(Reanimated, 'cancelAnimation')
    const { unmount } = renderHook(() =>
      useSharedLayout({
        layoutId: 'hero',
        userRef: undefined,
        transition: undefined,
        shouldReduceMotion: false,
        userOnLayout: undefined,
      }),
    )

    spy.mockClear()
    unmount()
    expect(spy).toHaveBeenCalledTimes(5)
  })
})

// The rect FLIP moves and scales an element, but a hero card that changes
// colour, corner radius, or opacity between screens used to snap on those
// props while its frame animated — the most visible half of the transition
// arriving instantly. The carry crossfades the source's values for those keys
// over the same transition as the rect.
describe('layoutId — the rect released on unmount', () => {
  // A transform moves the measured rect without a layout pass. An element
  // that enters with `scale: 0.4 → 1` lays out once, mid-entrance, and that
  // rect is the only one `onLayout` ever reports. The unmount measurement is
  // what hands the next mount the rect at full scale.
  it('measures the node on unmount instead of trusting the last layout', () => {
    const seen = stubMeasurements(
      { x: 22, y: 22, width: 52, height: 52 },
      { x: 0, y: 0, width: 96, height: 96 },
    )

    const view = render(
      <Motion.View testID="el" layoutId="brand" style={boxStyle} />,
    )
    fireLayout(view.getByTestId('el') as never, {
      x: 0,
      y: 0,
      width: 96,
      height: 96,
    })
    expect(peekSharedLayout('brand')).toEqual(win(22, 22, 52, 52))

    view.unmount()
    expect(peekSharedLayout('brand')).toEqual(win(0, 0, 96, 96))
    // The cleanup ran while the ref was still attached: the measurer was
    // asked about a node, not about `null`.
    expect(seen).toHaveLength(2)
    expect(seen[1]).not.toBeNull()
    expect(seen[1]).toBe(seen[0])
  })

  it('falls back to the last layout rect when the node cannot be measured', () => {
    stubMeasurements({ x: 22, y: 22, width: 52, height: 52 }, undefined)

    const view = render(
      <Motion.View testID="el" layoutId="brand" style={boxStyle} />,
    )
    fireLayout(view.getByTestId('el') as never, {
      x: 0,
      y: 0,
      width: 96,
      height: 96,
    })

    view.unmount()
    expect(peekSharedLayout('brand')).toEqual(win(22, 22, 52, 52))
  })

  it('the next mount FLIPs from the unmount-time rect', () => {
    const withTiming = jest.spyOn(Reanimated, 'withTiming')
    // Source: one layout at scale 0.55, full size at unmount. Target: 32pt.
    stubMeasurements(
      { x: 22, y: 22, width: 52, height: 52 },
      { x: 0, y: 0, width: 96, height: 96 },
      { x: 0, y: 0, width: 32, height: 32 },
    )

    const source = render(
      <Motion.View testID="el" layoutId="brand" style={boxStyle} />,
    )
    fireLayout(source.getByTestId('el') as never, {
      x: 0,
      y: 0,
      width: 96,
      height: 96,
    })
    source.unmount()

    const target = render(
      <Motion.View testID="el" layoutId="brand" style={boxStyle} />,
    )
    fireLayout(target.getByTestId('el') as never, {
      x: 0,
      y: 0,
      width: 32,
      height: 32,
    })

    // Snap legs are dx, dy, sx, sy. 96 / 32 = 3, not 52 / 32 = 1.625.
    expect(flipSnapValues(withTiming).slice(2)).toEqual([3, 3])
  })
})

// On a slow device the first `onLayout` of the target can arrive more than
// the TTL after the commit that released the source. The target claims the
// rect when it mounts, so that delay does not cancel the FLIP. When the target
// can be measured then, the FLIP starts in that commit too: the first
// `onLayout` comes after the first paint, so a start from it showed the
// target at its new place for one frame.
describe('layoutId — the target claims the source when it mounts', () => {
  const detailStyle = { width: 200, height: 150 }
  let now = 0

  beforeEach(() => {
    now = 1000
    __setSharedLayoutClock(() => now)
  })

  // The keys make React unmount the tile and mount the detail, as two
  // different subtrees do in an app, instead of updating one element.
  function Swap({ detail }: { detail: boolean }) {
    return detail ? (
      <Motion.View
        key="detail"
        testID="detail"
        layoutId="card"
        style={detailStyle}
      />
    ) : (
      <Motion.View key="tile" testID="tile" layoutId="card" style={boxStyle} />
    )
  }

  it('FLIPs when the first layout arrives after the TTL', () => {
    const withSpring = jest.spyOn(Reanimated, 'withSpring')
    releaseLayout('hero', par(0, 0, 50, 50))

    const view = render(
      <Motion.View testID="el" layoutId="hero" style={boxStyle} />,
    )
    now += SHARED_LAYOUT_TTL_MS + 500
    fireLayout(view.getByTestId('el') as never, {
      x: 100,
      y: 100,
      width: 100,
      height: 100,
    })

    expect(withSpring).toHaveBeenCalledTimes(4)
  })

  it('FLIPs a swap in one render, however late the first layout arrives', () => {
    const withSpring = jest.spyOn(Reanimated, 'withSpring')
    const view = render(<Swap detail={false} />)
    fireLayout(view.getByTestId('tile') as never, {
      x: 0,
      y: 0,
      width: 50,
      height: 50,
    })

    view.rerender(<Swap detail />)
    now += SHARED_LAYOUT_TTL_MS + 500
    fireLayout(view.getByTestId('detail') as never, {
      x: 0,
      y: 100,
      width: 200,
      height: 150,
    })

    expect(withSpring).toHaveBeenCalledTimes(4)
  })

  it('starts the FLIP in the commit of a swap, before the first layout', () => {
    const withTiming = jest.spyOn(Reanimated, 'withTiming')
    stubMeasurements(
      { x: 0, y: 0, width: 50, height: 50 },
      { x: 0, y: 0, width: 50, height: 50 },
      { x: 0, y: 100, width: 200, height: 150 },
    )
    const view = render(<Swap detail={false} />)
    fireLayout(view.getByTestId('tile') as never, {
      x: 0,
      y: 0,
      width: 50,
      height: 50,
    })

    view.rerender(<Swap detail />)

    // Centres: tile (25, 25), detail (100, 175).
    expect(flipSnapValues(withTiming)).toEqual([-75, -150, 50 / 200, 50 / 150])
  })

  it('starts no second FLIP on the first layout after a mount-time start', () => {
    const withSpring = jest.spyOn(Reanimated, 'withSpring')
    stubMeasurements(
      { x: 0, y: 0, width: 50, height: 50 },
      { x: 0, y: 0, width: 50, height: 50 },
      { x: 0, y: 100, width: 200, height: 150 },
    )
    const view = render(<Swap detail={false} />)
    fireLayout(view.getByTestId('tile') as never, {
      x: 0,
      y: 0,
      width: 50,
      height: 50,
    })
    view.rerender(<Swap detail />)
    expect(withSpring).toHaveBeenCalledTimes(4)

    fireLayout(view.getByTestId('detail') as never, {
      x: 0,
      y: 100,
      width: 200,
      height: 150,
    })

    expect(withSpring).toHaveBeenCalledTimes(4)
    expect(peekSharedLayout('card')).toEqual(par(0, 100, 200, 150))
  })

  it('waits for the first layout when the target cannot be measured at mount', () => {
    const withSpring = jest.spyOn(Reanimated, 'withSpring')
    releaseLayout('hero', win(0, 0, 50, 50))
    stubMeasurements(undefined, { x: 100, y: 100, width: 100, height: 100 })

    const view = render(
      <Motion.View testID="el" layoutId="hero" style={boxStyle} />,
    )
    expect(withSpring).not.toHaveBeenCalled()

    fireLayout(view.getByTestId('el') as never, {
      x: 100,
      y: 100,
      width: 100,
      height: 100,
    })

    expect(withSpring).toHaveBeenCalledTimes(4)
  })

  it('runs no FLIP from a rect that expired before the mount', () => {
    const withSpring = jest.spyOn(Reanimated, 'withSpring')
    releaseLayout('hero', par(0, 0, 50, 50))
    now += SHARED_LAYOUT_TTL_MS + 1

    const view = render(
      <Motion.View testID="el" layoutId="hero" style={boxStyle} />,
    )
    fireLayout(view.getByTestId('el') as never, {
      x: 100,
      y: 100,
      width: 100,
      height: 100,
    })

    expect(withSpring).not.toHaveBeenCalled()
  })

  it('claims again when the id changes', () => {
    const withSpring = jest.spyOn(Reanimated, 'withSpring')
    const view = render(
      <Motion.View testID="el" layoutId="first" style={boxStyle} />,
    )
    fireLayout(view.getByTestId('el') as never, {
      x: 0,
      y: 0,
      width: 50,
      height: 50,
    })
    expect(withSpring).not.toHaveBeenCalled()

    releaseLayout('second', par(200, 200, 50, 50))
    view.rerender(
      <Motion.View testID="el" layoutId="second" style={boxStyle} />,
    )
    fireLayout(view.getByTestId('el') as never, {
      x: 0,
      y: 0,
      width: 60,
      height: 60,
    })

    expect(withSpring).toHaveBeenCalledTimes(4)
  })
})

// A list card stays mounted under the detail it opens, as a stack navigator
// keeps the screen below. The detail opens, closes and opens again.
describe('layoutId — a source that stays mounted', () => {
  const heroStyle = { width: 200, height: 150 }
  const CARD = { x: 0, y: 0, width: 50, height: 50 }
  const HERO = { x: 0, y: 100, width: 200, height: 150 }
  // Card centre (25, 25), hero centre (100, 175): dx, dy, sx, sy.
  const FROM_CARD = [-75, -150, 0.25, 50 / 150]
  let now = 0

  beforeEach(() => {
    now = 1000
    __setSharedLayoutClock(() => now)
  })

  function Gallery({ open }: { open: boolean }) {
    return (
      <>
        <Motion.View testID="card" layoutId="photo" style={boxStyle} />
        {open ? (
          <Motion.View testID="hero" layoutId="photo" style={heroStyle} />
        ) : null}
      </>
    )
  }

  function openDetail(view: ReturnType<typeof render>) {
    view.rerender(<Gallery open />)
    fireLayout(view.getByTestId('hero') as never, HERO)
  }

  it('FLIPs again when the detail opens a second time', () => {
    const withSpring = jest.spyOn(Reanimated, 'withSpring')
    const view = render(<Gallery open={false} />)
    fireLayout(view.getByTestId('card') as never, CARD)

    openDetail(view)
    expect(withSpring).toHaveBeenCalledTimes(4)

    view.rerender(<Gallery open={false} />)
    now += SHARED_LAYOUT_TTL_MS + 1
    openDetail(view)
    expect(withSpring).toHaveBeenCalledTimes(8)
  })

  it('a quick second open FLIPs from the card, not from the closed detail', () => {
    const withTiming = jest.spyOn(Reanimated, 'withTiming')
    const view = render(<Gallery open={false} />)
    fireLayout(view.getByTestId('card') as never, CARD)

    openDetail(view)
    view.rerender(<Gallery open={false} />)
    now += 100
    openDetail(view)

    const snaps = flipSnapValues(withTiming)
    expect(snaps.slice(0, 4)).toEqual(FROM_CARD)
    expect(snaps.slice(4, 8)).toEqual(FROM_CARD)
  })
})

describe('layoutId — style carry', () => {
  const SOURCE: SharedStyleSnapshot = {
    backgroundColor: 'red',
    borderRadius: 4,
    opacity: 0.5,
  }
  const targetStyle = {
    ...boxStyle,
    backgroundColor: 'blue',
    borderRadius: 12,
    opacity: 1,
  }
  const LAYOUT = { x: 0, y: 0, width: 50, height: 50 }
  const redBox = { ...boxStyle, backgroundColor: 'red' }
  const textStyle = { fontSize: 16 }

  const target = (style: object = targetStyle) => (
    <Motion.View testID="el" layoutId="hero" style={style} />
  )

  it('round-trips a snapshot through the registry alongside the rect', () => {
    releaseLayout('hero', par(0, 0, 50, 50), SOURCE)
    const source = consumeLayout('hero')
    expect(source?.rect).toEqual(par(0, 0, 50, 50))
    expect(source?.styles).toEqual(SOURCE)
  })

  it('drops the snapshot with the rect when the TTL passes', () => {
    let now = 1_000
    __setSharedLayoutClock(() => now)
    releaseLayout('hero', par(0, 0, 50, 50), SOURCE)
    now += SHARED_LAYOUT_TTL_MS + 1
    expect(consumeLayout('hero')).toBeUndefined()
  })

  it('crossfades colour, borderRadius and opacity from the source', () => {
    freezeAtSnapFrame()
    releaseLayout('hero', par(0, 0, 50, 50), SOURCE)

    const style = styleAfterLayout(target(), LAYOUT)
    expect(style.backgroundColor).toBe('red')
    expect(style.borderRadius).toBe(4)
    expect(style.opacity).toBe(0.5)
  })

  it('settles on the target’s own values', () => {
    // No snap-frame freeze: the sequence resolves to its final leg, which is
    // where the element ends up once the transition has played out.
    releaseLayout('hero', par(0, 0, 50, 50), SOURCE)

    const style = styleAfterLayout(target(), LAYOUT)
    expect(style.backgroundColor).toBe('blue')
    expect(style.borderRadius).toBe(12)
    expect(style.opacity).toBe(1)
  })

  it('drives the crossfade on the same transition as the rect', () => {
    const withSequence = jest.spyOn(Reanimated, 'withSequence')
    releaseLayout('hero', par(0, 0, 50, 50), SOURCE)

    const view = render(target())
    fireLayout(view.getByTestId('el') as never, LAYOUT)

    // The four transform legs, plus one for the whole style carry — a single
    // progress value however many keys are being carried.
    expect(withSequence).toHaveBeenCalledTimes(5)
  })

  it('ignores a carried key the target has no value for', () => {
    freezeAtSnapFrame()
    releaseLayout('hero', par(0, 0, 50, 50), { borderRadius: 4 })

    // The target never mentions `borderRadius`, so it isn't in its active set
    // and the worklet has nothing to blend onto.
    const style = styleAfterLayout(target(boxStyle), LAYOUT)
    expect(style.borderRadius).toBeUndefined()
  })

  it('leaves a target key the source said nothing about', () => {
    freezeAtSnapFrame()
    releaseLayout('hero', par(0, 0, 50, 50), { backgroundColor: 'red' })

    const style = styleAfterLayout(target(), LAYOUT)
    expect(style.backgroundColor).toBe('red')
    expect(style.borderRadius).toBe(12)
  })

  it('publishes its carried values when it unmounts', () => {
    const ui = target()
    const view = render(ui)
    fireLayout(view.getByTestId('el') as never, LAYOUT)
    view.unmount()

    expect(consumeLayout('hero')?.styles).toEqual({
      backgroundColor: 'blue',
      borderRadius: 12,
      opacity: 1,
    })
  })

  it('offers a live read while it is still mounted', () => {
    const view = render(target())
    fireLayout(view.getByTestId('el') as never, LAYOUT)

    expect(consumeLayout('hero')?.readStyles?.()).toEqual({
      backgroundColor: 'blue',
      borderRadius: 12,
      opacity: 1,
    })
  })

  it('prefers a live source read over the stored snapshot', () => {
    // Same reasoning as the rect re-measure: a mounted source's values move
    // without a layout pass, so the stored snapshot is a floor, not the truth.
    freezeAtSnapFrame()
    registerLayout('hero', par(0, 0, 50, 50), undefined, () => ({
      backgroundColor: 'green',
    }))

    const style = styleAfterLayout(target(), LAYOUT)
    expect(style.backgroundColor).toBe('green')
  })

  it('never carries transform keys — the FLIP owns them', () => {
    // Carrying a transform would apply the same displacement twice.
    const ui = (
      <Motion.View
        testID="el"
        layoutId="hero"
        style={redBox}
        animate={{ translateX: 30, scale: 2 }}
      />
    )
    const view = render(ui)
    fireLayout(view.getByTestId('el') as never, LAYOUT)
    view.unmount()

    expect(consumeLayout('hero')?.styles).toEqual({ backgroundColor: 'red' })
  })

  it('does not activate a carried key the element has no value for', () => {
    // A `Motion.Text` that inherits its colour from a parent has no `color` of
    // its own. Activating it anyway would rest it at the generic default —
    // 'transparent' — and the text would vanish on an element the consumer
    // only asked to move. Same failure mode as the `0.0.3` P0 regression,
    // reached from the other side.
    freezeAtSnapFrame()
    releaseLayout('hero', par(0, 0, 50, 50), { color: 'red' })

    const view = render(
      <Motion.Text testID="el" layoutId="hero" style={textStyle}>
        hi
      </Motion.Text>,
    )
    fireLayout(view.getByTestId('el') as never, LAYOUT)

    expect(getStyle(view.getByTestId('el') as never).color).toBeUndefined()
  })

  it('a consumed source overrides `initial` for carried keys', () => {
    // `initial` seeds the base value; the carry composites above it. So on the
    // mount that consumes a source, the first frame shows the source's colour
    // regardless of what `initial` asked for.
    freezeAtSnapFrame()
    releaseLayout('hero', par(0, 0, 50, 50), { backgroundColor: 'red' })

    const style = styleAfterLayout(
      <Motion.View
        testID="el"
        layoutId="hero"
        style={boxStyle}
        initial={{ backgroundColor: 'yellow' }}
        animate={{ backgroundColor: 'blue' }}
      />,
      LAYOUT,
    )
    expect(style.backgroundColor).toBe('red')
  })

  it('reduced motion snaps, matching the rect path', () => {
    jest.spyOn(Reanimated, 'useReducedMotion').mockReturnValue(true)
    freezeAtSnapFrame()
    releaseLayout('hero', par(0, 0, 50, 50), SOURCE)

    const style = styleAfterLayout(target(), LAYOUT)
    expect(style.backgroundColor).toBe('blue')
    expect(style.borderRadius).toBe(12)
  })

  it('`no-animation` snaps too', () => {
    freezeAtSnapFrame()
    releaseLayout('hero', par(0, 0, 50, 50), SOURCE)

    const style = styleAfterLayout(
      <Motion.View
        testID="el"
        layoutId="hero"
        style={targetStyle}
        transition={{ type: 'no-animation' }}
      />,
      LAYOUT,
    )
    expect(style.backgroundColor).toBe('blue')
  })

  it('skips the carry when source and target are in different spaces', () => {
    // Half a shared-element transition reads as a glitch, not as graceful
    // degradation — if the rect is skipped, so is the style.
    freezeAtSnapFrame()
    releaseLayout('hero', par(0, 0, 50, 50), SOURCE)
    stubMeasurements({ x: 10, y: 410, width: 100, height: 100 })

    const style = styleAfterLayout(target(), LAYOUT)
    expect(style.backgroundColor).toBe('blue')
  })
})

// The measurement contract itself, against the real `measureInWindow` path
// (no stub) — see `measureWindow.ts` for why synchronous-or-nothing is the
// rule rather than a limitation.
describe('measureWindowRect', () => {
  it('reads a synchronous measurement', () => {
    const node = {
      measureInWindow: (cb: (...a: number[]) => void) => cb(10, 410, 100, 100),
    }
    expect(measureWindowRect(node)).toEqual(win(10, 410, 100, 100))
  })

  it('treats an asynchronous measurement as unavailable', () => {
    // Paper answers over the bridge a tick later. Accepting that would put the
    // element in window space while its counterpart stayed parent-relative,
    // and mixed spaces cancel the transition — so the late answer is dropped.
    let late: ((...a: number[]) => void) | undefined
    const node = {
      measureInWindow: (cb: (...a: number[]) => void) => {
        late = cb
      },
    }
    expect(measureWindowRect(node)).toBeUndefined()
    expect(() => late?.(10, 410, 100, 100)).not.toThrow()
  })

  it('treats a node with no measureInWindow as unavailable', () => {
    expect(measureWindowRect({})).toBeUndefined()
    expect(measureWindowRect(null)).toBeUndefined()
  })

  it('rejects a zero-sized measurement', () => {
    const node = {
      measureInWindow: (cb: (...a: number[]) => void) => cb(0, 0, 0, 0),
    }
    expect(measureWindowRect(node)).toBeUndefined()
  })

  it('rejects a non-finite measurement', () => {
    const node = {
      measureInWindow: (cb: (...a: number[]) => void) => cb(NaN, 0, 100, 100),
    }
    expect(measureWindowRect(node)).toBeUndefined()
  })

  it('survives a host that throws on a detached node', () => {
    const node = {
      measureInWindow: () => {
        throw new Error('detached')
      },
    }
    expect(measureWindowRect(node)).toBeUndefined()
  })
})

// react-native-web answers `measureInWindow` from a `setTimeout`, so the
// synchronous rule above would leave every web FLIP parent-relative: a detail
// hero grew from its own padding offset, not from the card.
describe('measureWindowRect — web', () => {
  const NATIVE_OS = Platform.OS

  function setPlatform(os: string): void {
    Object.defineProperty(Platform, 'OS', { value: os, configurable: true })
  }

  afterEach(() => {
    setPlatform(NATIVE_OS)
  })

  function domNode(left: number, top: number, width: number, height: number) {
    return {
      getBoundingClientRect: () => ({ left, top, width, height }),
      measureInWindow: (cb: (...a: number[]) => void) => {
        setTimeout(() => cb(left, top, width, height), 0)
      },
    }
  }

  it('reads the DOM rect synchronously on web', () => {
    setPlatform('web')
    expect(measureWindowRect(domNode(21, 300, 388, 160))).toEqual(
      win(21, 300, 388, 160),
    )
  })

  it('holds the DOM rect to the same validation', () => {
    setPlatform('web')
    expect(measureWindowRect(domNode(0, 0, 0, 0))).toBeUndefined()
    expect(measureWindowRect(domNode(NaN, 0, 100, 100))).toBeUndefined()
    expect(measureWindowRect({})).toBeUndefined()
    expect(measureWindowRect(null)).toBeUndefined()
  })

  it('keeps measureInWindow on native when the node has a DOM rect too', () => {
    setPlatform('ios')
    const node = {
      getBoundingClientRect: () => ({ left: 1, top: 2, width: 3, height: 4 }),
      measureInWindow: (cb: (...a: number[]) => void) => cb(10, 410, 100, 100),
    }
    expect(measureWindowRect(node)).toEqual(win(10, 410, 100, 100))
  })
})

// Regression: the registry only ever shrank through `consumeLayout` /
// `peekSharedLayout`. A `layoutId` that unmounted and was never remounted left
// its rect in the module-level Map for the lifetime of the process — fine for a
// handful of hero images, not fine for per-item ids in a long-lived list
// (`layoutId={`photo-${item.id}`}`), where nothing ever consumes the release.
//
// Writes now amortize an expiry sweep: at most one full scan per TTL window, so
// a burst of layout events doesn't become a burst of scans.
describe('sharedRegistry — expiry sweep', () => {
  const RECT = par(0, 0, 10, 10)

  afterEach(() => {
    clearSharedRegistry()
    __setSharedLayoutClock(undefined)
  })

  it('evicts released rects that nothing ever consumed', () => {
    let now = 1_000
    __setSharedLayoutClock(() => now)

    for (let i = 0; i < 50; i++) releaseLayout(`photo-${i}`, RECT)
    expect(__sharedRegistrySize()).toBe(50)

    // Past the TTL, the next write sweeps the abandoned entries.
    now += SHARED_LAYOUT_TTL_MS + 1
    releaseLayout('photo-fresh', RECT)
    expect(__sharedRegistrySize()).toBe(1)
    expect(peekSharedLayout('photo-fresh')).toEqual(RECT)
  })

  it('does not grow without bound across many mount/unmount cycles', () => {
    let now = 1_000
    __setSharedLayoutClock(() => now)

    for (let i = 0; i < 500; i++) {
      registerLayout(`row-${i}`, RECT)
      releaseLayout(`row-${i}`, RECT)
      now += SHARED_LAYOUT_TTL_MS + 1
    }
    expect(__sharedRegistrySize()).toBeLessThanOrEqual(2)
  })

  it('keeps entries that are still inside their TTL', () => {
    let now = 1_000
    __setSharedLayoutClock(() => now)

    releaseLayout('hero', RECT)
    now += SHARED_LAYOUT_TTL_MS - 1
    releaseLayout('other', RECT)

    expect(peekSharedLayout('hero')).toEqual(RECT)
    expect(__sharedRegistrySize()).toBe(2)
  })

  it('the sweep leaves a still-mounted element’s entry alone', () => {
    let now = 1_000
    __setSharedLayoutClock(() => now)

    registerLayout('hero', RECT)
    now += SHARED_LAYOUT_TTL_MS * 3
    registerLayout('unrelated', RECT)
    expect(peekSharedLayout('hero')).toEqual(RECT)

    // Unmount replaces the open-ended entry with a timed one.
    releaseLayout('hero', RECT)
    now += SHARED_LAYOUT_TTL_MS + 1
    releaseLayout('other', RECT)
    expect(peekSharedLayout('hero')).toBeUndefined()
  })

  it('still hands a fresh release to the next mount', () => {
    let now = 1_000
    __setSharedLayoutClock(() => now)

    releaseLayout('hero', RECT)
    now += 10
    expect(consumeLayout('hero')?.rect).toEqual(RECT)
  })
})
