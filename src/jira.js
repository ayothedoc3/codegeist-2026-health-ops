import api, { route } from '@forge/api';
import {
  INCIDENT_LABEL,
  SAMPLE_LABEL,
  adfToText,
  analysePatterns,
  buildIncidentJql,
  buildOpenQiJql,
  buildQiIssue,
  buildReviewComment,
  buildSafetyReport,
  buildTrends,
  CATEGORY_LABELS,
  chooseDefaultSpace,
  idInJql,
  interpretAssignedWork,
  isClosedStatus,
  overlapKeys,
  presentIssue,
  presentSpaces,
  projectKeyFromIssueKey,
  accountIdFromContext,
  publicError,
  safeProjectKey,
  textToAdf,
  unavailableFromHttp,
} from './incidents.js';
import { SAMPLE_INCIDENTS } from './sample-catalog.js';

// JiraWorkItem has id, key, summary, and status.name. It has no title field;
// requesting title fails the whole query with FieldUndefined.
// The operation name must be company_operation: company >= 3, operation >= 4, total <= 100.
// @forge/api sends that name as the GraphQL operationName and sets X-Query-Context
// from the runtime context ARI unless the caller supplies that header.
const ASSIGNED_OPERATION = 'ayothedoc_assignedWorkItems';
const ASSIGNED_QUERY = `query ${ASSIGNED_OPERATION}($userId: ID!) {
  atlassianUserAssignedJiraWorkItems(userId: $userId, first: 25) {
    edges {
      node {
        ... on JiraWorkItem {
          id
          key
          summary
          status { name }
        }
      }
    }
  }
}`;

async function readBody(response) {
  try {
    return await response.text();
  } catch {
    return '';
  }
}

export async function searchJql(jql, fields, maxResults = 100) {
  const issues = [];
  let nextPageToken;
  do {
    const response = await api.asUser().requestJira(route`/rest/api/3/search/jql`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ jql, fields, maxResults, ...(nextPageToken ? { nextPageToken } : {}) }),
    });
    if (!response.ok) {
      const detail = response.status === 400 ? publicError(await readBody(response)) : '';
      throw new Error(detail ? `Jira search failed (HTTP ${response.status}): ${detail}` : `Jira search failed (HTTP ${response.status}).`);
    }
    const data = await response.json();
    issues.push(...(data.issues || []));
    nextPageToken = data.isLast ? undefined : data.nextPageToken;
  } while (nextPageToken && issues.length < 500);
  return issues;
}

export async function fetchIncidents(params = {}) {
  const jql = buildIncidentJql(params);
  const issues = await searchJql(jql, ['summary', 'status', 'priority', 'labels', 'created']);
  return { jql, count: issues.length, incidents: issues.map(presentIssue) };
}

function issueTypesFrom(data) {
  if (Array.isArray(data?.issueTypes)) return data.issueTypes;
  if (Array.isArray(data?.values)) return data.values;
  if (Array.isArray(data?.projects?.[0]?.issuetypes)) return data.projects[0].issuetypes;
  return [];
}

function pickIssueType(types) {
  const usable = types.filter((type) => !type.subtask && type.hierarchyLevel !== -1);
  return usable.find((type) => type.name === 'Task') || usable[0] || null;
}

async function resolveIssueType(projectKey) {
  const modern = await api.asUser().requestJira(route`/rest/api/3/issue/createmeta/${projectKey}/issuetypes`);
  if (modern.ok) {
    const picked = pickIssueType(issueTypesFrom(await modern.json()));
    if (picked?.id) return picked;
  } else {
    await readBody(modern);
  }
  const legacy = await api.asUser().requestJira(
    route`/rest/api/3/issue/createmeta?projectKeys=${projectKey}&expand=projects.issuetypes`,
  );
  if (!legacy.ok) {
    await readBody(legacy);
    return null;
  }
  const picked = pickIssueType(issueTypesFrom(await legacy.json()));
  return picked?.id ? picked : null;
}

