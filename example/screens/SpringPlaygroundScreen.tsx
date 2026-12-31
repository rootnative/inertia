import { useCallback, useMemo, useRef, useState } from 'react'
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type AccessibilityActionEvent,
  type GestureResponderEvent,
} from 'react-native'
import { Motion, type TransitionConfig } from '@rootnative/inertia'
import { ScreenShell } from './ScreenShell'

const STAGE_WIDTH = 280
const BALL = 48
const TRAVEL = STAGE_WIDTH - BALL

const SLIDER_WIDTH = 280
const THUMB = 24
const SLIDER_SPAN = SLIDER_WIDTH - THUMB

type ParamKey = 'tension' | 'friction' | 'mass'
type Spring = Record<ParamKey, number>

type Param = {
  key: ParamKey
  label: string
  min: number
  max: number
  step: number
}

const PARAMS: ReadonlyArray<Param> = [
  { key: 'tension', label: 'tension', min: 10, max: 500, step: 5 },
  { key: 'friction', label: 'friction', min: 1, max: 60, step: 1 },
  { key: 'mass', label: 'mass', min: 0.5, max: 5, step: 0.1 },
]

const PRESETS: ReadonlyArray<{ label: string; spring: Spring }> = [
  { label: 'Default', spring: { tension: 170, friction: 26, mass: 1 } },
  { label: 'Gentle', spring: { tension: 120, friction: 14, mass: 1 } },
  { label: 'Wobbly', spring: { tension: 180, friction: 12, mass: 1 } },
  { label: 'Stiff', spring: { tension: 210, friction: 20, mass: 1 } },
]

const DEFAULT_SPRING = PRESETS[0]!.spring

const THUMB_FOLLOW: TransitionConfig = { type: 'no-animation' }
const THUMB_SETTLE: TransitionConfig = {
  type: 'spring',
  tension: 320,
  friction: 30,
}

const CAN_COPY = Platform.OS === 'web'

function formatTransition({ tension, friction, mass }: Spring): string {
  const lines = [
    'transition={{',
    "  type: 'spring',",
    `  tension: ${tension},`,
    `  friction: ${friction},`,
  ]
  if (mass !== 1) lines.push(`  mass: ${mass},`)
  lines.push('}}')
  return lines.join('\n')
}

function snapToStep(value: number, { min, max, step }: Param): number {
  const stepped = min + Math.round((value - min) / step) * step
  const clamped = Math.min(max, Math.max(min, stepped))
  // A step of 0.1 gives values such as 0.30000000000000004.
  return Number(clamped.toFixed(2))
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

/**
 * Tune a spring and copy its config. The sliders set `tension`, `friction`
 * and `mass`. The ball replays the spring after each change.
 */
export function SpringPlaygroundScreen({ onBack }: { onBack: () => void }) {
  const [spring, setSpring] = useState<Spring>(DEFAULT_SPRING)
  const [atEnd, setAtEnd] = useState(false)
  const [copy, setCopy] = useState<{ code: string; ok: boolean } | null>(null)

  const play = useCallback(() => setAtEnd((value) => !value), [])

  const transition = useMemo<TransitionConfig>(
    () => ({ type: 'spring', ...spring }),
    [spring],
  )
  const code = formatTransition(spring)
  // Reanimated stops the overshoot at this friction. More friction changes
  // nothing.
  const overshootLimit = 2 * Math.sqrt(spring.tension * spring.mass)
  const overshoots = spring.friction < overshootLimit

  const copyLabel =
    copy?.code !== code ? 'Copy' : copy.ok ? 'Copied' : 'Select the text'

  return (
    <ScreenShell
      title="Spring playground"
      description="Move a slider to tune the spring. The ball replays it. Then copy the transition into your component."
      onBack={onBack}
    >
      <View style={styles.stage}>
        <View style={styles.rail} />
        <Motion.View
          animate={{ translateX: atEnd ? TRAVEL : 0 }}
          transition={transition}
          style={styles.ball}
        />
      </View>

      <Pressable onPress={play} style={styles.playButton}>
        <Text style={styles.playLabel}>Play</Text>
      </Pressable>

      <View style={styles.presets}>
        {PRESETS.map((preset) => {
          const active =
            preset.spring.tension === spring.tension &&
            preset.spring.friction === spring.friction &&
            preset.spring.mass === spring.mass
          return (
            <Pressable
              key={preset.label}
              onPress={() => {
                setSpring(preset.spring)
                play()
              }}
              style={active ? styles.presetActive : styles.preset}
            >
              <Text
                style={active ? styles.presetLabelActive : styles.presetLabel}
              >
                {preset.label}
              </Text>
            </Pressable>
          )
        })}
      </View>

      <View style={styles.sliders}>
        {PARAMS.map((param) => (
          <ParamSlider
            key={param.key}
            param={param}
            value={spring[param.key]}
            onChange={(value) =>
              setSpring((current) => ({ ...current, [param.key]: value }))
            }
            onCommit={play}
          />
        ))}
      </View>

      <Text style={styles.note}>
        {overshoots
          ? `The overshoot stops at friction ${Math.ceil(overshootLimit)} or more.`
          : 'This spring does not overshoot.'}
      </Text>

      <View style={styles.codeBlock}>
        <Text selectable style={styles.code}>
          {code}
        </Text>
        {CAN_COPY ? (
          <Pressable
            onPress={async () => setCopy({ code, ok: await copyText(code) })}
            style={styles.copyButton}
          >
            <Text style={styles.copyLabel}>{copyLabel}</Text>
          </Pressable>
        ) : null}
      </View>
    </ScreenShell>
  )
}

function ParamSlider({
  param,
  value,
  onChange,
  onCommit,
}: {
  param: Param
  value: number
  onChange: (value: number) => void
  onCommit: () => void
}) {
  const { label, min, max, step } = param
  const [dragging, setDragging] = useState(false)
  const grant = useRef({ pageX: 0, x: 0 })

  const offset = ((value - min) / (max - min)) * SLIDER_SPAN

  const setFromX = (x: number) => {
    const ratio = (x - THUMB / 2) / SLIDER_SPAN
    onChange(snapToStep(min + ratio * (max - min), param))
  }

  const onGrant = (event: GestureResponderEvent) => {
    const { pageX, locationX } = event.nativeEvent
    grant.current = { pageX, x: locationX }
    setDragging(true)
    setFromX(locationX)
  }

  // `locationX` is relative to the element under the finger, and that element
  // changes during a drag. `pageX` does not, so each move adds its change to
  // the start position.
  const onMove = (event: GestureResponderEvent) => {
    setFromX(grant.current.x + event.nativeEvent.pageX - grant.current.pageX)
  }

  const onEnd = () => {
    setDragging(false)
    onCommit()
  }

  const stepBy = (direction: 1 | -1) => {
    onChange(snapToStep(value + direction * step, param))
  }

  const onKeyDown = (event: { nativeEvent: { key?: string } }) => {
    const key = event.nativeEvent.key
    if (key === 'ArrowRight' || key === 'ArrowUp') stepBy(1)
    if (key === 'ArrowLeft' || key === 'ArrowDown') stepBy(-1)
  }

  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'increment') stepBy(1)
    if (event.nativeEvent.actionName === 'decrement') stepBy(-1)
  }

  const thumbTransition = dragging ? THUMB_FOLLOW : THUMB_SETTLE

  return (
    <View style={styles.slider}>
      <View style={styles.sliderHeader}>
        <Text style={styles.sliderLabel}>{label}</Text>
        <Text style={styles.sliderValue}>{value}</Text>
      </View>
      <View
        accessibilityRole="adjustable"
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        accessibilityActions={SLIDER_ACTIONS}
        onAccessibilityAction={onAccessibilityAction}
        focusable
        onKeyDown={onKeyDown}
        onStartShouldSetResponder={claimResponder}
        onMoveShouldSetResponder={claimResponder}
        onResponderTerminationRequest={keepResponder}
        onResponderGrant={onGrant}
        onResponderMove={onMove}
        onResponderRelease={onEnd}
        onResponderTerminate={onEnd}
        style={styles.sliderTrack}
      >
        <View pointerEvents="none" style={styles.sliderRail} />
        <Motion.View
          pointerEvents="none"
          animate={{ width: offset + THUMB / 2 }}
          transition={thumbTransition}
          style={styles.sliderFill}
        />
        <Motion.View
          pointerEvents="none"
          animate={{ translateX: offset }}
          transition={thumbTransition}
          style={styles.sliderThumb}
        />
      </View>
    </View>
  )
}

