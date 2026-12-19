/**
 * Module-level registry of last-known on-screen rects — and the style values
 * the rect can't express — for shared-layout elements, indexed by `layoutId`.
 * Backs `<Motion.* layoutId="..." />` —
 * Reanimated 4 dropped the `sharedTransitionTag` API the previous design
 * relied on, so the cross-screen shared-element transition lives in
 * userland now.
 *
 * Lifecycle, per id:
 *   1. While a Motion primitive with `layoutId={id}` is mounted, every
 *      `onLayout` updates its own entry via `registerLayout`. Each mounted
 *      element keeps an entry of its own, so a list card under a detail
 *      screen and the detail's hero are both on record.
 *   2. When that primitive unmounts, `releaseLayout` removes its entry and
 *      leaves its last rect behind under a TTL, so a later mount can
 *      consume it.
 *   3. The next mount calls `consumeLayout(id)`. A still-mounted element is
 *      the FLIP source if there is one, and it stays on record: a detail
 *      that opens again over the same card FLIPs from it again. Else a
 *      fresh released rect is the source, and it is removed, so a third
 *      mount doesn't re-animate from a stale snapshot.
 *
 * Rects are stored in **window coordinates** when the host node can be
 * measured synchronously, and in the parent-relative coordinates `onLayout`
 * reports when it can't (see `measureWindow.ts`). Which one an entry holds is
 * recorded on the rect itself, because the two are not comparable: a FLIP
 * computed from a parent-relative source against a window-space target is off
 * by the parent's window offset. Consumers check the space and skip the
 * animation rather than play a wrong one.
 *
 * Window coordinates are what make a shared element work when the source and
 * target sit under containers at different screen offsets — the case the
 * original parent-relative implementation got wrong. They cost something in
 * return: `onLayout` does not fire when an *ancestor* scrolls, so a stored
 * window rect goes stale as the user scrolls, where a parent-relative rect
 * would not have. That is why an entry also carries `remeasure` while its
 * owner is mounted; see `SharedLayoutSource`.
 */

/** Which coordinate system a rect's `x` / `y` are expressed in. */
export type CoordinateSpace = 'window' | 'parent'

/**
 * The source element's values for the style keys a shared-element transition
 * carries across (colors, `opacity`, `borderRadius`) — everything the rect
 * FLIP can't express. Keys are `AnimatableKey`s, but typed loosely here so the
 * registry stays independent of the factory's key vocabulary.
 *
 * Only keys the source actually had a value for appear. Absent means "the
 * source had nothing to say about this" — the target then keeps its own value
 * rather than crossfading from an invented one.
 */
export type SharedStyleSnapshot = Record<string, number | string>

/** Measured rect of an element, tagged with its coordinate space. */
export interface SharedRect {
  x: number
  y: number
  width: number
  height: number
  space: CoordinateSpace
}

/**
 * What `consumeLayout` hands back: the last recorded rect, plus — only while
 * the source element is *still mounted* — a way to ask it for a fresh one.
 *
 * The re-measure hook is what keeps window coordinates honest in the dominant
 * case. In a stack navigator the source screen stays mounted underneath the
 * pushed one, so at the moment the target first lays out the source is still
 * there and can be measured *now* rather than trusted from whenever its last
 * layout happened. Without it, scrolling a list before tapping a row would
 * offset every shared-element transition by the scroll distance.
 *
 * Returns `undefined` when the source can no longer be measured, in which case
 * the caller keeps the stored rect. Absent entirely once `releaseLayout` has
 * run, since by then there is no node left to measure.
 */
export interface SharedLayoutSource {
  rect: SharedRect
  remeasure?: () => SharedRect | undefined
  /**
   * The source's carried style values, as of its last layout. Present only
   * once `releaseLayout` has run — while the owner is still mounted,
   * `readStyles` supersedes this for the same reason `remeasure` supersedes
   * the stored rect.
   */
  styles?: SharedStyleSnapshot
  /**
   * Read the source's carried style values *now*. Offered only while the
   * source is mounted. Its values move without a layout pass (an animation
   * settling, a theme swap), so a stored snapshot is a floor, not the truth.
   */
  readStyles?: () => SharedStyleSnapshot | undefined
}

