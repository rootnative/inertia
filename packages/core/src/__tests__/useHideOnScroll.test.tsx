import { act, render } from '@testing-library/react-native'
import * as Reanimated from 'react-native-reanimated'
import { useHideOnScroll, useMotionValue, useScroll } from '../values'

// The Reanimated mock runs a reaction once per render, not on a mutation. So
// each step moves the offset, then re-renders to let the reaction observe it.

interface Probe {
  offset?: Reanimated.SharedValue<number>
  progress?: Reanimated.SharedValue<number>
}

function HookProbe({
  probe,
  distance,
  maxOffset,
  tick,
}: {
  probe: Probe
  distance: number
  maxOffset?: number
  /** Bumped by `scrollTo` to defeat React's reference-equal bail-out. */
  tick: number
}): null {
  const offset = useMotionValue(0)
  const end = useMotionValue(maxOffset ?? 0)
  probe.offset = offset
  probe.progress = useHideOnScroll(offset, {
    distance,
    maxOffset: maxOffset === undefined ? undefined : end,
  })
  void tick
  return null
}

function mount(distance = 80, maxOffset?: number) {
  const probe: Probe = {}
  let tick = 0
  const element = () => (
    <HookProbe
      probe={probe}
      distance={distance}
      maxOffset={maxOffset}
      tick={tick}
    />
  )
  const result = render(element())
  const scrollTo = (offset: number) => {
    act(() => {
      probe.offset!.value = offset
    })
    act(() => {
      tick += 1
      result.rerender(element())
    })
  }
  return { probe, scrollTo }
}

interface ScrollProbeState {
  onScroll?: (event: unknown) => void
  progress?: Reanimated.SharedValue<number>
}

function ScrollProbe({
  probe,
  maxOffset,
  tick,
}: {
  probe: ScrollProbeState
  maxOffset?: number
  tick: number
}): null {
  const { scrollY, onScroll } = useScroll()
  const end = useMotionValue(maxOffset ?? 0)
  probe.onScroll = onScroll as unknown as (event: unknown) => void
  probe.progress = useHideOnScroll(scrollY, {
    distance: 80,
    maxOffset: maxOffset === undefined ? undefined : end,
  })
  void tick
  return null
}

/** Content 1000 high in a 600-high viewport: the end is at 400. */
function scrollEvent(y: number) {
  return {
    contentOffset: { x: 0, y },
    contentSize: { width: 360, height: 1000 },
    layoutMeasurement: { width: 360, height: 600 },
    contentInset: { top: 0, left: 0, bottom: 0, right: 0 },
  }
}

function mountScroll(maxOffset?: number) {
  const probe: ScrollProbeState = {}
  let tick = 0
  const element = () => (
    <ScrollProbe probe={probe} maxOffset={maxOffset} tick={tick} />
  )
  const result = render(element())
  const scrollTo = (y: number) => {
    act(() => {
      probe.onScroll!(scrollEvent(y))
    })
    act(() => {
      tick += 1
      result.rerender(element())
    })
  }
  return { probe, scrollTo }
}

