// Pure helpers for the clinical-incident log. Jira calls live in src/jira.js.

export const INCIDENT_LABEL = 'clinical-incident';
export const SAMPLE_LABEL = 'health-ops-sample';
export const QI_LABEL = 'qi-action';
export const CATEGORY_LABELS = [
  'medication',
  'falls',
  'documentation',
  'infection-control',
  'equipment',
  'communication',
];
export const RECURRENCE_THRESHOLD = 3;
export const DEFAULT_DAYS = 30;
export const MAX_DAYS = 365;

const CLOSED_STATUSES = new Set(['done', 'closed', 'resolved', 'canceled', 'cancelled']);
const HIGH_PRIORITIES = new Set(['highest', 'high', 'critical']);

const LABEL_HELP =
  'This issue is not labelled clinical-incident. Health Ops reviews issues with that label and one category label: medication, falls, documentation, infection-control, equipment, or communication.';

export function clampDays(days) {
  const n = Number.parseInt(days, 10);
  if (Number.isNaN(n) || n <= 0) return DEFAULT_DAYS;
  return Math.min(n, MAX_DAYS);
}

export function safeProjectKey(projectKey) {
  if (typeof projectKey !== 'string') return null;
  const key = projectKey.trim().toUpperCase();
  return /^[A-Z][A-Z0-9_]{0,20}$/.test(key) ? key : null;
}

export function projectKeyFromIssueKey(issueKey) {
  const match = /^([A-Z][A-Z0-9_]{0,20})-\d+$/i.exec(issueKey || '');
  return match ? match[1].toUpperCase() : null;
}

export function buildIncidentJql({ days, projectKey } = {}) {
  const clauses = [`labels = "${INCIDENT_LABEL}"`, `created >= -${clampDays(days)}d`];
  const pk = safeProjectKey(projectKey);
  if (pk) clauses.unshift(`project = "${pk}"`);
  return `${clauses.join(' AND ')} ORDER BY created DESC`;
}

export function isClosedStatus(status) {
  return CLOSED_STATUSES.has(String(status || '').trim().toLowerCase());
}

export function isHighPriority(priority) {
  return HIGH_PRIORITIES.has(String(priority || '').trim().toLowerCase());
}

