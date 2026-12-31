import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Motion, Presence, type TransitionConfig } from '@rootnative/inertia'
import { ScreenShell } from './ScreenShell'

type Tab<K extends string> = { key: K; label: string }
type TabLayout = { x: number; width: number }

const INDICATOR: TransitionConfig = {
  type: 'spring',
  tension: 300,
  friction: 28,
}
const LABEL: TransitionConfig = { type: 'timing', duration: 150 }

const ACTIVE_COLOR = '#111827'
const IDLE_COLOR = '#6b7280'

function TabBar<K extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: ReadonlyArray<Tab<K>>
  value: K
  onChange: (key: K) => void
}) {
  const [layouts, setLayouts] = useState<Partial<Record<K, TabLayout>>>({})
  const active = layouts[value]

  const measure = (key: K, x: number, width: number) => {
    setLayouts((current) => {
      const known = current[key]
      if (known && known.x === x && known.width === width) return current
      return { ...current, [key]: { x, width } }
    })
  }

  return (
    <View accessibilityRole="tablist" style={styles.bar}>
      {/* `initial={false}`: the first indicator shows in its place. It moves
          only when the active tab changes. */}
      {active ? (
        <Motion.View
          initial={false}
          animate={{ translateX: active.x, width: active.width }}
          transition={INDICATOR}
          style={styles.indicator}
        />
      ) : null}
      {tabs.map((tab) => {
        const selected = tab.key === value
        return (
          <Pressable
            key={tab.key}
            accessibilityRole="tab"
            aria-selected={selected}
            onPress={() => onChange(tab.key)}
            onLayout={(event) => {
              const { x, width } = event.nativeEvent.layout
              measure(tab.key, x, width)
            }}
            style={styles.tab}
          >
            <Motion.Text
              initial={false}
              animate={{ color: selected ? ACTIVE_COLOR : IDLE_COLOR }}
              transition={LABEL}
              style={styles.label}
            >
              {tab.label}
            </Motion.Text>
          </Pressable>
        )
      })}
    </View>
  )
}

const TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'activity', label: 'Activity' },
  { key: 'settings', label: 'Settings' },
] as const

type TabKey = (typeof TABS)[number]['key']

const PANELS: Record<TabKey, string> = {
  overview: 'The indicator moves to the tab that you press.',
  activity: 'Its width follows the width of the label.',
  settings: 'The panel fades out before the next panel fades in.',
}

export function RecipeTabBarScreen({ onBack }: { onBack: () => void }) {
  const [tab, setTab] = useState<TabKey>('overview')

  return (
    <ScreenShell
      title="Recipe: tab bar"
      description="Press a tab. One indicator springs to the tab and takes its width."
      onBack={onBack}
    >
      <TabBar tabs={TABS} value={tab} onChange={setTab} />
      <View style={styles.panelSlot}>
        <Presence mode="wait">
          <Motion.View
            key={tab}
            initial={{ opacity: 0, translateY: 8 }}
            animate={{ opacity: 1, translateY: 0 }}
            exit={{ opacity: 0, transition: { type: 'timing', duration: 100 } }}
            transition={{ type: 'timing', duration: 180 }}
            style={styles.panel}
          >
            <Text style={styles.panelText}>{PANELS[tab]}</Text>
          </Motion.View>
        </Presence>
      </View>
    </ScreenShell>
  )
}

const BAR_PADDING = 4

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    padding: BAR_PADDING,
    borderRadius: 12,
    backgroundColor: '#f3f4f6',
  },
  indicator: {
    position: 'absolute',
    top: BAR_PADDING,
    bottom: BAR_PADDING,
    left: 0,
    borderRadius: 8,
    backgroundColor: '#ffffff',
    boxShadow: '0 1px 3px rgba(0, 0, 0, 0.12)',
  },
  tab: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
  },
  panelSlot: {
    width: 300,
    minHeight: 80,
  },
  panel: {
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  panelText: {
    fontSize: 14,
    lineHeight: 21,
    color: '#4b5563',
  },
})
