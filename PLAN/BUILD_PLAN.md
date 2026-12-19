# Build plan

Work back from **Tuesday 22 December 2026, 12:00 Pacific**. Judging starts **5 January 2027**. The app has to be installed from a production sharing link before the deadline. Code that is still local on the 22nd does not count.

Hours are effort for a developer who already has this repo, not a promise of calendar duration. The dates are the cutoffs.

| Date | Checkpoint |
| --- | --- |
| Thu 10 – Fri 11 Dec | M0–M2. Manifest and domain tests. |
| Sat 12 – Mon 14 Dec | M3–M5. Desk, issue context, Confluence brief. |
| Tue 15 – Wed 16 Dec | M6–M7. Rovo, MCP, Teamwork Graph read. |
| Thu 17 Dec | M8 only if M7 already works. Otherwise stop. |
| Fri 18 Dec | M9. Code freeze. `npm test` green. Schema check green. |
| Sat 19 Dec | Owner: dev install, production deploy, sharing link, click-through. |
| Sun 20 Dec | Owner: record and publish the YouTube video. |
| Mon 21 Dec | Owner: submit on Devpost. |
| Tue 22 Dec, 12:00 PST | Deadline. No new work. |

Core path is about 33 hours of build effort, plus about 3 hours of owner deploy and about 4 hours of video and submission. M8 adds about 6 hours and is the first thing to drop.

## Cut line

Ship M0–M7 and M9. Drop in this order if a date slips:

1. M8 connector.
2. Extra polish on the macro config. A 30-day brief with no config still counts.
3. The Confluence macro itself, and only after the Jira desk, issue context, Rovo agent, MCP, and graph read work.

The desk, the sample button, the QI draft, the agent, the MCP module, the graph read, and the tests stay.

## M0. Schema baseline (2 hours)

- Install `@forge/cli` (16.1.0 was current on 10 Dec 2026) and run `npm test`.
- Validate `manifest.yml` with Ajv against the schema inside the CLI. `forge lint` needs the owner's login once `app.id` exists.
- Shorten function keys to 23 characters or fewer and point the existing actions at them.
- Leave `app.rovo` out if the schema still rejects it. Keep the block from [SPEC.md](SPEC.md) ready.
- Confirm `npm view @forge/cli version`. Upgrade if a newer CLI accepts `app.rovo`.

**Done when:** Ajv reports the manifest valid, `npm test` passes, and the `app.rovo` decision is written in the README in one sentence.

## M1. Domain and sample catalog (4 hours)

- Move the closed-status check to the exact name set in the spec. Fix the Abandoned substring.
- Return `key`, `summary`, and `priority` on open high-priority items.
- Add `buildQiIssue` (summary and ADF or plain description from keys and counts only).
- Add a sample catalog module shared by the CSV (or a generator script) and the seeder. No PHI.
- Extend unit tests as listed in the spec, including the manifest assertions that do not need a network.

**Done when:** `npm test` covers JQL, unsafe project keys, recurrence, Abandoned, the QI text, and the sample catalog.

## M2. Manifest modules (3 hours)

- Add `jira:issueContext`, the Confluence `macro`, `draft-qi-action`, `get-safety-context`, and `write:jira-work`.
- Keep MCP limited to the four GET actions.
- Update the skill `allowed-tools` and `dependencies.tools` together.
- Re-run Ajv.

**Done when:** the manifest matches the outline in [SPEC.md](SPEC.md) and Ajv is clean. UI can still be the current desk; new modules may render a placeholder for this milestone only, and M3–M5 replace those placeholders.

## M3. Safety desk (6 hours)

- Window selector (7 / 30 / 90), optional project key, counts, recurring cards, table, empty state, error state.
- **Load sample ward** calls the shared seeder and then reloads.
- **Draft QI action** on a recurring card shows the new issue key.
- Loading spinner stays. A graph or draft failure does not clear the table.

**Done when:** the pure builders are unit-tested, and the resolver methods are `getDashboard`, `seedSampleWard`, and `draftQiAction`. The owner click-through is M9 / deploy, because there are no Atlassian credentials in this environment.

## M4. Issue context (3 hours)

- Labelled incident: category, recurring or not, sibling keys, draft button.
- Any other issue: the label explanation.
- Uses the same pattern function and the same draft function as the desk.

**Done when:** a unit test covers the view-model for a labelled issue and for an unlabelled issue, given a fake incident list.

## M5. Huddle macro (4 hours)

- Renders the same view-model as the desk for 30 days, or for a configured window if that is cheap.
- Error text if Jira cannot be called from Confluence.
- Install notes say Jira and Confluence on the same site.

**Done when:** the macro entry renders the shared brief component. Copy in the brief matches the desk labels (total, open, open high priority, recurring categories).

## M6. Rovo, skill, MCP (3 hours)

- Prompt and skill follow [SPEC.md](SPEC.md).
- New GET action and the CREATE action are wired. MCP stays read-only.
- Conversation starter for the QI draft, within 85 characters.
- Add `app.rovo` if and only if the schema accepts it.

**Done when:** the manifest test asserts the MCP tool list, the skill tool list, and the agent action list. The prompt file contains the no-identifier rule and the "draft only when asked" rule.

## M7. Teamwork Graph read (5 hours)

- Implement `get-safety-context` with the curated query and `first: 25`.
- Desk section shows overlap keys, or a clear unavailable message.
- Resolver catch: graph errors become `available: false`.
- Add scopes only after a scope error names them, then document `forge install --upgrade`.

**Done when:** unit tests cover the overlap helper (incident keys ∩ assigned keys) and the unavailable result. The function returns JSON and does not throw on a non-OK response.

## M8. Connector, stretch (6 hours)

Start only if M7 is done on or before 16 Dec 2026.

- `graph:connector` for `atlassian:document`, form field `registerName`, no secrets, no egress.
- A desk button publishes the current brief as a document associated with the issue keys, after the owner has created the connection in Admin.
- Document the admin clicks in [DEPLOY.md](DEPLOY.md).

**Done when:** Ajv accepts the connector module and the validate function has a unit test for an empty name and a non-empty name. If the admin UI cannot be described from the docs without guesswork, stop and leave M7 as the bonus path.

## M9. Judge path (3 hours)

- Root README describes the shipped app and points to `PLAN/DEPLOY.md`, `PLAN/DEMO_SCRIPT.md`, and `PLAN/DEVPOST_SUBMISSION.md`.
- README lists scopes, both install products, the sample button, and the `app.rovo` decision.
- `npm test` and Ajv pass on a clean tree.
- No `.env`, token, or fake `app.id`.

**Done when:** a reviewer can follow the README to the deploy doc without reading the source, and the tests named in the spec exist.

## Owner deploy (3 hours, 19 Dec)

The coding agent cannot do this. There is no Atlassian account in the build environment.

- `forge login`, `forge register`, `forge deploy`, `forge install` on Jira and Confluence.
- Load the sample ward. Walk the demo script once.
- `forge deploy -e production`, enable sharing, copy the installation link into the Devpost draft.

**Done when:** a second browser session can install from the link and see the sample incidents after loading the sample ward.

## Video and Devpost (4 hours, 20–21 Dec)

- Record from [DEMO_SCRIPT.md](DEMO_SCRIPT.md). Working desk in the first 20 seconds. Public YouTube video, under 5 minutes, no copyrighted music.
- Paste [DEVPOST_SUBMISSION.md](DEVPOST_SUBMISSION.md), with the real install link and video URL.
- Submit on 21 Dec. Leave 22 Dec as buffer.

**Done when:** the Devpost submission is in, the video is public, and the install link is in the submission.
