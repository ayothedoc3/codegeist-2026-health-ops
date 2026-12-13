import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import {
  accountIdFromContext,
  adfToText,
  analysePatterns,
  buildIncidentJql,
  buildIssueContextView,
  buildOpenQiJql,
  buildQiIssue,
  buildReviewComment,
  buildSafetyReport,
  buildTrends,
  chooseDefaultSpace,
  clampDays,
  idInJql,
  interpretAssignedWork,
  overlapKeys,
  presentSpaces,
  unavailableFromHttp,
} from '../src/incidents.js';
import { SAMPLE_INCIDENTS, catalogToCsv, findUnsafeSampleText } from '../src/sample-catalog.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('buildIncidentJql defaults to 30 days and filters by label', () => {
  assert.equal(buildIncidentJql({}), 'labels = "clinical-incident" AND created >= -30d ORDER BY created DESC');
});

test('buildIncidentJql ignores unsafe project keys', () => {
  const jql = buildIncidentJql({ projectKey: 'PSI" OR project = X', days: 7 });
  assert.equal(jql.includes('OR project'), false);
  assert.match(jql, /created >= -7d/);
});

test('clampDays maps missing, zero, and 400 onto 30, 30, and 365', () => {
  assert.equal(clampDays(undefined), 30);
  assert.equal(clampDays(0), 30);
  assert.equal(clampDays(400), 365);
  assert.match(buildIncidentJql({ days: 400 }), /created >= -365d/);
});

test('analysePatterns flags recurring categories and open high-priority items', () => {
  const incidents = [
    { key: 'PSI-1', summary: 'Late medication on Ward B', status: 'To Do', priority: 'High', labels: ['medication'] },
    { key: 'PSI-2', summary: 'Duplicate dose on Ward B', status: 'In Progress', priority: 'Medium', labels: ['medication'] },
    { key: 'PSI-3', summary: 'Label mismatch on Ward B', status: 'Done', priority: 'Low', labels: ['medication'] },
    { key: 'PSI-4', summary: 'Fall on Ward B', status: 'To Do', priority: 'Low', labels: ['falls'] },
  ];
  const result = analysePatterns(incidents);
  assert.equal(result.total, 4);
  assert.equal(result.open, 3);
  assert.deepEqual(result.openHighPriority, [
    { key: 'PSI-1', summary: 'Late medication on Ward B', priority: 'High' },
  ]);
  assert.equal(result.recurringPatterns.length, 1);
  assert.equal(result.recurringPatterns[0].category, 'medication');
  assert.deepEqual(result.recurringPatterns[0].keys, ['PSI-1', 'PSI-2', 'PSI-3']);
});

test('Abandoned stays open, and only exact closed names are closed', () => {
  const incidents = [
    { key: 'PSI-1', status: 'Abandoned', priority: 'Low', labels: ['falls'] },
    { key: 'PSI-2', status: 'Not done', priority: 'Low', labels: ['falls'] },
    { key: 'PSI-3', status: 'Done', priority: 'Low', labels: ['falls'] },
    { key: 'PSI-4', status: 'Closed', priority: 'Low', labels: ['falls'] },
    { key: 'PSI-5', status: 'Resolved', priority: 'Low', labels: ['falls'] },
    { key: 'PSI-6', status: 'Canceled', priority: 'Low', labels: ['falls'] },
    { key: 'PSI-7', status: 'Cancelled', priority: 'High', labels: ['falls'] },
  ];
  const result = analysePatterns(incidents);
  assert.equal(result.total, 7);
  assert.equal(result.open, 2);
  assert.deepEqual(
    incidents.filter((item) => !['Done', 'Closed', 'Resolved', 'Canceled', 'Cancelled'].includes(item.status)).map((item) => item.key),
    ['PSI-1', 'PSI-2'],
  );
});

