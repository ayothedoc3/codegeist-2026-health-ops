import api, { route } from '@forge/api';
import {
  INCIDENT_LABEL,
  SAMPLE_LABEL,
  adfToText,
  analysePatterns,
  buildIncidentJql,
  buildQiIssue,
  CATEGORY_LABELS,
  idInJql,
  interpretAssignedWork,
  overlapKeys,
  presentIssue,
  projectKeyFromIssueKey,
  publicError,
  safeProjectKey,
  textToAdf,
  unavailableFromHttp,
} from './incidents.js';
import { SAMPLE_INCIDENTS } from './sample-catalog.js';

const ASSIGNED_QUERY = `query healthOpsAssignedWork($userId: ID!) {
  atlassianUserAssignedJiraWorkItems(userId: $userId, first: 25) {
    edges {
      node {
        ... on JiraWorkItem {
          id
          title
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

async function getMyself() {
  const response = await api.asUser().requestJira(route`/rest/api/3/myself`);
  if (!response.ok) {
    throw new Error(`Could not read the current Jira user (HTTP ${response.status}).`);
  }
  const data = await response.json();
  if (!data.accountId) throw new Error('Jira did not return an account id for the current user.');
  return { accountId: data.accountId };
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

export async function seedSampleWard({ projectKey } = {}) {
  const pk = safeProjectKey(projectKey);
  if (!pk) return { error: 'Enter a project key such as PSI before loading the sample ward.' };
  const issueType = await resolveIssueType(pk);
  if (!issueType) {
    return {
      error: 'This project has no usable issue type. Create a Task type, or pick a project that has one. No issues were created.',
    };
  }
  const { accountId } = await getMyself();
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
        assignee: { accountId },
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

export async function draftQiIssue({ category, days, projectKey } = {}) {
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
  const issueType = await resolveIssueType(pk);
  if (!issueType) return { error: 'This project has no usable issue type. No issue was created.' };
  const qi = buildQiIssue({ category, count: pattern.count, days, keys: pattern.keys });
  const data = await createIssue({
    project: { key: pk },
    summary: qi.summary,
    description: qi.descriptionAdf,
    issuetype: { id: issueType.id },
    labels: qi.labels,
  });
  await linkRelates(data.key, pattern.keys);
  return { key: data.key, summary: qi.summary };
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
    const { accountId } = await getMyself();
    const response = await api.asUser().requestTeamworkGraph(ASSIGNED_QUERY, {
      userId: `ari:cloud:identity::user/${accountId}`,
    });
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
        .filter((item) => item.key || item.title)
        .map((item) => ({ key: item.key, title: item.title, status: item.status })),
      overlapKeys: overlapKeys(
        incidents.map((incident) => incident.key),
        keys,
      ),
    };
  } catch (error) {
    return { available: false, reason: publicError(error) };
  }
}
