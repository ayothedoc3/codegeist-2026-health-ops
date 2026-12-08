import api, { route } from '@forge/api';

// Label convention for the demo: incidents are Jira issues labelled `clinical-incident`,
// with category labels such as `medication`, `falls`, `documentation`, `infection-control`.
export const INCIDENT_LABEL = 'clinical-incident';
const CATEGORY_LABELS = ['medication', 'falls', 'documentation', 'infection-control', 'equipment', 'communication', 'other'];

function clampDays(days) {
  const n = Number.parseInt(days, 10);
  if (Number.isNaN(n) || n <= 0) return 30;
  return Math.min(n, 365);
}

function safeProjectKey(projectKey) {
  return typeof projectKey === 'string' && /^[A-Z][A-Z0-9_]{0,20}$/i.test(projectKey) ? projectKey.toUpperCase() : null;
}

export function buildIncidentJql({ days, projectKey } = {}) {
  const clauses = [`labels = "${INCIDENT_LABEL}"`, `created >= -${clampDays(days)}d`];
  const pk = safeProjectKey(projectKey);
  if (pk) clauses.unshift(`project = "${pk}"`);
  return `${clauses.join(' AND ')} ORDER BY created DESC`;
}

async function searchJql(jql, fields, maxResults = 100) {
  const issues = [];
  let nextPageToken;
  do {
    const response = await api.asUser().requestJira(route`/rest/api/3/search/jql`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ jql, fields, maxResults, ...(nextPageToken ? { nextPageToken } : {}) }),
    });
    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Jira search failed (${response.status}): ${text.slice(0, 300)}`);
    }
    const data = await response.json();
    issues.push(...(data.issues || []));
    nextPageToken = data.isLast ? undefined : data.nextPageToken;
  } while (nextPageToken && issues.length < 500);
  return issues;
}

function simplify(issue) {
  const f = issue.fields || {};
  return {
    key: issue.key,
    summary: f.summary,
    status: f.status?.name,
    priority: f.priority?.name,
    labels: (f.labels || []).filter((l) => l !== INCIDENT_LABEL),
    created: f.created,
  };
}

export async function fetchIncidents(params = {}) {
  const jql = buildIncidentJql(params);
  const issues = await searchJql(jql, ['summary', 'status', 'priority', 'labels', 'created']);
  return { jql, count: issues.length, incidents: issues.map(simplify) };
}

function countBy(items, keyFn) {
  const counts = {};
  for (const item of items) {
    for (const key of [].concat(keyFn(item))) {
      counts[key] = (counts[key] || 0) + 1;
    }
  }
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => ({ name, count }));
}

export function analysePatterns(incidents) {
  const byCategory = countBy(incidents, (i) => {
    const cats = i.labels.filter((l) => CATEGORY_LABELS.includes(l));
    return cats.length ? cats : ['uncategorised'];
  });
  const byPriority = countBy(incidents, (i) => i.priority || 'None');
  const byStatus = countBy(incidents, (i) => i.status || 'Unknown');
  const open = incidents.filter((i) => !/done|closed|resolved/i.test(i.status || ''));
  const openHighPriority = open.filter((i) => /highest|high|critical/i.test(i.priority || ''));

  const recurring = byCategory.filter((c) => c.count >= 3 && c.name !== 'uncategorised');

  return {
    total: incidents.length,
    open: open.length,
    openHighPriority: openHighPriority.map((i) => i.key),
    byCategory,
    byPriority,
    byStatus,
    recurringPatterns: recurring.map((c) => `${c.count} incidents labelled "${c.name}"`),
  };
}

export async function fetchIncidentDetails(issueKey) {
  if (!/^[A-Z][A-Z0-9_]+-\d+$/i.test(issueKey || '')) {
    return { error: 'Please provide a valid issue key, e.g. PSI-12.' };
  }
  const response = await api
    .asUser()
    .requestJira(route`/rest/api/3/issue/${issueKey}?fields=summary,status,priority,labels,created,description,comment`);
  if (!response.ok) {
    return { error: `Could not load ${issueKey} (HTTP ${response.status}).` };
  }
  const issue = await response.json();
  const f = issue.fields || {};
  return {
    ...simplify(issue),
    description: adfToText(f.description),
    comments: (f.comment?.comments || []).slice(-5).map((c) => adfToText(c.body)),
  };
}

// Minimal Atlassian Document Format -> plain text conversion.
export function adfToText(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (node.type === 'text') return node.text || '';
  const children = (node.content || []).map(adfToText).join(node.type === 'paragraph' ? '' : ' ');
  return ['paragraph', 'heading', 'listItem'].includes(node.type) ? `${children}\n` : children;
}