const SLIDER_ACTIONS = [{ name: 'increment' }, { name: 'decrement' }] as const

const claimResponder = () => true
// The screen scrolls. Without this, a drag that moves a little up or down
// goes to the ScrollView, and the thumb stops.
const keepResponder = () => false

const MONO_FONT = Platform.select({ ios: 'Menlo', default: 'monospace' })

const styles = StyleSheet.create({
  stage: {
    width: STAGE_WIDTH,
    height: BALL + 24,
    justifyContent: 'center',
  },
  rail: {
    position: 'absolute',
    left: BALL / 2,
    right: BALL / 2,
    height: 2,
    borderRadius: 1,
    backgroundColor: '#e5e7eb',
  },
  ball: {
    width: BALL,
    height: BALL,
    borderRadius: BALL / 2,
    backgroundColor: '#4f46e5',
  },
  playButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: '#4f46e5',
    borderRadius: 8,
  },
  playLabel: {
    color: 'white',
    fontWeight: '600',
  },
  presets: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  preset: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#f3f4f6',
    borderRadius: 999,
  },
  presetActive: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#4f46e5',
    borderRadius: 999,
  },
  presetLabel: {
    fontSize: 13,
    color: '#374151',
    fontWeight: '600',
  },
  presetLabelActive: {
    fontSize: 13,
    color: 'white',
    fontWeight: '600',
  },
  sliders: {
    gap: 16,
  },
  slider: {
    width: SLIDER_WIDTH,
    gap: 4,
  },
  sliderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  sliderLabel: {
    fontSize: 13,
    fontFamily: MONO_FONT,
    color: '#374151',
  },
  sliderValue: {
    fontSize: 13,
    fontFamily: MONO_FONT,
    fontWeight: '600',
    color: '#111827',
  },
  sliderTrack: {
    width: SLIDER_WIDTH,
    height: THUMB + 12,
    justifyContent: 'center',
  },
  sliderRail: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#e5e7eb',
  },
  sliderFill: {
    position: 'absolute',
    left: 0,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#818cf8',
  },
  sliderThumb: {
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    backgroundColor: '#4f46e5',
  },
  note: {
    width: SLIDER_WIDTH,
    fontSize: 13,
    lineHeight: 18,
    color: '#6b7280',
    textAlign: 'center',
  },
  codeBlock: {
    alignSelf: 'stretch',
    gap: 12,
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#111827',
  },
  code: {
    fontSize: 13,
    lineHeight: 20,
    fontFamily: MONO_FONT,
    color: '#e5e7eb',
  },
  copyButton: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#374151',
  },
  copyLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: 'white',
  },
})
