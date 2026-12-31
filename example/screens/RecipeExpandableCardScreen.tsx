import { useState, type ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Motion } from '@rootnative/inertia'
import { ScreenShell } from './ScreenShell'

function ExpandableCard({
  title,
  open,
  onToggle,
  children,
}: {
  title: string
  open: boolean
  onToggle: () => void
  children: ReactNode
}) {
  const [bodyHeight, setBodyHeight] = useState(0)

  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        aria-expanded={open}
        onPress={onToggle}
        style={styles.header}
      >
        <Text style={styles.title}>{title}</Text>
        <Motion.Text
          animate={{ rotate: open ? 45 : 0 }}
          transition={{ type: 'spring', tension: 300, friction: 20 }}
          style={styles.icon}
        >
          +
        </Motion.Text>
      </Pressable>
      <Motion.View
        aria-hidden={!open}
        pointerEvents={open ? 'auto' : 'none'}
        animate={{ height: open ? bodyHeight : 0, opacity: open ? 1 : 0 }}
        transition={{
          height: { type: 'spring', tension: 260, friction: 28 },
          opacity: { type: 'timing', duration: 150 },
        }}
        style={styles.clip}
      >
        {/* The body is out of the flow, so it keeps its full height while
            the clip view is closed, and `onLayout` can measure it. */}
        <View
          onLayout={(event) => setBodyHeight(event.nativeEvent.layout.height)}
          style={styles.body}
        >
          {children}
        </View>
      </Motion.View>
    </View>
  )
}

const QUESTIONS = [
  {
    id: 'worklets',
    title: 'Do I write worklets?',
    answer:
      'No. You set props on a Motion component, and Inertia builds the animation.',
  },
  {
    id: 'web',
    title: 'Does it run on the web?',
    answer:
      'Yes. The same code runs on iOS, Android and the web. This screen is the same on each platform.',
  },
  {
    id: 'motion',
    title: 'What about reduced motion?',
    answer:
      'Inertia follows the setting of the OS. With reduced motion on, a card opens with no animation.',
  },
] as const

export function RecipeExpandableCardScreen({ onBack }: { onBack: () => void }) {
  const [openId, setOpenId] = useState<string | null>(null)

  return (
    <ScreenShell
      title="Recipe: expandable card"
      description="Press a card. Its body grows to the height of its content, and the cards below move with it."
      onBack={onBack}
    >
      <View style={styles.list}>
        {QUESTIONS.map((question) => (
          <ExpandableCard
            key={question.id}
            title={question.title}
            open={openId === question.id}
            onToggle={() =>
              setOpenId((current) =>
                current === question.id ? null : question.id,
              )
            }
          >
            <Text style={styles.answer}>{question.answer}</Text>
          </ExpandableCard>
        ))}
      </View>
    </ScreenShell>
  )
}

const styles = StyleSheet.create({
  list: {
    width: 300,
    gap: 12,
  },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    backgroundColor: '#ffffff',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 16,
  },
  title: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
  },
  icon: {
    fontSize: 22,
    lineHeight: 24,
    color: '#4f46e5',
  },
  clip: {
    overflow: 'hidden',
  },
  body: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  answer: {
    fontSize: 14,
    lineHeight: 21,
    color: '#4b5563',
  },
})
