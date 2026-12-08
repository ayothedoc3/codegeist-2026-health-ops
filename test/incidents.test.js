import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analysePatterns, buildIncidentJql, adfToText } from '../src/incidents.js';

test('buildIncidentJql defaults to 30 days and filters by label', () => {
  assert.equal(buildIncidentJql({}), 'labels = "clinical-incident" AND created >= -30d ORDER BY created DESC');
});

test('buildIncidentJql ignores unsafe project keys', () => {
  const jql = buildIncidentJql({ projectKey: 'PSI" OR project = X', days: 7 });
  assert.ok(!jql.includes('OR project'));
  assert.match(jql, /created >= -7d/);
});

test('analysePatterns flags recurring categories and open high-priority items', () => {
  const incidents = [
    { key: 'PSI-1', status: 'To Do', priority: 'High', labels: ['medication'] },
    { key: 'PSI-2', status: 'In Progress', priority: 'Medium', labels: ['medication'] },
    { key: 'PSI-3', status: 'Done', priority: 'Low', labels: ['medication'] },
    { key: 'PSI-4', status: 'To Do', priority: 'Low', labels: ['falls'] },
  ];
  const result = analysePatterns(incidents);
  assert.equal(result.total, 4);
  assert.equal(result.open, 3);
  assert.deepEqual(result.openHighPriority, ['PSI-1']);
  assert.equal(result.recurringPatterns.length, 1);
});

test('adfToText flattens Atlassian Document Format', () => {
  const adf = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Patient fell near bed.' }] }] };
  assert.equal(adfToText(adf).trim(), 'Patient fell near bed.');
});