async function postIssue(fields) {
  const response = await api.asUser().requestJira(route`/rest/api/3/issue`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields }),
  });
  if (response.ok) return { ok: true, data: await response.json() };
  return { ok: false, status: response.status, text: publicError(await readBody(response)) };
}

function without(fields, key) {
  const next = { ...fields };
  delete next[key];
  return next;
}

async function createIssue(fields) {
  const variants = [fields];
  if (fields.priority) variants.push(without(fields, 'priority'));
  if (fields.assignee) variants.push(without(fields, 'assignee'));
  if (fields.priority && fields.assignee) variants.push(without(without(fields, 'priority'), 'assignee'));
  let last = { ok: false, status: 0, text: '' };
  for (const variant of variants) {
    last = await postIssue(variant);
    if (last.ok) {
      return {
        ...last.data,
        droppedPriority: Boolean(fields.priority) && !variant.priority,
        droppedAssignee: Boolean(fields.assignee) && !variant.assignee,
      };
    }
    if (last.status !== 400) break;
  }
  throw new Error(`Could not create the issue (HTTP ${last.status}).`);
}

async function moveTowardsStatus(issueKey, statusName) {
  const target = String(statusName || '').trim().toLowerCase();
  if (!target || target === 'to do') return { moved: true };
  let currentKey = issueKey;
  for (let hop = 0; hop < 3; hop += 1) {
    const response = await api.asUser().requestJira(route`/rest/api/3/issue/${currentKey}/transitions`);
    if (!response.ok) {
      await readBody(response);
      return { moved: false };
    }
    const data = await response.json();
    const transitions = data.transitions || [];
    const direct = transitions.find((transition) => String(transition.to?.name || '').trim().toLowerCase() === target);
    const chosen = direct || (target === 'done' ? transitions.find((transition) => /progress/i.test(transition.to?.name || '')) : null);
    if (!chosen?.id) return { moved: false };
    const posted = await api.asUser().requestJira(route`/rest/api/3/issue/${currentKey}/transitions`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ transition: { id: chosen.id } }),
    });
    if (!posted.ok) {
      await readBody(posted);
      return { moved: false };
    }
    if (String(chosen.to?.name || '').trim().toLowerCase() === target) return { moved: true };
  }
  return { moved: false };
}

export async function seedSampleWard({ projectKey, accountId } = {}) {
  const pk = safeProjectKey(projectKey);
  if (!pk) return { error: 'Enter a project key such as PSI before loading the sample ward.' };
  const assigneeId = accountIdFromContext({ accountId });
  if (!assigneeId) {
    return { error: 'The current user account id was not available, so the sample ward was not loaded.' };
  }
  const issueType = await resolveIssueType(pk);
  if (!issueType) {
    return {
      error: 'This project has no usable issue type. Create a Task type, or pick a project that has one. No issues were created.',
    };
  }
  const existing = await searchJql(`project = "${pk}" AND labels = "${SAMPLE_LABEL}" ORDER BY created DESC`, ['summary']);
  const seen = new Set(existing.map((issue) => issue.fields?.summary));
  const created = [];
  const skipped = [];
  const warnings = [];
  for (const row of SAMPLE_INCIDENTS) {
    if (seen.has(row.summary)) {
      skipped.push(row.summary);
      continue;
    }
    try {
      const data = await createIssue({
        project: { key: pk },
        summary: row.summary,
        description: textToAdf(row.description),
        issuetype: { id: issueType.id },
        labels: [...new Set([...row.labels, INCIDENT_LABEL, SAMPLE_LABEL])],
        assignee: { accountId: assigneeId },
        priority: { name: row.priority },
      });
      created.push({ key: data.key, summary: row.summary });
      if (data.droppedPriority) {
        warnings.push(`${data.key} was created without a priority. Add Highest, High, Medium, and Low on the project if the open high-priority count is empty.`);
      }
      if (data.droppedAssignee) {
        warnings.push(`${data.key} was created without an assignee, so Teamwork Graph may not overlap it.`);
      }
      if (row.status && !/^to do$/i.test(row.status)) {
        const move = await moveTowardsStatus(data.key, row.status);
        if (!move.moved) warnings.push(`${data.key} stayed at the default status. No transition to ${row.status} was available.`);
      }
    } catch (error) {
      return { created, skipped, warnings, error: publicError(error) };
    }
  }
  return { created, skipped, warnings };
}

