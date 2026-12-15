import { MotionConfig, TRANSPARENT } from '@rootnative/inertia'
import { flushMotion, renderWithMotion } from '@rootnative/inertia/testing'
import * as Reanimated from 'react-native-reanimated'
import { MotionPath } from '../MotionPath'

// Reach into the rendered tree for the mock Path's props. The jest mock (see
// ../jest.setup.js) renders SVG primitives as plain Views that forward every
// prop; the Reanimated mock turns `createAnimatedComponent(Path)` into a
// forwardRef passthrough, so the `animatedProps` object reaches the leaf
// intact.
function getPathProps(result: ReturnType<typeof renderWithMotion>) {
  const json = result.toJSON() as { props: Record<string, unknown> } | null
  if (!json) throw new Error('rendered tree was null')
  return json.props
}

describe('MotionPath', () => {
  beforeEach(() => {
    jest.restoreAllMocks()
  })

  it('mounts with the static d and forwards it to Path', () => {
    const result = renderWithMotion(
      <MotionPath d="M 0 0 L 10 10 Z" testID="path" />,
    )
    expect(getPathProps(result).d).toBe('M 0 0 L 10 10 Z')
  })

  it('morphs d element-wise through withSpring by default', () => {
    const withSpring = jest.spyOn(Reanimated, 'withSpring')

    renderWithMotion(
      <MotionPath d="M 0 0 L 10 10" animate={{ d: 'M 5 5 L 20 20' }} />,
    )

    // 4 numeric params (M.x, M.y, L.x, L.y) → 4 withSpring calls.
    expect(withSpring).toHaveBeenCalledWith(5, expect.any(Object), undefined)
    expect(withSpring).toHaveBeenCalledWith(20, expect.any(Object), undefined)
    expect(withSpring).toHaveBeenCalledTimes(4)
  })

  it('reflects the morphed path in animatedProps.d after the effect flush', () => {
    const result = renderWithMotion(
      <MotionPath
        d="M 0 0 L 10 10 Z"
        animate={{ d: 'M 5 5 L 20 20 Z' }}
        transition={{ type: 'timing', duration: 200 }}
      />,
    )
    const animated = getPathProps(result).animatedProps as { d: string }
    expect(animated.d).toBe('M 5 5L 20 20Z')
  })

  it('seeds a static fill="none" as TRANSPARENT in animatedProps', () => {
    const result = renderWithMotion(
      <MotionPath d="M 0 0 L 10 10 Z" fill="none" stroke="#0ea5e9" />,
    )
    const animated = getPathProps(result).animatedProps as {
      fill: string
      stroke: string
    }
    expect(animated.fill).toBe(TRANSPARENT)
    expect(animated.stroke).toBe('#0ea5e9')
  })

  it('maps a "none" target to TRANSPARENT', () => {
    const result = renderWithMotion(
      <MotionPath
        d="M 0 0 L 10 10 Z"
        stroke="#0ea5e9"
        animate={{ stroke: 'none' }}
        transition={{ type: 'timing', duration: 100 }}
      />,
    )
    const animated = getPathProps(result).animatedProps as { stroke: string }
    expect(animated.stroke).toBe(TRANSPARENT)
  })

  it('animates fill and stroke as colors', () => {
    const withTiming = jest.spyOn(Reanimated, 'withTiming')

    renderWithMotion(
      <MotionPath
        d="M 0 0 L 10 10 Z"
        fill="#000000"
        stroke="#ffffff"
        animate={{ fill: '#ff0000', stroke: '#00ff00' }}
        transition={{ type: 'timing', duration: 100 }}
      />,
    )

    expect(withTiming).toHaveBeenCalledWith(
      '#ff0000',
      expect.any(Object),
      undefined,
    )
    expect(withTiming).toHaveBeenCalledWith(
      '#00ff00',
      expect.any(Object),
      undefined,
    )
  })

  it('animates strokeWidth, opacity, and strokeDashoffset numerically', () => {
    const result = renderWithMotion(
      <MotionPath
        d="M 0 0 L 10 10 Z"
        strokeWidth={1}
        opacity={1}
        strokeDashoffset={0}
        animate={{ strokeWidth: 4, opacity: 0.3, strokeDashoffset: 100 }}
      />,
    )

    const animated = getPathProps(result).animatedProps as {
      strokeWidth: number
      opacity: number
      strokeDashoffset: number
    }
    expect(animated.strokeWidth).toBe(4)
    expect(animated.opacity).toBe(0.3)
    expect(animated.strokeDashoffset).toBe(100)
  })

  it('applies per-property transitions independently', () => {
    const withSpring = jest.spyOn(Reanimated, 'withSpring')
    const withTiming = jest.spyOn(Reanimated, 'withTiming')

    renderWithMotion(
      <MotionPath
        d="M 0 0 L 10 10"
        fill="#000"
        animate={{
          d: 'M 5 5 L 20 20',
          fill: '#fff',
        }}
        transition={{
          d: { type: 'spring', tension: 200 },
          fill: { type: 'timing', duration: 100 },
        }}
      />,
    )

    expect(withSpring).toHaveBeenCalledWith(5, expect.any(Object), undefined)
    expect(withTiming).toHaveBeenCalledWith(
      '#fff',
      expect.any(Object),
      undefined,
    )
  })

  it('gives a prop with no entry the config keys of a mixed map', () => {
    const withSpring = jest.spyOn(Reanimated, 'withSpring')
    const withTiming = jest.spyOn(Reanimated, 'withTiming')

    renderWithMotion(
      <MotionPath
        d="M 0 0 L 10 10"
        fill="#000"
        animate={{ d: 'M 5 5 L 20 20', fill: '#fff' }}
        transition={{
          type: 'timing',
          duration: 260,
          fill: { type: 'spring', tension: 200 },
        }}
      />,
    )

    expect(withTiming).toHaveBeenCalledWith(
      5,
      expect.objectContaining({ duration: 260 }),
      undefined,
    )
    expect(withSpring).toHaveBeenCalledWith(
      '#fff',
      expect.any(Object),
      undefined,
    )
  })

  it('throws in dev when animate.d has a different command sequence', () => {
    // (__DEV__ is true under the Jest setup — see root jest.setup.js)
    expect(() =>
      renderWithMotion(
        <MotionPath d="M 0 0 L 10 10 Z" animate={{ d: 'M 0 0 L 10 10' }} />,
      ),
    ).toThrow(/template mismatch|command count differs/)
  })

  it('throws in dev when the d prop template changes between renders', () => {
    const { rerender } = renderWithMotion(<MotionPath d="M 0 0 L 10 10 Z" />)
    expect(() => rerender(<MotionPath d="M 0 0 L 10 10" />)).toThrow(
      /d prop template changed after mount/,
    )
  })

  it('initial: false starts at the animate target — no mount animation', () => {
    const result = renderWithMotion(
      <MotionPath
        d="M 0 0 L 10 10 Z"
        initial={false}
        animate={{ d: 'M 5 5 L 20 20 Z' }}
      />,
    )

    const animated = getPathProps(result).animatedProps as { d: string }
    expect(animated.d).toBe('M 5 5L 20 20Z')
  })

  it('respects reduced motion by skipping interpolation', () => {
    jest.spyOn(Reanimated, 'useReducedMotion').mockReturnValue(true)
    const withSpring = jest.spyOn(Reanimated, 'withSpring')

    const result = renderWithMotion(
      <MotionPath d="M 0 0 L 10 10 Z" animate={{ d: 'M 5 5 L 20 20 Z' }} />,
    )

    expect(withSpring).not.toHaveBeenCalled()
    const animated = getPathProps(result).animatedProps as { d: string }
    expect(animated.d).toBe('M 5 5L 20 20Z')
  })
})

