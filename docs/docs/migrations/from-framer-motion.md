---
sidebar_position: 4
description: Maps the components, props and hooks of Framer Motion onto Inertia, one pattern at a time.
---

# Migrating from Framer Motion

Framer Motion (now Motion for React, `motion/react`) runs in a browser. Inertia runs on React Native: iOS, Android and the web. This page is for you if you know Framer Motion and you write a React Native app.

Inertia takes many names from Framer Motion. `initial`, `animate`, `exit`, `transition`, `variants`, `layout` and `layoutId` keep their names. The values that you put in them change in some places, so you can't paste a component as it is. This page lists what changes.

[Install Inertia](../installation.mdx) first.

## Your first component

```tsx
// Framer Motion
import { motion } from 'motion/react'

export const Card = () => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    whileTap={{ scale: 0.96 }}
    transition={{ type: 'spring', stiffness: 300, damping: 24 }}
  />
)
```

```tsx
// Inertia
import { Motion } from '@rootnative/inertia'

export const Card = () => (
  <Motion.View
    initial={{ opacity: 0, translateY: 20 }}
    animate={{ opacity: 1, translateY: 0 }}
    gesture={{ pressed: { scale: 0.96 } }}
    transition={{ type: 'spring', tension: 300, friction: 24 }}
    style={styles.card}
  />
)
```

Four things changed:

- `motion.div` is `Motion.View`.
- `y` is `translateY`. Inertia uses the style keys of React Native.
- `whileTap` is the `pressed` state of the `gesture` prop.
- `stiffness` and `damping` are `tension` and `friction`. The numbers stay the same.

## Components

