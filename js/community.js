export const REPO = 'beardofedu/conference-trail';
export const APPROVED = 'approved-community';
export const TYPES = { tombstone: 'trail-tombstone', score: 'trail-score' };
const clean = (s, max) => typeof s === 'string' && s.trim().length > 0 && s.length <= max && !/[\u0000-\u001f\u007f]/.test(s);
export function validEntry(entry, kind, routes) {
  if (!entry || !Number.isSafeInteger(entry.issue) || entry.issue <= 0 || !clean(entry.name, 24)) return false;
  if (kind === 'score') return routes.destinations.some(d => d.id === entry.destination) && Number.isSafeInteger(entry.score) && entry.score >= 0 && entry.score <= 1000000;
  return kind === 'tombstone' && clean(entry.epitaph, 160) &&
    [...routes.outbound, ...routes.destinations.flatMap(d => d.landmarks)].some(l => l.id === entry.location);
}
export function parseIssue(issue, routes) {
  const labels = issue.labels.map(l => typeof l === 'string' ? l : l.name);
  if (issue.pull_request || issue.state !== 'open' || !labels.includes(APPROVED)) return null;
  const kinds = Object.keys(TYPES).filter(k => labels.includes(TYPES[k]));
  if (kinds.length !== 1) throw new Error('Exactly one submission-type label is required.');
  const kind = kinds[0];
  const fields = {};
  const matches = String(issue.body || '').matchAll(/^### ([^\r\n]+)\r?\n\r?\n([\s\S]*?)(?=^### |$(?![\s\S]))/gm);
  for (const match of matches) {
    if (Object.hasOwn(fields, match[1])) throw new Error(`Duplicate field: ${match[1]}`);
    fields[match[1]] = match[2].trim();
  }
  const entry = { issue: issue.number, name: fields['Trail name'] };
  if (kind === 'score') {
    entry.destination = fields.Destination;
    entry.score = /^\d{1,7}$/.test(fields.Score || '') ? Number(fields.Score) : NaN;
  } else {
    entry.location = fields.Location;
    entry.epitaph = fields.Epitaph;
  }
  if (!validEntry(entry, kind, routes)) throw new Error('Invalid or missing submission fields.');
  return { kind, entry };
}
export function compile(issues, routes, warn = () => {}) {
  const result = { tombstones: [], scores: [] };
  for (const issue of issues) {
    try {
      const parsed = parseIssue(issue, routes);
      if (parsed) result[parsed.kind === 'score' ? 'scores' : 'tombstones'].push(parsed.entry);
    } catch (error) {
      warn(`Issue #${issue.number}: ${error.message}`);
    }
  }
  result.tombstones.sort((a, b) => a.issue - b.issue);
  result.scores.sort((a, b) => b.score - a.score || a.issue - b.issue);
  return result;
}
export function submissionUrl(kind, fields) {
  if (!Object.hasOwn(TYPES, kind)) throw new Error('Unknown submission type.');
  const params = new URLSearchParams({ template: `${kind}.yml`, title: `[${kind}] Conference Trail`, ...fields });
  return `https://github.com/${REPO}/issues/new?${params}`;
}
