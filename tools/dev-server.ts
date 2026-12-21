/**
 * LOCAL DEV SERVER — never part of a deployment.
 *
 * Runs the real Hono server with the two credential seams stubbed, for
 * local use only:
 *
 *   verifyJwt   -> accepts everything (production validates Bot Framework JWTs)
 *   lookupToken -> returns GITLAB_TOKEN (production uses the signed-in
 *                  Teams user's own OAuth token)
 *
 * Everything else is the real path: activity validation, URL validation,
 * the GitLab client, the card builder.
 *
 *   pnpm dev
 */
import { serve } from '@hono/node-server';
import { loadCoreConfig } from '../packages/core/src/index.js';
import { createServer } from '../packages/app/src/index.js';

const config = loadCoreConfig(process.env);
const token = config.previewMode === 'metadata' ? process.env.GITLAB_TOKEN : undefined;
if (config.previewMode === 'metadata' && (!token || !process.env.GITLAB_ORIGIN)) {
  console.error('Set GITLAB_ORIGIN and GITLAB_TOKEN for local metadata testing.');
  process.exit(1);
}

const server = createServer({
  config,
  lookupToken: async () => token ?? null,
  getSignInUrl: async () => { throw new Error('Not available in local dev'); },
  signOut: async () => {},
  ready: async () => {},
  verifyJwt: async () => () => true, // LOCAL ONLY
  log: (fields) => {
    console.log(JSON.stringify(fields));
  },
});

const port = Number(process.env.PORT ?? 3978);
const allowedHosts = new Set([`localhost:${port}`, `127.0.0.1:${port}`]);
serve({
  port, hostname: '127.0.0.1',
  fetch(request) {
    // This tool accepts CLI requests only. The local token is shared by all requests.
    if (!allowedHosts.has(request.headers.get('host') ?? '') || request.headers.has('origin')
      || request.headers.has('sec-fetch-site')) return new Response(null, { status: 403 });
    return server.fetch(request);
  },
});

console.log(`Local dev server on http://localhost:${port}`);
console.log('WARNING: JWT validation is disabled. Local use only.\n');
console.log(`curl -s localhost:${port}/api/messages -H 'content-type: application/json' -d '{"type":"invoke","name":"composeExtension/queryLink","channelId":"msteams","from":{"id":"29:local"},"value":{"url":"https://gitlab.com/gitlab-org/gitlab/-/issues/1"}}' | jq .`);
