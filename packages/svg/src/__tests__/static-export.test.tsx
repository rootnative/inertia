import { Platform } from 'react-native'
import { renderWithMotion } from '@rootnative/inertia/testing'
import { READY_ATTRIBUTE } from '@rootnative/inertia/static-export'
import { MotionPath } from '../MotionPath'
import { MotionCircle } from '../shapes'

const NATIVE_OS = Platform.OS

function setPlatform(os: string): void {
  Object.defineProperty(Platform, 'OS', { value: os, configurable: true })
}

function dataSetOf(result: ReturnType<typeof renderWithMotion>) {
  const json = result.toJSON() as { props: Record<string, unknown> } | null
  if (!json) throw new Error('rendered tree was null')
  return json.props.dataSet as Record<string, unknown> | undefined
}

afterEach(() => {
  setPlatform(NATIVE_OS)
})

describe('the entrance marker of the svg components on web', () => {
  beforeEach(() => setPlatform('web'))

  it('marks a MotionPath that has initial with the svg value', () => {
    const result = renderWithMotion(
      <MotionPath
        d="M 0 0 L 10 10"
        stroke="#000000"
        initial={{ strokeDashoffset: 40 }}
        animate={{ strokeDashoffset: 0 }}
      />,
    )
    expect(dataSetOf(result)).toEqual({ entrance: 'svg' })
  })

  it('merges into the dataSet of the consumer', () => {
    const props = { dataSet: { section: 'hero' } } as object
    const result = renderWithMotion(
      <MotionPath
        d="M 0 0 L 10 10"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        {...props}
      />,
    )
    expect(dataSetOf(result)).toEqual({ section: 'hero', entrance: 'svg' })
  })

  it('marks a factory shape that has initial', () => {
    const result = renderWithMotion(
      <MotionCircle
        cx={50}
        cy={50}
        r={40}
        initial={{ strokeDashoffset: 250 }}
        animate={{ strokeDashoffset: 0 }}
      />,
    )
    expect(dataSetOf(result)).toEqual({ entrance: 'svg' })
  })

  it('writes no marker with no initial, or with initial={false}', () => {
    const plain = renderWithMotion(
      <MotionPath d="M 0 0 L 10 10" animate={{ opacity: 0.5 }} />,
    )
    const skipped = renderWithMotion(
      <MotionPath
        d="M 0 0 L 10 10"
        initial={false}
        animate={{ opacity: 0.5 }}
      />,
    )
    expect(dataSetOf(plain)).toBeUndefined()
    expect(dataSetOf(skipped)).toBeUndefined()
  })
})

describe('the entrance marker off web', () => {
  it('is never written', () => {
    setPlatform('ios')
    const result = renderWithMotion(
      <MotionPath
        d="M 0 0 L 10 10"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
      />,
    )
    expect(dataSetOf(result)).toBeUndefined()
  })
})

describe('standing the guard down', () => {
  const realDocument = (globalThis as { document?: unknown }).document

  afterEach(() => {
    ;(globalThis as { document?: unknown }).document = realDocument
  })

  // A page whose only animated parts are svg has no Motion.* to do this.
  it('stamps the ready attribute when a svg component mounts on web', () => {
    const attributes: Record<string, string> = {}
    ;(globalThis as { document?: unknown }).document = {
      documentElement: {
        setAttribute: (name: string, value: string) => {
          attributes[name] = value
        },
      },
    }
    setPlatform('web')

    renderWithMotion(<MotionPath d="M 0 0 L 10 10" />)

    expect(attributes[READY_ATTRIBUTE]).toBe('true')
  })
})