test('two incidents in a category do not recur, and three do', () => {
  const two = [
    { key: 'PSI-1', status: 'To Do', priority: 'Low', labels: ['falls'] },
    { key: 'PSI-2', status: 'To Do', priority: 'Low', labels: ['falls'] },
  ];
  assert.equal(analysePatterns(two).recurringPatterns.length, 0);
  const three = [...two, { key: 'PSI-3', status: 'To Do', priority: 'Low', labels: ['falls'] }];
  const result = analysePatterns(three);
  assert.equal(result.recurringPatterns.length, 1);
  assert.equal(result.recurringPatterns[0].count, 3);
  const uncategorised = [
    { key: 'PSI-4', status: 'To Do', priority: 'Low', labels: [] },
    { key: 'PSI-5', status: 'To Do', priority: 'Low', labels: [] },
    { key: 'PSI-6', status: 'To Do', priority: 'Low', labels: [] },
  ];
  assert.equal(analysePatterns(uncategorised).recurringPatterns.length, 0);
});

test('QI description uses category, count, window, and keys, and drops source descriptions', () => {
  const qi = buildQiIssue({
    category: 'medication',
    count: 3,
    days: 30,
    keys: ['PSI-1', 'PSI-2', 'PSI-3'],
    descriptions: ['Oral medication administered two hours late during shift handover.'],
  });
  assert.equal(qi.summary, 'QI action: review medication (3 in 30 days)');
  assert.match(qi.description, /Category: medication/);
  assert.match(qi.description, /Window: 30 days/);
  assert.match(qi.description, /Count: 3/);
  assert.match(qi.description, /PSI-1, PSI-2, PSI-3/);
  assert.match(qi.description, /Review the process in the next safety huddle/);
  assert.equal(qi.description.includes('Oral medication'), false);
  assert.equal(qi.description.includes('shift handover'), false);
  assert.deepEqual(qi.labels, ['qi-action', 'health-ops-qi', 'medication']);
  assert.equal(
    buildOpenQiJql({ projectKey: 'hops', category: 'medication' }),
    'project = "HOPS" AND labels = "medication" AND (labels = "health-ops-qi" OR labels = "qi-action") AND statusCategory != Done ORDER BY created DESC',
  );
  assert.equal(buildOpenQiJql({ category: 'not-a-category' }), null);
});

test('weekly trend buckets incidents by category and drops dates outside the window', () => {
  const trends = buildTrends(
    [
      { created: '2026-12-01T10:00:00.000Z', labels: ['medication'] },
      { created: '2026-12-02T10:00:00.000Z', labels: ['medication'] },
      { created: '2026-12-08T10:00:00.000Z', labels: ['falls'] },
      { created: '2026-10-01T10:00:00.000Z', labels: ['equipment'] },
    ],
    { days: 30, now: '2026-12-13T00:00:00.000Z' },
  );
  assert.equal(trends.categories.includes('equipment'), false);
  const medication = trends.series.find((point) => point.week === '30 Nov' && point.category === 'medication');
  const falls = trends.series.find((point) => point.week === '7 Dec' && point.category === 'falls');
  assert.equal(medication.count, 2);
  assert.equal(falls.count, 1);
});

test('safety review and report stay on confirmed text and keys', () => {
  const missing = buildReviewComment({ factors: '', actions: 'Check the trolley' });
  assert.match(missing.error, /Confirm the contributing factors/);
  const review = buildReviewComment({
    category: 'medication',
    keys: 'HOPS-1, nope, HOPS-2',
    factors: 'Task and technology: the trolley checklist is easy to skip.',
    actions: 'Ward pharmacist reviews the checklist. Due 20 Dec.',
  });
  assert.match(review.text, /London Protocol/);
  assert.match(review.text, /HOPS-1, HOPS-2/);
  assert.equal(review.text.includes('nope'), false);
  assert.equal(review.text.includes('patient name'), false);

  const report = buildSafetyReport({
    days: 30,
    projectKey: 'hops',
    patterns: {
      total: 4,
      open: 3,
      openHighPriority: [{ key: 'HOPS-1', summary: 'Late medication on Ward B', priority: 'High' }],
      recurringPatterns: [{ category: 'medication', count: 3, keys: ['HOPS-1', 'HOPS-2', 'HOPS-3'] }],
    },
    trends: { weeks: [{ week: '7 Dec', medication: 3 }], categories: ['medication'] },
    qiActions: [{ key: 'HOPS-20', summary: 'QI action: review medication (3 in 30 days)', status: 'To Do' }],
  });
  assert.match(report.title, /HOPS, last 30 days/);
  assert.match(report.text, /HOPS-20/);
  assert.equal(report.text.includes('Oral medication administered'), false);
});