| Framer Motion                          | Inertia                                                                                      |
| -------------------------------------- | -------------------------------------------------------------------------------------------- |
| `motion.div`                           | `Motion.View`                                                                                |
| `motion.span`, `motion.p`, `motion.h1` | `Motion.Text`                                                                                |
| `motion.img`                           | `Motion.Image`                                                                               |
| `motion.button`                        | `Motion.Pressable`                                                                           |
| `motion.create(Component)`             | [`createMotionComponent(Component)`](../api/create-motion-component.md)                      |
| `motion.path`, `motion.circle`         | `MotionPath`, `MotionCircle` and the other shapes of [`@rootnative/inertia-svg`](../svg.mdx) |
| `AnimatePresence`                      | `Presence`. See [Presence](#presence).                                                       |
| `MotionConfig`                         | `MotionConfig`. See [MotionConfig](#motionconfig).                                           |
| `LazyMotion` with `m.div`              | No equivalent. Each primitive has its own subpath, such as `@rootnative/inertia/view`.       |
| `Reorder.Group`, `Reorder.Item`        | No equivalent. Inertia has no ready-made components.                                         |

Inertia also has `Motion.ScrollView` and `Motion.FlatList`. See [Primitives](../primitives/index.md).

## Props

| Framer Motion                          | Inertia                                 | What changes                                                                             |
| -------------------------------------- | --------------------------------------- | ---------------------------------------------------------------------------------------- |
| `initial`                              | `initial`                               | Nothing. `initial={false}` still skips the mount animation.                              |
| `animate`                              | `animate`                               | The keys and the units. See [Values and units](#values-and-units).                       |
| `exit`                                 | `exit`                                  | It needs a `Presence` parent, not `AnimatePresence`.                                     |
| `transition`                           | `transition`                            | The type names, the spring keys and the time unit. See [Transitions](#transitions).      |
| `variants`                             | `variants`                              | A parent doesn't pass its variant to its children. See [Variants](#variants).            |
| `whileHover`, `whileTap`, `whileFocus` | `gesture`                               | One prop with a key for each state. See [Gestures](#gestures).                           |
| `whileInView`                          | [`useInView`](#motion-values-and-hooks) | A hook, not a prop.                                                                      |
| `drag`, `whileDrag`                    | `useDrag`                               | A hook of a separate package. See [Drag](#drag).                                         |
| `layout`                               | `layout`                                | The transition goes into the prop. See [Layout](#layout).                                |
| `layoutId`                             | `layoutId`                              | The name stays. See [Layout](#layout).                                                   |
| `onAnimationComplete`                  | `onAnimationEnd`                        | One call for each key, with one object argument. See [Callbacks](#callbacks).            |
| `onAnimationStart`, `onUpdate`         | No equivalent                           | To follow a value, use [`useValueChange`](../api/hooks.md#usevaluechangevalue-onchange). |
| `style` with a motion value            | `style` with an animated style          | See [Motion values and hooks](#motion-values-and-hooks).                                 |

## Values and units

| Framer Motion                | Inertia                             |
| ---------------------------- | ----------------------------------- |
| `x`, `y`                     | `translateX`, `translateY`          |
| `scale`, `scaleX`, `scaleY`  | The same                            |
| `rotate: 90`                 | `rotate: 90`. A number, in degrees. |
| `opacity`, `backgroundColor` | The same                            |
| `duration: 0.3` (seconds)    | `duration: 300` (milliseconds)      |
| `delay: 0.1` (seconds)       | `delay: 100` (milliseconds)         |

`animate` takes the style keys of the primitive, and only the keys that Inertia can animate. A key that it can't animate is a compile error. See [Animatable properties](../primitives/index.md#animatable-properties).

## Transitions

| Framer Motion     | Inertia                                                                                                 |
| ----------------- | ------------------------------------------------------------------------------------------------------- |
| `type: 'spring'`  | `type: 'spring'`                                                                                        |
| `type: 'tween'`   | `type: 'timing'`                                                                                        |
| `type: 'inertia'` | `type: 'decay'`, with `velocity`, `deceleration` and `clamp`. See [`'decay'`](../transitions.md#decay). |
| `duration: 0`     | `type: 'no-animation'`                                                                                  |

The default differs. With no `transition`, Framer Motion uses a spring for a transform and a duration for `opacity` and colors. Inertia uses a spring for every key. Add `type: 'timing'` for the keys that must not overshoot.

A transition for each property has the same shape in both libraries:

```tsx
// Inertia
<Motion.View
  animate={{ opacity: 1, translateY: 0 }}
  transition={{
    type: 'spring',
    tension: 180,
    friction: 18,
    opacity: { type: 'timing', duration: 200 },
  }}
/>
```

Inertia has no `default` key. Write the default config next to the entries. An entry replaces the default whole, so `opacity` above has no `tension`.

### Springs

Inertia uses the spring names of react-spring. The numbers stay the same, and so does the motion:

| Framer Motion                          | Inertia                                                     |
| -------------------------------------- | ----------------------------------------------------------- |
| `stiffness`                            | `tension`                                                   |
| `damping`                              | `friction`                                                  |
| `mass`                                 | `mass`                                                      |
| `velocity`                             | `velocity`                                                  |
| `duration`, `bounce`, `visualDuration` | No equivalent. Use `tension` and `friction`, or `timing`.   |
| `restSpeed`, `restDelta`               | No equivalent. Reanimated decides when a spring is at rest. |

A spring with no config uses the defaults of Inertia: `tension: 170`, `friction: 26` and `mass: 1`. Set each key that your old config leaves out.

### Easing

| Framer Motion                             | Inertia                                                              |
| ----------------------------------------- | -------------------------------------------------------------------- |
| `ease: 'linear'`                          | `easing: cubicBezier('linear')`                                      |
| `ease: 'easeIn'`                          | `easing: cubicBezier('ease-in')`                                     |
| `ease: 'easeOut'`                         | `easing: cubicBezier('ease-out')`                                    |
| `ease: 'easeInOut'`                       | `easing: cubicBezier('ease-in-out')`                                 |
| `ease: [0.2, 0, 0, 1]`                    | `easing: cubicBezier(0.2, 0, 0, 1)`                                  |
| `ease: 'backOut'`, `'circIn'`, a function | An `Easing.*` helper of Reanimated, or a function that is a worklet. |

```tsx
// Inertia
import { cubicBezier, Motion } from '@rootnative/inertia'

export const FadeIn = () => (
  <Motion.View
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    transition={{
      type: 'timing',
      duration: 300,
      easing: cubicBezier('ease-out'),
    }}
  />
)
```

A timing transition with no `easing` uses an ease-in-out curve. See [`'timing'`](../transitions.md#timing).

### Repeat

Framer Motion counts the extra passes, and each pass starts again at the start. Inertia counts all the passes, and it alternates the direction by default:

| Framer Motion                             | Inertia                                           |
| ----------------------------------------- | ------------------------------------------------- |
| `repeat: Infinity`                        | `repeat: { count: 'infinite', alternate: false }` |
| `repeat: Infinity, repeatType: 'reverse'` | `repeat: 'infinite'`                              |
| `repeat: 2`                               | `repeat: { count: 3, alternate: false }`          |
| `repeat: 2, repeatType: 'reverse'`        | `repeat: 3`                                       |
| `repeatDelay`                             | No equivalent                                     |

`repeatType: 'mirror'` becomes the same as `'reverse'`: Inertia has one alternate mode. See [Repeat](../sequences.md#repeat) for the full rules.

### Keyframes

An array is still a list of keyframes:

```tsx
// Framer Motion
<motion.div
  animate={{ x: [0, 100, 0] }}
  transition={{ duration: 0.6, times: [0, 0.2, 1] }}
/>

// Inertia
<Motion.View
  animate={{
    translateX: [
      0,
      { to: 100, type: 'timing', duration: 120 },
      { to: 0, type: 'timing', duration: 480 },
    ],
  }}
/>
```

- In Framer Motion, `duration` is the time of the whole array. In Inertia, each step gets the transition of the key, so `duration` is the time of one step.
- `times` has no equivalent. Give a step its own transition with `{ to, ...transition }`.
- A `null` keyframe ("start from the current value") has no equivalent.

See [Sequences and repeat](../sequences.md).

## Callbacks

`onAnimationComplete` fires one time for the animation. `onAnimationEnd` fires for each key, with one object:

```tsx
// Framer Motion
<motion.div animate={{ opacity: 1 }} onAnimationComplete={() => onShown()} />

// Inertia
<Motion.View
  animate={{ opacity: 1 }}
  onAnimationEnd={({ key, finished, phase }) => {
    if (key === 'opacity' && finished && phase === 'animation') onShown()
  }}
/>
```

- `finished` is `false` when a new animation interrupts the old one.
- `phase` is `'animation'` when the key ends. A sequence and a repeat also send `'step'`, `'sequence'` and `'repeat'`.
- The transform keys send one final callback with `key: 'transform'`, not one for each axis.

See [`onAnimationEnd`](../sequences.md#onanimationend).

## Gestures

The `while*` props become one `gesture` prop:

```tsx
// Framer Motion
<motion.button
  whileHover={{ opacity: 0.9 }}
  whileTap={{ scale: 0.96 }}
  whileFocus={{ borderColor: '#4f46e5' }}
  onTap={onPress}
/>

// Inertia
<Motion.Pressable
  gesture={{
    hovered: { opacity: 0.9 },
    pressed: { scale: 0.96 },
    focusVisible: { borderColor: '#4f46e5' },
  }}
  onPress={onPress}
/>
```

| Framer Motion                    | Inertia                                                                      |
| -------------------------------- | ---------------------------------------------------------------------------- |
| `whileHover`                     | `gesture.hovered`. It works on the web only.                                 |
| `whileTap`                       | `gesture.pressed`                                                            |
| `whileFocus`                     | `gesture.focusVisible`. For each focus, also a click, use `gesture.focused`. |
| `onTap`                          | `onPress` of `Motion.Pressable`                                              |
| `onHoverStart`, `onHoverEnd`     | `onHoverIn`, `onHoverOut` of `Motion.Pressable`                              |
| `whileHover="hover"` (a variant) | No equivalent. A gesture state takes a style object.                         |

- The `gesture` prop is on every Motion primitive, not only on `Motion.Pressable`.
- A phone has no hover. Write `pressed` as a change from the rest state, not from `hovered`. See [Write `pressed` relative to rest](../gestures.md#write-pressed-relative-to-rest-not-to-hovered).
- Each state can have its own transition: `transition={{ pressed: { type: 'timing', duration: 50 } }}`. See [Per-layer transitions](../gestures.md#per-layer-transitions).

## Drag

The `drag` prop becomes the `useDrag` hook of [`@rootnative/inertia-gestures`](../gestures-adapter.mdx). That package uses `react-native-gesture-handler`.

```tsx
// Framer Motion
<motion.div
  drag="x"
  dragConstraints={{ left: -100, right: 100 }}
  dragElastic={0.4}
/>
```

```tsx
// Inertia
import { GestureDetector } from 'react-native-gesture-handler'
import { Motion } from '@rootnative/inertia'
import { useDrag } from '@rootnative/inertia-gestures'

export function DraggableBox() {
  const drag = useDrag({
    axis: 'x',
    constraints: { left: -100, right: 100 },
    elastic: 0.4,
  })

  return (
    <GestureDetector gesture={drag.gesture}>
      <Motion.View style={[styles.box, drag.animatedStyle]} />
    </GestureDetector>
  )
}
```

| Framer Motion                    | Inertia                                                                                                                        |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `drag`, `drag="x"`               | `axis: 'both'`, `axis: 'x'`                                                                                                    |
| `dragConstraints` (an object)    | `constraints`                                                                                                                  |
| `dragConstraints` (a ref)        | No equivalent. Measure the parent and pass the numbers.                                                                        |
| `dragElastic` (default `0.5`)    | `elastic` (default `0`)                                                                                                        |
| `dragMomentum`, `dragTransition` | `onRelease`. Return a `decay` or a `spring`. See [Release transitions](../gestures-adapter.mdx#release-transitions-onrelease). |
| `dragSnapToOrigin`               | `onRelease` that returns a spring to `0`                                                                                       |
| `onDragStart`, `onDragEnd`       | `onDragStart`, `onDragEnd`                                                                                                     |
| `onDrag`                         | Read the `dragX` and `dragY` shared values                                                                                     |
| `whileDrag`                      | No equivalent. Read the `isDragging` shared value in an animated style.                                                        |

With no `onRelease`, the element stays where the finger left it. Framer Motion adds momentum by default.

## Variants

The map and the string form of `animate` work the same:

```tsx
// Inertia
const variants = {
  closed: { translateY: 100, opacity: 0 },
  open: { translateY: 0, opacity: 1 },
}

export const Sheet = ({ isOpen }: { isOpen: boolean }) => (
  <Motion.View
    variants={variants}
    initial="closed"
    animate={isOpen ? 'open' : 'closed'}
    style={styles.sheet}
  />
)
```

The keys autocomplete on `initial`, `animate` and `exit`, and a typo is a compile error.

The differences:

| Framer Motion                                   | Inertia                                                                                      |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------- |
| A parent passes its variant to its children     | It doesn't. Give each child its own `animate`, or the same `useVariants` controller.         |
| `delayChildren: stagger(0.06)`                  | [`<Stagger interval={60}>`](../stagger.md)                                                   |
| `delayChildren: 0.2`                            | `<Stagger delay={200}>`                                                                      |
| `stagger(0.06, { from: 'last' })`               | `<Stagger from="last">`                                                                      |
| `when: 'beforeChildren'`                        | No equivalent. Use a `delay`, or wait for `transitionTo(...).finished`.                      |
| `transition` inside a variant                   | The same. See [A transition for each variant](../variants.md#a-transition-for-each-variant). |
| A variant as a function, with `custom`          | No equivalent. Build the map in render.                                                      |
| `animate={['open', 'active']}` (a list of keys) | No equivalent. An array in `animate` is a sequence.                                          |

A list that cascades in:

```tsx
// Framer Motion
import { motion, stagger } from 'motion/react'

const list = {
  hidden: {},
  shown: { transition: { delayChildren: stagger(0.06) } },
}
const row = {
  hidden: { opacity: 0, y: 16 },
  shown: { opacity: 1, y: 0 },
}

export const List = ({ items }) => (
  <motion.ul variants={list} initial="hidden" animate="shown">
    {items.map((item) => (
      <motion.li key={item.id} variants={row} />
    ))}
  </motion.ul>
)
```

```tsx
// Inertia
import { Motion, Stagger } from '@rootnative/inertia'

const row = {
  hidden: { opacity: 0, translateY: 16 },
  shown: { opacity: 1, translateY: 0 },
}

export const List = ({ items }: Props) => (
  <Stagger interval={60}>
    {items.map((item) => (
      <Motion.View
        key={item.id}
        variants={row}
        initial="hidden"
        animate="shown"
      />
    ))}
  </Stagger>
)
```

To change the variant from an event handler, or to wait for the change to end, use [`useVariants`](../variants.md#programmatic--usevariants):

```tsx
// Inertia
const controller = useVariants(variants, 'closed')

async function close() {
  if (await controller.transitionTo('closed').finished) onClosed()
}
```

## Presence

`AnimatePresence` becomes `Presence`:

```tsx
// Framer Motion
<AnimatePresence mode="wait" onExitComplete={onDone}>
  {loading ? (
    <motion.div
      key="spinner"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.15 } }}
    />
  ) : (
    <motion.div key="content" initial={{ opacity: 0 }} animate={{ opacity: 1 }} />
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

| `AnimatePresence`            | `Presence`                                                                                           |
| ---------------------------- | ---------------------------------------------------------------------------------------------------- |
| `mode="sync"`, `mode="wait"` | The same                                                                                             |
| `mode="popLayout"`           | No equivalent                                                                                        |
| `initial={false}`            | `initial={false}`                                                                                    |
| `onExitComplete`             | `onExitComplete`                                                                                     |
| `custom`                     | No equivalent                                                                                        |
| `useIsPresent()`             | `usePresence()?.isPresent`                                                                           |
| `usePresence()` (a tuple)    | [`usePresence()`](../api/hooks.md#usepresence) gives an object, or `null` with no `Presence` parent. |

Each child still needs a `key`. A child that exits doesn't take taps, so a tap goes to the element below it. See [Presence](../presence.md).

## Layout

`layout` and `layoutId` keep their names:

```tsx
// Framer Motion
<motion.div layout transition={{ layout: { type: 'spring', stiffness: 200, damping: 22 } }} />

// Inertia
<Motion.View layout={{ type: 'spring', tension: 200, friction: 22 }} />
```

| Framer Motion                                         | Inertia                                                          |
| ----------------------------------------------------- | ---------------------------------------------------------------- |
| `layout`                                              | `layout`                                                         |
| `transition={{ layout: config }}`                     | `layout={config}`                                                |
| `layout="position"`, `layout="size"`                  | No equivalent. The position and the size animate together.       |
| `layoutId`                                            | `layoutId`. The `transition` of the new element sets the motion. |
| `LayoutGroup`, `layoutDependency`, `layoutScroll`     | No equivalent                                                    |
| `onLayoutAnimationStart`, `onLayoutAnimationComplete` | No equivalent                                                    |

`layoutId` moves an element between two places, also between two screens. Read the [caveats](../layout.md#caveats-and-current-scope) before you use it with a native stack navigator.

## MotionConfig

| Framer Motion                                 | Inertia                                                                                  |
| --------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `reducedMotion="user"`, `"always"`, `"never"` | The same three values                                                                    |
| The default is `"never"`                      | The default is `"user"`, also with no `MotionConfig` in the tree                         |
| `transition` (a default for the tree)         | `transitions`: a map of names. Use a name where a config goes: `transition="selection"`. |
| `useReducedMotion()`                          | `useShouldReduceMotion()`                                                                |

So an app on Inertia follows the reduce-motion setting of the OS with no setup. See [MotionConfig](../motion-config.md).

## Motion values and hooks

A motion value of Inertia is a shared value of Reanimated. You read and write `.value`, and you put it in an animated style:

```tsx
// Framer Motion
const x = useMotionValue(0)
const opacity = useTransform(x, [0, 200], [1, 0])

return <motion.div style={{ x, opacity }} />
```

```tsx
// Inertia
import { Motion, useMotionValue, useTransform } from '@rootnative/inertia'
import { useAnimatedStyle } from '@rootnative/inertia/reanimated'

export function Fader() {
  const x = useMotionValue(0)
  const opacity = useTransform(x, [0, 200], [1, 0])
  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateX: x.value }],
  }))

  return <Motion.View style={style} />
}
```

`animate` takes plain values, not a motion value.

| Framer Motion                                 | Inertia                                                                                                       |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `useMotionValue(0)`                           | [`useMotionValue(0)`](../api/hooks.md#usemotionvalueinitial)                                                  |
| `value.get()`, `value.set(1)`                 | `value.value`, `value.value = 1`                                                                              |
| `useTransform(value, input, output)`          | [`useTransform`](../api/hooks.md#usetransform), with the same arguments                                       |
| `useTransform(() => ...)`                     | The same, but the function must be a worklet                                                                  |
| `useSpring(value, { stiffness, damping })`    | [`useSpring(value, { tension, friction })`](../api/hooks.md#usespringtarget-config)                           |
| `animate(value, 1, transition)`               | [`useAnimator()`](../api/hooks.md#useanimator), then `animate(value, 1, transition)`                          |
| `useAnimate()`                                | `useAnimator()` for a value, or a `useVariants` controller for a component                                    |
| `useMotionValueEvent(value, 'change', fn)`    | [`useValueChange(value, fn)`](../api/hooks.md#usevaluechangevalue-onchange)                                   |
| `useScroll()`                                 | [`useScroll()`](../api/hooks.md#usescroll). Pass its `onScroll` to a `Motion.ScrollView`.                     |
| `scrollYProgress`                             | No equivalent. Divide `scrollY` by `maxScrollY` in a `useTransform` worklet.                                  |
| `useInView(ref)`                              | [`useInView(ref)`](../api/hooks.md#useinviewref-options). It gives a shared value from 0 to 1, not a boolean. |
| `useVelocity`, `useTime`, `useMotionTemplate` | No equivalent. Use `useDerivedValue` from [`@rootnative/inertia/reanimated`](../api/reanimated-interop.md).   |

Two defaults of `useInView` differ:

- `once` is `true` by default. In Framer Motion it's `false`.
- `margin` is a number of points, not a CSS string.

On iOS and Android, `useInView` needs a `Motion.ScrollView` or a `Motion.FlatList` above the element.

`whileInView` becomes `useInView` with an animated style:

```tsx
// Inertia
import { useRef } from 'react'
import type { ViewInstance } from 'react-native'
import { Motion, useInterpolatedStyle, useInView } from '@rootnative/inertia'

export function RevealCard() {
  const ref = useRef<ViewInstance>(null)
  const inView = useInView(ref)
  const style = useInterpolatedStyle(inView, {
    opacity: [0, 1],
    translateY: [24, 0],
  })

  return <Motion.View ref={ref} style={style} />
}
```

## What else you get

- The animations run on the UI thread on iOS and Android, through Reanimated.
- `animate` has a type for each primitive. `Motion.View` rejects `tintColor`, and `Motion.Image` accepts it.
- One `repeat` key replaces `repeat`, `repeatType` and `Infinity`.
- `type: 'decay'` gives the momentum of a flick with one config.
- Linear gradients and SVG path morphing are separate packages: [`@rootnative/inertia-gradients`](../gradients.mdx) and [`@rootnative/inertia-svg`](../svg.mdx).

For tests, see [Testing](../testing.md).
