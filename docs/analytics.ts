/**
 * PostHog keeps its ID in localStorage, with no cookie, so a visitor who comes
 * back on another day counts once. All the sites share the rootnative.org
 * origin, so they share the ID. Keep this mode on every site of the origin: a
 * cookieless `init` clears the stored ID. The script runs only on the live
 * host, so the dev server and the browser checks send no events.
 *
 * PostHog starts only at the first trusted pointer, key, touch or wheel event,
 * so a link scanner that only loads the page sends nothing. `scroll` doesn't
 * count: the browser scrolls by itself to the `#section` of a link. The SDK
 * downloads at `DOMContentLoaded`, after the site bundles, and the script
 * records the first pageview in the event handler. The SDK's own first
 * pageview runs on a timer, and Chrome holds timers while a finger is on the
 * screen: after a first tap on a link, it recorded the next page.
 */
const POSTHOG_TOKEN = 'phc_nmDfvnPMRjPYwmVrZqKcZqM37oo3jvCUzULx5SZS9EEw'

const POSTHOG_CONFIG = {
  api_host: 'https://eu.i.posthog.com',
  defaults: '2026-08-30',
  persistence: 'localStorage',
  capture_pageview: false,
}

const SDK_URL = 'https://eu-assets.i.posthog.com/static/array.js'

const HUMAN_SIGNALS = [
  'pointerdown',
  'pointermove',
  'keydown',
  'touchstart',
  'wheel',
]

export const analyticsScript = `if (window.location.hostname === 'rootnative.org') {
  (function () {
    var signals = ${JSON.stringify(HUMAN_SIGNALS)}
    var human = false
    var loaded = false
    function start() {
      if (!human || !loaded) return
      window.posthog.init('${POSTHOG_TOKEN}', ${JSON.stringify(POSTHOG_CONFIG)})
      window.posthog.capture('$pageview')
      window.posthog.set_config({ capture_pageview: 'history_change' })
    }
    function onSignal(event) {
      if (!event.isTrusted) return
      signals.forEach(function (name) {
        window.removeEventListener(name, onSignal, true)
      })
      human = true
      start()
    }
    signals.forEach(function (name) {
      window.addEventListener(name, onSignal, { capture: true, passive: true })
    })
    document.addEventListener('DOMContentLoaded', function () {
      var sdk = document.createElement('script')
      sdk.src = '${SDK_URL}'
      sdk.crossOrigin = 'anonymous'
      sdk.async = true
      sdk.onload = function () {
        loaded = true
        start()
      }
      document.head.appendChild(sdk)
    })
  })()
}
`