/**
 * The identity of one mounted element in the registry. Any object works; the
 * registry compares it by reference.
 */
export type LayoutOwner = object

interface LiveEntry {
  rect: SharedRect
  remeasure?: () => SharedRect | undefined
  readStyles?: () => SharedStyleSnapshot | undefined
}

interface ReleasedEntry {
  rect: SharedRect
  expiresAt: number
  styles?: SharedStyleSnapshot
}

/** The owner of a call that names none. Such calls act as one element. */
const ANONYMOUS_OWNER: LayoutOwner = {}

/**
 * The mounted elements of each id, in the order they first registered. A
 * consume must not take a mounted element's entry away: the element doesn't
 * register again unless its rect changes, so a taken entry stays gone, and the
 * next open of the same detail found no source.
 */
const LIVE = new Map<string, Map<LayoutOwner, LiveEntry>>()

const RELEASED = new Map<string, ReleasedEntry>()

/**
 * How long (ms) a *released* rect remains consumable. A mount in the same
 * commit as the release claims the rect at once, so the TTL counts only for
 * a mount in a later commit. Sized to comfortably cover a typical screen
 * transition (slide animation, gesture-driven dismiss) without leaving stale
 * entries lying around if no incoming mount picks them up.
 *
 * A *mounted* owner's entry never expires. `onLayout` fires only when the
 * rect changes, so a list card that laid out once and then sat still for a
 * minute is as valid a source as one that laid out a frame ago — and it can
 * be re-measured on demand. Timing it out made every FLIP out of a settled
 * list silently skip, which is the common case, not the edge.
 */
export const SHARED_LAYOUT_TTL_MS = 1000

/**
 * Provide the current monotonic-ish timestamp. Indirected so tests can
 * stub it via `__setSharedLayoutClock` without touching `Date.now` globally.
 */
let now = (): number => Date.now()

/**
 * When the last expiry sweep ran, so the scan is amortized to at most once per
 * TTL window rather than running on every write.
 */
let lastSweep = 0

/**
 * Drop every entry whose TTL has passed.
 *
 * Without this the map only ever shrank via `consumeLayout` / `peekSharedLayout`,
 * so a `layoutId` that unmounted and was never remounted left its rect behind
 * for the lifetime of the process. Bounded by distinct-id count, which is small
 * for a handful of hero images but not for per-item ids in a long-lived list
 * (`layoutId={`photo-${item.id}`}`).
 *
 * A *live* element's entry carries no expiry, so the sweep never touches it;
 * on unmount `releaseLayout` removes it and records a timed one. The sweep only
 * ever drops released rects that no incoming mount picked up.
 *
 * Time-gated so a burst of layout events doesn't turn into a burst of full
 * scans — worst case an expired entry survives one extra TTL window.
 */
function sweepExpired(at: number): void {
  if (at - lastSweep < SHARED_LAYOUT_TTL_MS) return
  lastSweep = at
  for (const [id, entry] of RELEASED) {
    if (entry.expiresAt < at) RELEASED.delete(id)
  }
}

/**
 * The entry of the element that registered last among the mounted owners of
 * `id`, leaving out `except`. The newest element is the one a person acted on:
 * the detail over the card, not the card under it.
 */
function newestLiveEntry(
  id: string,
  except?: LayoutOwner,
): LiveEntry | undefined {
  const owners = LIVE.get(id)
  if (!owners) return undefined
  let newest: LiveEntry | undefined
  for (const [owner, entry] of owners) {
    if (owner !== except) newest = entry
  }
  return newest
}

/**
 * Update the latest known rect for `id`. Called on every `onLayout` of a
 * Motion primitive with `layoutId` set so the registry always holds a
 * current measurement if that primitive becomes the source of a future
 * transition. The entry carries no expiry: the owner is mounted, so its rect
 * can be measured again at consume time, however long ago it last laid out.
 *
 * `remeasure` and `readStyles` are the still-mounted owner's offer to be read
 * again on demand — pass them while the element is live so a consumer can
 * prefer fresh values over whatever this call recorded.
 *
 * `owner` tells the mounted elements of one id apart. Each one keeps its own
 * entry until it calls `releaseLayout` with the same owner.
 */
