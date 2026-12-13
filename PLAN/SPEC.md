# Health Ops specification

This is the contract for the coding agent. Keep the starter's domain model and extend it. The pure functions in `src/incidents.js`, the three read actions, the Rovo prompt, and the skill are the core. UI Kit stays. Custom UI is unnecessary.

Schema check on 10 Dec 2026, `@forge/cli` 16.1.0, Ajv against `@forge/manifest/out/schema/manifest-schema.json`: with `app.rovo` removed, the current manifest is valid. Details are in [Manifest findings](#manifest-findings).

## Features

1. **Safety desk** (`jira:globalPage`). Window of 7, 30, or 90 days. Optional project key. Counts for total, open, and open high-priority. A card per recurring category. A table of incidents. A button to load the sample ward. A button on each recurring pattern to draft a QI action.
2. **Issue context** (`jira:issueContext`). On a `clinical-incident` issue: category, whether that category is currently recurring, and the sibling issue keys. The same draft button. On any other issue: a short explanation of the label convention.
3. **Huddle brief** (Confluence `macro`). The same counts, patterns, and open high-priority keys, for the weekly meeting page. Window and optional project key are macro config or, if config is awkward, fixed at 30 days with a sentence that says so.
4. **Sample ward.** Creates the synthetic incidents as the current user, in a project the user chooses, assigned to that user. Idempotent. The CSV remains a manual fallback.
5. **QI action.** Creates one Jira issue for a recurring category. Summary and description contain the category, the window, the count, and the issue keys. They do not contain incident descriptions.
6. **Rovo agent, skill, and MCP.** The agent and the skill can list incidents, compute patterns, open one incident, read the graph context, and draft a QI action when the user asks. MCP exposes the read tools only.
7. **Teamwork Graph read.** A curated query returns Jira work assigned to the current user. The desk highlights the overlap with clinical incidents. A graph failure shows a message and leaves the rest of the desk usable.

## User flows

### Judge, first five minutes

1. Install the production app on Jira and Confluence on the Codegeist developer site (see [DEPLOY.md](DEPLOY.md)).
2. Open Jira → Apps → Health Ops.
3. Choose the demo project and click **Load sample ward**.
4. See the medication pattern (3 or more) and the open high-priority count.
5. Click **Draft QI action** on that pattern. Open the new issue and see keys and counts.
6. Open one sample incident. The context panel lists the sibling keys.
7. In Confluence, insert the **Safety huddle brief** macro on a page.
8. In Rovo Chat, ask "Are there recurring incident patterns we should investigate?"

### Quality lead, weekly

1. Open the desk on Monday, window 7 days, their project.
2. Read the recurring cards. Open the highest-priority siblings from the issue context.
3. Draft one QI action for the category they will discuss.
4. Insert or refresh the huddle brief on the meeting page.
5. Ask Rovo for the open high-priority list if they are not at the desk.

### Empty and error states

- No matching issues: explain the `clinical-incident` label and the category labels, and show **Load sample ward**.
- Jira search fails: show the status and a short reason. Do not show a stack trace.
- Teamwork Graph fails or returns nothing: the incident counts still render. The graph section says the query was unavailable or returned no assigned work.
- The issue context is opened on a non-incident: explain the label. Do not call it an error.
- Draft or seed fails because the project has no usable issue type: say so and leave the existing issues untouched.

## Forge modules

| Module | Key | Role |
| --- | --- | --- |
| `jira:globalPage` | `health-ops-dashboard` | Safety desk. CLI 16.1.0 allows a title up to 255 characters. Use `Health Ops`. |
| `jira:issueContext` | `incident-context` | Issue view. `jira:issuePanel` is also in the CLI 16.1.0 schema; use `jira:issueContext` unless lint or the issue view shows that context never renders, then switch to the panel. |
| `macro` | `safety-huddle-brief` | Confluence huddle brief. |
| `function` | see below | Resolver and action handlers. |
| `action` | existing three, plus two | Rovo tools. |
| `rovo:agent` | `health-ops-agent` | Clinical Incident Reviewer. |
| `rovo:skill` | `clinical-incident-review` | Playbook. `source.dir` is `skills/clinical-incident-review`. |
| `rovo:mcp` | `health-ops-mcp` | Read tools only. At most one MCP module. |
| `graph:connector` | none in the required build | Stretch milestone M8 only. |

UI Kit, `render: native`. One resolver (`resolver.define` per method) can serve the desk, the issue context, and the macro. One resource can switch on `context.extension.type` (`jira:globalPage`, `jira:issueContext`, `macro`). Split resources only if that context is missing at runtime.

Suggested function keys, all within 23 characters:

| Key | Handler |
| --- | --- |
| `resolver` | `resolvers/index.handler` |
| `list-incidents` | `actions/incidents.getClinicalIncidents` |
| `patterns` | `actions/incidents.getIncidentPatterns` |
| `incident-detail` | `actions/incidents.getIncidentDetails` |
| `draft-qi` | `actions/incidents.draftQiAction` |
| `graph-context` | `actions/incidents.getSafetyContext` |
| `seed-incidents` | `actions/incidents.seedSampleWard` |

The seed and draft handlers exist so the UI buttons and the Rovo actions share one implementation. The resolver methods call those functions. They do not duplicate the Jira calls.

## Manifest outline

`app.id` is added by `forge register`. Leave it absent until the owner runs that command, then commit the id. It is not a secret.

```yaml
modules:
  jira:globalPage:
    - key: health-ops-dashboard
      title: Health Ops
      resource: frontend
      render: native
      resolver:
        function: resolver
  jira:issueContext:
    - key: incident-context
      title: Incident pattern
      resource: frontend
      render: native
      resolver:
        function: resolver
  macro:
    - key: safety-huddle-brief
      title: Safety huddle brief
      resource: frontend
      render: native
      resolver:
        function: resolver
  function:
    - key: resolver
      handler: resolvers/index.handler
    - key: list-incidents
      handler: actions/incidents.getClinicalIncidents
    - key: patterns
      handler: actions/incidents.getIncidentPatterns
    - key: incident-detail
      handler: actions/incidents.getIncidentDetails
    - key: draft-qi
      handler: actions/incidents.draftQiAction
    - key: graph-context
      handler: actions/incidents.getSafetyContext
    - key: seed-incidents
      handler: actions/incidents.seedSampleWard
  action:
    - key: get-clinical-incidents
      function: list-incidents
      actionVerb: GET
    - key: get-incident-patterns
      function: patterns
      actionVerb: GET
    - key: get-incident-details
      function: incident-detail
      actionVerb: GET
    - key: get-safety-context
      function: graph-context
      actionVerb: GET
    - key: draft-qi-action
      function: draft-qi
      actionVerb: CREATE
  rovo:agent:
    - key: health-ops-agent
      name: Clinical Incident Reviewer
      prompt: resource:agent-prompts;clinical-incident-reviewer.txt
      actions:
        - get-clinical-incidents
        - get-incident-patterns
        - get-incident-details
        - get-safety-context
        - draft-qi-action
      skills:
        - clinical-incident-review
  rovo:skill:
    - key: clinical-incident-review
      source:
        dir: skills/clinical-incident-review
      dependencies:
        tools:
          - get-clinical-incidents
          - get-incident-patterns
          - get-incident-details
          - get-safety-context
          - draft-qi-action
  rovo:mcp:
    - key: health-ops-mcp
      name: Health Ops MCP
      tools:
        - get-clinical-incidents
        - get-incident-patterns
        - get-incident-details
        - get-safety-context
resources:
  - key: frontend
    path: src/frontend/index.jsx
  - key: agent-prompts
    path: resources/prompts
permissions:
  scopes:
    - read:jira-work
    - write:jira-work
app:
  runtime:
    name: nodejs26.x
```

Each action still needs `name`, `description`, and `inputs` (every input has `title`, `type`, `required`, and `description`). Types are `string`, `integer`, `number`, or `boolean`. The outline above omits those fields only for length. Copy the existing input style.

`draft-qi-action` inputs: `category` (string, required), `days` (integer, optional), `projectKey` (string, optional). The handler recomputes the pattern and creates the issue from that result. It does not trust a client-supplied description.

`get-safety-context` inputs: `days` (integer, optional), `projectKey` (string, optional).

MCP omits `draft-qi-action` and `seed-incidents`. A third-party MCP client must not create issues. Drafting stays on the desk button and on the Rovo agent, where the user is in the conversation.

Agent name "Clinical Incident Reviewer" is 26 characters (maximum 30). MCP name "Health Ops MCP" is 14 (maximum 30). Conversation starters are maximum 85 characters in the CLI 16.1.0 schema. The three current starters are 50, 60, and 45. Add "Draft a QI action for the recurring category" (44). Keep the British spelling "Summarise" so the starters match the existing prompt.

### `app.rovo`, ready to paste

Public docs (manifest reference, updated 4 Dec 2026) require this block when `rovo:skill` or `rovo:mcp` is present, and deploys without it are blocked from 5 January 2027. Judging starts that day. Rechecked 13 Dec 2026 against `@forge/manifest` 13.10.0: `AppSchema.additionalProperties` is false and the properties are `description`, `id`, `runtime`, `compatibility`, `access`, `licensing`, `features`, `connect`, `storage`, and `package`. `rovo` is not among them, so `npm run lint` rejects the block. Leave it out until that check accepts it, then add it under the existing `app:` key (keep `id` and `runtime`):

```yaml
app:
  rovo:
    tag: hops
    description: Review clinical incidents in Jira and flag patient-safety patterns
    keywords:
      - clinical-incidents
      - patient-safety
      - quality
```

Checked lengths: tag 4 (max 8), description 66 (max 100), keyword characters 18 + 15 + 6 = 39 (max 50 combined). Skill names `clinical-incident-review` (24) and `guided-safety-review` (20) are under the 55-character limit and match their directory names. `SKILL.md` `allowed-tools` must list every key in `dependencies.tools`.

Re-check `npm view @forge/cli version` at the start of implementation and again before the production deploy. Add the block on the first CLI that accepts it. An app deployed in December without the block keeps running for judges. A deploy that includes the block before the CLI accepts it cannot ship.

## Manifest findings

Verified 10 Dec 2026 with `@forge/cli` 16.1.0 and Ajv on `manifest-schema.json`.

| Item | Result |
| --- | --- |
| `app.rovo` | Invalid on this CLI. It is the only schema error once a temporary `app.id` is present. The id used for that check was not committed. |
| `app.id` | Required by `AppSchema`. Absent until `forge register`, which is correct. `forge lint` without an id stops at "Register your app". `forge lint` with an id then requires `forge login`. Offline validation is Ajv against the schema shipped inside the CLI. |
| `nodejs26.x` | Valid. The runtime enum includes `nodejs20.x`, `nodejs22.x`, `nodejs24.x`, and `nodejs26.x`. |
| Actions, skill, MCP, agent, resource path, prompt `resource:agent-prompts;clinical-incident-reviewer.txt` | Valid. |
| Function keys `get-clinical-incidents-fn` (25) and `get-incident-patterns-fn` (24) | Accepted by this schema. `ModuleKeySchema` has a pattern and no `maxLength`. The Function module docs still say 23 characters. Shorten keys when editing the manifest so a later checker cannot fail the deploy. `get-incident-details-fn` is exactly 23. |
| Teamwork Graph | Not declared. The bonus is unmet until the curated read ships. |
| Scopes | `read:jira-work` only. Seed and QI draft need `write:jira-work`. |

`forge lint` is still the owner's check after login. Ajv is the check the coding agent can run with no Atlassian account.

## Data model

Jira issues are the only record. Forge storage is unused.

| Convention | Value |
| --- | --- |
| Incident label | `clinical-incident` |
| Sample label | `health-ops-sample` |
| QI label | `qi-action` |
| Category labels | `medication`, `falls`, `documentation`, `infection-control`, `equipment`, `communication` |
| Recurrence | A category with 3 or more incidents in the window. `uncategorised` never counts. |
| Open | Status name is exactly one of `Done`, `Closed`, `Resolved`, `Canceled`, `Cancelled` (case insensitive) → closed. Everything else is open. |
| High priority | Priority name matches `highest`, `high`, or `critical`. |
| Window | Integer days, default 30, clamped to 1–365. |
| Project key | Optional. Accept only `^[A-Z][A-Z0-9_]{0,20}$`. Ignore anything else. |

The current closed-status test is `/done|closed|resolved/i`. That treats **Abandoned** as closed because `done` is a substring. Replace it with an exact status-name set, and add a unit test for Abandoned.

JQL shape stays:

```text
project = "PSI" AND labels = "clinical-incident" AND created >= -30d ORDER BY created DESC
```

Search with `POST /rest/api/3/search/jql` as the current user, following `nextPageToken` until `isLast` or 500 issues. The removed `GET /rest/api/3/search` endpoint stays unused.

List payloads include `key`, `summary`, `status`, `priority`, category labels, and `created`. They omit `description`. `get-incident-details` may return the description and the last few comment bodies, because the user asked for one issue. The prompt tells the agent to cite the issue key and to keep identifiers out of the answer.

### QI issue

- Summary: `QI action: review {category} ({count} in {days} days)`
- Description: the issue keys, the counts, and one operational next step such as "Review the process in the next safety huddle."
- Labels: `qi-action` and the category
- Issue type: `Task` when the project has it, otherwise the first non-subtask type from the project's createmeta
- Link: `Relates` to each source issue when that link type exists. A missing link type still returns the created key.

### Sample ward

Extend `sample-data/incidents.csv` and use the same rows from the seeder. About 10 rows is enough.

Requirements for the set:

- At least 3 `medication` incidents, at least 2 of them open and high priority, and at least 1 `medication` incident in a closed status, so total and open differ.
- At least one row each for `falls` and `documentation`, below the recurrence bar.
- Every row has label `clinical-incident`. The seeder also adds `health-ops-sample`.
- Summaries and descriptions are synthetic operational sentences. Ward names such as "Ward B" are fine.
- No person names, initials, emails, phone numbers, record numbers, dates of birth, addresses, or national identifiers.
- No field that looks like an MRN (`MRN`, long digit strings, `@`).

The seeder:

1. Reads the current user's account id from the Forge invocation context. Resolvers expose `context.accountId`. Actions expose `context.principal.accountId`. `GET /rest/api/3/myself` is not used, because that route needs `read:jira-user`.
2. Requires a project key from the desk.
3. Searches `labels = "health-ops-sample"` in that project.
4. Creates only rows whose summary is not already present.
5. Assigns the current user, so the Teamwork Graph assigned-work query can overlap the sample.
6. Returns created keys and skipped summaries.

CSV import stays documented for a site where the button cannot create issues. Columns: Summary, Issue Type, Status, Priority, Labels, Description. Map them explicitly in the Jira importer. Status and priority names must exist on the site (`Highest`, `High`, `Medium`, `Low`, `To Do`, `In Progress`, `Done`).

## Rovo

### Agent

Prompt file: `resources/prompts/clinical-incident-reviewer.txt`. Keep the current rules and add:

- Call `get-incident-patterns` for trends and `get-clinical-incidents` for a list. Call `get-incident-details` only for a named issue key.
- Call `get-safety-context` when the user asks what Teamwork Graph already has, or which incidents are assigned to them.
- Call `draft-qi-action` only after the user asks for a QI action, a follow-up, or a task. Name the category first.
- Structure answers as overview, key patterns, open high-priority items, suggested next step.
- Cite issue keys. Quote a description only when the user asked about that one issue.
- If a tool returns `error` or `available: false`, say what failed.

### Skill

Update `skills/clinical-incident-review/SKILL.md`. `name` stays `clinical-incident-review`. Description stays over 50 characters and says when to use the skill. `allowed-tools` lists the five action keys, matching `dependencies.tools`. Steps follow the agent rules above. The output format stays operational. The guardrail section stays: tool data only, issue keys, no clinical judgement about a person.

### MCP

Tools: the four GET actions. Name stays `Health Ops MCP`. A judge can see the tools in Rovo Studio. A third-party MCP demo is optional and is not required for the video.

### Action results

Return JSON the agent can read:

- Success list: `{ jql, count, incidents }`
- Patterns: `{ jql, total, open, openHighPriority, byCategory, byPriority, byStatus, recurringPatterns }`
- `openHighPriority` items should include `key`, `summary`, and `priority`, not keys alone, so the agent can answer without a second call.
- Details: the simplified issue, `description`, and up to 5 comment texts, or `{ error }`
- Graph: `{ available: true, assigned: [...], overlapKeys: [...] }` or `{ available: false, reason }`
- Draft: `{ key, summary }` or `{ error }`

Handlers catch Jira and graph errors and return `{ error: message }`. They do not throw into Rovo.

## Teamwork Graph

Required path (milestone M7):

1. Account id from the Forge invocation context, the same source the seeder uses.
2. User ARI: `ari:cloud:identity::user/{accountId}`.
3. Curated query `atlassianUserAssignedJiraWorkItems(userId, first: 25)` via `api.asUser().requestTeamworkGraph`. Name the operation `ayothedoc_assignedWorkItems` in the query and pass that string as the `operationName` argument. The required shape is `[company]_[operation]`, company at least 3 characters, operation at least 4, total at most 100. `@forge/api` puts `operationName` on the JSON body and sets `X-Query-Context` from the runtime context ARI. Request `id`, `key`, `summary`, and `status.name`. `JiraWorkItem` has no `title` field. A live call on 13 Dec 2026 failed with `FieldUndefined@[atlassianUserAssignedJiraWorkItems/edges/node/title]`, then with the operation-name rule when the query was named `healthOpsAssignedWork` (no underscore). Object fields: [Jira work item](https://developer.atlassian.com/platform/teamwork-graph/api-reference/object-types/JiraWorkItem/).
4. Intersect the result with the clinical-incident keys already loaded for the desk.
5. Show "Assigned to you in Teamwork Graph" with the overlap count and the keys.

`first` above 25 is an error. Raw `cypherQuery` is unavailable to new apps. Do not register a persisted Cypher query unless no curated field can return Jira work items. Confirm the field against the live catalog when implementing; the catalog published for this plan lists `atlassianUserAssignedJiraWorkItems`. New apps call curated fields or a saved query. Docs: [Curated queries](https://developer.atlassian.com/platform/teamwork-graph/curated-queries/) and [Call the Teamwork Graph API](https://developer.atlassian.com/platform/forge/call-the-teamwork-graph-api/).

Add only the scopes that page lists for the object types in the query, then `forge install --upgrade`. Start from `read:jira-work`. If the call returns a scope error, add the named scope and upgrade. Record the final scope list in the README.

### Stretch connector (M8)

Build this only after M7 works and the date is still on or before 16 Dec 2026. The connector admin flow is easy to get wrong, and the bonus is already met by the read.

If built, `graph:connector` in CLI 16.1.0 requires `key`, `name`, `icons.light`, `icons.dark`, `objectTypes` (min 1, from the fixed enum), and `datasource`. `datasource` requires `onConnectionChange.function` and, when `formConfiguration` is present, `form` plus `validateConnection.function`. There is no "safety pattern" object type. The honest optional object is `atlassian:document`: a short huddle brief associated to issue keys. The form has one non-secret field, `registerName`. `validateConnection` succeeds when that string is non-empty and does not call the network. Scopes from the connector tutorial, only if this milestone is built: `read:object:jira`, `write:object:jira`, `delete:object:jira`. No API key, no external fetch, no egress entry.

## Permissions and products

- `read:jira-work` for search and project createmeta.
- `write:jira-work` for sample issues, the QI issue, and issue links.
- Graph scopes only as the query docs require.
- No egress. No `@forge/llm` and no remote model.
- Install on **Jira** and **Confluence** on the same site. The macro resolver calls Jira as the current user. If that call fails on Confluence, show the error on the macro and keep the Jira desk as the demo path. Do not add a second data source to paper over it.

## Tests

`npm test` with `node --test`. Extend `test/incidents.test.js`. Keep the existing JQL, unsafe project key, recurrence, and ADF cases.

Add:

- Abandoned (and any status that merely contains "done") stays open. Done, Closed, Resolved, Canceled, and Cancelled are closed.
- Two incidents in a category produce no recurring pattern. Three do.
- Days clamp: missing, 0, and 400 become 30, 30, and 365.
- The QI description builder returns category, count, window, and keys, and contains none of the source descriptions.
- The sample catalog has at least three medication rows, one closed medication row, the incident label on every row, and none of `@`, `MRN`, or a 6+ digit run.
- A manifest test reads `manifest.yml` and asserts every `function[].key` length is 23 or less, MCP tools are a subset of GET actions, and `draft-qi-action` is absent from `rovo:mcp`.

Pure functions only. Mocking `@forge/api` is optional and not required for the definition of done. Anything that calls Jira or Teamwork Graph is verified by the owner on the developer site.

## Privacy

Sample and generated text is synthetic operational language. The app does not ask for, store, or display patient names, record numbers, dates of birth, addresses, or clinical notes about an identifiable person. The QI issue is built from keys and counts. Logs from resolvers omit descriptions and account details beyond an id that is already required for the graph ARI.
