import Resolver from '@forge/resolver';
import { analysePatterns, fetchIncidents } from '../incidents.js';

const resolver = new Resolver();

resolver.define('getDashboard', async ({ payload }) => {
  try {
    const { incidents } = await fetchIncidents({ days: payload?.days, projectKey: payload?.projectKey });
    return { ok: true, incidents, patterns: analysePatterns(incidents) };
  } catch (error) {
    return { ok: false, error: error.message };
  }
});

export const handler = resolver.getDefinitions();
