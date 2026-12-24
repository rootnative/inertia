import { useRef, type ReactElement } from 'react'
import { render } from '@testing-library/react-native'
import { MotionConfig } from '@rootnative/inertia'
import * as Reanimated from 'react-native-reanimated'
import { MotionLinearGradient } from '../MotionLinearGradient'

const loop = { type: 'timing', duration: 300, repeat: 'infinite' } as const
const once = { type: 'timing', duration: 300 } as const

// The mock drivers return their target, so the end value can't show a
// restart. The log of each write can.
function recordWrites() {
  const logs: unknown[][] = []
  jest.spyOn(Reanimated, 'useSharedValue').mockImplementation(((
    initial: unknown,
  ) => {
    const ref = useRef<{ value: unknown } | null>(null)
    if (ref.current === null) {
      const log: unknown[] = []
      logs.push(log)
      let value = initial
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
  const { rerender } = render(
    <MotionConfig reducedMotion="always">{element}</MotionConfig>,
  )
  writes.clear()
  rerender(<MotionConfig reducedMotion="never">{element}</MotionConfig>)
  return writes.written()
}

describe('a loop when reduced motion turns off', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('starts each dimension again from `initial`', () => {
    expect(
      snapThenRelease(
        <MotionLinearGradient
          colors={['#111111', '#222222']}
          locations={[0, 1]}
          initial={{
            colors: ['#000000', '#ffffff'],
            start: { x: 0.1, y: 0.2 },
            end: { x: 0.3, y: 0.4 },
            locations: [0.1, 0.9],
          }}
          animate={{
            colors: ['#ff0000', '#0000ff'],
            start: { x: 0.5, y: 0.6 },
            end: { x: 0.7, y: 0.8 },
            locations: [0.2, 0.8],
          }}
          transition={loop}
        />,
      ),
    ).toEqual([
      ['#000000', '#ff0000'],
      ['#ffffff', '#0000ff'],
      [0.1, 0.5],
      [0.2, 0.6],
      [0.3, 0.7],
      [0.4, 0.8],
      [0.1, 0.2],
      [0.9, 0.8],
    ])
  })

  it('starts again from the static props with no `initial`', () => {
    expect(
      snapThenRelease(
        <MotionLinearGradient
          colors={['#000000', '#ffffff']}
          animate={{ colors: ['#ff0000', '#0000ff'] }}
          transition={loop}
        />,
      ),
    ).toEqual([
      ['#000000', '#ff0000'],
      ['#ffffff', '#0000ff'],
    ])
  })

  it('leaves a finite animation at its target', () => {
    expect(
      snapThenRelease(
        <MotionLinearGradient
          colors={['#000000', '#ffffff']}
          animate={{ colors: ['#ff0000', '#0000ff'] }}
          transition={once}
        />,
      ),
    ).toEqual([['#ff0000'], ['#0000ff']])
  })
})
