# Dependency and workflow review

The baseline is commit `1fb8261`. Its six workspace projects resolve 111 external
package versions, including optional platform binaries. The review compared
each lockfile integrity value with npm metadata, checked install hooks and
deprecation flags, and audited the full graph and the production subset.
Matching hashes establish consistency with the registry. They do not prove
the safety of package contents.

## What ships

The Azure ZIP's CycloneDX inventory contains three external libraries.
The core has no runtime dependencies. The Node hosts use Hono's Node adapter
and the Lambda entry point uses Hono's AWS adapter. The manifest ZIP contains
two icons and a JSON manifest.

| Library | Baseline | Updated | Assessment |
|---|---|---|---|
| hono | 4.13.8 | 4.13.27 | Six advisories. The message handler verifies JWTs inside the route. It does not delegate that check to wildcard middleware. |
| @hono/node-server | 2.1.1 | 2.1.13 | Three advisories. The Node hosts do not enable static file serving or WebSockets. |
| jose | 6.2.12 | 6.3.1 | No npm advisory at review time. Test real signatures, audience, issuer, tenant and channel binding after updates. |

The production audit reported eight moderate and one low advisory. These are
package findings. Review the features used by the app before assigning incident
severity. Relevant upstream notices include [Hono routing](https://github.com/advisories/GHSA-h7mg-cq63-vhpq)
and [Node adapter path handling](https://github.com/advisories/GHSA-jpvv-r467-5p4w).

## Build and test exposure

The remaining 14 baseline advisories affect Vite (7), the Vitest mocker (2),
fast-uri (4) and source-map-js (1). The [critical Vite issue](https://github.com/advisories/GHSA-p4f5-76q4-ffq7)
requires an exposed Vite development server. This project runs Vitest locally
and in CI. Its development listener uses Hono on loopback.

| Tool | Decision |
|---|---|
| pnpm | Move from 10.33.0 to 10.34.10. A separate [npm bulk advisory query](https://docs.npmjs.com/cli/v11/commands/npm-audit/) found 18 advisories affecting the old manager, including [workspace configuration risks](https://github.com/advisories/GHSA-vx52-2968-3vc6). The manager is outside the lockfile. |
| Vitest and Vite | Update Vitest to 4.1.12 and pin Vite 8.4.4. Check Rolldown 1.5.1 and source-map-js 1.3.0 in the resolved graph. |
| AJV, ajv-draft-04, ajv-formats | Retain 8.20.0, 1.0.0 and 3.0.1. Refresh fast-uri to 3.1.9. Validate the vendored Teams schema offline. |
| esbuild and tsx | Retain esbuild 0.28.2 and update tsx to 4.23.16. CI disables installation scripts, including hooks in esbuild and optional fsevents. Verify the native bundle and ZIP on Linux. |
| TypeScript and Node declarations | Retain TypeScript 5.9.3 and update the declarations to 24.19.5. Test Node 22 and 24. Assess major compiler and runtime upgrades separately. |
| Local card preview | The baseline page loads Adaptive Cards 3.0.4 from a CDN outside the lockfile. Use a locked renderer and protect live developer tokens independently of production OAuth. See #41. |
| CI and infrastructure | Pin actions by full commit, update both halves of [CodeQL to 4.39.7](https://github.com/github/codeql-action/security/advisories/GHSA-r4rr-x8p7-qv2x) and verify the Linux Bicep binary against its release SHA-256 before execution. Update that digest with the compiler version. |

The updated lockfile and package manager returned zero known advisories when
checked. Repeat these checks from a fresh checkout before a release.

```sh
pnpm install --frozen-lockfile --ignore-scripts
node tools/audit-pnpm.mjs
pnpm audit --prod --audit-level low
pnpm audit --audit-level low
pnpm typecheck
pnpm test
pnpm package:backend
pnpm package:verify
```

Compare `artifacts/backend.cdx.json` with the approved runtime list above. Review
each added component and any new lifecycle script, native binary or external URL.
Retain the ZIP, checksums and inventory for the same source revision.

## Repository controls

CI checks the workspace graph and pnpm daily and on changes. Weekly Dependabot
version PRs group compatible releases. CodeQL runs weekly and on changes.
Checkout leaves no persistent Git credentials for build scripts.

Repository owners should enable [Dependabot alerts and security updates](https://docs.github.com/en/code-security/concepts/supply-chain-security/dependabot-alerts),
keep secret scanning and push protection enabled, and require passing CI,
CodeQL and review on the default branch. These controls are configured on
GitHub independently of the workflow files. Review any change to the package
manager, workflows or lockfile before running it with trusted credentials.
