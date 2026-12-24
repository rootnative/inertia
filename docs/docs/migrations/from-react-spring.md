---
sidebar_position: 3
description: Maps the hooks, spring configs and transitions of react-spring onto Inertia, one pattern at a time.
---

# Migrating from react-spring

This page is for React Native code that uses `@react-spring/native`. Most of your spring numbers move over as they are, because both libraries use the same `tension` and `friction`. The shape of the code changes: you describe the animation in props, not in a hook.

The frames also move. react-spring computes each frame on the JS thread. Inertia hands the animation to Reanimated, which runs it on the UI thread on iOS and Android.

[Install Inertia](../installation.mdx) first. You can keep both packages while you move one component at a time.

## Your first component

```tsx
// react-spring
import { animated, useSpring } from '@react-spring/native'

export function Card({ open }: { open: boolean }) {
  const { opacity, y } = useSpring({
    from: { opacity: 0, y: 20 },
    to: { opacity: open ? 1 : 0, y: open ? 0 : 20 },
    config: { tension: 210, friction: 20 },
  })

  return <animated.View style={{ opacity, transform: [{ translateY: y }] }} />
}
```

```tsx
// Inertia
import { Motion } from '@rootnative/inertia'

export function Card({ open }: { open: boolean }) {
  return (
    <Motion.View
      initial={{ opacity: 0, translateY: 20 }}
      animate={{ opacity: open ? 1 : 0, translateY: open ? 0 : 20 }}
      transition={{ type: 'spring', tension: 210, friction: 20 }}
    />
  )
}
```

- `from` becomes `initial`, `to` becomes `animate`, and `config` becomes `transition`.
- Write each transform as its own key, not in a `transform` array. `rotate` takes degrees as a number: `rotate: 45`, not `'45deg'`.
- Keep static styles in `style`.

:::warning Both libraries export `useSpring`
The two hooks aren't the same. `useSpring` of Inertia takes one number and returns one shared value. Change the import and the code together. See [`useSpring`](../api/hooks.md#usespringtarget-config).
:::

## API map