test('adfToText flattens Atlassian Document Format', () => {
  const adf = {
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Patient fell near bed.' }] }],
  };
  assert.equal(adfToText(adf).trim(), 'Patient fell near bed.');
});

test('issue context view model covers a labelled incident and an unlabelled issue', () => {
  const incidents = [
    { key: 'PSI-1', labels: ['medication'], summary: 'Late medication on Ward B' },
    { key: 'PSI-2', labels: ['medication'], summary: 'Duplicate dose on Ward B' },
    { key: 'PSI-3', labels: ['medication'], summary: 'Missed window on Ward B' },
    { key: 'PSI-4', labels: ['falls'], summary: 'Fall on Ward B' },
  ];
  const labelled = buildIssueContextView({
    issue: { key: 'PSI-1', isIncident: true, labels: ['medication'], summary: 'Late medication on Ward B' },
    incidents,
  });
  assert.equal(labelled.isIncident, true);
  assert.equal(labelled.category, 'medication');
  assert.equal(labelled.recurring, true);
  assert.deepEqual(labelled.siblingKeys, ['PSI-2', 'PSI-3']);

  const plain = buildIssueContextView({
    issue: { key: 'PSI-9', isIncident: false, labels: [], summary: 'Prepare the huddle agenda' },
    incidents,
  });
  assert.equal(plain.isIncident, false);
  assert.match(plain.message, /clinical-incident/);
  assert.equal(plain.siblingKeys, undefined);
});

test('sample catalog is a synthetic ward with a recurring medication pattern', () => {
  const medication = SAMPLE_INCIDENTS.filter((row) => row.labels.includes('medication'));
  const closed = new Set(['done', 'closed', 'resolved', 'canceled', 'cancelled']);
  const high = new Set(['highest', 'high', 'critical']);
  assert.ok(medication.length >= 3);
  assert.ok(medication.some((row) => closed.has(row.status.toLowerCase())));
  assert.ok(
    medication.filter((row) => !closed.has(row.status.toLowerCase()) && high.has(row.priority.toLowerCase())).length >= 2,
  );
  assert.ok(SAMPLE_INCIDENTS.some((row) => row.labels.includes('falls')));
  assert.ok(SAMPLE_INCIDENTS.some((row) => row.labels.includes('documentation')));
  for (const row of SAMPLE_INCIDENTS) {
    assert.ok(row.labels.includes('clinical-incident'));
    const problems = findUnsafeSampleText(`${row.summary} ${row.description} ${row.labels.join(' ')}`);
    assert.deepEqual(problems, []);
  }
  const csvPath = path.join(root, 'sample-data', 'incidents.csv');
  assert.equal(readFileSync(csvPath, 'utf8'), catalogToCsv());
});

test('overlap helper intersects incident keys with assigned keys', () => {
  assert.deepEqual(overlapKeys(['PSI-1', 'PSI-2', 'PSI-3'], ['PSI-9', 'PSI-2', 'PSI-2']), ['PSI-2']);
  assert.deepEqual(overlapKeys(['PSI-1'], []), []);
});

