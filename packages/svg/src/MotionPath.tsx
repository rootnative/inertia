import { useEffect, useMemo, useRef } from 'react'
import { Path, type PathProps } from 'react-native-svg'
import Animated, {
  useAnimatedProps,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated'
import {
  resolveNamedTransition,
  stableSig,
  transitionForKey,
  TRANSPARENT,
  useNamedTransitions,
  useShouldReduceMotion,
  type NamedTransitions,
  type TransitionConfig,
} from '@rootnative/inertia'
import { startAnimation } from './startAnimation'
import { animatableColor } from './svgColor'
import { useEntranceMarker, type DataSet } from './useEntranceMarker'
import { useStaticSync } from './useStaticSync'
import {
  diffTemplate,
  flattenParams,
  parsePathD,
  serializePath,
  templateOf,
  type PathTemplate,
} from './path'
import type {
  PathAnimate,
  PathPerPropertyTransition,
  PathTransition,
} from './types'

const AnimatedPath = Animated.createAnimatedComponent(Path)

const NO_ANIMATION: TransitionConfig = { type: 'no-animation' }

// One bit per key that the worklet writes only once a source sets it. An
// unwritten key lets the path take the value of its `<G>`. A bit never
// clears, so the worklet never drops a key that it wrote before.
const ENGAGE_BIT = {
  fill: 1,
  stroke: 2,
  strokeWidth: 4,
  strokeOpacity: 8,
  fillOpacity: 16,
  opacity: 32,
  strokeDashoffset: 64,
} as const

type EngageKey = keyof typeof ENGAGE_BIT

const ENGAGE_KEYS = Object.keys(ENGAGE_BIT) as EngageKey[]

function pickTransition(
  per: PathTransition | undefined,
  key: keyof PathPerPropertyTransition,
  registry: NamedTransitions,
): TransitionConfig | undefined {
  return resolveNamedTransition(transitionForKey(per, key), registry)
}

export interface MotionPathProps extends Omit<
  PathProps,
  | 'd'
  | 'fill'
  | 'stroke'
  | 'strokeWidth'
  | 'strokeOpacity'
  | 'fillOpacity'
  | 'opacity'
  | 'strokeDashoffset'
> {
  /**
   * Initial path data. **The command sequence is locked at first render** —
   * every target `d` passed via `animate` / `initial` must produce the same
   * command letters in the same order after implicit-repeat expansion. To
   * morph between structurally different paths, remount with a new `key`.
   */
  d: string
  /**
   * The fill color. When this prop, `initial`, and `animate` give no fill,
   * the path takes the fill of its `<G>`, or black, as a plain `Path` does.
   * Pass `fill="none"` for no fill.
   */
  fill?: string
  stroke?: string
  strokeWidth?: number
  strokeOpacity?: number
  fillOpacity?: number
  opacity?: number
  strokeDashoffset?: number
  /**
   * Initial frame override. When present, the component mounts displaying
   * these values, then animates to `animate` on the next effect. Pass `false`
   * to skip the initial-mount animation entirely.
   */
  initial?: PathAnimate | false
  /** Target animation state. */
  animate?: PathAnimate
  /**
   * Transition config — a single `TransitionConfig` (or `TransitionName`
   * registered on the nearest `<MotionConfig transitions>`) applied to every
   * animated dimension, or a per-property map. Per-property entries win over
   * the top-level transition.
   */
  transition?: PathTransition
}

declare const __DEV__: boolean

/**
 * Animatable `<Path>` from `react-native-svg`. Wraps `Path` with declarative
 * `initial` / `animate` / `transition` props.
 *
 * Animatable dimensions:
 * - `d` — path morph via element-wise scalar interpolation. Source and target
 *   must share the same command sequence (e.g. both `M L L L Z`).
 * - `fill`, `stroke` — color strings, interpolated via Reanimated's native
 *   color animation.
 * - `strokeWidth`, `strokeOpacity`, `fillOpacity`, `opacity`,
 *   `strokeDashoffset` — numeric, spring or timing-driven.
 *
 * Every key except `d` is written only after a static prop, `initial`, or
 * `animate` sets it. Until then the path takes the value of its `<G>`, or
 * the SVG default, the same as a plain `Path`.
 *
 * Example:
 * ```tsx
 * <Svg viewBox="0 0 100 100">
 *   <MotionPath
 *     d="M 50 20 L 80 80 L 20 80 Z"
 *     animate={{ d: "M 50 80 L 80 20 L 20 20 Z", fill: '#7c3aed' }}
 *     transition={{ type: 'spring', tension: 140, friction: 12 }}
 *     fill="#0ea5e9"
 *   />
 * </Svg>
 * ```
 */
export function MotionPath(props: MotionPathProps) {
  const {
    d,
    fill,
    stroke,
    strokeWidth,
    strokeOpacity,
    fillOpacity,
    opacity,
    strokeDashoffset,
    initial,
    animate,
    transition,
    dataSet: userDataSet,
    ...rest
  } = props as MotionPathProps & { dataSet?: DataSet }

  const dataSet = useEntranceMarker(initial, userDataSet)

  // Parse + freeze the source template at mount. The number of scalar params
  // is locked here so the shared-value array allocated below has a stable
  // length across renders.
  const sourceRef = useRef<{
    template: PathTemplate
    params: number[]
  } | null>(null)
  if (sourceRef.current === null) {
    const segments = parsePathD(d)
    sourceRef.current = {
      template: templateOf(segments),
      params: flattenParams(segments),
    }
  }
  const template = sourceRef.current.template

  if (__DEV__) {
    // Re-parse the current `d` prop and verify the template hasn't shifted.
    // Catches the easy mistake of swapping a star for a hexagon without
    // remounting via `key`.
    const segments = parsePathD(d)
    const live = templateOf(segments)
    const err = diffTemplate(template, live)
    if (err) {
      throw new Error(
        `[inertia-svg] d prop template changed after mount: ${err}\n` +
          `If you need to swap to a structurally different path, remount with key={...}.`,
      )
    }
  }

  // `initial: false` → start at the animate target (no mount animation).
  // `initial: {...}` → explicit seed values.
  // `initial: undefined` → seed from the static props.
  const seedSource = initial === false ? animate : (initial ?? undefined)

  // Seed the path params. If `initial.d` is provided, parse it and verify
  // it's template-compatible before seeding.
  const seedParams: number[] = useMemo(() => {
    if (!seedSource?.d) return sourceRef.current!.params
    const segs = parsePathD(seedSource.d)
    const t = templateOf(segs)
    const err = diffTemplate(template, t)
    if (err) {
      if (__DEV__) {
        throw new Error(`[inertia-svg] initial.d template mismatch: ${err}`)
      }
      return sourceRef.current!.params
    }
    return flattenParams(segs)
    // template is stable for the component's lifetime; seedSource is the
    // only meaningful input. We intentionally ignore `template` in deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seedSource?.d])

  // Loop-of-hooks per scalar param — safe because `template.size` is locked
  // at mount via the source ref above.
  const paramSvs: SharedValue<number>[] = []
  for (let i = 0; i < template.size; i++) {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    paramSvs.push(useSharedValue<number>(seedParams[i] ?? 0))
  }

  // Scalar property SVs. Strings (`fill`, `stroke`) use color seeds so
  // Reanimated recognizes them as colors from frame 1 — which is exactly why
  // the fallback is `TRANSPARENT` and not the `'transparent'` keyword, the one
  // color name Reanimated's `isColor` rejects.
  const seeds = {
    fill: animatableColor(seedSource?.fill ?? fill ?? TRANSPARENT),
    stroke: animatableColor(seedSource?.stroke ?? stroke ?? TRANSPARENT),
    strokeWidth: seedSource?.strokeWidth ?? strokeWidth ?? 1,
    strokeOpacity: seedSource?.strokeOpacity ?? strokeOpacity ?? 1,
    fillOpacity: seedSource?.fillOpacity ?? fillOpacity ?? 1,
    opacity: seedSource?.opacity ?? opacity ?? 1,
    strokeDashoffset: seedSource?.strokeDashoffset ?? strokeDashoffset ?? 0,
  }
  const fillSv = useSharedValue<string>(seeds.fill)
  const strokeSv = useSharedValue<string>(seeds.stroke)
  const strokeWidthSv = useSharedValue<number>(seeds.strokeWidth)
  const strokeOpacitySv = useSharedValue<number>(seeds.strokeOpacity)
  const fillOpacitySv = useSharedValue<number>(seeds.fillOpacity)
  const opacitySv = useSharedValue<number>(seeds.opacity)
  const strokeDashoffsetSv = useSharedValue<number>(seeds.strokeDashoffset)

  // The JS thread owns the mask and writes it whole, so two effects in one
  // commit can't lose a bit in a read-modify-write of the shared value.
  const engagedRef = useRef<number | null>(null)
  const statics = {
    fill,
    stroke,
    strokeWidth,
    strokeOpacity,
    fillOpacity,
    opacity,
    strokeDashoffset,
  }
  if (engagedRef.current === null) {
    let mask = 0
    for (const k of ENGAGE_KEYS) {
      if (
        statics[k] !== undefined ||
        seedSource?.[k] !== undefined ||
        animate?.[k] !== undefined
      ) {
        mask |= ENGAGE_BIT[k]
      }
    }
    engagedRef.current = mask
  }
  const engagedSv = useSharedValue<number>(engagedRef.current)
  const engage = (key: EngageKey) => {
    const mask = engagedRef.current ?? 0
    if (mask & ENGAGE_BIT[key]) return
    engagedRef.current = mask | ENGAGE_BIT[key]
    engagedSv.value = engagedRef.current
  }

  const isDriven = (key: 'd' | EngageKey) =>
    seedSource?.[key] !== undefined || animate?.[key] !== undefined
  useStaticSync(d, isDriven('d'), () => {
    const segments = parsePathD(d)
    if (diffTemplate(template, templateOf(segments))) return
    flattenParams(segments).forEach((param, i) => {
      paramSvs[i]!.value = param
    })
  })
  const scalarSvs = {
    fill: fillSv,
    stroke: strokeSv,
    strokeWidth: strokeWidthSv,
    strokeOpacity: strokeOpacitySv,
    fillOpacity: fillOpacitySv,
    opacity: opacitySv,
    strokeDashoffset: strokeDashoffsetSv,
  }
  for (const key of ENGAGE_KEYS) {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    useStaticSync(statics[key], isDriven(key), () => {
      // With no driver, the seed of the key is its static prop.
      scalarSvs[key].value = seeds[key] as never
    })
  }

  const reduce = useShouldReduceMotion()
  const reducedLastRunRef = useRef(false)
  const restartsLoops = () => reducedLastRunRef.current && !reduce
  const registry = useNamedTransitions()

  // Serialize scalar targets into stable keys so effects re-run on value
  // change, not on every parent re-render (a fresh `animate` literal each
  // render is the common case).
  // Effects below key on this signature, not on the `transition` object. A
  // parent that re-renders with an inline `transition={{ ... }}` literal makes
  // a new object each time; keying on identity re-fired every effect and
  // restarted the in-flight animation from its current value with the full
  // duration. The signature only changes when the config itself changes.
  const transitionSig = stableSig(transition)

  const animateD = animate?.d
  const animateFill = animate?.fill
  const animateStroke = animate?.stroke
  const animateStrokeWidth = animate?.strokeWidth
  const animateStrokeOpacity = animate?.strokeOpacity
  const animateFillOpacity = animate?.fillOpacity
  const animateOpacity = animate?.opacity
  const animateStrokeDashoffset = animate?.strokeDashoffset

  useEffect(() => {
    if (animateD === undefined) return
    const segments = parsePathD(animateD)
    const t = templateOf(segments)
    const err = diffTemplate(template, t)
    if (err) {
      if (__DEV__) {
        throw new Error(`[inertia-svg] animate.d template mismatch: ${err}`)
      }
      return
    }
    const target = flattenParams(segments)
    const cfg = reduce
      ? NO_ANIMATION
      : pickTransition(transition, 'd', registry)
    for (let i = 0; i < paramSvs.length; i++) {
      startAnimation(
        paramSvs[i]!,
        cfg,
        target[i] ?? 0,
        seedParams[i] ?? 0,
        restartsLoops(),
      )
    }
    // paramSvs / template are stable across renders by the locks above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animateD, reduce, transitionSig])

  useEffect(() => {
    if (animateFill === undefined) return
    engage('fill')
    const cfg = reduce
      ? NO_ANIMATION
      : pickTransition(transition, 'fill', registry)
    startAnimation(
      fillSv,
      cfg,
      animatableColor(animateFill),
      seeds.fill,
      restartsLoops(),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animateFill, reduce, transitionSig])

  useEffect(() => {
    if (animateStroke === undefined) return
    engage('stroke')
    const cfg = reduce
      ? NO_ANIMATION
      : pickTransition(transition, 'stroke', registry)
    startAnimation(
      strokeSv,
      cfg,
      animatableColor(animateStroke),
      seeds.stroke,
      restartsLoops(),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animateStroke, reduce, transitionSig])

  useEffect(() => {
    if (animateStrokeWidth === undefined) return
    engage('strokeWidth')
    const cfg = reduce
      ? NO_ANIMATION
      : pickTransition(transition, 'strokeWidth', registry)
    startAnimation(
      strokeWidthSv,
      cfg,
      animateStrokeWidth,
      seeds.strokeWidth,
      restartsLoops(),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animateStrokeWidth, reduce, transitionSig])

  useEffect(() => {
    if (animateStrokeOpacity === undefined) return
    engage('strokeOpacity')
    const cfg = reduce
      ? NO_ANIMATION
      : pickTransition(transition, 'strokeOpacity', registry)
    startAnimation(
      strokeOpacitySv,
      cfg,
      animateStrokeOpacity,
      seeds.strokeOpacity,
      restartsLoops(),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animateStrokeOpacity, reduce, transitionSig])

  useEffect(() => {
    if (animateFillOpacity === undefined) return
    engage('fillOpacity')
    const cfg = reduce
      ? NO_ANIMATION
      : pickTransition(transition, 'fillOpacity', registry)
    startAnimation(
      fillOpacitySv,
      cfg,
      animateFillOpacity,
      seeds.fillOpacity,
      restartsLoops(),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animateFillOpacity, reduce, transitionSig])

  useEffect(() => {
    if (animateOpacity === undefined) return
    engage('opacity')
    const cfg = reduce
      ? NO_ANIMATION
      : pickTransition(transition, 'opacity', registry)
    startAnimation(
      opacitySv,
      cfg,
      animateOpacity,
      seeds.opacity,
      restartsLoops(),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animateOpacity, reduce, transitionSig])

  useEffect(() => {
    if (animateStrokeDashoffset === undefined) return
    engage('strokeDashoffset')
    const cfg = reduce
      ? NO_ANIMATION
      : pickTransition(transition, 'strokeDashoffset', registry)
    startAnimation(
      strokeDashoffsetSv,
      cfg,
      animateStrokeDashoffset,
      seeds.strokeDashoffset,
      restartsLoops(),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animateStrokeDashoffset, reduce, transitionSig])

  // Declared after the effects that read the ref, because effects run in order.
  useEffect(() => {
    reducedLastRunRef.current = reduce
  }, [reduce])

  const animatedProps = useAnimatedProps(() => {
    'worklet'
    const params = new Array<number>(paramSvs.length)
    for (let i = 0; i < paramSvs.length; i++) params[i] = paramSvs[i]!.value
    const engaged = engagedSv.value
    const out: Record<string, string | number> = {
      d: serializePath(template, params),
    }
    if (engaged & ENGAGE_BIT.fill) out.fill = fillSv.value
    if (engaged & ENGAGE_BIT.stroke) out.stroke = strokeSv.value
    if (engaged & ENGAGE_BIT.strokeWidth) out.strokeWidth = strokeWidthSv.value
    if (engaged & ENGAGE_BIT.strokeOpacity) {
      out.strokeOpacity = strokeOpacitySv.value
    }
    if (engaged & ENGAGE_BIT.fillOpacity) out.fillOpacity = fillOpacitySv.value
    if (engaged & ENGAGE_BIT.opacity) out.opacity = opacitySv.value
    if (engaged & ENGAGE_BIT.strokeDashoffset) {
      out.strokeDashoffset = strokeDashoffsetSv.value
    }
    return out
  })

  return (
    <AnimatedPath
      // `animatedProps` overrides every engaged key each frame; the static
      // props below are the first-render seeds so the path renders before the
      // first effect tick. The cast sheds Reanimated's strict-prop constraint
      // that the worklet's return type can't express — the runtime shape is
      // the same.
      animatedProps={animatedProps as never}
      d={d}
      fill={fill}
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeOpacity={strokeOpacity}
      fillOpacity={fillOpacity}
      opacity={opacity}
      strokeDashoffset={strokeDashoffset}
      {...rest}
      {...(dataSet && { dataSet })}
    />
  )
}