describe('MotionPath — transition identity', () => {
  beforeEach(() => {
    jest.restoreAllMocks()
  })

  it('does not restart the morph when a parent re-renders with a fresh transition literal', () => {
    const withTiming = jest.spyOn(Reanimated, 'withTiming')
    const ui = () => (
      <MotionPath
        d="M 0 0 L 10 10"
        animate={{ d: 'M 5 5 L 20 20' }}
        transition={{ type: 'timing', duration: 200 }}
      />
    )
    const result = renderWithMotion(ui())
    const afterMount = withTiming.mock.calls.length
    expect(afterMount).toBeGreaterThan(0)

    result.rerender(ui())
    result.rerender(ui())
    expect(withTiming.mock.calls.length).toBe(afterMount)

    result.rerender(
      <MotionPath
        d="M 0 0 L 10 10"
        animate={{ d: 'M 5 5 L 20 20' }}
        transition={{ type: 'timing', duration: 900 }}
      />,
    )
    expect(withTiming.mock.calls.length).toBeGreaterThan(afterMount)
  })
})

describe('MotionPath — type-less spring config', () => {
  beforeEach(() => {
    jest.restoreAllMocks()
  })

  it('treats a spring config without `type` as the top-level transition', () => {
    const withSpring = jest.spyOn(Reanimated, 'withSpring')
    renderWithMotion(
      <MotionPath
        d="M 0 0 L 10 10"
        animate={{ d: 'M 5 5 L 20 20' }}
        transition={{ tension: 300, friction: 20 }}
      />,
    )
    expect(withSpring).toHaveBeenCalledTimes(4)
    const [, config] = withSpring.mock.calls[0]!
    expect(config).toMatchObject({ stiffness: 300, damping: 20 })
  })

  it('throws in dev when initial.d has a different command sequence', () => {
    expect(() =>
      renderWithMotion(
        <MotionPath d="M 0 0 L 10 10 Z" initial={{ d: 'M 0 0 L 10 10' }} />,
      ),
    ).toThrow(/initial\.d template mismatch/)
  })
})

