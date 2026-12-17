# Security policy

## Supported versions

The latest release gets security fixes. An older line that the Expo SDK table
of the README names, such as `0.1.x`, gets them too.

| Package                                                        | Supported |
| -------------------------------------------------------------- | --------- |
| `@rootnative/inertia` and the adapter packages, latest release | Yes       |
| The newest release of an older line in the Expo SDK table      | Yes       |
| Other older releases                                           | No        |

## Report a vulnerability

Don't open a public issue for a security problem.

1. Open the [Security tab](https://github.com/rootnative/inertia/security/advisories/new) of this repository.
2. Select **Report a vulnerability** and fill in the private form.
3. Give the affected package, the version, and the steps to reproduce.

We reply within 7 days. We publish a fix and an advisory after we confirm the report.

## Scope

Inertia runs inside your React Native app and has no network or server component. You can also report a problem in the docs site or the example app. We give those reports a lower priority than a defect in a published package.
