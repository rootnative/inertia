import { useEffect, useMemo } from 'react'
import { Platform } from 'react-native'
import {
  ENTRANCE_DATA_SET_KEY,
  SVG_ENTRANCE_VALUE,
  markInertiaReady,
} from '@rootnative/inertia/static-export'

export type DataSet = Record<string, string | number | boolean>

/**
 * The static-export marker of an SVG component, merged into the consumer's
 * own `dataSet`.
 *
 * On web, a static export writes a component that has `initial` at its
 * pre-animation value, for example a path hidden by its `strokeDashoffset`.
 * `data-entrance="svg"` lets the guard of `@rootnative/inertia/static-export`
 * reveal it when the bundle doesn't run. The mount effect stands the guard
 * down: on a page with no `Motion.*`, nothing else does, and at the timeout
 * the guard's CSS would override the live values of the path.
 */
export function useEntranceMarker(
  initial: unknown,
  userDataSet: DataSet | undefined,
): DataSet | undefined {
  const marked =
    Platform.OS === 'web' && initial !== undefined && initial !== false
  const dataSet = useMemo(
    () =>
      marked
        ? { ...userDataSet, [ENTRANCE_DATA_SET_KEY]: SVG_ENTRANCE_VALUE }
        : userDataSet,
    [marked, userDataSet],
  )

  useEffect(() => {
    markInertiaReady()
  }, [])

  return dataSet
}