describe('MotionPath — named transitions', () => {
  beforeEach(() => {
    jest.restoreAllMocks()
  })

  it('resolves a top-level name from the nearest MotionConfig', () => {
    const withTiming = jest.spyOn(Reanimated, 'withTiming')
    renderWithMotion(
      <MotionConfig transitions={{ grow: { type: 'timing', duration: 250 } }}>
        <MotionPath
          d="M 0 0 L 10 10"
          strokeDashoffset={40}
          animate={{ strokeDashoffset: 0 }}
          transition="grow"
        />
      </MotionConfig>,
    )
    expect(withTiming).toHaveBeenCalledWith(
      0,
      expect.objectContaining({ duration: 250 }),
      undefined,
    )
  })

  it('resolves a name inside the per-property map', () => {
    const withTiming = jest.spyOn(Reanimated, 'withTiming')
    const withSpring = jest.spyOn(Reanimated, 'withSpring')
    renderWithMotion(
      <MotionConfig
        transitions={{ 'ring-color': { type: 'timing', duration: 120 } }}
      >
        <MotionPath
          d="M 0 0 L 10 10"
          stroke="#000000"
          animate={{ d: 'M 5 5 L 20 20', stroke: '#ffffff' }}
          transition={{ stroke: 'ring-color' }}
        />
      </MotionConfig>,
    )
    expect(withTiming).toHaveBeenCalledWith(
      '#ffffff',
      expect.objectContaining({ duration: 120 }),
      undefined,
    )
    expect(withSpring).toHaveBeenCalledTimes(4)
  })
})

describe('MotionPath — paint keys that no source sets', () => {
  const PAINT_KEYS = [
    'fill',
    'stroke',
    'strokeWidth',
    'strokeOpacity',
    'fillOpacity',
    'opacity',
    'strokeDashoffset',
  ]

  beforeEach(() => {
    jest.restoreAllMocks()
  })

  it('writes none of them, so the path takes the values of its G', () => {
    const result = renderWithMotion(<MotionPath d="M 0 0 L 10 10 Z" />)
    const animated = getPathProps(result).animatedProps as Record<
      string,
      unknown
    >
    for (const key of PAINT_KEYS) expect(animated).not.toHaveProperty(key)
  })

  it('writes a key that a static prop, initial or animate sets at mount', () => {
    const result = renderWithMotion(
      <MotionPath
        d="M 0 0 L 10 10 Z"
        stroke="#0ea5e9"
        initial={{ strokeWidth: 2 }}
        animate={{ strokeDashoffset: 0 }}
      />,
    )
    const animated = getPathProps(result).animatedProps as Record<
      string,
      unknown
    >
    expect(animated.stroke).toBe('#0ea5e9')
    expect(animated.strokeWidth).toBe(2)
    expect(animated.strokeDashoffset).toBe(0)
    expect(animated).not.toHaveProperty('fill')
    expect(animated).not.toHaveProperty('strokeOpacity')
    expect(animated).not.toHaveProperty('fillOpacity')
    expect(animated).not.toHaveProperty('opacity')
  })

  it('writes a fill that animate sets after mount', () => {
    const result = renderWithMotion(<MotionPath d="M 0 0 L 10 10 Z" />)
    const next = (
      <MotionPath
        d="M 0 0 L 10 10 Z"
        animate={{ fill: '#7c3aed' }}
        transition={{ type: 'timing', duration: 100 }}
      />
    )
    flushMotion(result, next)
    flushMotion(result, next)

    const animated = getPathProps(result).animatedProps as Record<
      string,
      unknown
    >
    expect(animated.fill).toBe('#7c3aed')
  })

  it('starts to write a key that animate sets after mount', () => {
    const withTiming = jest.spyOn(Reanimated, 'withTiming')
    const result = renderWithMotion(<MotionPath d="M 0 0 L 10 10 Z" />)
    const next = (
      <MotionPath
        d="M 0 0 L 10 10 Z"
        animate={{ stroke: '#ff0000' }}
        transition={{ type: 'timing', duration: 100 }}
      />
    )
    flushMotion(result, next)
    flushMotion(result, next)

    expect(withTiming).toHaveBeenCalledWith(
      '#ff0000',
      expect.any(Object),
      undefined,
    )
    const animated = getPathProps(result).animatedProps as Record<
      string,
      unknown
    >
    expect(animated.stroke).toBe('#ff0000')
    expect(animated).not.toHaveProperty('strokeWidth')
  })
})