async function linkRelates(newKey, sourceKeys) {
  try {
    const response = await api.asUser().requestJira(route`/rest/api/3/issueLinkType`);
    if (!response.ok) {
      await readBody(response);
      return;
    }
    const data = await response.json();
    const relates = (data.issueLinkTypes || []).some((type) => type.name === 'Relates');
    if (!relates) return;
    for (const key of sourceKeys) {
      if (!/^[A-Z][A-Z0-9_]+-\d+$/i.test(key || '')) continue;
      const link = await api.asUser().requestJira(route`/rest/api/3/issueLink`, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: { name: 'Relates' },
          inwardIssue: { key },
          outwardIssue: { key: newKey },
        }),
      });
      if (!link.ok) await readBody(link);
    }
  } catch {
    // The QI issue already exists. A missing link type still returns that key.
  }
}

async function recurringPattern({ category, days, projectKey }) {
  if (!CATEGORY_LABELS.includes(category)) {
    return { error: 'Choose a category such as medication, falls, or documentation.' };
  }
  const { incidents } = await fetchIncidents({ days, projectKey });
  const pattern = analysePatterns(incidents).recurringPatterns.find((item) => item.category === category);
  if (!pattern) {
    return { error: `${category} has fewer than 3 incidents in this window, so there is no QI draft to create.` };
  }
  const pk = safeProjectKey(projectKey) || projectKeyFromIssueKey(pattern.keys[0]);
  if (!pk) return { error: 'Enter a project key so the QI action has a project.' };
  return { pattern, projectKey: pk };
}

export async function findOpenQi({ projectKey, category } = {}) {
  const jql = buildOpenQiJql({ projectKey, category });
  if (!jql) return null;
  const issues = await searchJql(jql, ['summary', 'status', 'labels'], 5);
  const open = issues.map(presentIssue).find((issue) => !isClosedStatus(issue.status));
  return open ? { key: open.key, summary: open.summary, status: open.status } : null;
}

export async function fetchOpenQiActions({ projectKey } = {}) {
  try {
    const jql = buildOpenQiJql({ projectKey });
    const issues = await searchJql(jql, ['summary', 'status', 'labels'], 20);
    return issues.map((issue) => ({
      key: issue.key,
      summary: issue.fields?.summary || '',
      status: issue.fields?.status?.name || '',
      category: (issue.fields?.labels || []).find((label) => CATEGORY_LABELS.includes(label)) || null,
    }));
  } catch {
    return [];
  }
}

export async function previewQiIssue({ category, days, projectKey } = {}) {
  const ready = await recurringPattern({ category, days, projectKey });
  if (ready.error) return ready;
  const existing = await findOpenQi({ projectKey: ready.projectKey, category });
  const qi = buildQiIssue({
    category,
    count: ready.pattern.count,
    days,
    keys: ready.pattern.keys,
  });
  return {
    category,
    summary: qi.summary,
    description: qi.description,
    keys: ready.pattern.keys,
    projectKey: ready.projectKey,
    existing,
  };
}

export async function draftQiIssue({ category, days, projectKey, allowDuplicate } = {}) {
  const ready = await recurringPattern({ category, days, projectKey });
  if (ready.error) return ready;
  const existing = await findOpenQi({ projectKey: ready.projectKey, category });
  const qi = buildQiIssue({
    category,
    count: ready.pattern.count,
    days,
    keys: ready.pattern.keys,
  });
  if (existing && !allowDuplicate) {
    return {
      created: false,
      existing: true,
      key: existing.key,
      summary: existing.summary,
      description: qi.description,
      keys: ready.pattern.keys,
      projectKey: ready.projectKey,
    };
  }
  const issueType = await resolveIssueType(ready.projectKey);
  if (!issueType) return { error: 'This project has no usable issue type. No issue was created.' };
  const data = await createIssue({
    project: { key: ready.projectKey },
    summary: qi.summary,
    description: qi.descriptionAdf,
    issuetype: { id: issueType.id },
    labels: qi.labels,
  });
  await linkRelates(data.key, ready.pattern.keys);
  return { created: true, existing: false, key: data.key, summary: qi.summary };
}