test('Teamwork Graph helpers return unavailable without throwing', () => {
  const missing = interpretAssignedWork({
    errors: [{ message: 'Missing scope for ari:cloud:identity::user/abc123' }],
  });
  assert.equal(missing.available, false);
  assert.match(missing.reason, /Missing scope/);
  assert.equal(missing.reason.includes('abc123'), false);

  const http = unavailableFromHttp(403);
  assert.deepEqual(http, { available: false, reason: 'Teamwork Graph query was unavailable (HTTP 403).' });

  const assigned = interpretAssignedWork({
    data: {
      atlassianUserAssignedJiraWorkItems: {
        edges: [
          {
            node: {
              id: 'ari:cloud:jira:site:issue/10001',
              key: 'hops-1',
              summary: 'Medication given late during shift handover on Ward B',
              status: { name: 'To Do' },
            },
          },
          {
            node: {
              id: 'ari:cloud:jira:site:issue/10002',
              summary: 'HOPS-2',
            },
          },
        ],
      },
    },
  });
  assert.equal(assigned.available, true);
  assert.equal(assigned.assigned[0].issueId, '10001');
  assert.equal(assigned.assigned[0].key, 'HOPS-1');
  assert.equal(assigned.assigned[0].summary, 'Medication given late during shift handover on Ward B');
  assert.equal(assigned.assigned[1].key, 'HOPS-2');
  assert.equal(idInJql(['10001', 'drop-me']), 'id in (10001)');
  assert.equal(idInJql(['nope']), null);

  const jira = readFileSync(path.join(root, 'src/jira.js'), 'utf8');
  const query = jira.slice(jira.indexOf('const ASSIGNED_QUERY'), jira.indexOf('async function readBody'));
  assert.match(jira, /const ASSIGNED_OPERATION = 'ayothedoc_assignedWorkItems'/);
  assert.match(query, /query \$\{ASSIGNED_OPERATION\}\(\$userId: ID!\)/);
  assert.match(query, /\bkey\b/);
  assert.match(query, /\bsummary\b/);
  assert.equal(/\btitle\b/.test(query), false);
  const call = jira.slice(jira.indexOf('requestTeamworkGraph('), jira.indexOf('requestTeamworkGraph(') + 280);
  assert.match(call, /ASSIGNED_QUERY/);
  assert.match(call, /ASSIGNED_OPERATION/);
  assert.equal(call.includes('X-Query-Context'), false);
});

test('default Confluence space prefers a quality, safety, or IT operations space', () => {
  const spaces = presentSpaces([
    { id: '1', key: 'ITO', name: 'IT Operations' },
    { id: '2', key: 'qs', name: 'Quality and safety' },
    { id: '3', key: 'not a key', name: 'Ignored' },
    { id: '1', key: 'ITO', name: 'Duplicate' },
  ]);
  assert.deepEqual(
    spaces.map((space) => space.key),
    ['ITO', 'QS'],
  );
  assert.equal(chooseDefaultSpace([{ key: 'TK', name: 'Tally KB' }, { key: 'ITO', name: 'IT Operations' }]).key, 'ITO');
  assert.equal(chooseDefaultSpace(spaces).key, 'QS');
  assert.equal(chooseDefaultSpace([{ key: 'TK', name: 'Tally KB' }, { key: 'OPS', name: 'IT Operations' }]).key, 'OPS');
  assert.equal(chooseDefaultSpace([{ key: 'TK', name: 'Tally KB' }, { key: 'DOCS', name: 'Docs' }]).key, 'TK');
  assert.equal(chooseDefaultSpace([]), null);
  assert.equal(chooseDefaultSpace([{ key: '~712020abc' }]), null);
});

test('account id comes from invocation context, not a caller-supplied field', () => {
  assert.equal(accountIdFromContext({ accountId: '5b10ac8d82e05b22cc7d4ef5' }), '5b10ac8d82e05b22cc7d4ef5');
  assert.equal(
    accountIdFromContext({ principal: { accountId: '712020:1234abcd-1234-1234-1234-123456789abc' } }),
    '712020:1234abcd-1234-1234-1234-123456789abc',
  );
  assert.equal(accountIdFromContext({ accountId: 'not an id' }), '');
  assert.equal(accountIdFromContext({}), '');

  const jira = readFileSync(path.join(root, 'src/jira.js'), 'utf8');
  assert.equal(jira.includes('/rest/api/3/myself'), false);
  const config = readFileSync(path.join(root, 'src/frontend/macro-config.jsx'), 'utf8');
  assert.match(config, /view\.submit\(\{\s*config:\s*\{\s*days,\s*projectKey:\s*projectKey\.trim\(\)\s*\}\s*\}\)/);
});

