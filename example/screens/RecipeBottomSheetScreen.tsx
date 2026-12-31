import { useState, type ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Motion, Presence, type TransitionConfig } from '@rootnative/inertia'
import { useTouchDrag } from '@rootnative/inertia/touch'
import { ScreenShell } from './ScreenShell'

const SHEET_HEIGHT = 320
const CLOSE_DISTANCE = 100
const CLOSE_VELOCITY = 800

const SLIDE: TransitionConfig = { type: 'spring', tension: 260, friction: 30 }
const FADE: TransitionConfig = { type: 'timing', duration: 200 }

function BottomSheet({
  open,
  onClose,
  children,
}: {
  open: boolean
  onClose: () => void
  children: ReactNode
}) {
  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <Presence>
        {open ? (
          <Motion.Pressable
            key="backdrop"
            accessibilityLabel="Close"
            onPress={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={FADE}
            style={styles.backdrop}
          />
        ) : null}
        {open ? (
          <Sheet key="sheet" onClose={onClose}>
            {children}
          </Sheet>
        ) : null}
      </Presence>
    </View>
  )
}

function Sheet({
  onClose,
  children,
}: {
  onClose: () => void
  children: ReactNode
}) {
  const drag = useTouchDrag({
    axis: 'y',
    constraints: { top: 0 },
    onRelease: (event) => {
      if (event.y > CLOSE_DISTANCE || event.velocity.y > CLOSE_VELOCITY) {
        onClose()
        return
      }
      return { y: { type: 'spring', to: 0, velocity: event.velocity.y } }
    },
  })

  // Two views, because each one owns a `transform`: the outer view slides the
  // sheet in and out, and the inner view follows the finger.
  return (
    <Motion.View
      initial={{ translateY: SHEET_HEIGHT }}
      animate={{ translateY: 0 }}
      exit={{ translateY: SHEET_HEIGHT }}
      transition={SLIDE}
      style={styles.slot}
    >
      <Motion.View
        accessibilityViewIsModal
        style={[styles.sheet, drag.animatedStyle]}
      >
        <View {...drag.panHandlers} style={styles.handleArea}>
          <View style={styles.handle} />
        </View>
        {children}
      </Motion.View>
    </Motion.View>
  )
}

export function RecipeBottomSheetScreen({ onBack }: { onBack: () => void }) {
  const [open, setOpen] = useState(false)

  return (
    <ScreenShell
      title="Recipe: bottom sheet"
      description="Presence slides the sheet in and out. Drag the handle down to close it, or press the backdrop."
      onBack={onBack}
      fill
    >
      <Pressable onPress={() => setOpen(true)} style={styles.button}>
        <Text style={styles.buttonLabel}>Open the sheet</Text>
      </Pressable>

      <BottomSheet open={open} onClose={() => setOpen(false)}>
        <View style={styles.content}>
          <Text style={styles.title}>Share this trip</Text>
          <Text style={styles.body}>
            Drag the handle down, or press outside the sheet.
          </Text>
          <Pressable onPress={() => setOpen(false)} style={styles.button}>
            <Text style={styles.buttonLabel}>Done</Text>
          </Pressable>
        </View>
      </BottomSheet>
    </ScreenShell>
  )
}

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(17, 24, 39, 0.45)',
  },
  slot: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: SHEET_HEIGHT,
  },
  sheet: {
    flex: 1,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: '#ffffff',
  },
  handleArea: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#d1d5db',
  },
  content: {
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: 24,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    color: '#6b7280',
  },
  button: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#4f46e5',
    borderRadius: 8,
  },
  buttonLabel: {
    color: 'white',
    fontWeight: '600',
  },
})
