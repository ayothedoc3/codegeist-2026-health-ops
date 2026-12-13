# Health Ops

Health Ops prepares the weekly patient-safety huddle for quality leads who already log clinical incidents as Jira issues. It counts the last 7, 30, or 90 days, flags any category that has happened three or more times, drafts a quality-improvement issue from the keys and counts, and puts the same brief on the Confluence page where the huddle meets.

Built by **Ayokunle Ademola-John, MD, MPH** ([Ayothedoc](https://ayothedoc.com), GitHub `ayothedoc3`) for [Codegeist 2026](https://codegeist2026.devpost.com), category **Apps for Specialized Industries** (healthcare).

The app reports operational patterns. It does not diagnose, score patients, or recommend treatment. The sample ward is synthetic. There are no patient names, record numbers, or dates of birth in the repo.

## Why it matters

Medication errors, falls, documentation gaps, infection-control misses, equipment faults, and communication failures are easy to file and slow to review. The signal that a process is failing is repetition. Quality teams still export the list and recount it before the huddle, so the meeting starts with arithmetic.

Health Ops does that preparation inside Jira and Confluence. The decision it supports is which process to review this week.

## What you can do

1. Open **Jira → Apps → Health Ops**.
2. Enter a project key and click **Load sample ward**. The app creates ten synthetic issues, labelled `clinical-incident` and `health-ops-sample`, and assigns them to you. Running it again skips summaries that already exist.
3. Read **Total**, **Open**, and **Open high priority**. A category with 3 or more incidents is a recurring card. The sample ward has a medication card and an open high-priority count that is lower than the total.
4. Click **Draft QI action**. The new issue summary is `QI action: review medication (N in 30 days)`. The description has the category, the window, the count, and the issue keys. Incident write-ups stay on the original issues.
5. Open a sample incident. The **Incident pattern** panel says whether that category is recurring and lists the sibling keys. The same draft button is there. Any other issue gets a short explanation of the label, not an error.
6. In Confluence, insert **Safety huddle brief**. It shows the same counts for the last 30 days. Edit the macro to choose 7, 30, or 90 days and an optional project key. Jira and Confluence need to be on the same site.
7. In Rovo Chat, ask the **Clinical Incident Reviewer**: "Are there recurring incident patterns we should investigate?" The agent can list incidents, compute patterns, open one issue, read Teamwork Graph context, and draft a QI action only when you ask. **Health Ops MCP** exposes the four read tools and does not expose the create action.
8. On the desk, **Assigned to you in Teamwork Graph** shows which of your assigned Jira work items are clinical incidents in the window. If the query is unavailable, the counts and the table stay.

`app.rovo` is omitted because Forge CLI 16.1.0 rejects that property; the block to add when a newer CLI accepts it is in [PLAN/SPEC.md](PLAN/SPEC.md).

## Interface

These are layout mocks of the UI Kit screens, rendered from the same copy the app shows. They are not a capture of a logged-in Atlassian site. This environment has no Atlassian account, so the live screens appear after `forge install`.

![Safety desk mock: medication pattern, open high-priority count, and draft button](docs/images/safety-desk.png)

![Issue context mock: recurring medication pattern and sibling keys](docs/images/issue-context.png)

![Confluence huddle brief mock with the same counts](docs/images/huddle-brief.png)

## Architecture

UI Kit, `render: native`. One resolver serves the Jira desk, the issue context, and the Confluence macro. Pattern detection is ordinary code. Rovo is the language layer. There is no Forge LLM module and no external fetch.

| Piece | Where |
| --- | --- |
| JQL, closed-status rule, recurrence, QI text, graph overlap | `src/incidents.js` |
| Sample ward rows, shared with the CSV | `src/sample-catalog.js` and `sample-data/incidents.csv` |
| Jira search, issue create, Teamwork Graph query | `src/jira.js` |
| Rovo action handlers | `src/actions/incidents.js` |
| UI resolver (`getDashboard`, `getIssueContext`, `seedSampleWard`, `draftQiAction`) | `src/resolvers/index.js` |
| Desk, issue context, huddle brief | `src/frontend/` |
| Agent prompt and skill | `resources/prompts/clinical-incident-reviewer.txt`, `skills/clinical-incident-review/SKILL.md` |

Jira is the system of record. The app does not store incident text in Forge storage.

Search uses `POST /rest/api/3/search/jql` as the current user and follows `nextPageToken`. A status is closed only when its name is exactly Done, Closed, Resolved, Canceled, or Cancelled, so Abandoned stays open. High priority is Highest, High, or Critical. A project key is accepted only when it matches `^[A-Z][A-Z0-9_]{0,20}$`.

The Teamwork Graph call is the curated field `atlassianUserAssignedJiraWorkItems` with `first: 25`, via `api.asUser().requestTeamworkGraph`. Issue ids from the returned ARIs are resolved to keys with a Jira search, then intersected with the incident keys. A non-OK response becomes `{ available: false, reason }` and does not clear the desk.

The stretch `graph:connector` (plan milestone M8) is not in this build. The curated read is the Teamwork Graph path, and it does not need an admin connection or an API key.

## Scopes and products

Install on **Jira** and **Confluence** on the same site.

| Scope | Why |
| --- | --- |
| `read:jira-work` | Search, the current user, and project issue types |
| `write:jira-work` | Sample issues, the QI issue, and Relates links |
| `read:graph:issue:jira` | The curated query returns Jira work items |
| `read:graph:user:atlassian` | The query starts from the current user |

The graph scopes are the ones named on [Teamwork Graph scopes](https://developer.atlassian.com/platform/teamwork-graph/scopes/) for `atlassianUserAssignedJiraWorkItems`. A missing graph scope comes back empty rather than as an error. After any scope change, run `forge install --upgrade`.

## Run it

Node.js 20 or newer. Full click path, API token, developer site, production sharing link: **[PLAN/DEPLOY.md](PLAN/DEPLOY.md)**.

```bash
npm install
npm test
npm run lint
npm install -g @forge/cli
forge login
forge register          # writes app.id; commit that id
forge deploy
forge install           # once for Jira, once for Confluence
```

`npm run lint` checks `manifest.yml` with Ajv against the schema shipped in `@forge/manifest`, using a temporary app id in memory only. It also parses the UI and the resolver. `forge lint` still needs the owner: without `app.id` it stops at "Register your app", and with an id it requires `forge login`.

`forge tunnel` is the UI loop after the app is installed. It was not run here.

Before the production deploy, run `npm view @forge/cli version`. If that CLI accepts `app.rovo`, paste the block from [PLAN/SPEC.md](PLAN/SPEC.md) and run `npm run lint` again.

Judges install from a production sharing link:

```bash
forge deploy -e production
```

Then enable sharing in the [developer console](https://developer.atlassian.com/console/) ([steps](https://developer.atlassian.com/platform/forge/distribute-your-apps/#start-sharing-your-app)) and paste the link into the Devpost form. Tell judges to open **Apps → Health Ops** and click **Load sample ward**.

Demo narration: [PLAN/DEMO_SCRIPT.md](PLAN/DEMO_SCRIPT.md) (about five minutes) and [SUBMISSION/DEMO_SCRIPT.md](SUBMISSION/DEMO_SCRIPT.md) (about three minutes). Devpost draft: [PLAN/DEVPOST_SUBMISSION.md](PLAN/DEVPOST_SUBMISSION.md) and [SUBMISSION/DEVPOST.md](SUBMISSION/DEVPOST.md). Owner checklist: [SUBMISSION/CHECKLIST.md](SUBMISSION/CHECKLIST.md).

## Tests

`npm test` covers JQL, unsafe project keys, the day clamp, Abandoned versus exact closed names, the recurrence threshold, the QI text, the sample catalog, the issue-context view model, the graph overlap and unavailable result, the prompt rules, and the manifest (function keys of 23 characters or fewer, MCP limited to GET actions, `draft-qi-action` absent from MCP).

Anything that calls Jira or Teamwork Graph is checked on the developer site after install. There is no Atlassian account in this environment.

## Privacy

Sample and generated text is synthetic operational language. The QI issue is built from keys and counts. Logs and error strings omit descriptions and replace account ARIs. Do not import real patient information.

## Licence

[MIT](LICENSE) © 2026 Ayokunle Ademola-John (Ayothedoc)