test('prompt forbids identifiers and drafts a QI action only when asked', () => {
  const prompt = readFileSync(path.join(root, 'resources/prompts/clinical-incident-reviewer.txt'), 'utf8');
  assert.match(prompt, /Never include patient names or other identifying details/);
  assert.match(prompt, /draft-qi-action only after the user asks for a QI action, a follow-up, or a task/);
});

test('manifest wires short function keys, read-only MCP, and the skill tools', () => {
  const manifest = parse(readFileSync(path.join(root, 'manifest.yml'), 'utf8'));
  assert.equal(manifest.app.rovo, undefined);
  assert.equal(manifest.app.runtime.name, 'nodejs26.x');
  assert.equal(manifest.permissions.external, undefined);
  for (const scope of [
    'read:jira-work',
    'write:jira-work',
    'read:graph:issue:jira',
    'read:graph:user:atlassian',
    'read:space:confluence',
    'read:page:confluence',
    'write:page:confluence',
  ]) {
    assert.ok(manifest.permissions.scopes.includes(scope), scope);
  }

  for (const fn of manifest.modules.function) {
    assert.ok(fn.key.length <= 23, fn.key);
    const handler = fn.handler;
    const file = `${handler.slice(0, handler.lastIndexOf('.'))}.js`;
    assert.equal(existsSync(path.join(root, 'src', file)), true, file);
  }

  const actions = manifest.modules.action;
  const getActions = actions.filter((action) => action.actionVerb === 'GET').map((action) => action.key);
  const mcpTools = manifest.modules['rovo:mcp'][0].tools;
  for (const tool of mcpTools) assert.ok(getActions.includes(tool), tool);
  assert.equal(mcpTools.includes('draft-qi-action'), false);
  assert.equal(mcpTools.includes('record-safety-review'), false);
  assert.equal(mcpTools.includes('seed-incidents'), false);
  assert.equal(actions.some((action) => action.key === 'draft-qi-action' && action.actionVerb === 'CREATE'), true);
  assert.equal(actions.some((action) => action.key === 'record-safety-review' && action.actionVerb === 'CREATE'), true);

  const agent = manifest.modules['rovo:agent'][0];
  for (const key of [...getActions, 'draft-qi-action', 'record-safety-review']) assert.ok(agent.actions.includes(key), key);
  for (const starter of agent.conversationStarters) assert.ok(starter.length <= 85, starter);
  assert.ok(agent.name.length <= 30);

  for (const skillModule of manifest.modules['rovo:skill']) {
    const skill = readFileSync(path.join(root, skillModule.source.dir, 'SKILL.md'), 'utf8');
    const allowed = skill.match(/allowed-tools:\s*(.+)/)[1].trim().split(/\s+/);
    assert.deepEqual(allowed, skillModule.dependencies.tools);
    assert.equal(skill.match(/name:\s*(\S+)/)[1], skillModule.key);
    const description = skill.match(/description:\s*(.+)/)[1].trim();
    assert.ok(description.length >= 50, skillModule.key);
    assert.ok(skillModule.key.length <= 55, skillModule.key);
  }
  const guided = readFileSync(path.join(root, 'skills/guided-safety-review/SKILL.md'), 'utf8');
  assert.match(guided, /record-safety-review` only after/);
  assert.ok(existsSync(path.join(root, 'src/frontend/index.jsx')));
  assert.ok(existsSync(path.join(root, 'src/frontend/macro-config.jsx')));
});
