---
sidebar_position: 2
description: Maps the components, props and hooks of Moti onto Inertia, one pattern at a time.
---

# Migrating from Moti

Moti and Inertia both put Reanimated behind props, so most of your code keeps its shape. `animate`, `exit` and `transition` keep their names. So do the four transition types: `'spring'`, `'timing'`, `'decay'` and `'no-animation'`. This page lists what changes.

[Install Inertia](../installation.mdx) first.

## Components

| Moti                                                  | Inertia                                                                                                    |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `MotiView`, `MotiText`, `MotiImage`, `MotiScrollView` | `Motion.View`, `Motion.Text`, `Motion.Image`, `Motion.ScrollView`                                          |
| `MotiPressable` from `moti/interactions`              | `Motion.Pressable`, or the `gesture` prop on any primitive. See [Pressable](#pressable).                   |
| `motify(Component)()`                                 | [`createMotionComponent(Component)`](../api/create-motion-component.md)                                    |
| `motifySvg(Circle)()` from `moti/svg`                 | `MotionCircle`, `MotionRect`, `MotionPath` and the other shapes of [`@rootnative/inertia-svg`](../svg.mdx) |
| `AnimatePresence`                                     | `Presence`. See [Presence](#presence).                                                                     |
| `Skeleton` from `moti/skeleton`                       | No equivalent. Inertia has no ready-made components.                                                       |

Each primitive also has its own subpath. An app that animates only views can import only the view:

```tsx
import { MotionView } from '@rootnative/inertia/view'
```

## Props

| Moti                              | Inertia                                       | What changes                                                                                                                                                           |
| --------------------------------- | --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `from`                            | `initial`                                     | Only the name. Inertia reads it once, on mount.                                                                                                                        |
| `animate`                         | `animate`                                     | The type comes from the `style` prop of each primitive. A key that the primitive can't animate is a compile error.                                                     |
| `exit`                            | `exit`                                        | Nothing. It still needs a `Presence` parent.                                                                                                                           |
| `transition`                      | `transition`                                  | The spring keys get new names. See [Springs](#springs).                                                                                                                |
| `exitTransition`                  | A `transition` key inside `exit`              | `exit={{ opacity: 0, transition: { type: 'timing' } }}`. See [A transition for each variant](../variants.md#a-transition-for-each-variant).                            |
| `delay`                           | `transition.delay`                            | The delay moves into the transition.                                                                                                                                   |
| `loop`, `repeat`, `repeatReverse` | `transition.repeat`                           | One shape. See [Repeat](#repeat).                                                                                                                                      |
| `onDidAnimate`                    | `onAnimationEnd`                              | One object argument. See [Callbacks](#callbacks).                                                                                                                      |
| `state`                           | `controller`, or `animate` with a variant key | See [Animation state](#animation-state).                                                                                                                               |
| `animate` with a derived value    | The hooks layer                               | `animate` takes plain values. To follow a shared value on the UI thread, use `useAnimatedStyle` from [`@rootnative/inertia/reanimated`](../api/reanimated-interop.md). |
| `stylePriority`                   | No equivalent                                 |                                                                                                                                                                        |

## Springs

Moti passes the spring config of Reanimated through. Inertia uses the names of react-spring. The numbers stay the same, and so does the motion:

| Moti        | Inertia    |
| ----------- | ---------- |
| `stiffness` | `tension`  |
| `damping`   | `friction` |
| `mass`      | `mass`     |

```tsx
// Moti
<MotiView transition={{ type: 'spring', stiffness: 380, damping: 32 }} />

// Inertia
<Motion.View transition={{ type: 'spring', tension: 380, friction: 32 }} />
```

A spring config with `duration` or `dampingRatio` has no direct equivalent. Use `tension` and `friction`, or `type: 'timing'`. See [Porting from raw Reanimated](../transitions.md#porting-from-raw-reanimated-stiffness--damping).

The defaults differ in two places:

- When you set no `type`, Moti animates `opacity` and colors with a timing curve. Inertia uses a spring for every key. Add `type: 'timing'` for those keys to keep the old motion.
- A spring with no config uses the defaults of Inertia: `tension: 170` and `friction: 26`.

## Repeat

Moti has three flags. Inertia has one `repeat` key:

| Moti                               | Inertia                                           |
| ---------------------------------- | ------------------------------------------------- |
| `loop: true`                       | `repeat: 'infinite'`                              |
| `repeat: 3`                        | `repeat: 3`                                       |
| `repeat: 3, repeatReverse: false`  | `repeat: { count: 3, alternate: false }`          |
| `loop: true, repeatReverse: false` | `repeat: { count: 'infinite', alternate: false }` |

Both libraries alternate the direction by default. In both, the count includes the first pass. See [Repeat](../sequences.md#repeat) for the full rules.

## Sequences

A step object of Moti has a `value` key. In Inertia, the key is `to`:

```tsx
// Moti
<MotiView
  animate={{ scale: [0.5, 1.1, { value: 1, type: 'timing', delay: 100 }] }}
/>

// Inertia
<Motion.View
  animate={{ scale: [0.5, 1.1, { to: 1, type: 'timing', delay: 100 }] }}
/>
```

See [Per-step transitions](../sequences.md#per-step-transitions).

## Callbacks

`onDidAnimate` takes four arguments. `onAnimationEnd` takes one object:

```tsx
// Moti
<MotiView
  animate={{ opacity: 1 }}
  onDidAnimate={(key, finished, value, { attemptedValue }) => {
    if (finished) console.log(key, attemptedValue)
  }}
/>

// Inertia
<Motion.View
  animate={{ opacity: 1 }}
  onAnimationEnd={({ key, finished, target }) => {
    if (finished) console.log(key, target)
  }}
/>
```

- `target` is the value that the animation moved to. It replaces `attemptedValue`.
- `phase` tells you which part ended: a step, a sequence, a repeat pass, or the whole animation. A step callback of Moti becomes a check for `phase === 'step'`.
- A transform sends one callback with `key: 'transform'`, not one callback for each axis.

See [`onAnimationEnd`](../sequences.md#onanimationend).

## Animation state

`useAnimationState` of Moti becomes `variants`:

```tsx
// Moti
import { Pressable } from 'react-native'
import { MotiView, useAnimationState } from 'moti'

export function Shape() {
  const animationState = useAnimationState({
    from: { opacity: 0, scale: 0.9 },
    to: { opacity: 1, scale: 1 },
    active: { opacity: 1, scale: 1.1 },
  })

  return (
    <Pressable onPress={() => animationState.transitionTo('active')}>
      <MotiView state={animationState} style={styles.shape} />
    </Pressable>
  )
}
```

```tsx
// Inertia
import { useState } from 'react'
import { Pressable } from 'react-native'
import { Motion } from '@rootnative/inertia'

const variants = {
  hidden: { opacity: 0, scale: 0.9 },
  visible: { opacity: 1, scale: 1 },
  active: { opacity: 1, scale: 1.1 },
}

export function Shape() {
  const [active, setActive] = useState(false)

  return (
    <Pressable onPress={() => setActive(true)}>
      <Motion.View
        variants={variants}
        initial="hidden"
        animate={active ? 'active' : 'visible'}
        style={styles.shape}
      />
    </Pressable>
  )
}
```

The variant keys autocomplete on `initial` and `animate`, and you need no hook.

Do you want to change the variant without a render, or wait for the change to end? Use [`useVariants`](../variants.md#programmatic--usevariants). Its controller has the same `current` and `transitionTo` as the state of Moti.

`useDynamicAnimation` has no direct equivalent. Pass React state to `animate`, or move a value from an event handler with [`useAnimator`](../api/hooks.md#useanimator).

## Presence

`AnimatePresence` becomes `Presence`:

```tsx
// Moti
<AnimatePresence exitBeforeEnter onExitComplete={onDone}>
  {loading ? (
    <MotiView
      key="spinner"
      from={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      exitTransition={{ type: 'timing', duration: 150 }}
    />
  ) : (
    <MotiView key="content" from={{ opacity: 0 }} animate={{ opacity: 1 }} />
  )}
</AnimatePresence>

// Inertia
<Presence mode="wait" onExitComplete={onDone}>
  {loading ? (
    <Motion.View
      key="spinner"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { type: 'timing', duration: 150 } }}
    />
  ) : (
    <Motion.View key="content" initial={{ opacity: 0 }} animate={{ opacity: 1 }} />
  )}
</Presence>
```

| `AnimatePresence` | `Presence`        |
| ----------------- | ----------------- |
| `exitBeforeEnter` | `mode="wait"`     |
| `onExitComplete`  | `onExitComplete`  |
| `initial={false}` | `initial={false}` |

The other props of `AnimatePresence`, such as `custom`, have no equivalent. A child that exits doesn't take taps, so a tap goes to the element below it. See [Presence](../presence.md).

## Pressable

The `animate` worklet of `MotiPressable` becomes the `gesture` prop:

```tsx
// Moti
<MotiPressable
  onPress={onPress}
  animate={useMemo(
    () =>
      ({ hovered, pressed }) => {
        'worklet'
        return { opacity: hovered || pressed ? 0.5 : 1 }
      },
    [],
  )}
/>

// Inertia
<Motion.Pressable
  onPress={onPress}
  gesture={{ hovered: { opacity: 0.5 }, pressed: { opacity: 0.5 } }}
/>
```

You write no worklet and no `useMemo`. Each state can have its own transition: see [Per-layer transitions](../gestures.md#per-layer-transitions). The `gesture` prop is on every Motion primitive, not only on `Motion.Pressable`. See [Gestures](../gestures.md).

## What else you get

- Inertia gives no dependency array to the hooks of Reanimated. So Reanimated logs no "Dependencies should only be used on the web" warning on native.
- The core package has no runtime dependencies. It doesn't install `framer-motion` or `tslib`.
- The core package doesn't need Expo. Gradients and SVG are separate packages, so you install `expo-linear-gradient` or `react-native-svg` only when you use them.
- `type: 'decay'` works.
- A custom easing that isn't a worklet warns one time in development and names the fix.
- `<MotionConfig reducedMotion>` sets reduced motion for a tree. Inertia also follows the OS setting while the app runs. See [MotionConfig](../motion-config.md).

For tests, see [Testing](../testing.md).
