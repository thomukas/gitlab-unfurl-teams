/**
 * LOCAL PREVIEW TOOL — never part of a deployment.
 *
 * Fetches a real GitLab entity with YOUR token, builds the real card, and
 * writes an HTML page that renders it with Microsoft's own Adaptive Cards
 * renderer. The final appearance depends on the Teams client.
 *
 *   GITLAB_ORIGIN=https://gitlab.com GITLAB_TOKEN=<read_api token> pnpm preview <gitlab-url>
 *
 * The token here is a developer convenience for local inspection. The
 * deployed application never uses one: it acts as the signed-in Teams user
 * via OAuth. See SECURITY-REVIEW.md.
 */
import { renameSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { loadCoreConfig, type Entity } from '../packages/core/src/index.js';
import { fetchPreview, renderPreview } from './preview-page.js';

const arg = process.argv[2];

/** Offline sample, so the card can be seen with no token and no network. */
const SAMPLE: Entity = {
  kind: 'merge_request',
  title: 'Add rate limiting to the public API',
  state: 'opened',
  namespacePath: 'platform/api',
  iid: 412,
  webUrl: 'https://gitlab.com/platform/api/-/merge_requests/412',
  author: { name: 'Ada Lovelace' },
  assignees: [{ name: 'Grace Hopper' }, { name: 'Katherine Johnson' }],
  labels: ['backend', 'security', 'needs-review'],
  pipeline: { status: 'success' },
  createdAt: '2026-08-01T10:00:00Z',
  updatedAt: '2026-08-02T10:00:00Z',
};

if (arg === undefined) {
  console.error('Usage:');
  console.error('  pnpm preview --sample                       offline, no token');
  console.error('  GITLAB_ORIGIN=https://gitlab.com GITLAB_TOKEN=<token> pnpm preview <url>');
  process.exit(1);
}

let entity: Entity;
let config;

if (arg === '--sample') {
  config = loadCoreConfig({ GITLAB_ORIGIN: 'https://gitlab.com' });
  entity = SAMPLE;
  console.log('Rendering the offline sample. No token used, no network call.');
} else {
  try {
    ({ config, entity } = await fetchPreview(arg, process.env));
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Preview failed');
    process.exit(1);
  }
}

const page = renderPreview(entity, config);
const out = fileURLToPath(new URL('../preview.html', import.meta.url));
// Replace any older, more permissive preview without following an existing link.
const temp = `${out}.${randomUUID()}.tmp`;
writeFileSync(temp, page, { mode: 0o600, flag: 'wx' });
renameSync(temp, out);
console.log(`\nWrote ${out}\nOpen it in a browser to see the rendered card.`);
