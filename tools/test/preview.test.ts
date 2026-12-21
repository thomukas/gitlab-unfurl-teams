import { expect, it, vi } from 'vitest';
import { fetchPreview, renderPreview } from '../preview-page.js';

const env = { GITLAB_ORIGIN: 'https://gitlab.example.com', GITLAB_TOKEN: 'local-preview-token' };
const link = `${env.GITLAB_ORIGIN}/team/repo/-/merge_requests/12`;

it('rejects missing configuration, other hosts and unapproved namespaces before sending a token', async () => {
  const outbound = vi.fn<typeof fetch>();
  await expect(fetchPreview(link, { GITLAB_TOKEN: env.GITLAB_TOKEN }, outbound)).rejects.toThrow('GITLAB_ORIGIN');
  await expect(fetchPreview('https://other.example.com/team/repo/-/issues/1', env, outbound)).rejects.toThrow('origin');
  await expect(fetchPreview(link, { ...env, PROJECT_ALLOWLIST: 'other' }, outbound)).rejects.toThrow('allowlist');
  expect(outbound).not.toHaveBeenCalled();
});

it('keeps metadata in escaped text and embeds the offline renderer without the token', async () => {
  const outbound = vi.fn<typeof fetch>(async () => Response.json({
    title: 'Review <script hidden> & changes', state: 'opened', web_url: link,
  }));
  const { config, entity } = await fetchPreview(link, env, outbound);
  expect(outbound).toHaveBeenCalledExactlyOnceWith(
    `${env.GITLAB_ORIGIN}/api/v4/projects/team%2Frepo/merge_requests/12`,
    expect.objectContaining({ redirect: 'error', headers: expect.objectContaining({ authorization: 'Bearer local-preview-token' }) }),
  );
  const html = renderPreview(entity, config);
  expect(html).toContain('&lt;script hidden');
  expect(html).not.toContain('<script hidden');
  expect(html).not.toContain(env.GITLAB_TOKEN);
  expect(html).toContain('src="data:text/javascript;base64,');
  expect(html).not.toMatch(/<script[^>]+src="https?:/);
});
