#!/usr/bin/env node
/**
 * Release guard: does the branch suit the version and the dist-tag?
 *
 * `main` releases the newest line to `latest`. After `main` releases a
 * breaking version, the old line lives on a branch named
 * `release/<major>.<minor>.x`, cut from its last release. A release from that
 * branch is a backport: it goes to a dist-tag of its own, so it never moves
 * `latest` back. npm rejects a dist-tag that reads as a semver range, so the
 * tag starts with a word: `release-0.1.x`.
 *
 * Both release workflows run this script after the version bump.
 *
 * Usage:
 *   node scripts/check-release-branch.mjs --version 0.1.3 --dist-tag latest \
 *     --branch main
 *   node scripts/check-release-branch.mjs --version 0.1.4 \
 *     --dist-tag release-0.1.x --branch release/0.1.x
 */

import { execFileSync } from 'node:child_process'

const PACKAGE = '@rootnative/inertia'

/** Read `--name value` out of argv. */
function arg(name) {
  const at = process.argv.indexOf(`--${name}`)
  return at === -1 ? undefined : process.argv[at + 1]
}

const version = arg('version')
const distTag = arg('dist-tag')
const branch = arg('branch')

if (!version || !distTag || !branch) {
  console.error(
    'usage: check-release-branch.mjs --version <x.y.z> --dist-tag <tag> --branch <branch>',
  )
  process.exit(2)
}

/** Compare two dotted versions numerically. Negative when `a` is older. */
function compareVersions(a, b) {
  const parse = (v) => v.split('-')[0].split('.').map(Number)
  const left = parse(a)
  const right = parse(b)
  for (let i = 0; i < 3; i++) {
    const diff = (left[i] ?? 0) - (right[i] ?? 0)
    if (diff !== 0) return diff
  }
  return 0
}

/**
 * What `latest` points at on the registry. `null` when the package has no
 * `latest`, and `undefined` when the registry gave no answer.
 */
function latestOnRegistry() {
  try {
    const out = execFileSync('npm', ['view', PACKAGE, 'dist-tags.latest'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim()
    return out === '' ? null : out
  } catch (error) {
    const text = `${error.stderr ?? ''}${error.message ?? ''}`
    if (/E404|404 Not Found/.test(text)) return null
    return undefined
  }
}

const problems = []
const fail = (message) => problems.push(message)
const isPrerelease = version.includes('-')
const releaseBranch = /^release\/(\d+)\.(\d+)\.x$/.exec(branch)
const current = latestOnRegistry()

if (current === undefined) {
  fail(`npm gave no answer for the \`latest\` of ${PACKAGE}. Run again.`)
}

if (releaseBranch) {
  const line = `${releaseBranch[1]}.${releaseBranch[2]}`
  const lineTag = `release-${line}.x`
  if (!version.startsWith(`${line}.`)) {
    fail(`${branch} releases the ${line}.x line, and ${version} isn't in it.`)
  }
  if (isPrerelease) {
    fail(`${branch} holds a released line. Don't release a prerelease from it.`)
  }
  if (distTag !== lineTag) {
    fail(
      `A release from ${branch} goes to the \`${lineTag}\` dist-tag, not to ` +
        `\`${distTag}\`. The \`latest\` dist-tag stays on the newest line.`,
    )
  }
  if (current && current.startsWith(`${line}.`)) {
    fail(
      `\`latest\` on npm is ${current}, in the ${line}.x line. That line ` +
        `still releases from main. Use ${branch} only after main released ` +
        `the next breaking version.`,
    )
  }
} else if (branch === 'main') {
  if (distTag.startsWith('release-')) {
    fail(
      `The \`${distTag}\` dist-tag is for a release branch. A release from ` +
        `main goes to \`latest\`, or to alpha, beta or rc.`,
    )
  }
  if (
    !isPrerelease &&
    current &&
    !current.includes('-') &&
    compareVersions(version, current) < 0
  ) {
    fail(
      `${version} is older than ${current}, the \`latest\` on npm. Release ` +
        `a backport from its release branch, not from main.`,
    )
  }
} else {
  fail(
    `Release from main, or from a release branch named ` +
      `release/<major>.<minor>.x. This run is on ${branch}.`,
  )
}

const inActions = process.env.GITHUB_ACTIONS === 'true'
for (const message of problems) {
  console.error(`${inActions ? '::error::' : 'ERROR  '}${message}`)
}
if (problems.length > 0) {
  console.error(`\n[check-release-branch] ${problems.length} problem(s).`)
  process.exit(1)
}
console.log(
  `[check-release-branch] ok — ${version} on dist-tag ${distTag}, from ${branch}.`,
)
