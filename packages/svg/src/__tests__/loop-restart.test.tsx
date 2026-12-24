import { useRef, type ReactElement } from 'react'
import { render } from '@testing-library/react-native'
import { MotionConfig } from '@rootnative/inertia'
import * as Reanimated from 'react-native-reanimated'
import { MotionPath } from '../MotionPath'
import { MotionCircle } from '../shapes'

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

  it('starts each kind of shape prop again from `initial`', () => {
    expect(
      snapThenRelease(
        <MotionCircle
          r={5}
          initial={{ r: 10, fill: '#000000', strokeDasharray: [1, 2] }}
          animate={{ r: 40, fill: '#ff0000', strokeDasharray: [3, 4] }}
          transition={loop}
        />,
      ),
    ).toEqual([
      [10, 40],
      ['#000000', '#ff0000'],
      [1, 3],
      [2, 4],
    ])
  })

  it('starts a shape again from its static props with no `initial`', () => {
    expect(
      snapThenRelease(
        <MotionCircle r={10} animate={{ r: 40 }} transition={loop} />,
      ),
    ).toEqual([[10, 40]])
  })

  it('starts a path and its scalar props again from `initial`', () => {
    expect(
      snapThenRelease(
        <MotionPath
          d="M 9 9"
          initial={{ d: 'M 0 1', fill: '#000000', opacity: 0 }}
          animate={{ d: 'M 5 6', fill: '#ff0000', opacity: 1 }}
          transition={loop}
        />,
      ),
    ).toEqual([
      [0, 5],
      [1, 6],
      ['#000000', '#ff0000'],
      [0, 1],
    ])
  })

  it('restarts only the keys that loop', () => {
    expect(
      snapThenRelease(
        <MotionCircle
          r={10}
          cx={0}
          animate={{ r: 40, cx: 20 }}
          transition={{
            r: { ...loop, repeat: { count: 'infinite' } },
            cx: once,
          }}
        />,
      ),
    ).toEqual(expect.arrayContaining([[10, 40], [20]]))
  })

  it('leaves a finite path animation at its target', () => {
    expect(
      snapThenRelease(
        <MotionPath
          d="M 0 1"
          animate={{ d: 'M 5 6' }}
          transition={{ ...once, repeat: 3 }}
        />,
      ),
    ).toEqual([[5], [6]])
  })
})
