import { execSync } from 'node:child_process'
import {
  cpSync,
  existsSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { analyticsScript } from '../analytics.ts'

const here = dirname(fileURLToPath(import.meta.url))
const docsDir = resolve(here, '..')
const exampleDir = resolve(docsDir, '..', 'example')
const distDir = resolve(exampleDir, 'dist')
const outDir = resolve(docsDir, 'static', 'example')

const force = process.argv.includes('--force')

if (!force && existsSync(outDir)) {
  console.log(
    '[prepare-demo] static/example exists — skipping export (use --force to rebuild).',
  )
  process.exit(0)
}

console.log('[prepare-demo] exporting example app for web…')
execSync('npx expo export --platform web', {
  cwd: exampleDir,
  stdio: 'inherit',
})

if (!existsSync(distDir)) {
  console.error('[prepare-demo] expected example/dist after export, not found.')
  process.exit(1)
}

console.log('[prepare-demo] copying example/dist → docs/static/example…')
rmSync(outDir, { recursive: true, force: true })
cpSync(distDir, outDir, { recursive: true })

// The docs embed this app in iframes, and the sitemap leaves it out. The tag
// keeps the bare app out of search, and lets Google read it inside a docs page.
// The analytics run only in the top window, so a visit to a docs page doesn't
// count as a demo visit too.
const headTags = [
  '<meta name="robots" content="noindex, indexifembedded" />',
  `<script>if (window.self === window.top) {\n${analyticsScript}}</script>`,
].join('')
const indexHtml = resolve(outDir, 'index.html')
const html = readFileSync(indexHtml, 'utf8')
if (!html.includes('</head>')) {
  console.error(
    '[prepare-demo] example index.html has no </head> for the head tags.',
  )
  process.exit(1)
}
writeFileSync(
  indexHtml,
  // A function, because `$` has a special meaning in a replacement string.
  html.replace('</head>', () => `${headTags}</head>`),
)
console.log('[prepare-demo] done.')
