#!/usr/bin/env node
/**
 * Build the llms.txt documentation files.
 *
 * Two outputs from one source of truth:
 *
 * - `docs/static/llms.txt`             — hand-curated, concise. Source of truth.
 * - `packages/core/llms.txt`           — copy of the above, ships with npm so
 *                                         downstream tooling reading from
 *                                         `node_modules` picks up the same
 *                                         overview.
 * - `packages/<sibling>/llms.txt`      — per-package slice for each optional
 *                                         adapter (gestures, gradients, svg).
 *                                         Auto-generated from the matching
 *                                         doc page so the npm tarball ships a
 *                                         self-contained reference.
 * - `docs/static/llms-full.txt`        — auto-generated from the
 *                                         docs/docs/*.{md,mdx} page set, in
 *                                         sidebar order. Mirrors the rendered
 *                                         docs site so both surfaces stay in
 *                                         sync.
 *
 * Run via `pnpm build:llms`. Re-run after editing any markdown page in
 * `docs/docs/` or after the public API changes.
 */

import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const repoRoot = resolve(here, '..')
const docsDir = join(repoRoot, 'docs')
const docsContentDir = join(docsDir, 'docs')
const staticDir = join(docsDir, 'static')
const corePkgDir = join(repoRoot, 'packages', 'core')

// Sibling adapter packages — each gets its own llms.txt sourced from one doc
// page. Listed in the order they appear in the sidebar.
const SIBLING_PACKAGES = [
  {
    pkg: 'gestures',
    docId: 'gestures-adapter',
    name: '@rootnative/inertia-gestures',
    platforms:
      'iOS, Android, and web. Web uses the web support of react-native-gesture-handler. macOS, Windows, and Electron are not tested.',
  },
  {
    pkg: 'gradients',
    docId: 'gradients',
    name: '@rootnative/inertia-gradients',
    platforms:
      'iOS, Android, and web. Web uses the web component of expo-linear-gradient; Reanimated can log a console error on each frame there, and the gradient still animates. macOS, Windows, and Electron are not tested.',
  },
  {
    pkg: 'svg',
    docId: 'svg',
    name: '@rootnative/inertia-svg',
    platforms:
      'iOS, Android, and web. Web uses the web support of react-native-svg. macOS, Windows, and Electron are not tested.',
  },
]

// Doc page order — derived from docs/sidebars.ts so the two lists cannot
// drift. We read the TypeScript sidebar as text, not as an import. Every
// quoted string that is not a `type`, `label`, or import specifier is a doc
// ID.
const sidebarsPath = join(docsDir, 'sidebars.ts')