export async function fetchIncidentDetails(issueKey) {
  if (!/^[A-Z][A-Z0-9_]+-\d+$/i.test(issueKey || '')) {
    return { error: 'Provide an issue key such as PSI-12.' };
  }
  const response = await api
    .asUser()
    .requestJira(route`/rest/api/3/issue/${issueKey}?fields=summary,status,priority,labels,created,description,comment`);
  if (!response.ok) return { error: `Could not load ${issueKey} (HTTP ${response.status}).` };
  const issue = await response.json();
  const fields = issue.fields || {};
  return {
    ...presentIssue(issue),
    description: adfToText(fields.description),
    comments: (fields.comment?.comments || []).slice(-5).map((comment) => adfToText(comment.body)),
  };
}

async function keysForIssueIds(ids) {
  const jql = idInJql(ids);
  if (!jql) return new Map();
  const issues = await searchJql(jql, ['summary'], 25);
  return new Map(issues.map((issue) => [String(issue.id), issue.key]));
}

export async function readSafetyContext(params = {}) {
  try {
    const { incidents } = await fetchIncidents(params);
    const accountId = accountIdFromContext({ accountId: params.accountId });
    if (!accountId) {
      return { available: false, reason: 'The current user account id was not available.' };
    }
    const response = await api.asUser().requestTeamworkGraph(
      ASSIGNED_QUERY,
      { userId: `ari:cloud:identity::user/${accountId}` },
      ASSIGNED_OPERATION,
    );
    if (!response || response.ok === false) return unavailableFromHttp(response?.status || 0);
    const body = typeof response.json === 'function' ? await response.json() : response;
    const interpreted = interpretAssignedWork(body);
    if (!interpreted.available) return { available: false, reason: interpreted.reason };
    let assigned = interpreted.assigned;
    const unresolved = assigned.filter((item) => !item.key && item.issueId).map((item) => item.issueId);
    if (unresolved.length) {
      const byId = await keysForIssueIds(unresolved);
      assigned = assigned.map((item) => ({ ...item, key: item.key || byId.get(String(item.issueId)) || null }));
    }
    const keys = assigned.map((item) => item.key).filter(Boolean);
    return {
      available: true,
      assigned: assigned
        .filter((item) => item.key || item.summary)
        .map((item) => ({ key: item.key, summary: item.summary, status: item.status })),
      overlapKeys: overlapKeys(
        incidents.map((incident) => incident.key),
        keys,
      ),
    };
  } catch (error) {
    return { available: false, reason: publicError(error) };
  }
}

export async function recordSafetyReview({ issueKey, category, keys, factors, actions } = {}) {
  const built = buildReviewComment({ category, keys, factors, actions });
  if (built.error) return built;
  if (!/^[A-Z][A-Z0-9_]+-\d+$/i.test(issueKey || '')) {
    return { error: 'Provide an issue key such as HOPS-12.' };
  }
  const key = issueKey.toUpperCase();
  const response = await api.asUser().requestJira(route`/rest/api/3/issue/${key}/comment`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: built.adf }),
  });
  if (!response.ok) {
    await readBody(response);
    return { error: `Could not comment on ${key} (HTTP ${response.status}).` };
  }
  return { key, commented: true };
}

function pageUrl(data) {
  const links = data?._links || {};
  const base = typeof links.base === 'string' ? links.base.replace(/\/$/, '') : '';
  const webui = typeof links.webui === 'string' ? links.webui : '';
  if (base && webui) return `${base}${webui.startsWith('/') ? '' : '/'}${webui}`;
  return webui;
}