describe('useHideOnScroll', () => {
  it('rests at 0', () => {
    const { probe } = mount()
    expect(probe.progress!.value).toBe(0)
  })

  it('rises with a scroll down, one point of scroll for one point of distance', () => {
    const { probe, scrollTo } = mount(80)
    scrollTo(20)
    expect(probe.progress!.value).toBeCloseTo(0.25)
    scrollTo(60)
    expect(probe.progress!.value).toBeCloseTo(0.75)
  })

  it('clamps at 1 on a long scroll down', () => {
    const { probe, scrollTo } = mount(80)
    scrollTo(500)
    expect(probe.progress!.value).toBe(1)
    scrollTo(900)
    expect(probe.progress!.value).toBe(1)
  })

  it('falls with a scroll up from anywhere, not only from the top', () => {
    const { probe, scrollTo } = mount(80)
    scrollTo(500)
    scrollTo(460)
    expect(probe.progress!.value).toBeCloseTo(0.5)
    scrollTo(380)
    expect(probe.progress!.value).toBe(0)
  })

  it('is 0 at the top and after an overscroll bounce', () => {
    const { probe, scrollTo } = mount(80)
    scrollTo(500)
    scrollTo(0)
    expect(probe.progress!.value).toBe(0)
    scrollTo(500)
    scrollTo(-40)
    expect(probe.progress!.value).toBe(0)
  })

  it('does not count a bounce past the end of the content', () => {
    const { probe, scrollTo } = mount(80, 400)
    scrollTo(400)
    expect(probe.progress!.value).toBe(1)
    scrollTo(460)
    scrollTo(400)
    expect(probe.progress!.value).toBe(1)
    scrollTo(360)
    expect(probe.progress!.value).toBeCloseTo(0.5)
  })

  it('keeps the progress when the distance is 0 and the offset does not move', () => {
    const { probe, scrollTo } = mount(0, 400)
    scrollTo(200)
    expect(probe.progress!.value).toBe(1)
    scrollTo(400)
    expect(probe.progress!.value).toBe(1)
    scrollTo(430)
    expect(probe.progress!.value).toBe(1)
    scrollTo(400)
    expect(probe.progress!.value).toBe(1)
    scrollTo(300)
    expect(probe.progress!.value).toBe(0)
    scrollTo(0)
    expect(probe.progress!.value).toBe(0)
  })

  it('reads the end of the content from a useScroll offset', () => {
    const { probe, scrollTo } = mountScroll()
    scrollTo(400)
    expect(probe.progress!.value).toBe(1)
    scrollTo(460)
    scrollTo(400)
    expect(probe.progress!.value).toBe(1)
    scrollTo(360)
    expect(probe.progress!.value).toBeCloseTo(0.5)
  })

  it('lets maxOffset replace the end that useScroll records', () => {
    // An iOS automatic inset of 34 is not in the event, so the recorded end
    // is 400 while the content can rest at 434.
    const { probe, scrollTo } = mountScroll(434)
    scrollTo(434)
    expect(probe.progress!.value).toBe(1)
    scrollTo(394)
    expect(probe.progress!.value).toBeCloseTo(0.5)
  })

  it('starts again from a new offset source', () => {
    // Two lists, as the tabs of a screen have, and a bar that follows the
    // active one. The second list rests lower than the first, so a hook that
    // keeps its previous offset reads the switch as a long scroll down.
    const probe: Probe = {}
    const sources: Reanimated.SharedValue<number>[] = []
    let active = 0
    let tick = 0
    function SwapProbe({ tick: t }: { tick: number }): null {
      const first = useMotionValue(0)
      const second = useMotionValue(300)
      sources[0] = first
      sources[1] = second
      probe.offset = active === 0 ? first : second
      probe.progress = useHideOnScroll(probe.offset, { distance: 80 })
      void t
      return null
    }
    const result = render(<SwapProbe tick={tick} />)
    const rerender = () => {
      act(() => {
        tick += 1
        result.rerender(<SwapProbe tick={tick} />)
      })
    }
    act(() => {
      sources[0]!.value = 100
    })
    rerender()
    expect(probe.progress!.value).toBe(1)

    active = 1
    rerender()
    expect(probe.progress!.value).toBe(0)

    act(() => {
      sources[1]!.value = 340
    })
    rerender()
    expect(probe.progress!.value).toBeCloseTo(0.5)
  })

  it('passes no dependency list to its reaction', () => {
    const spy = jest.spyOn(Reanimated, 'useAnimatedReaction')
    mount()
    expect(spy).toHaveBeenCalled()
    for (const call of spy.mock.calls) {
      expect(call).toHaveLength(2)
    }
    spy.mockRestore()
  })
})
