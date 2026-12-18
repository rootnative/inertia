#!/usr/bin/env node
/**
 * Move the dev pins of the workspace to the runtime of one Expo SDK.
 *
 * The peer ranges accept more than one SDK, but one install holds one
 * runtime. The lockfile holds the runtime that the packages develop against.
 * CI runs this script to check the other one: it rewrites the pins, installs
 * with no frozen lockfile, and runs the type check and the tests.
 *
 * It changes `dependencies` and `devDependencies` only. A peer range and a
 * `workspace:` version stay as they are. Don't commit its result, except to
 * move the development runtime on purpose.
 *
 * Usage: node scripts/use-sdk.mjs <sdk>
 */

import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

// The versions that each Expo SDK bundles, for the packages that this
// workspace pins. Add a column for a new SDK from the
// `bundledNativeModules.json` file of its `expo` package.
const PINS = {
  57: {
    '@react-native/babel-preset': '^0.86.3',
    '@react-native/jest-preset': '^0.86.3',
    '@types/react': '~19.2.2',
    expo: '~57.0.34',
    'expo-linear-gradient': '~57.0.2',
    'expo-status-bar': '~57.0.1',
    react: '19.2.3',
    'react-dom': '19.2.3',
    'react-native': '0.86.3',
    'react-native-gesture-handler': '~2.32.0',
    'react-native-reanimated': '4.5.1',
    'react-native-svg': '15.15.4',
    'react-native-web': '~0.21.0',
    'react-native-worklets': '0.10.1',
    // Not from Expo: the test renderer must match `react` exactly.
    'react-test-renderer': '19.2.3',
  },
  58: {
    '@react-native/babel-preset': '^0.88.2',
    '@react-native/jest-preset': '^0.88.2',
    expo: '~58.1.2',
    'expo-linear-gradient': '~58.0.4',
    'expo-status-bar': '~58.0.6',
    'react-native': '0.88.2',
    'react-native-gesture-handler': '~3.3.0',
    'react-native-reanimated': '4.7.1',
    'react-native-svg': '15.16.0',
    'react-native-web': '~0.21.4',
    'react-native-worklets': '0.13.0',
  },
  59: {
    '@react-native/babel-preset': '^0.89.1',
    '@react-native/jest-preset': '^0.89.1',
    expo: '~59.0.3',
    'expo-linear-gradient': '~59.0.0',
    'expo-status-bar': '~59.0.0',
    'react-native': '0.89.1',
    'react-native-gesture-handler': '~3.5.1',
    'react-native-reanimated': '4.8.1',
    'react-native-svg': '15.16.2',
    'react-native-web': '0.22.0',
    'react-native-worklets': '0.14.1',
  },
}

const sdk = process.argv[2]
const pins = PINS[sdk]
if (!pins) {
  console.error(`usage: use-sdk.mjs <${Object.keys(PINS).join('|')}>`)
  process.exit(1)
}

const root = join(import.meta.dirname, '..')
const manifests = [
  'example/package.json',
  ...readdirSync(join(root, 'packages'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => `packages/${entry.name}/package.json`),
]

let changed = 0
for (const file of manifests) {
  const path = join(root, file)
  const manifest = JSON.parse(readFileSync(path, 'utf8'))
  for (const section of ['dependencies', 'devDependencies']) {
    for (const [name, current] of Object.entries(manifest[section] ?? {})) {
      const next = pins[name]
      if (!next || current === next || current.startsWith('workspace:')) {
        continue
      }
      manifest[section][name] = next
      changed += 1
      console.log(`${file}: ${name} ${current} -> ${next}`)
    }
  }
  writeFileSync(path, `${JSON.stringify(manifest, null, 2)}\n`)
}
console.log(`SDK ${sdk}: ${changed} pin(s) changed.`)
