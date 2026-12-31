import type { ReactElement } from 'react'
import { Platform, StyleSheet } from 'react-native'
import { renderWithMotion } from '@rootnative/inertia/testing'

// The component reads the platform when its module loads, so the platform
// changes before the `require`.
Platform.OS = 'web'
const { MotionLinearGradient } =
  require('../MotionLinearGradient') as typeof import('../MotionLinearGradient')

const CALLER_STYLE = { height: 40, borderRadius: 8 }

type Node = {
  type: string
  props: Record<string, unknown>
  children: (Node | string)[] | null
}

function render(element: ReactElement) {
  const json = renderWithMotion(element).toJSON() as Node | null
  if (!json) throw new Error('rendered tree was null')
  const style = StyleSheet.flatten(json.props.style as never) as Record<
    string,
    unknown
  >
  return { node: json, style }
}

describe('MotionLinearGradient on the web', () => {
  it('draws the animated colors as a CSS gradient in the style', () => {
    const { node, style } = render(
      <MotionLinearGradient
        colors={['#000000', '#000000']}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        animate={{ colors: ['#ff0000', '#0000ff'] }}
        transition={{ type: 'timing', duration: 400 }}
      />,
    )

    expect(style.backgroundImage).toBe(
      'linear-gradient(90deg, #ff0000, #0000ff)',
    )
    // Reanimated cannot write animated props to a web view.
    expect(node.props.animatedProps).toBeUndefined()
    expect(node.props.colors).toBeUndefined()
  })

  it('writes the locations as percentages', () => {
    const { style } = render(
      <MotionLinearGradient
        colors={['#000', '#fff']}
        locations={[0, 1]}
        animate={{ locations: [0.25, 0.75] }}
      />,
    )

    expect(style.backgroundImage).toBe(
      'linear-gradient(90deg, #000 25%, #fff 75%)',
    )
  })

  it('keeps the style and the layout callback of the caller', () => {
    const onLayout = jest.fn()
    const { node, style } = render(
      <MotionLinearGradient
        colors={['#000', '#fff']}
        style={CALLER_STYLE}
        onLayout={onLayout}
      />,
    )

    expect(style.height).toBe(40)
    expect(style.borderRadius).toBe(8)
    const layout = { nativeEvent: { layout: { width: 200, height: 100 } } }
    ;(node.props.onLayout as (event: unknown) => void)(layout)
    expect(onLayout).toHaveBeenCalledWith(layout)
  })
})
