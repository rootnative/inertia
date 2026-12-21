---
sidebar_position: 6
description: Named animation states — define them once, then drive transitions by passing a key.
---

# Variants

A variant is a named animation state. Define the states once, then pass a key to move between them. The common case needs no hook.

## Declarative

```tsx
import { Motion } from '@rootnative/inertia'

const variants = {
  closed: { translateY: 100, opacity: 0 },
  open: { translateY: 0, opacity: 1 },
} as const

export function Sheet({ isOpen }: { isOpen: boolean }) {
  return (
    <Motion.View
      variants={variants}
      animate={isOpen ? 'open' : 'closed'}
      transition={{ type: 'spring', tension: 220, friction: 22 }}
      style={sheetStyles.sheet}
    />
  )
}
```

The variant keys autocomplete on `animate`, and a typo is a compile error. You need no type annotation: TypeScript infers the keys of the map at the JSX call site. `as const` is optional. Add it only when you also want the variant _values_ readonly.

## `initial` and `exit`

`initial` and `exit` take a variant key too. One map then holds each state of the element: where it starts, where it rests, and where it goes when it leaves.

```tsx
<Presence>
  {isOpen ? (
    <Motion.View
      key="sheet"
      variants={variants}
      initial="closed"
      animate="open"
      exit="closed"
      style={sheetStyles.sheet}
    />
  ) : null}
</Presence>
```

The keys autocomplete, and a typo is a compile error, the same as on `animate`. A key that isn't in `variants` warns one time in development, and the prop then does nothing. `initial={false}` still skips the mount animation.

## Programmatic — `useVariants`

Use a controller when you chain states, await a transition, or set a variant from code outside React (an event handler, a gesture callback, a network response). Build the controller with `useVariants` and pass it through the `controller` prop:

```tsx
import { Motion, useVariants } from '@rootnative/inertia'

const variants = {
  resting: { scale: 1, opacity: 1 },
  loading: { scale: 0.96, opacity: 0.6 },
  done: { scale: 1.04, opacity: 1 },
} as const

export function SaveButton() {
  const controller = useVariants(variants, 'resting')

  async function save() {
    controller.transitionTo('loading')
    await api.save()
    controller.transitionTo('done')
  }

  return (
    <Motion.Pressable
      variants={variants}
      controller={controller}
      onPress={save}
      transition={{ type: 'spring' }}
      style={buttonStyles.button}
    />
  )
}
```

`useVariants(variants, initial?)` returns a `{ current, transitionTo }` controller. `current` is the active key. `transitionTo(next)` applies the matching variant on every Motion primitive that holds the controller. The controller also carries an internal `subscribe` for the primitives. `subscribe` is not part of the public contract.

### Await a transition

`transitionTo(next)` returns `{ finished }`. `finished` is a promise, the same as `Animation.finished` on the web. It gives `true` when each primitive that holds the controller has settled on the variant, and `false` when a newer `transitionTo` call interrupts it:

```tsx
async function dismiss() {
  if (await controller.transitionTo('closed').finished) onClosed()
}
```

- A key with an endless `repeat` doesn't count, and a primitive that unmounts counts as settled.
- `finished` gives `true` at once when no primitive holds the controller, when reduced motion is on, or when `next` is the current key and nothing runs.
- A key that isn't in the map gives `false`, with a warning in development.
- The promise never rejects.

The result itself isn't a promise. So `act(() => controller.transitionTo('open'))` in a test stays synchronous, and a lint rule for floating promises doesn't flag a call that you don't await.

When a primitive has both `controller` and `animate`, the controller wins. Don't mix them. The typed contract is: drive a primitive from a controller, or from `animate`, not both.

## Variant transitions

The `transition` of the Motion primitive applies to every variant target:

```tsx
<Motion.View
  variants={variants}
  animate="open"
  transition={{
    opacity: { type: 'timing', duration: 200 },
    translateY: { type: 'spring' },
  }}
/>
```

### A transition for each variant

A variant target can carry its own `transition`. It applies while the element moves to that target:

```tsx
const variants = {
  open: {
    translateY: 0,
    opacity: 1,
    transition: { type: 'spring', tension: 220, friction: 22 },
  },
  closed: {
    translateY: 100,
    opacity: 0,
    transition: { type: 'timing', duration: 150 },
  },
} as const
```

- It takes a config, a [named transition](./motion-config.md#named-transitions), or a map per property.
- It replaces the per-property part of the `transition` prop, whole. The two don't merge: a key that the target's map leaves out gets the library default, not the prop's entry.
- A target with no `transition` uses the prop.
- The gesture layers (`pressed`, `hovered`, and so on) and the `layoutId` FLIP keep the `transition` prop. So a target's map has no gesture-layer entries.
- The object form of `animate` has no `transition` key: the `transition` prop does that job.

`exit` takes a `transition` key the same way, inside a style object or a variant: `exit={{ opacity: 0, transition: { type: 'timing', duration: 120 } }}`. `<Presence>` holds the child for the length of that transition. A key with an endless `repeat` doesn't hold it.
