import resolverModule from '@forge/resolver';

// @forge/resolver is CommonJS and sets exports.default = Resolver. Under Node's
// ESM/CJS interop (and the Forge Node bundler) the default import is the whole
// module.exports object, so "new Resolver()" threw "is not a constructor".
// Unwrap .default until the class is found; accept a direct class export too.
function resolveResolverClass(mod) {
  let current = mod;
  for (let depth = 0; depth < 3 && typeof current !== 'function'; depth += 1) {
    current = current?.default;
  }
  if (typeof current !== 'function') {
    throw new Error('Could not find the Resolver class in @forge/resolver.');
  }
  return current;
}

export const Resolver = resolveResolverClass(resolverModule);
import {
  draftQiAction,
  getClinicalIncidents,
  getIncidentDetails,
  getSafetyContext,
  listQiActions,
  listSpaces as loadSpaces,
  previewQiAction,
  publishSafetyReport,
  seedSampleWard,
} from '../actions/incidents.js';
import { analysePatterns, buildIssueContextView, buildTrends, clampDays, safeProjectKey } from '../incidents.js';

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
  const qi = await listQiActions(params);
  const requested = typeof payload?.projectKey === 'string' ? payload.projectKey.trim() : '';
  const days = clampDays(payload?.days);
  return {
    ok: true,
    jql: list.jql,
    days,
    projectKey: safeProjectKey(payload?.projectKey),
    projectKeyIgnored: Boolean(requested && !safeProjectKey(payload?.projectKey)),
    incidents: list.incidents,
    patterns: analysePatterns(list.incidents),
    trends: buildTrends(list.incidents, { days }),
    qiActions: qi?.qiActions || [],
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

resolver.define('previewQiAction', async ({ payload }) => {
  const result = await previewQiAction(payload || {});
  const failed = rejected(result, 'Could not prepare the QI draft.');
  if (failed) return failed;
  return { ok: true, ...result };
});

resolver.define('draftQiAction', async ({ payload }) => {
  const result = await draftQiAction(payload || {});
  const failed = rejected(result, 'Could not draft the QI action.');
  if (failed) return failed;
  return { ok: true, ...result };
});

resolver.define('listSpaces', async () => {
  const result = await loadSpaces();
  const failed = rejected(result, 'Could not list Confluence spaces.');
  if (failed) return failed;
  return { ok: true, ...result };
});

resolver.define('createSafetyReport', async ({ payload }) => {
  const result = await publishSafetyReport(payload || {});
  const failed = rejected(result, 'Could not create the safety report.');
  if (failed) return failed;
  return { ok: true, ...result };
});

export const handler = resolver.getDefinitions();
