---
name: clinical-incident-review
description: Review clinical and patient-safety incidents tracked in Jira. Use when a quality team asks for a summary, recurring patterns, open high-priority incidents, assigned work from Teamwork Graph, or a QI follow-up.
allowed-tools: get-clinical-incidents get-incident-patterns get-incident-details get-safety-context draft-qi-action
---

# Clinical incident review

## When to use
Use this skill when the user asks about clinical incidents, patient-safety events, or a
quality-improvement follow-up for incidents recorded in Jira.

## Steps
1. Decide the scope. If the user names a time window, convert it to `days`; otherwise use 30 days.
   If they name a Jira project, pass `projectKey`.
2. For an overview or a list, call `get-clinical-incidents`.
3. For patterns or trends, call `get-incident-patterns`. Treat a category with 3 or more incidents
   as recurring. Read `category`, `count`, and `keys` from `recurringPatterns`.
4. For one named issue key, call `get-incident-details`. Do not call it to scan the list.
5. When the user asks what is assigned to them, or what Teamwork Graph already has, call
   `get-safety-context`.
6. Call `draft-qi-action` only after the user asks for a QI action, a follow-up, or a task.
   Name the category first. The tool recomputes the pattern. Do not send incident descriptions.
   If an open QI issue already exists, tell the user its key instead of asking for another one.
7. For a root-cause review, use the guided safety review skill. Do not write a comment until the
   user confirms the factors and the actions.

## Output format
- **Overview:** number of incidents, how many are open, how many open and high priority.
- **Key patterns:** recurring categories, with counts and issue keys.
- **Open high-priority items:** issue key, priority, and one-line summary from the tool.
- **Suggested next step:** an operational quality-improvement action, such as reviewing the process
  in the next safety huddle. Do not give clinical advice about a person.

## Guardrails
- Only use data returned by the tools. Never invent incidents or numbers.
- Never include patient names or other identifying details. Refer to incidents by issue key.
- Quote a description only when the user asked about that one issue.
- If a tool returns `error` or `available: false`, say what failed and keep going with the rest.
