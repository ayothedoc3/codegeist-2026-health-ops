import Resolver from '@forge/resolver';
import { draftQiAction, getClinicalIncidents, getIncidentDetails, getSafetyContext, seedSampleWard } from '../actions/incidents.js';
import { analysePatterns, buildIssueContextView, clampDays, safeProjectKey } from '../incidents.js';

const resolver = new Resolver();

function rejected(result, fallback) {
  if (result?.error) return { ok: false, error: result.error };
  if (!result) return { ok: false, error: fallback };
  return null;
}

resolver.define('getDashboard', async ({ payload, context }) => {
  const params = { days: payload?.days, projectKey: payload?.projectKey };
  const list = await getClinicalIncidents(params);
  const failed = rejected(list, 'Jira search failed.');
  if (failed) return failed;
  const graph = await getSafetyContext(params, context);
  const requested = typeof payload?.projectKey === 'string' ? payload.projectKey.trim() : '';
  return {
    ok: true,
    jql: list.jql,
    days: clampDays(payload?.days),
    projectKey: safeProjectKey(payload?.projectKey),
    projectKeyIgnored: Boolean(requested && !safeProjectKey(payload?.projectKey)),
    incidents: list.incidents,
    patterns: analysePatterns(list.incidents),
    graph,
  };
});

resolver.define('getIssueContext', async ({ payload }) => {
  const detail = await getIncidentDetails({ issueKey: payload?.issueKey });
  const failed = rejected(detail, 'Could not load this issue.');
  if (failed) return failed;
  const list = await getClinicalIncidents({ days: payload?.days || 30, projectKey: payload?.projectKey });
  const listFailed = rejected(list, 'Jira search failed.');
  if (listFailed) return listFailed;
  return {
    ok: true,
    days: clampDays(payload?.days || 30),
    ...buildIssueContextView({ issue: detail, incidents: list.incidents }),
  };
});

resolver.define('seedSampleWard', async ({ payload, context }) => {
  const result = await seedSampleWard(payload || {}, context);
  const failed = rejected(result, 'Could not load the sample ward.');
  if (failed) {
    return {
      ...failed,
      created: result?.created || [],
      skipped: result?.skipped || [],
      warnings: result?.warnings || [],
    };
  }
  return { ok: true, ...result };
});

resolver.define('draftQiAction', async ({ payload }) => {
  const result = await draftQiAction(payload || {});
  const failed = rejected(result, 'Could not draft the QI action.');
  if (failed) return failed;
  return { ok: true, ...result };
});

export const handler = resolver.getDefinitions();