export function registerLayout(
  id: string,
  rect: SharedRect,
  remeasure?: () => SharedRect | undefined,
  readStyles?: () => SharedStyleSnapshot | undefined,
  owner: LayoutOwner = ANONYMOUS_OWNER,
): void {
  sweepExpired(now())
  let owners = LIVE.get(id)
  if (!owners) {
    owners = new Map()
    LIVE.set(id, owners)
  }
  owners.set(owner, { rect, remeasure, readStyles })
}

/**
 * Remove the entry of `owner` on unmount, and record its rect for `id` so the
 * next mount can consume it as the FLIP source.
 *
 * Deliberately drops any `remeasure` / `readStyles` hook the mounted entry
 * carried: the node is on its way out, and measuring a detached view yields
 * zeros. From here the values recorded by this call are all a consumer gets —
 * which is why `styles` is passed by value here and by callback above.
 */
export function releaseLayout(
  id: string,
  rect: SharedRect,
  styles?: SharedStyleSnapshot,
  owner: LayoutOwner = ANONYMOUS_OWNER,
): void {
  const at = now()
  sweepExpired(at)
  const owners = LIVE.get(id)
  if (owners?.delete(owner) && owners.size === 0) LIVE.delete(id)
  RELEASED.set(id, { rect, expiresAt: at + SHARED_LAYOUT_TTL_MS, styles })
}

/**
 * Find the FLIP source for a mount of `id`, or `undefined` when there is
 * none, in which case the caller should mount without a layout animation.
 *
 * A still-mounted element wins: the newest one other than `caller`, with its
 * `remeasure` and `readStyles`. Its entry stays, because the element is still
 * there to be the source of the next mount. With no such element, a released
 * rect that hasn't expired is the source. A released rect is removed in either
 * case — at most one incoming mount consumes a given release, and an expired
 * one is dropped so it can't poison a later transition.
 */
export function consumeLayout(
  id: string,
  caller?: LayoutOwner,
): SharedLayoutSource | undefined {
  const live = newestLiveEntry(id, caller)
  if (live) {
    return {
      rect: live.rect,
      remeasure: live.remeasure,
      readStyles: live.readStyles,
    }
  }
  const released = RELEASED.get(id)
  if (!released) return undefined
  RELEASED.delete(id)
  if (released.expiresAt < now()) return undefined
  return { rect: released.rect, styles: released.styles }
}

/** Drop all entries. Tests use this to isolate between cases. */
export function clearSharedRegistry(): void {
  LIVE.clear()
  RELEASED.clear()
  lastSweep = 0
}

/**
 * Inspect the rect the next mount of `id` would get, without consuming it.
 * Intended for tests and dev tooling; production code should go through
 * `consumeLayout`.
 */
export function peekSharedLayout(id: string): SharedRect | undefined {
  const live = newestLiveEntry(id)
  if (live) return live.rect
  const released = RELEASED.get(id)
  if (!released) return undefined
  if (released.expiresAt < now()) return undefined
  return released.rect
}

/**
 * Test hook: swap the clock used for TTL calculations. Pass `undefined` to
 * restore `Date.now`. Not exported from the package root — reachable only
 * from inside the workspace.
 */
export function __setSharedLayoutClock(fn: (() => number) | undefined): void {
  now = fn ?? Date.now
  // Swapping the clock makes the previous sweep timestamp meaningless — a
  // stubbed clock usually starts near 0, which would otherwise suppress every
  // sweep until it caught up past the real-time value recorded earlier.
  lastSweep = 0
}

/**
 * Test hook: how many entries the registry is holding, expired or not. Used to
 * assert that released-but-never-consumed rects are actually evicted. Not
 * exported from the package root — reachable only from inside the workspace.
 */
export function __sharedRegistrySize(): number {
  let size = RELEASED.size
  for (const owners of LIVE.values()) size += owners.size
  return size
}