function escapeHtml(text) {
  return String(text || '').replace(/[&<>]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[ch]);
}

export async function listConfluenceSpaces() {
  const response = await api.asUser().requestConfluence(route`/wiki/api/v2/spaces?limit=50&status=current`);
  if (!response.ok) return { error: `Could not list Confluence spaces (HTTP ${response.status}).` };
  const data = await response.json();
  const spaces = presentSpaces(data.results || []);
  const preferred = chooseDefaultSpace(spaces);
  return { spaces, defaultKey: preferred?.key || null };
}

async function findSpace(spaceKey) {
  const response = await api.asUser().requestConfluence(route`/wiki/api/v2/spaces?keys=${spaceKey}&limit=1`);
  if (!response.ok) return { error: `Could not read Confluence space ${spaceKey} (HTTP ${response.status}).` };
  const data = await response.json();
  const space = (data.results || [])[0];
  if (!space?.id) {
    return { error: `Confluence space ${spaceKey} was not found. Choose a space you can view.` };
  }
  return { id: String(space.id), key: space.key || spaceKey };
}

async function findReportPage(spaceId, title) {
  const response = await api.asUser().requestConfluence(
    route`/wiki/api/v2/pages?space-id=${spaceId}&title=${title}&limit=1`,
  );
  if (!response.ok) return null;
  const data = await response.json();
  const page = (data.results || [])[0];
  if (!page?.id) return null;
  const summary = { id: String(page.id), title: page.title || title, url: pageUrl(page) };
  if (summary.url) return summary;
  const detail = await api.asUser().requestConfluence(route`/wiki/api/v2/pages/${summary.id}`);
  if (!detail.ok) return summary;
  const body = await detail.json();
  return { id: summary.id, title: body.title || summary.title, url: pageUrl(body) };
}

async function postReportPage(spaceId, report) {
  const adf = await api.asUser().requestConfluence(route`/wiki/api/v2/pages`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      spaceId,
      status: 'current',
      title: report.title,
      body: { representation: 'atlas_doc_format', value: JSON.stringify(report.adf) },
    }),
  });
  if (adf.ok) return { ok: true, data: await adf.json() };
  await readBody(adf);
  const storage = report.text
    .split('\n')
    .map((line) => `<p>${escapeHtml(line) || ' '}</p>`)
    .join('');
  const plain = await api.asUser().requestConfluence(route`/wiki/api/v2/pages`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      spaceId,
      status: 'current',
      title: report.title,
      body: { representation: 'storage', value: storage },
    }),
  });
  if (plain.ok) return { ok: true, data: await plain.json() };
  await readBody(plain);
  return { ok: false, status: plain.status || adf.status };
}

export async function createSafetyReport({ days, projectKey, spaceKey, allowAnother } = {}) {
  const spaceKeySafe = safeProjectKey(spaceKey);
  if (!spaceKeySafe) return { error: 'Choose a Confluence space you can view.' };
  let incidents;
  try {
    incidents = (await fetchIncidents({ days, projectKey })).incidents;
  } catch (error) {
    return { error: publicError(error) };
  }
  const patterns = analysePatterns(incidents);
  const trends = buildTrends(incidents, { days });
  const qiActions = await fetchOpenQiActions({ projectKey });
  const pk = safeProjectKey(projectKey);
  let report = buildSafetyReport({ days, projectKey: pk, patterns, trends, qiActions });
  if (allowAnother) {
    const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
    report = { ...report, title: `${report.title} · ${stamp} UTC` };
  }
  const space = await findSpace(spaceKeySafe);
  if (space.error) return space;
  if (!allowAnother) {
    const existing = await findReportPage(space.id, report.title);
    if (existing) return { created: false, existing: true, ...existing };
  }
  const posted = await postReportPage(space.id, report);
  if (!posted.ok) return { error: `Could not create the Confluence page (HTTP ${posted.status}).` };
  return {
    created: true,
    existing: false,
    id: String(posted.data.id || ''),
    title: posted.data.title || report.title,
    url: pageUrl(posted.data),
  };
}
