import type { ReactElement } from 'react'
import { flushMotion, renderWithMotion } from '@rootnative/inertia/testing'
import { MotionPath } from '../MotionPath'
import { MotionCircle } from '../shapes'

/** The animated props of the last of `frames`, each one rendered in turn. */
function animatedPropsAfter(...frames: [ReactElement, ...ReactElement[]]) {
  const [first, ...rest] = frames
  const result = renderWithMotion(first)
  for (const frame of rest) flushMotion(result, frame)
  // The mock runs the worklet in render, so an effect shows one render later.
  flushMotion(result, frames[frames.length - 1]!)
  const json = result.toJSON() as { props: Record<string, unknown> } | null
  return json?.props.animatedProps as Record<string, unknown>
}

describe('a static prop of a shape that changes after mount', () => {
  it('shows the new value of each kind of prop', () => {
    const circle = (cx: number, fill: string, dash: number[]) => (
      <MotionCircle
        cx={cx}
        cy={50}
        r={10}
        fill={fill}
        strokeDasharray={dash}
        animate={{ r: 40 }}
      />
    )
    expect(
      animatedPropsAfter(
        circle(50, '#000000', [1, 2]),
        circle(80, '#ff0000', [3, 4]),
      ),
    ).toMatchObject({
      cx: 80,
      cy: 50,
      fill: '#ff0000',
      strokeDasharray: [3, 4],
      r: 40,
    })
  })

  it('leaves a prop that `animate` or `initial` set to the animation', () => {
    expect(
      animatedPropsAfter(
        <MotionCircle cx={1} r={1} initial={{ cx: 5 }} animate={{ r: 40 }} />,
        <MotionCircle cx={2} r={2} initial={{ cx: 5 }} animate={{ r: 40 }} />,
        <MotionCircle cx={3} r={3} />,
      ),
    ).toEqual({ cx: 5, r: 40 })
  })

  it('goes to the target when `animate` sets the prop in the same render', () => {
    expect(
      animatedPropsAfter(
        <MotionCircle cx={50} />,
        <MotionCircle cx={80} animate={{ cx: 100 }} />,
      ),
    ).toEqual({ cx: 100 })
  })

  it('keeps the last value of a prop that the parent removes', () => {
    expect(
      animatedPropsAfter(
        <MotionCircle cx={50} opacity={0.5} />,
        <MotionCircle cx={50} />,
      ),
    ).toEqual({ cx: 50, opacity: 0.5 })
  })
})

describe('a static prop of MotionPath that changes after mount', () => {
  it('shows the new path and the new scalar props', () => {
    expect(
      animatedPropsAfter(
        <MotionPath
          d="M 0 0 L 1 1"
          fill="#000000"
          strokeWidth={1}
          animate={{ opacity: 1 }}
        />,
        <MotionPath
          d="M 0 0 L 9 9"
          fill="#ff0000"
          strokeWidth={4}
          animate={{ opacity: 1 }}
        />,
      ),
    ).toMatchObject({ d: 'M 0 0L 9 9', fill: '#ff0000', strokeWidth: 4 })
  })

  it('leaves a path that `animate` set to the animation', () => {
    const path = (d: string) => (
      <MotionPath d={d} fill="#000000" animate={{ d: 'M 0 0 L 5 5' }} />
    )
    expect(
      animatedPropsAfter(path('M 0 0 L 1 1'), path('M 0 0 L 9 9')),
    ).toMatchObject({ d: 'M 0 0L 5 5' })
  })
})
