---
name: clinical-incident-review
description: Review clinical and patient-safety incidents tracked in Jira. Use when a healthcare quality team asks for an incident summary, recurring patterns, open high-priority incidents, or details of one incident.
allowed-tools: get-clinical-incidents get-incident-patterns get-incident-details
---

# Clinical incident review

## When to use
Use this skill when the user asks about clinical incidents, patient-safety events, adverse events,
or quality-improvement follow-up for incidents recorded in Jira.

## Steps
1. Decide the scope: if the user names a time window (e.g. "last week"), convert it to `days`;
   otherwise use 30 days. If they name a Jira project, pass `projectKey`.
2. For an **overview or summary**, call `get-clinical-incidents`.
3. For **patterns or trends**, call `get-incident-patterns`. Treat a category with 3 or more
   incidents as a recurring pattern worth reviewing.
4. For **one incident**, call `get-incident-details` with its `issueKey`.

## Output format
- **Overview:** number of incidents, how many are open, how many open and high priority.
- **Key patterns:** recurring categories, with counts and example issue keys.
- **Open high-priority items:** list issue keys and one-line summaries.
- **Suggested next steps:** operational quality-improvement actions (e.g. review a process,
  schedule a root-cause analysis meeting). Do not give clinical advice about individual patients.

## Guardrails
- Only use data returned by the tools. Never invent incidents or numbers.
- Do not include patient names or identifying details; refer to incidents by issue key.
- If a tool returns an `error`, tell the user what failed and suggest checking project access.
