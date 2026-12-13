// Pure helpers for the clinical-incident log. Jira calls live in src/jira.js.

export const INCIDENT_LABEL = 'clinical-incident';
export const SAMPLE_LABEL = 'health-ops-sample';
export const QI_LABEL = 'qi-action';
export const QI_MARKER = 'health-ops-qi';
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
    labels: [QI_LABEL, QI_MARKER, category],
  };
}

export function buildOpenQiJql({ projectKey, category } = {}) {
  if (category && !CATEGORY_LABELS.includes(category)) return null;
  const clauses = [`(labels = "${QI_MARKER}" OR labels = "${QI_LABEL}")`, 'statusCategory != Done'];
  if (category) clauses.unshift(`labels = "${category}"`);
  const pk = safeProjectKey(projectKey);
  if (pk) clauses.unshift(`project = "${pk}"`);
  return `${clauses.join(' AND ')} ORDER BY created DESC`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function utcDay(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function startOfUtcWeek(value) {
  const day = utcDay(value);
  if (!day) return null;
  const weekday = day.getUTCDay();
  const diff = weekday === 0 ? 6 : weekday - 1;
  day.setUTCDate(day.getUTCDate() - diff);
  return day;
}

function weekLabel(monday) {
  return `${monday.getUTCDate()} ${MONTHS[monday.getUTCMonth()]}`;
}

export function buildTrends(incidents, { days, now } = {}) {
  const windowDays = clampDays(days);
  const end = utcDay(now || Date.now());
  if (!end) return { weeks: [], series: [], categories: [] };
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - (windowDays - 1));
  const first = startOfUtcWeek(start);
  const last = startOfUtcWeek(end);
  const weeks = [];
  for (let cursor = new Date(first); cursor <= last; cursor.setUTCDate(cursor.getUTCDate() + 7)) {
    weeks.push(new Date(cursor));
  }
  const present = new Set();
  const counts = new Map();
  for (const incident of incidents || []) {
    const created = startOfUtcWeek(incident.created);
    if (!created || created < first || created > last) continue;
    const key = created.toISOString().slice(0, 10);
    for (const label of incident.labels || []) {
      if (!CATEGORY_LABELS.includes(label)) continue;
      present.add(label);
      const slot = `${key}|${label}`;
      counts.set(slot, (counts.get(slot) || 0) + 1);
    }
  }
  const categories = CATEGORY_LABELS.filter((label) => present.has(label));
  const series = [];
  const table = weeks.map((week) => {
    const key = week.toISOString().slice(0, 10);
    const row = { week: weekLabel(week) };
    for (const category of categories) {
      const count = counts.get(`${key}|${category}`) || 0;
      row[category] = count;
      series.push({ week: row.week, count, category });
    }
    return row;
  });
  return { weeks: table, series, categories };
}

export const LONDON_PROTOCOL_FACTORS = [
  'Patient factors',
  'Task and technology factors',
  'Individual staff factors',
  'Team factors',
  'Work environment factors',
  'Organisation and management factors',
  'Institutional context factors',
];

export function buildReviewComment({ category, keys, factors, actions } = {}) {
  const factorText = String(factors || '').trim();
  const actionText = String(actions || '').trim();
  if (!factorText || !actionText) {
    return {
      error: 'Confirm the contributing factors and the actions, with owners and due dates, before writing the review.',
    };
  }
  if (factorText.length > 4000 || actionText.length > 4000) {
    return { error: 'The review is too long to write as a comment.' };
  }
  const cat = CATEGORY_LABELS.includes(category) ? category : 'the pattern';
  const keyList = String(keys || '')
    .split(/[\s,]+/)
    .filter((key) => /^[A-Z][A-Z0-9_]+-\d+$/i.test(key))
    .map((key) => key.toUpperCase());
  const lines = [
    `Safety review for ${cat}, using London Protocol factor groups.`,
    'This describes the process. It is not a finding about a person.',
    keyList.length ? `Issue keys: ${keyList.join(', ')}` : '',
    'Contributing factors',
    factorText,
    'Actions, owners, and due dates',
    actionText,
  ].filter(Boolean);
  const text = lines.join('\n');
  return { text, adf: textToAdf(text) };
}

function adfParagraph(text) {
  const value = String(text || '').trim();
  return { type: 'paragraph', content: value ? [{ type: 'text', text: value }] : [] };
}

function adfHeading(text) {
  return { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: String(text) }] };
}

function adfCell(text, header) {
  return {
    type: header ? 'tableHeader' : 'tableCell',
    attrs: {},
    content: [adfParagraph(text)],
  };
}

function adfRow(values, header) {
  return { type: 'tableRow', content: values.map((value) => adfCell(value, header)) };
}

