import { analysePatterns, fetchIncidentDetails, fetchIncidents } from '../incidents.js';

// Rovo action payloads contain the declared inputs plus a `context` object.
const inputsOf = (payload = {}) => payload;

export async function getClinicalIncidents(payload) {
  const { days, projectKey } = inputsOf(payload);
  try {
    return await fetchIncidents({ days, projectKey });
  } catch (error) {
    return { error: error.message };
  }
}

export async function getIncidentPatterns(payload) {
  const { days, projectKey } = inputsOf(payload);
  try {
    const { jql, incidents } = await fetchIncidents({ days, projectKey });
    return { jql, ...analysePatterns(incidents) };
  } catch (error) {
    return { error: error.message };
  }
}

export async function getIncidentDetails(payload) {
  const issueKey = inputsOf(payload).issueKey || payload?.context?.jira?.issueKey;
  try {
    return await fetchIncidentDetails(issueKey);
  } catch (error) {
    return { error: error.message };
  }
}
