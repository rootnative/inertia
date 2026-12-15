#!/usr/bin/env node
// Prints the GitHub Release notes of one version: the section of each
// released package's CHANGELOG.md, core first, each with a link to its file.
//
//   node scripts/release-notes.mjs 0.1.0 [core svg gestures gradients] > notes.md
//
// With no package names, it takes every public package. It exits with code 1
// when no CHANGELOG has a section for the version, as for a prerelease. The
// release workflows then let GitHub write the notes.
//
// The CHANGELOGs keep each paragraph on one line, but a section can still
// wrap. A GitHub Release shows each line break as a break, so the script
// joins the lines of each paragraph and list item. A relative link becomes a
// link to the file on GitHub, because a release page has no folder to
// resolve it from.

import { existsSync, readFileSync } from 'node:fs'

const REPO = 'https://github.com/rootnative/inertia/blob/main/'
const ORDER = ['core', 'svg', 'gestures', 'gradients']

const [version, ...wanted] = process.argv.slice(2)
if (!version) {
  console.error('Usage: node scripts/release-notes.mjs <version> [package ...]')
  process.exit(2)
}
const packages = ORDER.filter(
  (dir) => wanted.length === 0 || wanted.includes(dir),
)

/** A line that starts a new block, so it never joins the line above. */
const startsBlock = (line) =>
  /^\s*([-*+] |\d+\. |#|>|\||```|\[[^\]]+\]: )/.test(line)

function sectionOf(dir) {
  const file = new URL(`../packages/${dir}/CHANGELOG.md`, import.meta.url)
  if (!existsSync(file)) return undefined
  const lines = readFileSync(file, 'utf8').replace(/\r\n/g, '\n').split('\n')
  const escaped = version.replace(/[.+]/g, '\\$&')
  const heading = new RegExp(`^## \\[?${escaped}\\]?(\\s|$)`)
  const start = lines.findIndex((line) => heading.test(line))
  if (start === -1) return undefined
  const end = lines.findIndex(
    (line, index) => index > start && /^## /.test(line),
  )
  const section = lines
    .slice(start + 1, end === -1 ? undefined : end)
    // The link definitions at the end of the file aren't part of the section.
    .filter((line) => !/^\[[^\]]+\]: /.test(line))

  const out = []
  let inCode = false
  for (const line of section) {
    if (/^\s*```/.test(line)) inCode = !inCode
    const previous = out.at(-1)
    const joins =
      !inCode &&
      line.trim() !== '' &&
      !startsBlock(line) &&
      previous !== undefined &&
      previous.trim() !== '' &&
      !/^\s*(#|```|\|)/.test(previous)
    if (joins) out[out.length - 1] = `${previous} ${line.trim()}`
    else out.push(line)
  }
  const base = `${REPO}packages/${dir}/`
  return (
    out
      .join('\n')
      .trim()
      // A section heading becomes one level lower, under the package heading.
      .replace(/^### /gm, '#### ')
      .replace(
        /\]\((?!https?:|#|mailto:)([^)\s]+)\)/g,
        (_, target) => `](${base}${target})`,
      )
  )
}

const parts = []
for (const dir of packages) {
  const body = sectionOf(dir)
  if (body === undefined) continue
  const name = JSON.parse(
    readFileSync(
      new URL(`../packages/${dir}/package.json`, import.meta.url),
      'utf8',
    ),
  ).name
  parts.push(
    `### \`${name}\`\n\n${body}\n\nThe full history is in [CHANGELOG.md](${REPO}packages/${dir}/CHANGELOG.md).`,
  )
}
if (parts.length === 0) {
  console.error(`No CHANGELOG has a section for ${version}.`)
  process.exit(1)
}
console.log(parts.join('\n\n'))
