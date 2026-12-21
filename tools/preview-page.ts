import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import {
  buildCard, buildUnfurlResponse, fetchEntity, loadCoreConfig, validateUrl, type CoreConfig, type Entity,
} from '../packages/core/src/index.js';

export async function fetchPreview(
  url: string, env: NodeJS.ProcessEnv, fetchImpl: typeof fetch = fetch,
) {
  // A pasted link must never choose the destination of a developer's personal token.
  if (!env.GITLAB_ORIGIN) throw new Error('Set GITLAB_ORIGIN to your trusted GitLab instance first.');
  const config = loadCoreConfig(env);
  const validated = validateUrl(url, config);
  if (!validated.ok) throw new Error(`Rejected GitLab link: ${validated.reason}`);
  if (!env.GITLAB_TOKEN) throw new Error('Set GITLAB_TOKEN for live data, or use --sample.');
  const result = await fetchEntity(validated.ref, env.GITLAB_TOKEN, config, fetchImpl);
  if (!result.ok) throw new Error(`GitLab fetch failed: ${result.reason}`);
  return { config, entity: result.entity };
}

export function renderPreview(entity: Entity, config: CoreConfig): string {
  const renderer = readFileSync(createRequire(import.meta.url).resolve('adaptivecards/dist/adaptivecards.min.js'), 'base64');
  const nonce = randomBytes(18).toString('base64');
  const card = buildCard(entity, config);
  const response = buildUnfurlResponse(entity, config) as {
    composeExtension: { attachments: { preview: { content: { title: string; text: string } } }[] };
  };
  const preview = response.composeExtension.attachments[0]!.preview.content;

  const escape = (value: string) =>
    value.replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[c] ?? c);

  return `<!doctype html>
<html><head><meta charset="utf-8"><title>Card preview</title>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<script nonce="${nonce}" src="data:text/javascript;base64,${renderer}"></script>
<style>
  body { font-family: -apple-system, "Segoe UI", sans-serif; background:#f5f5f5; margin:0; padding:2rem; }
  h2 { font-size:.8rem; text-transform:uppercase; letter-spacing:.06em; color:#555; }
  .frame { background:#fff; border:1px solid #e1e1e1; border-radius:6px; padding:1rem; max-width:480px; margin-bottom:2rem; }
  .thumb { background:#fff; border:1px solid #e1e1e1; border-radius:6px; padding:.75rem 1rem; max-width:480px; margin-bottom:2rem; }
  .thumb .t { font-weight:600; } .thumb .s { color:#666; font-size:.85rem; }
  pre { background:#1e1e1e; color:#d4d4d4; padding:1rem; border-radius:6px; overflow:auto; max-width:900px; font-size:.72rem; }
</style></head><body>
<h2>Compose box preview — before you send</h2>
<div class="thumb"><div class="t">${escape(preview.title)}</div><div class="s">${escape(preview.text)}</div></div>
<h2>Full card — after you send</h2>
<div class="frame" id="card"></div>
<h2>Card JSON</h2>
<pre id="payload">${escape(JSON.stringify(card, null, 2))}</pre>
<script nonce="${nonce}">
  const ac = new AdaptiveCards.AdaptiveCard();
  ac.hostConfig = new AdaptiveCards.HostConfig({ fontFamily: "Segoe UI, sans-serif" });
  ac.parse(JSON.parse(document.getElementById('payload').textContent));
  document.getElementById('card').appendChild(ac.render());
</script></body></html>`;
}