| react-spring                                       | Inertia                                                                                                                                                                   |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `animated.View`, `animated.Text`, `animated.Image` | `Motion.View`, `Motion.Text`, `Motion.Image`                                                                                                                              |
| `animated(Component)`                              | [`createMotionComponent(Component)`](../api/create-motion-component.md)                                                                                                   |
| `useSpring`                                        | The `animate` prop                                                                                                                                                        |
| `useSprings`                                       | One `Motion.*` element for each item                                                                                                                                      |
| `useTransition`                                    | [`Presence`](#usetransition)                                                                                                                                              |
| `useTrail`                                         | [`Stagger`](#usetrail)                                                                                                                                                    |
| `useChain`                                         | [`delay`, or a `useVariants` controller](#usechain)                                                                                                                       |
| `useSpringRef`, `api.start()`                      | React state, or a [`useVariants`](../variants.md#programmatic--usevariants) controller                                                                                    |
| `useSpringValue`                                   | [`useMotionValue`](../api/hooks.md#usemotionvalueinitial) with [`useAnimator`](../api/hooks.md#useanimator)                                                               |
| `value.to([0, 1], [0, 100])`                       | [`useTransform`](../api/hooks.md#usetransform), or animate the final style directly. `useTransform` clamps at the ends of the range by default, and react-spring doesn't. |

## Springs

`tension`, `friction` and `mass` keep their names and their defaults (`170`, `26` and `1`). The numbers give the same motion, except in a spring with a very high `friction`. Inertia has no `config` presets, so copy the numbers:

| Preset            | react-spring                  | Inertia                      |
| ----------------- | ----------------------------- | ---------------------------- |
| `config.default`  | `tension: 170, friction: 26`  | The same. It's the default.  |
| `config.gentle`   | `tension: 120, friction: 14`  | The same                     |
| `config.wobbly`   | `tension: 180, friction: 12`  | The same                     |
| `config.stiff`    | `tension: 210, friction: 20`  | The same                     |
| `config.slow`     | `tension: 280, friction: 60`  | `tension: 110, friction: 21` |
| `config.molasses` | `tension: 280, friction: 120` | `tension: 30, friction: 11`  |

:::warning A high `friction` doesn't slow the spring down
In react-spring, more `friction` always makes a spring slower. Reanimated stops at the point where the spring no longer overshoots: `2 * Math.sqrt(tension * mass)`. A `friction` above that number changes nothing, so `config.slow` and `config.molasses` would end much too early. Lower the `tension` instead. The two replacements above are close to the old motion, not identical.
:::

To keep a preset as a name, register it one time with [`<MotionConfig transitions>`](../motion-config.md#named-transitions):

```tsx
// Inertia
<MotionConfig
  transitions={{
    gentle: { type: 'spring', tension: 120, friction: 14 },
    wobbly: { type: 'spring', tension: 180, friction: 12 },
  }}
>
  <Motion.View animate={{ scale: 1 }} transition="wobbly" />
</MotionConfig>
```

The other keys of `config` change:

| react-spring                | Inertia                                                                                                                                                                   |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `velocity`                  | `velocity`, multiplied by 1000. react-spring counts in units per millisecond, and Inertia in units per second. A velocity that points away from the target has no effect. |
| `duration`, `easing`        | `{ type: 'timing', duration, easing }`. See [Durations](#durations).                                                                                                      |
| `decay: 0.998`              | `{ type: 'decay', deceleration: 0.998, velocity }`. Multiply this `velocity` by 1000 too.                                                                                 |
| `frequency`, `damping`      | Compute the two numbers. See [Frequency and damping](#frequency-and-damping).                                                                                             |
| `clamp`, `bounce`           | No equivalent. To stop the overshoot, set `friction` to `2 * Math.sqrt(tension * mass)` or more.                                                                          |
| `precision`, `restVelocity` | No equivalent. Reanimated decides when a spring is at rest.                                                                                                               |

### Durations

react-spring runs a `duration` with a linear easing by default. Inertia uses an ease-in-out curve. To keep the old motion, set the easing:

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
      easing: cubicBezier('linear'),
    }}
  />
)
```

### Frequency and damping

react-spring converts `frequency` and `damping` to `tension` and `friction`. Use the same formula:

```ts
const tension = ((2 * Math.PI) / frequency) ** 2 * mass
const friction = (4 * Math.PI * damping * mass) / frequency
```

## Props

| react-spring              | Inertia                                                                                                           |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `delay`                   | `transition.delay`                                                                                                |
| `immediate: true`         | `transition={{ type: 'no-animation' }}`                                                                           |
| `config: (key) => config` | A [per-property map](../transitions.md#top-level-vs-per-property): `transition={{ opacity: { type: 'timing' } }}` |
| `loop: true`              | `transition.repeat: { count: 'infinite', alternate: false }`                                                      |
| `loop: { reverse: true }` | `transition.repeat: 'infinite'`                                                                                   |
| `to: [{ … }, { … }]`      | An array for each key. See [Sequences](#sequences).                                                               |
| `reset: true`             | Change the `key` of the element. It mounts again and plays from `initial`.                                        |
| `onRest`                  | [`onAnimationEnd`](../sequences.md#onanimationend). See [Callbacks](#callbacks).                                  |
| `onChange`                | [`useValueChange`](../api/hooks.md#usevaluechangevalue-onchange) on a shared value                                |
| `onStart`, `pause`        | No equivalent                                                                                                     |

## Sequences

react-spring takes a list of targets. Inertia takes a list of values for each key:

```tsx
// react-spring
import { animated, useSpring } from '@react-spring/native'

export function Pulse() {
  const { opacity } = useSpring({
    from: { opacity: 0 },
    to: [{ opacity: 1 }, { opacity: 0.5, config: { duration: 300 } }],
  })

  return <animated.View style={{ opacity }} />
}
```

```tsx
// Inertia
import { Motion } from '@rootnative/inertia'

export const Pulse = () => (
  <Motion.View
    initial={{ opacity: 0 }}
    animate={{ opacity: [1, { to: 0.5, type: 'timing', duration: 300 }] }}
  />
)
```

Each key runs its own list. A step of `opacity` doesn't wait for a step of `scale`. To move several keys together from state to state, use a [`useVariants`](../variants.md#await-a-transition) controller and await each transition. That also replaces an async `to` function.

## Callbacks

`onRest` of a spring fires when the spring ends. `onAnimationEnd` also fires for each step and each repeat, so check the `phase`:

```tsx
// Inertia
<Motion.View
  animate={{ opacity: 1 }}
  onAnimationEnd={({ key, phase, finished }) => {
    if (phase === 'animation' && finished) console.log(key)
  }}
/>
```

It fires one time for each key, and one time for all the transforms together, with `key: 'transform'`.

## useTransition

`useTransition` keeps an item mounted until its `leave` animation ends. In Inertia, `Presence` does this:

```tsx
// react-spring
import { animated, useTransition } from '@react-spring/native'

type Item = { id: string }

export function List({ items }: { items: Item[] }) {
  const transitions = useTransition(items, {
    keys: (item) => item.id,
    from: { opacity: 0 },
    enter: { opacity: 1 },
    leave: { opacity: 0 },
  })

  return transitions((style, item) => (
    <animated.View key={item.id} style={style} />
  ))
}
```

```tsx
// Inertia
import { Motion, Presence } from '@rootnative/inertia'

type Item = { id: string }

export function List({ items }: { items: Item[] }) {
  return (
    <Presence>
      {items.map((item) => (
        <Motion.View
          key={item.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        />
      ))}
    </Presence>
  )
}
```

| `useTransition`   | Inertia                                                                                                                         |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `keys`            | The `key` of each direct child of `Presence`. It's required.                                                                    |
| `from`            | `initial`                                                                                                                       |
| `enter`, `update` | `animate`                                                                                                                       |
| `leave`           | `exit`. It can carry its own `transition`: `exit={{ opacity: 0, transition: { type: 'timing' } }}`.                             |
| `initial: null`   | `<Presence initial={false}>`                                                                                                    |
| `exitBeforeEnter` | `<Presence mode="wait">`                                                                                                        |
| `trail`           | A [`Stagger`](../stagger.md#a-list-that-cascades-in-and-whose-rows-exit) around each row. It delays the entrance, not the exit. |
| `onDestroyed`     | `onExitComplete`. It fires after the last exit, not after each item.                                                            |

A child that exits doesn't take taps. A child that comes back during its exit reverses from where it is. See [Presence](../presence.md).

## useTrail

`Stagger` delays each child by its position:

```tsx
// react-spring
import { animated, useTrail } from '@react-spring/native'

export function Rows({ ids }: { ids: string[] }) {
  const trail = useTrail(ids.length, {
    from: { opacity: 0 },
    to: { opacity: 1 },
  })

  return trail.map((style, index) => (
    <animated.View key={ids[index]} style={style} />
  ))
}
```

```tsx
// Inertia
import { Motion, Stagger } from '@rootnative/inertia'

export function Rows({ ids }: { ids: string[] }) {
  return (
    <Stagger interval={60}>
      {ids.map((id) => (
        <Motion.View
          key={id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        />
      ))}
    </Stagger>
  )
}
```

The motion isn't identical. In `useTrail`, each spring follows the spring before it. In `Stagger`, each child plays the same spring with a fixed delay. Adjust `interval` until the cascade looks right.

## useChain

`useChain` with time steps becomes a `delay` on each element. Time step `0.3` with the default time frame is 300 milliseconds:

```tsx
// Inertia
<>
  <Motion.View animate={{ scale: 1 }} />
  <Motion.View animate={{ opacity: 1 }} transition={{ delay: 300 }} />
</>
```

`useChain` with no time steps waits for each animation to end. Use one [`useVariants`](../variants.md#await-a-transition) controller for each step, and await `transitionTo(…).finished` between them.

## Imperative updates

`api.start()` in an event handler usually becomes React state and `animate`. To move a value with no render, use `useAnimator`:

```tsx
// react-spring
import { Pressable } from 'react-native'
import { animated, useSpring } from '@react-spring/native'

export function Nudge() {
  const [{ x }, api] = useSpring(() => ({ x: 0 }))

  return (
    <Pressable onPress={() => api.start({ x: 40 })}>
      <animated.View style={{ transform: [{ translateX: x }] }} />
    </Pressable>
  )
}
```

```tsx
// Inertia
import { Pressable } from 'react-native'
import { Motion, useAnimator, useMotionValue } from '@rootnative/inertia'
import { useAnimatedStyle } from '@rootnative/inertia/reanimated'

export function Nudge() {
  const x = useMotionValue(0)
  const animate = useAnimator()
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }],
  }))

  return (
    <Pressable onPress={() => animate(x, 40)}>
      <Motion.View style={style} />
    </Pressable>
  )
}
```

Two common cases need less code:

- **Press, focus and hover feedback:** use the [`gesture` prop](../gestures.md) on any `Motion.*` primitive.
- **A drag that calls `api.start()` on each move:** use `useDrag` from the [gestures adapter](../gestures-adapter.mdx). It follows the finger on the UI thread.

## Reduced motion

You don't need `Globals.assign({ skipAnimation: true })`. Inertia follows the reduce-motion setting of the OS by default. To change this for a tree, use [`<MotionConfig reducedMotion>`](../motion-config.md).

For tests, see [Testing](../testing.md).
