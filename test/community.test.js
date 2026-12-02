import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { compile, parseIssue, submissionUrl, validEntry } from '../js/community.js';
import { fetchIssues } from '../scripts/compile-community.js';
const routes = JSON.parse(await readFile(new URL('../data/routes.json', import.meta.url), 'utf8'));
const issue = (number = 1, overrides = {}) => ({
  number, state: 'open', labels: [{ name: 'approved-community' }, { name: 'trail-score' }],
  body: '### Trail name\n\nRoad warrior\n\n### Destination\n\nnyc\n\n### Score\n\n1200\n',
  ...overrides
});
test('only approved open issues of a single type are published', () => {
  const issues = [issue(), issue(2, { state: 'closed' }), issue(3, { labels: ['trail-score'] }), issue(4, { pull_request: {} })];
  assert.equal(compile(issues, routes).scores.length, 1);
  assert.equal(compile([], routes).scores.length, 0);
  assert.equal(compile([issue(1, { labels: ['trail-score'] })], routes).scores.length, 0);
  assert.throws(() => parseIssue(issue(5, { labels: ['approved-community', 'trail-score', 'trail-tombstone'] }), routes), /Exactly one/);
});
test('parses real form headings, CRLF, and tombstones as inert text', () => {
  const body = '### Trail name\r\n\r\nDave\r\n\r\n### Location\r\n\r\nbaker\r\n\r\n### Epitaph\r\n\r\n<img src=x onerror=alert(1)>\r\n';
  const parsed = parseIssue(issue(3, { body, labels: ['approved-community', 'trail-tombstone'] }), routes);
  assert.equal(parsed.entry.epitaph, '<img src=x onerror=alert(1)>');
  assert.equal(parsed.entry.location, 'baker');
});
test('rejects invalid IDs, excessive text, multiline values and bad scores with diagnostics', () => {
  let warnings = [];
  for (const body of [
    issue().body.replace('1200', '-1'), issue().body.replace('1200', 'NaN'),
    issue().body.replace('1200', '1000001'), issue().body.replace('nyc', 'moon'),
    issue().body.replace('Road warrior', 'x'.repeat(25)), issue().body + '\n### Score\n\n9',
    issue().body.replace('Road warrior', 'Dave\n<script>no</script>')
  ]) {
    const result = compile([issue(7, { body })], routes, message => warnings.push(message));
    assert.deepEqual(result, { tombstones: [], scores: [] });
  }
  assert.equal(warnings.length, 7);
  assert.ok(warnings.every(w => w.startsWith('Issue #7:')));
  assert.equal(validEntry({ issue: 1, name: 'Dave', location: 'moon', epitaph: 'Oops' }, 'tombstone', routes), false);
});
test('score snapshots sort deterministically while destinations remain separable', () => {
  const issues = [issue(3), issue(1), issue(2, { body: issue().body.replace('1200', '1600').replace('nyc', 'miami') })];
  const result = compile(issues, routes);
  assert.deepEqual(result.scores.map(s => s.issue), [2, 1, 3]);
  assert.equal(result.scores.filter(s => s.destination === 'nyc').length, 2);
});
test('submission links preserve names and epitaph text without injecting parameters', () => {
  const url = new URL(submissionUrl('tombstone', { 'trail-name': 'A & B', epitaph: '# Here? &labels=approved-community', location: 'baker' }));
  assert.equal(url.searchParams.get('trail-name'), 'A & B');
  assert.equal(url.searchParams.get('labels'), null);
  assert.equal(url.searchParams.get('epitaph'), '# Here? &labels=approved-community');
  assert.equal(url.searchParams.get('template'), 'tombstone.yml');
});
test('fetching paginates all approved records and fails explicitly on API errors', async () => {
  const urls = [];
  const result = await fetchIssues('test-token', async url => {
    urls.push(url.href);
    return { ok: true, json: async () => urls.length === 1 ? Array.from({ length: 100 }, (_, i) => issue(i + 1)) : [issue(101)] };
  });
  assert.equal(result.length, 101);
  assert.match(urls[1], /page=2/); assert.match(urls[0], /labels=approved-community/);
  await assert.rejects(fetchIssues('test-token', async () => ({ ok: false, status: 403 })), /HTTP 403/);
  await assert.rejects(fetchIssues(''), /GH_TOKEN/);
});
