// The packageManager pin is not a package in pnpm-lock.yaml.
import { readFileSync } from 'node:fs';

const { packageManager } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const version = /^pnpm@(\d+\.\d+\.\d+)(?:\+sha\d+\.[a-f0-9]+)?$/.exec(packageManager)?.[1];
if (!version) throw new Error('Expected an exact pnpm version in package.json');

const response = await fetch('https://registry.npmjs.org/-/npm/v1/security/advisories/bulk', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ pnpm: [version] }),
  redirect: 'error',
  signal: AbortSignal.timeout(15_000),
});
if (!response.ok) throw new Error(`npm advisory lookup failed with HTTP ${response.status}`);
const report = await response.json();
if (!report || typeof report !== 'object' || Array.isArray(report)
  || Object.keys(report).some((name) => name !== 'pnpm')
  || ('pnpm' in report && !Array.isArray(report.pnpm))) {
  throw new Error('Invalid npm advisory response');
}
const advisories = report.pnpm ?? [];
console.log(`pnpm ${version} has ${advisories.length} known advisories`);
for (const advisory of advisories) console.log(advisory.severity, advisory.url);
if (advisories.length) process.exitCode = 1;
