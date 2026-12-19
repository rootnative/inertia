/**
 * PostHog in cookieless mode: no cookies and no storage, so the site needs no
 * consent banner. The script runs only on the live host, so the dev server and
 * the browser checks send no events. It waits for `DOMContentLoaded`, so the
 * PostHog script downloads after the site bundles.
 */
const POSTHOG_TOKEN = 'phc_nmDfvnPMRjPYwmVrZqKcZqM37oo3jvCUzULx5SZS9EEw'

const POSTHOG_CONFIG = {
  api_host: 'https://eu.i.posthog.com',
  defaults: '2026-08-30',
  cookieless_mode: 'always',
}

/** The loader of https://posthog.com/docs/libraries/js, as PostHog gives it. */
const LOADER = `!function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],Object.defineProperty(u,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e}}),Object.defineProperty(u.people,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(){return u.toString(1)+".people (stub)"}}),o="init capture register register_once register_for_session unregister unregister_for_session getFeatureFlag getFeatureFlagResult isFeatureEnabled reloadFeatureFlags updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures on onFeatureFlags onSessionId getSurveys getActiveMatchingSurveys renderSurvey canRenderSurvey getNextSurveyStep identify setPersonProperties group resetGroups setPersonPropertiesForFlags resetPersonPropertiesForFlags setGroupPropertiesForFlags resetGroupPropertiesForFlags reset get_distinct_id getGroups get_session_id get_session_replay_url alias set_config startSessionRecording stopSessionRecording sessionRecordingStarted captureException loadToolbar get_property getSessionProperty createPersonProfile opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing clear_opt_in_out_capturing debug".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);`

export const analyticsScript = `if (window.location.hostname === 'rootnative.org') {
  document.addEventListener('DOMContentLoaded', function () {
    ${LOADER}
    posthog.init('${POSTHOG_TOKEN}', ${JSON.stringify(POSTHOG_CONFIG)})
  })
}
`