export function buildSafetyReport({ days, projectKey, patterns, trends, qiActions } = {}) {
  const windowDays = clampDays(days);
  const pk = safeProjectKey(projectKey);
  const scope = pk || 'all projects';
  const title = `Health Ops safety report: ${scope}, last ${windowDays} days`;
  const stats = patterns || { total: 0, open: 0, openHighPriority: [], recurringPatterns: [] };
  const weekRows = trends?.weeks || [];
  const categories = trends?.categories || [];
  const actions = qiActions || [];
  const lines = [
    title,
    `${pk ? `Project ${pk}` : 'All projects you can view'}. Last ${windowDays} days. Counts come from issues labelled clinical-incident.`,
    `Total ${stats.total || 0}. Open ${stats.open || 0}. Open high priority ${(stats.openHighPriority || []).length}.`,
    'Patterns',
    ...(stats.recurringPatterns || []).map((pattern) => `${pattern.category}: ${pattern.count} (${(pattern.keys || []).join(', ')})`),
    (stats.recurringPatterns || []).length ? '' : 'No category has 3 or more incidents in this window.',
    'Open high priority',
    ...(stats.openHighPriority || []).map((item) => `${item.key}: ${item.summary} (${item.priority || 'None'})`),
    (stats.openHighPriority || []).length ? '' : 'None.',
    'Trend',
    ...weekRows.map((row) => categories.map((category) => `${row.week} ${category} ${row[category] || 0}`).join('; ')),
    'QI actions',
    ...actions.map((action) => `${action.key}: ${action.summary}`),
    actions.length ? '' : 'No open QI action in this scope.',
  ];
  const content = [
    { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: title }] },
    adfParagraph(lines[1]),
    adfHeading('Period summary'),
    adfParagraph(lines[2]),
    adfHeading('Patterns'),
  ];
  if ((stats.recurringPatterns || []).length) {
    for (const pattern of stats.recurringPatterns) {
      content.push(adfParagraph(`${pattern.category}: ${pattern.count} incidents. Keys: ${(pattern.keys || []).join(', ')}`));
    }
  } else {
    content.push(adfParagraph('No category has 3 or more incidents in this window.'));
  }
  content.push(adfHeading('Open high priority'));
  if ((stats.openHighPriority || []).length) {
    for (const item of stats.openHighPriority) {
      content.push(adfParagraph(`${item.key}: ${item.summary} (${item.priority || 'None'})`));
    }
  } else {
    content.push(adfParagraph('None.'));
  }
  content.push(adfHeading('Trend'));
  if (weekRows.length && categories.length) {
    content.push({
      type: 'table',
      attrs: { isNumberColumnEnabled: false, layout: 'default' },
      content: [
        adfRow(['Week', ...categories], true),
        ...weekRows.map((row) => adfRow([row.week, ...categories.map((category) => row[category] || 0)])),
      ],
    });
  } else {
    content.push(adfParagraph('No dated incidents in this window.'));
  }
  content.push(adfHeading('QI actions'));
  if (actions.length) {
    for (const action of actions) {
      content.push(adfParagraph(`${action.key}: ${action.summary} (${action.status || 'Open'})`));
    }
  } else {
    content.push(adfParagraph('No open QI action in this scope.'));
  }
  return {
    title,
    text: lines.filter((line) => line !== '').join('\n'),
    adf: { type: 'doc', version: 1, content },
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

export function presentSpaces(results = []) {
  const spaces = [];
  const seen = new Set();
  for (const space of results) {
    const key = safeProjectKey(space?.key);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const name = typeof space?.name === 'string' ? space.name.replace(/\s+/g, ' ').trim().slice(0, 80) : '';
    spaces.push({ key, name, id: space?.id != null ? String(space.id) : '' });
  }
  return spaces;
}

// Earlier patterns win, so a quality or safety space beats ITO, and ITO beats an unrelated first space.
const SPACE_PREFERENCES = [/quality/i, /safety/i, /QS/i, /ITO/i, /IT Operations/i];

export function chooseDefaultSpace(spaces = []) {
  const list = presentSpaces(spaces);
  for (const pattern of SPACE_PREFERENCES) {
    const match = list.find((space) => pattern.test(`${space.key} ${space.name}`));
    if (match) return match;
  }
  return list[0] || null;
}

function issueKeyOrNull(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return /^[A-Z][A-Z0-9_]+-\d+$/i.test(trimmed) ? trimmed.toUpperCase() : null;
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
    const summary = typeof node.summary === 'string' ? node.summary : '';
    const legacyTitle = typeof node.title === 'string' ? node.title : '';
    return {
      id: typeof node.id === 'string' ? node.id : null,
      key: issueKeyOrNull(node.key) || issueKeyOrNull(summary) || issueKeyOrNull(legacyTitle),
      summary: summary || legacyTitle,
      status: node.status?.name || '',
      issueId: issueIdFromAri(node.id),
    };
  });
  return { available: true, assigned };
}

export function unavailableFromHttp(status) {
  return { available: false, reason: `Teamwork Graph query was unavailable (HTTP ${status}).` };
}