export function scrub(text) {
  return String(text || '')
    .replace(/ari:cloud:[^\s"',]+/gi, '[ari]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 240);
}

export function publicError(error) {
  const message = scrub(error?.message || error || 'Something went wrong.');
  return message || 'Something went wrong.';
}

// Resolvers expose accountId. Action handlers expose principal.accountId.
// GET /rest/api/3/myself needs read:jira-user, which this app does not declare.
export function accountIdFromContext(context) {
  const direct = context?.principal?.accountId ?? context?.accountId;
  const id = typeof direct === 'string' ? direct.trim() : '';
  if (!id || id.length > 128 || !/^[A-Za-z0-9:_|.-]+$/.test(id)) return '';
  return id;
}

export function presentIssue(issue) {
  const fields = issue?.fields || {};
  const labels = Array.isArray(fields.labels) ? fields.labels : [];
  return {
    key: issue?.key,
    summary: fields.summary,
    status: fields.status?.name,
    priority: fields.priority?.name,
    labels: labels.filter((label) => CATEGORY_LABELS.includes(label)),
    isIncident: labels.includes(INCIDENT_LABEL),
    created: fields.created,
  };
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
  const list = incidents || [];
  const byCategory = countBy(list, (incident) => {
    const cats = (incident.labels || []).filter((label) => CATEGORY_LABELS.includes(label));
    return cats.length ? cats : ['uncategorised'];
  });
  const byPriority = countBy(list, (incident) => incident.priority || 'None');
  const byStatus = countBy(list, (incident) => incident.status || 'Unknown');
  const open = list.filter((incident) => !isClosedStatus(incident.status));
  const openHighPriority = open
    .filter((incident) => isHighPriority(incident.priority))
    .map((incident) => ({
      key: incident.key,
      summary: incident.summary,
      priority: incident.priority,
    }));
  const recurringPatterns = byCategory
    .filter((category) => category.count >= RECURRENCE_THRESHOLD && category.name !== 'uncategorised')
    .map((category) => ({
      category: category.name,
      count: category.count,
      keys: list.filter((incident) => (incident.labels || []).includes(category.name)).map((incident) => incident.key),
    }));

  return {
    total: list.length,
    open: open.length,
    openHighPriority,
    byCategory,
    byPriority,
    byStatus,
    recurringPatterns,
  };
}

export function buildQiDescription({ category, count, days, keys }) {
  return [
    `Category: ${category}`,
    `Window: ${clampDays(days)} days`,
    `Count: ${count}`,
    `Issue keys: ${(keys || []).join(', ')}`,
    'Review the process in the next safety huddle.',
  ].join('\n');
}

export function buildQiIssue({ category, count, days, keys }) {
  const windowDays = clampDays(days);
  const description = buildQiDescription({ category, count, days: windowDays, keys });
  return {
    summary: `QI action: review ${category} (${count} in ${windowDays} days)`,
    description,
    descriptionAdf: textToAdf(description),
    labels: [QI_LABEL, category],
  };
}

export function textToAdf(text) {
  const lines = String(text || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  return {
    type: 'doc',
    version: 1,
    content: (lines.length ? lines : ['']).map((line) => ({
      type: 'paragraph',
      content: [{ type: 'text', text: line }],
    })),
  };
}

export function adfToText(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (node.type === 'text') return node.text || '';
  const children = (node.content || []).map(adfToText).join(node.type === 'paragraph' ? '' : ' ');
  return ['paragraph', 'heading', 'listItem'].includes(node.type) ? `${children}\n` : children;
}

export function buildIssueContextView({ issue, incidents } = {}) {
  if (!issue?.isIncident) {
    return { isIncident: false, message: LABEL_HELP };
  }
  const category = (issue.labels || []).find((label) => CATEGORY_LABELS.includes(label)) || 'uncategorised';
  const inCategory =
    category === 'uncategorised'
      ? []
      : (incidents || []).filter((incident) => (incident.labels || []).includes(category));
  const siblingKeys = inCategory.map((incident) => incident.key).filter((key) => key && key !== issue.key);
  return {
    isIncident: true,
    key: issue.key,
    summary: issue.summary,
    category,
    recurring: category !== 'uncategorised' && inCategory.length >= RECURRENCE_THRESHOLD,
    count: inCategory.length,
    siblingKeys,
  };
}

export function overlapKeys(incidentKeys = [], assignedKeys = []) {
  const wanted = new Set(incidentKeys);
  const seen = new Set();
  const overlap = [];
  for (const key of assignedKeys) {
    if (wanted.has(key) && !seen.has(key)) {
      seen.add(key);
      overlap.push(key);
    }
  }
  return overlap;
}

export function issueIdFromAri(ari) {
  if (typeof ari !== 'string') return null;
  const match = /:(?:issue|work-item|jira-work-item)\/(\d+)$/.exec(ari);
  return match ? match[1] : null;
}

export function idInJql(ids = []) {
  const safe = ids.map(String).filter((id) => /^\d{1,18}$/.test(id));
  return safe.length ? `id in (${safe.join(',')})` : null;
}

export function interpretAssignedWork(body) {
  if (!body || typeof body !== 'object') {
    return { available: false, reason: 'Teamwork Graph query was unavailable.' };
  }
  const connection = body.data?.atlassianUserAssignedJiraWorkItems;
  if (!connection) {
    const message = (Array.isArray(body.errors) ? body.errors : [])
      .map((error) => error?.message)
      .filter(Boolean)
      .join('; ');
    return {
      available: false,
      reason: scrub(message) || 'Teamwork Graph query was unavailable.',
    };
  }
  const assigned = (connection.edges || []).map((edge) => {
    const node = edge?.node || {};
    const explicitKey = typeof node.key === 'string' && /^[A-Z][A-Z0-9_]+-\d+$/i.test(node.key) ? node.key.toUpperCase() : null;
    const title = typeof node.title === 'string' ? node.title : '';
    const titleKey = /^[A-Z][A-Z0-9_]+-\d+$/i.test(title.trim()) ? title.trim().toUpperCase() : null;
    return {
      id: typeof node.id === 'string' ? node.id : null,
      key: explicitKey || titleKey,
      title,
      status: node.status?.name || '',
      issueId: issueIdFromAri(node.id),
    };
  });
  return { available: true, assigned };
}

export function unavailableFromHttp(status) {
  return { available: false, reason: `Teamwork Graph query was unavailable (HTTP ${status}).` };
}
