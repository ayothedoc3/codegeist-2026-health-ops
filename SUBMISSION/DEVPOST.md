# Devpost submission

Paste this into [Codegeist 2026](https://codegeist2026.devpost.com/). Replace the two bracketed links after the production deploy and the YouTube upload. Submit on **21 December 2026**. The deadline is **22 December 2026, 12:00 Pacific** (22:00 Vilnius, UTC+2).

Entrant: Ayokunle Ademola-John, MD, MPH. GitHub: `ayothedoc3`. Product of [Ayothedoc](https://ayothedoc.com).

## Project name

Health Ops

## Tagline

The weekly patient-safety huddle, already in Jira.

(50 characters. If the form allows a longer line: "Prepare the weekly patient-safety huddle in Jira: recurring clinical incidents, a QI action, and a Rovo reviewer.")

## Category

Apps for Specialized Industries

Healthcare. Quality and patient-safety leads use it to prepare a huddle from clinical incidents they already track as Jira issues.

## The problem, and what changes

Medication errors, falls, documentation gaps, infection-control misses, equipment faults, and communication failures are easy to file and slow to review. The signal that a process is failing is repetition: the same category, several times, in a short window. Quality teams still export the list and recount it before the weekly huddle, so the meeting starts with arithmetic instead of a decision about which process to fix.

Health Ops does that preparation inside Jira and Confluence. A quality lead can see the recurring category, the week-by-week trend, and the open high-priority items, confirm a quality-improvement issue instead of clicking one into existence, walk a London Protocol review with Rovo, and put the same numbers on the page where the huddle meets.

I am a physician and public-health practitioner. The app is the operational review I have watched teams do in spreadsheets. It reports process patterns. It does not diagnose, score patients, or recommend treatment. The demo data is synthetic. No patient names, record numbers, or clinical notes about an identifiable person are required, stored, or shown.

## Built with

Atlassian Forge, Jira, Confluence, UI Kit (`StackBarChart`, `BarChart`, `Modal`), Rovo (`rovo:agent`, `rovo:skill`, `action`), Rovo MCP (`rovo:mcp`), Teamwork Graph curated queries.

## What it does

- Counts clinical incidents opened in the last 7, 30, or 90 days, in one project or in every project the user can view.
- Charts incidents per week by category and breaks the same window down by priority.
- Flags any category with three or more incidents and drafts a QI issue only after a confirm step that shows the title, the description, and the linked keys. An open QI issue for that category and project is offered for opening instead of a second create.
- Puts the same counts on a Confluence huddle macro, and can create a full safety-report page in a chosen space.
- A Rovo agent, Clinical Incident Reviewer, answers from the Jira tools. A second skill walks a London Protocol review and writes the confirmed factors and actions as a Jira comment.
- Health Ops MCP exposes the four read tools. Creating a QI issue and writing a review comment stay off MCP.
- The desk reads Teamwork Graph for Jira work assigned to the current user and overlaps those keys with the incident window.

**Load sample ward** creates the synthetic demo set.

## Atlassian features used

- Jira global page, issue context, and Jira REST as the current user (`read:jira-work`, `write:jira-work`)
- Confluence macro, plus page create (`read:space:confluence`, `read:page:confluence`, `write:page:confluence`)
- UI Kit native render, including `StackBarChart`, `BarChart`, and `Modal`
- `rovo:agent`, two `rovo:skill` modules, and `action` modules (four GET, two CREATE)
- `rovo:mcp` with the GET actions only
- Teamwork Graph curated field `atlassianUserAssignedJiraWorkItems` via `api.asUser().requestTeamworkGraph`

## Claims to verify on the live site

This environment has no Atlassian login, so these are not checked here. Confirm them on the site after `forge deploy` and `forge install --upgrade`:

- [ ] The week chart and the priority chart render on the Jira page after the sample ward loads.
- [ ] **Draft QI action** opens a confirm modal and does not create an issue until **Create QI action**. A second click on the same category offers the existing issue.
- [ ] The desk totals and table reload after the issue is created.
- [ ] The issue panel names the current issue and the related keys are left-aligned. The chrome no longer repeats "Incident pattern" as the subtitle.
- [ ] A blank project key is described as every project you can view. The placeholder reads HOPS.
- [ ] Rovo walks the London Protocol review and posts a comment only after the spoken confirmation. The comment is on the issue key you named.
- [ ] **Create safety report** creates a Confluence page in the space you typed, and a second click opens the existing page. This needs the new Confluence scopes from `forge install --upgrade`.
- [ ] Health Ops MCP still lists only the four read tools.
- [ ] `app.rovo` is still absent. `npm run lint` rejects it on `@forge/manifest` 13.10.0. Paste the block in `PLAN/SPEC.md` only when that check accepts it, before a deploy on or after 5 January 2027.

## How we built it

Forge UI Kit and one resolver for the desk, the issue context, and the Confluence macro. Shared pure functions build the JQL, the recurrence rule, the weekly buckets, the QI text, the review comment, and the report, and those functions have unit tests. Actions call Jira as the current user. The Rovo agent and the MCP server use those actions. The two `SKILL.md` files are the playbooks. Teamwork Graph is the curated query, capped at 25 results. Sample incidents are created by the installed app so a judge can load a ward without a CSV importer.

Pattern detection is ordinary code. Rovo is the language layer. The app does not call a Forge LLM.

## Challenges we ran into

- Keeping the privacy boundary inside the product. The QI issue and the review comment are built from keys, counts, and text the user confirmed. Incident narratives stay on the original issues. The sample set has no names, record numbers, or dates of birth.
- `app.rovo` is required by the Forge docs from 5 January 2027, and the schema inside `@forge/manifest` 13.10.0 still rejects it. The exact block is in `PLAN/SPEC.md`. Judging starts the day the field becomes mandatory.
- Teamwork Graph curated queries are the supported path for a new app. Raw Cypher is not available. The desk still shows incident counts when the graph query returns nothing or the call fails.
- A status check that looked for the substring "done" also matched "Abandoned". The rule is now an exact status name.
- The first deploy crashed every resolver because the CommonJS `@forge/resolver` default import is the module object, not the class. The handler unwraps `.default` until it finds the constructor.
- The same submission can win one grand prize and one bonus prize. Health Ops enters all three bonuses so it is eligible wherever the panel places it.

## Accomplishments that we're proud of

A quality lead can open Jira, see the recurring category and the weekly trend, confirm the follow-up, walk a structured review, and put the same numbers on the Confluence page. The Rovo agent answers from the same data. A judge can load a synthetic ward from a button and is not left on an empty page.

## What we learned

The huddle is a counting problem with a writing problem attached. The counts and the week buckets belong in code. The sentences belong to Rovo, and only after the person confirms them. Mixing them up either invents incidents or sends an incident narrative into a new ticket.

## What's next for Health Ops

A production pilot with a hospital quality team, still on synthetic or de-identified operational labels. Richer graph links once Atlassian publishes a curated query that starts from a Jira work item and returns the operational objects around it. Marketplace listing after the hackathon, if a team wants to install it beyond the demo site.

## How it meets the technology requirement

Health Ops is an Atlassian Forge app. `manifest.yml` declares the modules. It integrates with:

- Jira, through a global page, an issue context, and Jira REST as the current user
- Confluence, through a huddle-brief macro and a page created from the desk
- Rovo, through an agent, two skills, and actions
- the Atlassian MCP surface, through `rovo:mcp`
- Teamwork Graph, through a curated query from the Forge app

## Bonus prizes

Select all three. Leave Marketplace unselected.

**Best Agents.** The Forge app includes `rovo:agent` (Clinical Incident Reviewer), two `rovo:skill` modules (`clinical-incident-review` and `guided-safety-review`), and `action` modules. The guided skill walks a London Protocol review and the `record-safety-review` action writes the confirmed comment. The review skill is a playbook other agents can invoke.

**Best app with Atlassian MCP.** `rovo:mcp` (Health Ops MCP) exposes the read actions only: get clinical incidents, get incident patterns, get incident details, and get safety context. `draft-qi-action` and `record-safety-review` are not MCP tools. A third-party client cannot create issues or post comments through the server.

**Best apps with Teamwork Graph integration.** The desk calls the Teamwork Graph API with `api.asUser().requestTeamworkGraph` and the curated field `atlassianUserAssignedJiraWorkItems`. It shows which assigned work items are clinical incidents in the current window. The desk still counts incidents when that query is unavailable.

## Testing instructions

Installation link: `[paste the production sharing link]`

Video: `[paste the public YouTube URL, under 5 minutes]`

1. Install the app on Jira and Confluence on an Atlassian cloud site that has Rovo. After this build, run `forge install --upgrade` for both products so the Confluence scopes are granted.
2. In Jira, open **Apps → Health Ops**.
3. Enter a project key where you can create issues, and click **Load sample ward**. The issues are synthetic. Leave the project key blank only when you want every project you can view.
4. Confirm a recurring medication pattern, the weekly chart, and the open high-priority count.
5. Click **Draft QI action**. Read the title, description, and keys. Click **Create QI action**. Click it again and open the existing issue instead.
6. Open one sample incident. The panel names that issue and lists related keys on the left.
7. In Rovo Chat, ask the Clinical Incident Reviewer: "Walk me through a root-cause review of the medication pattern." Confirm the factors and the actions before it writes a comment.
8. On the desk, confirm the Confluence space (a quality, safety, or IT operations space when one exists) and click **Create safety report**. Open the page.
9. On a Confluence page, insert the **Safety huddle brief** macro.

Full click path: `PLAN/DEPLOY.md` in the repo. Demo narration: `SUBMISSION/DEMO_SCRIPT.md`.
