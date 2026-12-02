import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { APPROVED, REPO, compile } from '../js/community.js';

export async function fetchIssues(token, request = fetch) {
  if (!token) throw new Error('GH_TOKEN is required to fetch community submissions.');
  const issues = [];
  for (let page = 1; ; page++) {
    const url = new URL(`https://api.github.com/repos/${REPO}/issues`);
    url.search = new URLSearchParams({ state: 'open', labels: APPROVED, per_page: '100', page: String(page), sort: 'created', direction: 'asc' });
    const response = await request(url, {
      headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28' }
    });
    if (!response.ok) throw new Error(`GitHub community fetch failed: HTTP ${response.status}`);
    const batch = await response.json();
    if (!Array.isArray(batch)) throw new Error('GitHub returned an unexpected community response.');
    issues.push(...batch);
    if (batch.length < 100) return issues;
  }
}
async function main() {
  const routes = JSON.parse(await readFile(new URL('../data/routes.json', import.meta.url), 'utf8'));
  const issues = await fetchIssues(process.env.GH_TOKEN);
  const community = compile(issues, routes, warning => console.warn(`::warning::${warning}`));
  await writeFile(new URL('../data/community.json', import.meta.url), `${JSON.stringify(community, null, 2)}\n`);
  console.log(`Published ${community.tombstones.length} tombstones and ${community.scores.length} honor-system scores.`);
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
