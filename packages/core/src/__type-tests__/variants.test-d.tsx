/**
 * Compile-time gate for variant-key narrowing on `animate`, `initial` and
 * `exit`.
 *
 * CLAUDE.md Principle 5 / line 43: "Variant string keys must autocomplete on
 * `animate`." That requires the `variants` map to be inferred at the JSX call
 * site and `animate`'s string form to be narrowed to its keys — so a key typo
 * is a type error, not a silent runtime no-op. These assertions run under
 * `tsc --noEmit` (the typecheck CI step); if a `@ts-expect-error` here stops
 * being an error, tsc fails with "Unused '@ts-expect-error' directive" and the
 * differentiator has regressed.
 *
 * Unlike `animate.test-d.tsx`, these MUST mount JSX: the narrowing depends on
 * `V` being inferred from the `variants` prop at the call site, which only
 * happens through the generic component call signature.
 */

import { Motion } from '../motion'
import { useVariants } from '../values'
import type { TransitionToResult, VariantController } from '../types'

const variants = {
  open: { opacity: 1, translateY: 0 },
  closed: { opacity: 0, translateY: 100 },
} as const

// ─── Variant key narrowing ──────────────────────────────────────────────────

// A declared key is accepted (and `open` / `closed` autocomplete here).
const _acceptsKnownKey = <Motion.View variants={variants} animate="open" />
const _acceptsOtherKey = <Motion.View variants={variants} animate="closed" />

// A typo'd key is a compile error rather than a silent no-op.
// @ts-expect-error 'opne' is not a key of `variants`
const _rejectsTypoKey = <Motion.View variants={variants} animate="opne" />

// The style-object form still works alongside `variants` (escape hatch for a
// one-off target that isn't a named state).
const _acceptsStyleObject = (
  <Motion.View variants={variants} animate={{ opacity: 0.5 }} />
)

// `as const` is NOT required — an inline object literal narrows just as well.
const inlineVariants = { a: { opacity: 1 }, b: { opacity: 0 } }
const _inlineVariantsNarrow = (
  <Motion.View variants={inlineVariants} animate="a" />
)
const _inlineVariantsReject = (
  // @ts-expect-error 'c' is not a key of the inline variants map
  <Motion.View variants={inlineVariants} animate="c" />
)

// ─── `initial` and `exit` take the same keys ────────────────────────────────

const _initialKnownKey = (
  <Motion.View variants={variants} initial="closed" animate="open" />
)
const _initialRejectsTypo = (
  // @ts-expect-error 'clsoed' is not a key of `variants`
  <Motion.View variants={variants} initial="clsoed" animate="open" />
)
const _initialFalseStillWorks = (
  <Motion.View variants={variants} initial={false} animate="open" />
)
const _exitKnownKey = (
  <Motion.View variants={variants} animate="open" exit="closed" />
)
const _exitRejectsTypo = (
  // @ts-expect-error 'clsoed' is not a key of `variants`
  <Motion.View variants={variants} animate="open" exit="clsoed" />
)
const _exitStyleObject = (
  <Motion.View variants={variants} animate="open" exit={{ opacity: 0 }} />
)

// ─── `transition` inside a variant target and inside `exit` ─────────────────

const timedVariants = {
  open: { opacity: 1, transition: { type: 'timing', duration: 200 } },
  closed: { opacity: 0, transition: { opacity: { type: 'spring' } } },
} as const
const _variantTransition = (
  <Motion.View variants={timedVariants} animate="open" exit="closed" />
)
const _exitTransition = (
  <Motion.View
    animate={{ opacity: 1 }}
    exit={{ opacity: 0, transition: { type: 'timing', duration: 200 } }}
  />
)
const _animateRejectsTransition = (
  // @ts-expect-error the object form of `animate` has no `transition`
  <Motion.View animate={{ opacity: 1, transition: { type: 'timing' } }} />
)
const _targetRejectsGestureLayer = (
  <Motion.View
    variants={{
      // @ts-expect-error a gesture layer keeps the `transition` prop
      a: { opacity: 1, transition: { pressed: { type: 'timing' } } },
    }}
    animate="a"
  />
)

// ─── `useVariants`: `transitionTo` returns `{ finished }` ───────────────────

// Exported: a hook needs a component name, and the export keeps it "used".
export function UseVariantsProbe() {
  const controller = useVariants(variants, 'closed')
  const result: TransitionToResult = controller.transitionTo('open')
  const finished: Promise<boolean> = result.finished
  // @ts-expect-error 'opne' is not a key of `variants`
  controller.transitionTo('opne')
  // A hand-written controller with a `void` `transitionTo` still fits the
  // `controller` prop.
  const handWritten: VariantController<'open' | 'closed'> = {
    current: 'open',
    transitionTo() {},
    subscribe: () => () => {},
  }
  return (
    <>
      <Motion.View variants={variants} controller={controller} />
      <Motion.View variants={variants} controller={handWritten} />
      {String(finished)}
    </>
  )
}

// ─── No variants → string stays open (back-compat) ──────────────────────────

// Without `variants`, the string form is unconstrained, so this must NOT error
// (the variant-less call site is unchanged by the narrowing machinery).
const _noVariantsAnyString = <Motion.View animate="whatever" />
const _noVariantsStyleObject = <Motion.View animate={{ translateX: 10 }} />

// Silence "declared but never read" — these exist purely as type assertions.
export type _VariantTypeAssertions = [
  typeof _acceptsKnownKey,
  typeof _acceptsOtherKey,
  typeof _rejectsTypoKey,
  typeof _acceptsStyleObject,
  typeof _inlineVariantsNarrow,
  typeof _inlineVariantsReject,
  typeof _initialKnownKey,
  typeof _initialRejectsTypo,
  typeof _initialFalseStillWorks,
  typeof _exitKnownKey,
  typeof _exitRejectsTypo,
  typeof _exitStyleObject,
  typeof _variantTransition,
  typeof _exitTransition,
  typeof _animateRejectsTransition,
  typeof _targetRejectsGestureLayer,
  typeof _noVariantsAnyString,
  typeof _noVariantsStyleObject,
]
