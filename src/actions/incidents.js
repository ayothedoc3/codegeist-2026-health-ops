import { accountIdFromContext, analysePatterns, publicError } from '../incidents.js';
import {
  createSafetyReport,
  draftQiIssue,
  fetchIncidentDetails,
  fetchIncidents,
  fetchOpenQiActions,
  listConfluenceSpaces,
  previewQiIssue,
  readSafetyContext,
  recordSafetyReview,
  seedSampleWard as createSampleWard,
} from '../jira.js';

// Rovo sends declared inputs on the payload, sometimes nested under `inputs`.
function inputsOf(payload = {}) {
  const nested = payload?.inputs && typeof payload.inputs === 'object' ? payload.inputs : {};
  return { ...nested, ...(payload || {}) };
}

function optedIn(value) {
  return value === true || value === 'true' || value === 1;
}

export async function getClinicalIncidents(payload) {
  const { days, projectKey } = inputsOf(payload);
  try {
    return await fetchIncidents({ days, projectKey });
  } catch (error) {
    return { error: publicError(error) };
  }
}

export async function getIncidentPatterns(payload) {
  const { days, projectKey } = inputsOf(payload);
  try {
    const { jql, incidents } = await fetchIncidents({ days, projectKey });
    return { jql, ...analysePatterns(incidents) };
  } catch (error) {
    return { error: publicError(error) };
  }
}

export async function getIncidentDetails(payload) {
  const inputs = inputsOf(payload);
  const issueKey = inputs.issueKey || payload?.context?.jira?.issueKey;
  try {
    return await fetchIncidentDetails(issueKey);
  } catch (error) {
    return { error: publicError(error) };
  }
}

export async function getSafetyContext(payload, context) {
  const { days, projectKey } = inputsOf(payload);
  try {
    return await readSafetyContext({ days, projectKey, accountId: accountIdFromContext(context) });
  } catch (error) {
    return { available: false, reason: publicError(error) };
  }
}

export async function draftQiAction(payload) {
  const { category, days, projectKey, allowDuplicate } = inputsOf(payload);
  try {
    return await draftQiIssue({ category, days, projectKey, allowDuplicate: optedIn(allowDuplicate) });
  } catch (error) {
    return { error: publicError(error) };
  }
}

export async function previewQiAction(payload) {
  const { category, days, projectKey } = inputsOf(payload);
  try {
    return await previewQiIssue({ category, days, projectKey });
  } catch (error) {
    return { error: publicError(error) };
  }
}

export async function recordReview(payload) {
  const { issueKey, category, keys, factors, actions } = inputsOf(payload);
  try {
    return await recordSafetyReview({ issueKey, category, keys, factors, actions });
  } catch (error) {
    return { error: publicError(error) };
  }
}

export async function listSpaces() {
  try {
    return await listConfluenceSpaces();
  } catch (error) {
    return { error: publicError(error) };
  }
}

export async function publishSafetyReport(payload) {
  const { days, projectKey, spaceKey, allowAnother } = inputsOf(payload);
  try {
    return await createSafetyReport({ days, projectKey, spaceKey, allowAnother: optedIn(allowAnother) });
  } catch (error) {
    return { error: publicError(error) };
  }
}

export async function listQiActions(payload) {
  const { projectKey } = inputsOf(payload);
  try {
    return { qiActions: await fetchOpenQiActions({ projectKey }) };
  } catch (error) {
    return { error: publicError(error) };
  }
}

export async function seedSampleWard(payload, context) {
  const { projectKey } = inputsOf(payload);
  try {
    return await createSampleWard({ projectKey, accountId: accountIdFromContext(context) });
  } catch (error) {
    return { error: publicError(error) };
  }
}
