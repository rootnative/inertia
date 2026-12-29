import type { ReactElement } from 'react'
import { flushMotion, renderWithMotion } from '@rootnative/inertia/testing'
import { MotionLinearGradient } from '../MotionLinearGradient'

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

describe('a static prop of the gradient that changes after mount', () => {
  it('shows the new colors, points and stops', () => {
    expect(
      animatedPropsAfter(
        <MotionLinearGradient
          colors={['#000000', '#111111']}
          locations={[0, 1]}
          animate={{ end: { x: 1, y: 1 } }}
        />,
        <MotionLinearGradient
          colors={['#ff0000', '#00ff00']}
          start={{ x: 0.5, y: 0.25 }}
          locations={[0.2, 0.8]}
          animate={{ end: { x: 1, y: 1 } }}
        />,
      ),
    ).toMatchObject({
      colors: ['#ff0000', '#00ff00'],
      start: { x: 0.5, y: 0.25 },
      end: { x: 1, y: 1 },
      locations: [0.2, 0.8],
    })
  })

  it('leaves a prop that `animate` or `initial` set to the animation', () => {
    const gradient = (color: string, x: number) => (
      <MotionLinearGradient
        colors={[color, color]}
        start={{ x, y: 0 }}
        initial={{ start: { x: 0.5, y: 0.5 } }}
        animate={{ colors: ['#0000ff', '#00ffff'] }}
      />
    )
    expect(
      animatedPropsAfter(gradient('#000000', 0), gradient('#ffffff', 1)),
    ).toMatchObject({
      colors: ['#0000ff', '#00ffff'],
      start: { x: 0.5, y: 0.5 },
    })
  })
})
