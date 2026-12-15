/**
 * `@rootnative/inertia/static-export` — the web static-export / SSR guard.
 *
 * A separate subpath on purpose. Everything here is web-only. An HTML shell
 * reads the CSS once, so none of it belongs in the bundle of an app that never
 * pre-renders. The root entry does not re-export it.
 *
 * A custom animated component joins the guard with three exports: on web, it
 * puts `{ [ENTRANCE_DATA_SET_KEY]: 'true' }` in its `dataSet` when it has an
 * `initial` (`SVG_ENTRANCE_VALUE` for an SVG element), and it calls
 * `markInertiaReady()` in a mount effect.
 */
export { entranceGuardCss, entranceGuardNoscriptCss } from './guardCss'
export {
  ENTRANCE_ATTRIBUTE,
  ENTRANCE_DATA_SET_KEY,
  READY_ATTRIBUTE,
  SVG_ENTRANCE_VALUE,
} from './attributes'
export { markInertiaReady } from './ready'
export type { EntranceGuardOptions } from './types'