function readSidebarDocIds(source) {
  const body = source
    .split('\n')
    .filter((line) => !line.trimStart().startsWith('import '))
    .join('\n')
    .replace(/\b(type|label)\s*:\s*(['"])(?:(?!\2).)*\2/g, '')
  const ids = []
  for (const match of body.matchAll(/(['"])((?:(?!\1).)+)\1/g)) {
    ids.push(match[2])
  }
  if (ids.length === 0) {
    throw new Error(`[build-llms] no doc IDs found in ${sidebarsPath}`)
  }
  return ids
}

const PAGES = readSidebarDocIds(readFileSync(sidebarsPath, 'utf8'))

// Strip the leading YAML frontmatter block (--- … ---) from a markdown page.
function stripFrontmatter(md) {
  if (!md.startsWith('---')) return md
  const end = md.indexOf('\n---', 3)
  if (end === -1) return md
  // Skip past the closing fence and the newline that follows it.
  const after = md.indexOf('\n', end + 4)
  return after === -1 ? '' : md.slice(after + 1)
}

// The docs pages link to each other by file (`./installation.mdx#platforms`).
// Out of the site that path points nowhere, so the llms files name the page
// address, with the final slash of `trailingSlash` in docusaurus.config.ts.
const SITE = 'https://rootnative.org/inertia/'

function pageUrl(file) {
  const raw = readFileSync(file, 'utf8')
  const front = raw.startsWith('---')
    ? raw.slice(3, raw.indexOf('\n---', 3))
    : ''
  const slug = /^slug:\s*['"]?([^'"\s]+)/m.exec(front)?.[1]
  const page = relative(docsContentDir, file)
    .split(sep)
    .join('/')
    .replace(/\.mdx?$/, '')
  let path = page.replace(/(^|\/)index$/, '')
  if (slug?.startsWith('/')) path = slug.slice(1)
  else if (slug) path = join(dirname(page), slug).split(sep).join('/')
  return path ? `${SITE}${path.replace(/\/?$/, '/')}` : SITE
}

function absoluteDocLinks(md, file) {
  return md.replace(
    /\]\((\.{1,2}\/[^)#\s]+\.mdx?)(#[^)\s]*)?\)/g,
    (_, target, anchor = '') => {
      const targetFile = resolve(dirname(file), target)
      if (!existsSync(targetFile)) {
        throw new Error(
          `[build-llms] ${file} links to ${target}, which is not there.`,
        )
      }
      return `](${pageUrl(targetFile)}${anchor})`
    },
  )
}

function resolveDocPath(id) {
  const mdx = join(docsContentDir, `${id}.mdx`)
  if (existsSync(mdx)) return mdx
  const md = join(docsContentDir, `${id}.md`)
  if (existsSync(md)) return md
  throw new Error(
    `[build-llms] doc page not found for id "${id}" — looked for ${id}.mdx and ${id}.md in ${docsContentDir}`,
  )
}

// MDX pages can include `import` statements at the top — strip them so the
// llms output stays plain prose.
function stripMdxImports(md) {
  const lines = md.split('\n')
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    if (line.startsWith('import ') || line.trim() === '') {
      i++
      continue
    }
    break
  }
  return lines.slice(i).join('\n')
}

// Replace the JSX components used by the docs with plain-text equivalents so
// the llms output is readable by tools that don't render React.
function expandJsxComponents(md) {
  // <PackageManagerTabs packages="..." /> → ```bash\nyarn add ...\n```
  md = md.replace(
    /<PackageManagerTabs\s+packages=["']([^"']+)["']\s*\/>/g,
    (_, pkgs) => '```bash\nyarn add ' + pkgs + '\n```',
  )
  // <RunnableExample ... /> → drop. The live demo isn't useful in a text dump.
  md = md.replace(/<RunnableExample\b[^/]*\/>/g, '')
  return dropEmptyHeadings(md)
}

// Remove a heading whose section holds only blank lines. This happens when a
// section held one JSX component that `expandJsxComponents` dropped, for
// example the `## Try it` section of the gestures adapter page. A heading
// that is followed by a deeper heading is a parent, not empty, and stays.
function dropEmptyHeadings(md) {
  const lines = md.split('\n')
  const out = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    const heading = /^(#{1,6})\s/.exec(line)
    if (heading) {
      let j = i + 1
      while (j < lines.length && lines[j].trim() === '') j++
      const next = lines[j]
      const nextHeading = next === undefined ? null : /^(#{1,6})\s/.exec(next)
      const nextIsSameOrShallower =
        nextHeading !== null && nextHeading[1].length <= heading[1].length
      if (next === undefined || nextIsSameOrShallower) {
        // Skip the heading and its blank lines. Keep one blank separator.
        if (out.length > 0 && out[out.length - 1] !== '') out.push('')
        i = j
        continue
      }
    }
    out.push(line)
    i++
  }
  return out.join('\n')
}

function buildLlmsFull() {
  const sections = PAGES.map((id) => {
    const path = resolveDocPath(id)
    const raw = readFileSync(path, 'utf8')
    return absoluteDocLinks(
      expandJsxComponents(stripMdxImports(stripFrontmatter(raw))),
      path,
    ).trimEnd()
  })

  const header = [
    '# Inertia — full API reference',
    '',
    "> This file holds every documentation page, in source order. scripts/build-llms.mjs builds it from docs/docs/*.md. Don't edit it by hand.",
    '',
    `> Source: https://github.com/rootnative/inertia`,
    `> Site:   https://rootnative.org/inertia/`,
    '',
    '---',
    '',
  ].join('\n')

  const body = sections.join('\n\n---\n\n')
  return header + body + '\n'
}

function buildSiblingLlms({ docId, name, platforms }) {
  const path = resolveDocPath(docId)
  const raw = readFileSync(path, 'utf8')
  const body = absoluteDocLinks(
    expandJsxComponents(stripMdxImports(stripFrontmatter(raw))),
    path,
  ).trimEnd()

  const header = [
    `> ${name} — adapter package for @rootnative/inertia.`,
    "> scripts/build-llms.mjs builds this file from the matching docs page. Don't edit it by hand.",
    '',
    `> Platforms: ${platforms}`,
    '',
    '> Full docs:    https://rootnative.org/inertia/',
    '> Core overview: see @rootnative/inertia/llms.txt (or docs/static/llms.txt in the repo)',
    '> Source:        https://github.com/rootnative/inertia',
    '',
    '---',
    '',
  ].join('\n')

  return header + body + '\n'
}

const llmsTxtPath = join(staticDir, 'llms.txt')
const llmsFullPath = join(staticDir, 'llms-full.txt')
const corePackageLlmsPath = join(corePkgDir, 'llms.txt')

console.log('[build-llms] writing docs/static/llms-full.txt …')
writeFileSync(llmsFullPath, buildLlmsFull())

console.log(
  '[build-llms] copying docs/static/llms.txt → packages/core/llms.txt …',
)
copyFileSync(llmsTxtPath, corePackageLlmsPath)

for (const sibling of SIBLING_PACKAGES) {
  const outPath = join(repoRoot, 'packages', sibling.pkg, 'llms.txt')
  console.log(`[build-llms] writing packages/${sibling.pkg}/llms.txt …`)
  writeFileSync(outPath, buildSiblingLlms(sibling))
}

console.log('[build-llms] done.')
