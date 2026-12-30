import {
  Children,
  isValidElement,
  type Key,
  type ReactElement,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { warnOnce } from '../internal/warnOnce'
import { PresenceContext, type PresenceContextValue } from './PresenceContext'
import {
  type PresenceRegistry,
  PresenceRegistryContext,
} from './useMotionPresence'

interface RenderEntry {
  key: Key
  element: ReactElement
  isPresent: boolean
}

export interface PresenceProps {
  children?: ReactNode
  /**
   * Called after `<Presence>` removes the last exiting child. A child that
   * comes back during its exit isn't a removal, so it doesn't count.
   */
  onExitComplete?: () => void
  /**
   * `false`: a child that is there on the first render of `<Presence>` skips
   * its `initial`, and each `Motion.*` under it starts at its `animate`
   * target. A child that enters later plays its `initial`. Default `true`.
   */
  initial?: boolean
  /**
   * `'sync'` (default): a new child mounts at once, next to the exiting
   * ones. `'wait'`: a new child mounts only after `<Presence>` removes each
   * exiting child. A child that comes back during its exit reverses at once
   * in both modes.
   */
  mode?: 'sync' | 'wait'
}

function PresenceItem({
  itemKey,
  isPresent,
  initial,
  onRemove,
  children,
}: {
  itemKey: Key
  isPresent: boolean
  initial: false | undefined
  onRemove: (key: Key) => void
  children: ReactNode
}) {
  const value = useMemo<PresenceContextValue>(
    () => ({
      isPresent,
      safeToRemove: () => onRemove(itemKey),
      initial,
    }),
    [isPresent, itemKey, initial, onRemove],
  )

  // Released state per registered `Motion.*`. Refs, not state: a release must
  // not re-render the subtree that is animating out.
  const releasedRef = useRef(new Map<string, boolean>())
  // `usePresence()` consumers. They never block a removal, but a child that
  // has one waits for `safeToRemove` instead of leaving at once.
  const observersRef = useRef(new Set<string>())
  const exitingRef = useRef(!isPresent)
  const itemKeyRef = useRef(itemKey)
  const onRemoveRef = useRef(onRemove)

  // A layout effect, because the `Motion.*` effects that release are passive
  // and run after it in the same commit. A child that returns mid-exit starts
  // the next exit with every release cleared.
  //
  // A departing child with no `Motion.*` and no `usePresence()` consumer has
  // nothing that can call `safeToRemove`, so it is removed here. Both sets
  // are complete at this point: each participant registers in a passive
  // effect of the commit that mounted it, and React flushes those effects
  // before the render that marks the child as departing.
  useLayoutEffect(() => {
    exitingRef.current = !isPresent
    itemKeyRef.current = itemKey
    onRemoveRef.current = onRemove
    if (isPresent) {
      for (const id of releasedRef.current.keys()) {
        releasedRef.current.set(id, false)
      }
    } else if (
      releasedRef.current.size === 0 &&
      observersRef.current.size === 0
    ) {
      onRemove(itemKey)
    }
  }, [isPresent, itemKey, onRemove])

  const registry = useMemo<PresenceRegistry>(() => {
    const removeIfAllReleased = () => {
      if (!exitingRef.current) return
      for (const released of releasedRef.current.values()) {
        if (!released) return
      }
      onRemoveRef.current(itemKeyRef.current)
    }
    return {
      register: (id) => {
        releasedRef.current.set(id, false)
        return () => {
          releasedRef.current.delete(id)
          removeIfAllReleased()
        }
      },
      release: (id) => {
        if (!exitingRef.current || !releasedRef.current.has(id)) return
        releasedRef.current.set(id, true)
        removeIfAllReleased()
      },
      observe: (id) => {
        observersRef.current.add(id)
        return () => {
          observersRef.current.delete(id)
        }
      },
    }
  }, [])

  return (
    <PresenceContext.Provider value={value}>
      <PresenceRegistryContext.Provider value={registry}>
        {children}
      </PresenceRegistryContext.Provider>
    </PresenceContext.Provider>
  )
}

/**
 * Wrap a list of children with mount / unmount transitions. When a child is
 * removed from the incoming list it stays in the snapshot until its exit
 * animation completes; descendants consume the per-child `<PresenceContext>`
 * to coordinate.
 *
 * A child animates its exit through a `<Motion.*>` primitive (or any
 * component that consumes `usePresence()` and calls `safeToRemove`). A child
 * with neither has nothing to wait for and is removed the moment it departs,
 * with no exit animation.
 *
 * Children also need explicit `key`s so removal is detectable across
 * renders. Without a key, React falls back to positional identity and
 * removal looks like a prop change — Presence has nothing to mark exiting.
 *
 * An exiting child is removed when every `Motion.*` under it has finished its
 * exit. A `Motion.*` with no `exit` is finished at once, so it cannot cut the
 * exit of an ancestor. A custom `usePresence()` consumer that calls
 * `safeToRemove` still removes the child at once, and its presence alone
 * keeps a departing child mounted until it does.
 */
export function Presence({
  children,
  onExitComplete,
  initial = true,
  mode = 'sync',
}: PresenceProps) {
  const incoming = useMemo(() => {
    // React asks a key to be unique only within its own list, while the maps
    // below key every child of `<Presence>` together: two sibling lists that
    // number their children the same way collided, and the later list won
    // each key. `Children.toArray` writes the list a child came from into
    // its key (`.0:$1`), so those keys are unique again, and these are the
    // elements that render.
    //
    // The keyless warning still reads the children as they were written:
    // `toArray` hands a key to a child that has none, so it cannot tell one
    // from the other. `forEach` also visits `null` and `false`, which
    // `toArray` leaves out, so only the valid elements of each line the two
    // up.
    const namespaced = Children.toArray(children).filter(isValidElement)
    const out: ReactElement[] = []
    let index = 0
    Children.forEach(children, (child) => {
      if (!isValidElement(child)) return
      const element = namespaced[index++]
      if (child.key === null) {
        warnOnce(
          'presence-keyless-child',
          '[inertia] <Presence> children must have a `key`. Skipping a keyless child.',
        )
        return
      }
      if (element) out.push(element)
    })
    return out
  }, [children])

  // Snapshot of elements removed from `incoming` whose exit animation is
  // still in flight. setExiting is called synchronously during render below
  // (the documented pattern for derived-from-prop-change state), so React
  // re-renders with the new snapshot before committing — no visual frame
  // where the departing child has vanished.
  const [exiting, setExiting] = useState<Map<Key, ReactElement>>(
    () => new Map(),
  )

  // Tracks the previous render's `incoming` so we can diff. Updated
  // synchronously alongside the setState call.
  const prevIncomingRef = useRef<ReactElement[]>(incoming)

  // Render order from the previous pass, *including* entries that were already
  // exiting. An exiting child is by definition absent from `incoming`, so this
  // is the only record of where it sat among its siblings.
  const orderRef = useRef<Key[]>([])

  // Set when a removal empties the exiting set, so `onExitComplete` fires
  // for a removal and not for a child that comes back.
  const emptiedByRemovalRef = useRef(false)

  // The exiting map this render should actually render with. On the render
  // that detects a departure, `exiting` state is still the pre-departure map —
  // `setExiting` below schedules the update but doesn't apply it here. Ordering
  // has to see the departure immediately: if it doesn't, the key is missing
  // from `orderRef` on the *next* render too, and the walk below (which only
  // visits keys it remembers) would drop the child entirely instead of just
  // misplacing it.
  let pendingExiting: Map<Key, ReactElement> | null = null

  if (prevIncomingRef.current !== incoming) {
    const prev = prevIncomingRef.current
    prevIncomingRef.current = incoming
    const incomingKeys = new Set(incoming.map((el) => el.key as Key))
    let next: Map<Key, ReactElement> | null = null
    const ensureMutable = () => {
      if (!next) next = new Map(exiting)
      return next
    }

    // Departures: in prev but not in current → snapshot for exit. A key that
    // `mode="wait"` held back never rendered, so it has no exit to play.
    const rendered = new Set(orderRef.current)
    for (const oldEl of prev) {
      const key = oldEl.key as Key
      if (!incomingKeys.has(key) && !exiting.has(key) && rendered.has(key)) {
        ensureMutable().set(key, oldEl)
      }
    }
    // Returns: was exiting and reappears → drop the snapshot. The live
    // `incoming` entry takes over with the same key, so React reconciles
    // the underlying Motion instance and the in-flight exit animation
    // interrupts back toward `animate` values.
    for (const el of incoming) {
      const key = el.key as Key
      if (exiting.has(key)) {
        ensureMutable().delete(key)
      }
    }

    if (next) {
      pendingExiting = next
      setExiting(next)
      // A new exit starts: an earlier removal no longer ends the set.
      if ((next as Map<Key, ReactElement>).size > 0) {
        emptiedByRemovalRef.current = false
      }
    }
  }

  const activeExiting = pendingExiting ?? exiting

  const handleRemove = useCallback((key: Key) => {
    setExiting((prev) => {
      if (!prev.has(key)) return prev
      const next = new Map(prev)
      next.delete(key)
      if (next.size === 0) emptiedByRemovalRef.current = true
      return next
    })
  }, [])

  const onExitCompleteRef = useRef(onExitComplete)
  onExitCompleteRef.current = onExitComplete
  useEffect(() => {
    if (exiting.size > 0 || !emptiedByRemovalRef.current) return
    emptiedByRemovalRef.current = false
    onExitCompleteRef.current?.()
  }, [exiting])

  // `initial={false}` holds only for the children of the first render.
  const isFirstRenderRef = useRef(true)
  useEffect(() => {
    isFirstRenderRef.current = false
  }, [])
  const childInitial =
    initial === false && isFirstRenderRef.current ? false : undefined

  // Single combined render list. Putting `incoming` and `exiting` entries in
  // one array (rather than two `.map` calls inside a fragment) ensures React
  // reconciles by `key` across positions — when an entry moves from
  // present-list to exiting-list, the component instance persists.
  //
  // Exiting entries are spliced back in at the position they held, not
  // appended. React reconciles this array by key, so appending *moves* the
  // node: removing the middle of `a, b, c` rendered `a, c, b` and the
  // departing row visibly jumped to the end before it had finished animating
  // out. Absolutely-positioned overlays (popovers, sheets) never showed it;
  // any list or column did.
  const byKey = new Map<Key, ReactElement>()
  const presentKeys = new Set<Key>()
  const order: Key[] = []
  // `mode="wait"` holds back a key that wasn't rendered before while any
  // child exits. A key that comes back mid-exit was rendered, so it stays.
  const previouslyRendered = new Set(orderRef.current)
  const holdNewKeys = mode === 'wait' && activeExiting.size > 0
  for (const el of incoming) {
    const key = el.key as Key
    if (holdNewKeys && !previouslyRendered.has(key)) continue
    byKey.set(key, el)
    presentKeys.add(key)
    order.push(key)
  }

  // Walk the remembered order so that several adjacent departures keep their
  // relative order, and anchor each one immediately after the nearest
  // preceding sibling that is still rendered. No surviving predecessor means
  // it was at the front, so it goes back to the front.
  const prevOrder = orderRef.current
  for (let i = 0; i < prevOrder.length; i++) {
    const key = prevOrder[i]!
    const departing = activeExiting.get(key)
    if (!departing || byKey.has(key)) continue
    let insertAt = 0
    for (let j = i - 1; j >= 0; j--) {
      const anchor = order.indexOf(prevOrder[j]!)
      if (anchor !== -1) {
        insertAt = anchor + 1
        break
      }
    }
    byKey.set(key, departing)
    order.splice(insertAt, 0, key)
  }

  // Safety net: an exiting child the remembered order never saw still has to
  // render, or it would unmount with no exit animation at all. Appending is
  // the old (wrong-position) behaviour, which is strictly better than dropping
  // it — in practice `activeExiting` keeps this loop empty.
  for (const [key, el] of activeExiting) {
    if (byKey.has(key)) continue
    byKey.set(key, el)
    order.push(key)
  }

  orderRef.current = order

  // A live `incoming` entry always wins: a key that returns mid-exit is
  // present again, and the same instance interrupts back toward `animate`.
  const renderList: RenderEntry[] = order.map((key) => ({
    key,
    element: byKey.get(key)!,
    isPresent: presentKeys.has(key),
  }))

  return (
    <>
      {renderList.map(({ key, element, isPresent }) => (
        <PresenceItem
          key={key}
          itemKey={key}
          isPresent={isPresent}
          initial={childInitial}
          onRemove={handleRemove}
        >
          {element}
        </PresenceItem>
      ))}
    </>
  )
}
