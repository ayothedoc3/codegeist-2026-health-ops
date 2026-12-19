# Devpost submission draft

Paste this into [Codegeist 2026](https://codegeist2026.devpost.com/). Replace the bracketed links after the production deploy and the YouTube upload. Submit on **21 December 2026**. The deadline is **22 December 2026, 12:00 Pacific**.

Entrant: Ayokunle Ademola-John, MD, MPH. GitHub: `ayothedoc3`. Product of [Ayothedoc](https://ayothedoc.com).

## Project name

Health Ops

## Tagline

The weekly patient-safety huddle, already in Jira.

(50 characters. If the form allows a longer line, 113 characters: "Prepare the weekly patient-safety huddle in Jira: recurring clinical incidents, a QI action, and a Rovo reviewer.")

## Category

Apps for Specialized Industries

Healthcare. Quality and patient-safety leads use it to prepare a huddle from clinical incidents they already track as Jira issues.

## Built with

Atlassian Forge, Jira, Confluence, Rovo (`rovo:agent`, `rovo:skill`, `action`), Rovo MCP (`rovo:mcp`), Teamwork Graph curated queries, UI Kit.

## Description

Health Ops prepares the weekly patient-safety huddle for quality leads who log clinical incidents in Jira.

Medication errors, falls, documentation gaps, infection-control misses, equipment faults, and communication failures are easy to file and slow to review. The signal is repetition. Health Ops counts the last 7, 30, or 90 days, lists what is still open, and flags any category with three or more incidents. From a recurring category it drafts a quality-improvement issue that carries the count and the issue keys. The same brief drops onto the Confluence page where the huddle meets.

A Rovo agent, Clinical Incident Reviewer, answers "What is recurring?" and "What is still open and high priority?" from those tools. A Rovo skill packages the review so other agents can follow it. The same read tools are exposed through an MCP server. The desk also reads Teamwork Graph to show which of the incidents are assigned to the person running the huddle.

I am a physician and public-health practitioner. The app is the operational review I have watched teams do in spreadsheets. It reports process patterns. It does not diagnose, score patients, or recommend treatment.

The demo data is synthetic. The sample ward is loaded from a button on the desk. No patient names, record numbers, or clinical notes about an identifiable person are required, stored, or shown.

## How it meets the technology requirement

Health Ops is an Atlassian Forge app. `manifest.yml` declares the modules. It integrates with:

- Jira, through a global page, an issue context, and Jira REST as the current user
- Confluence, through a huddle-brief macro
- Rovo, through an agent, a skill, and actions
- the Atlassian MCP surface, through `rovo:mcp`
- Teamwork Graph, through a curated query from the Forge app

Pattern detection is ordinary code. Rovo is the language layer. The app does not call a Forge LLM.

## How we built it

Forge UI Kit and resolvers for the desk, the issue context, and the Confluence macro. Shared pure functions build the JQL, the recurrence rule, and the QI issue text, and those functions have unit tests. Actions call `POST /rest/api/3/search/jql` as the current user. The Rovo agent and the MCP server use those actions. The skill's `SKILL.md` is the review playbook. Teamwork Graph is a curated query, `atlassianUserAssignedJiraWorkItems`, capped at 25 results. Sample incidents are created by the installed app so a judge can load a ward without a CSV importer.

## Challenges

- Keeping the privacy boundary inside the product. The QI issue is built from keys and counts. Incident narratives stay on the original issues. The sample set has no names, record numbers, or dates of birth.
- `app.rovo` is required by the Forge docs from 5 January 2027, and the schema inside Forge CLI 16.1.0 rejects it. Rechecked 13 Dec 2026: still rejected, so the shipped manifest omits the block. The exact block is in `PLAN/SPEC.md`. Recheck `npm view @forge/cli version` before the production deploy. Judging starts the day the field becomes mandatory.
- Teamwork Graph curated queries are the supported path for a new app. Raw Cypher is not available. The desk still shows incident counts when the graph query returns nothing.
- A status check that looked for the substring "done" also matched "Abandoned". The rule is now an exact status name.
- The same submission can win one grand prize and one bonus prize. Health Ops enters all three bonuses so it is eligible wherever the panel places it.

## Accomplishments

A quality lead can open Jira, see the recurring category, draft the follow-up, and put the same numbers on the Confluence huddle page. The Rovo agent answers from the same data.

## What we learned

The huddle is a counting problem with a writing problem attached. The counts belong in code. The sentences belong to Rovo. Mixing them up either invents incidents or sends patient narrative into a new ticket.

## What's next

A production pilot with a hospital quality team, still on synthetic or de-identified operational labels. Richer graph links once Atlassian publishes a curated query that starts from a Jira work item and returns the operational objects around it. Marketplace listing after the hackathon, if a team wants to install it beyond the demo site.

## Bonus prizes

Select all three. Write-ups:

**Best Agents.** The Forge app includes `rovo:agent` (Clinical Incident Reviewer), `rovo:skill` (`clinical-incident-review`), and `action` modules for listing incidents, computing patterns, reading one incident, reading Teamwork Graph context, and drafting a QI action when the user asks. The skill is a playbook other agents can invoke with those tools.

**Best app with Atlassian MCP.** `rovo:mcp` (Health Ops MCP) exposes the read actions: get clinical incidents, get incident patterns, get incident details, and get safety context. The skill file is the open playbook a third-party agent can follow. Creating issues stays off the MCP server.

**Best apps with Teamwork Graph integration.** The desk calls the Teamwork Graph API with `api.asUser().requestTeamworkGraph` and the curated field `atlassianUserAssignedJiraWorkItems`. It shows which assigned work items are clinical incidents in the current window.

Marketplace: leave unselected for this submission.

## Testing instructions

Installation link: `[paste the production sharing link]`

Video: `[paste the public YouTube URL, under 5 minutes]`

1. Install the app on Jira and Confluence on an Atlassian cloud site that has Rovo. A Codegeist developer site from `forge site provision` has the products.
2. In Jira, open **Apps → Health Ops**.
3. Enter a project key where you can create issues, and click **Load sample ward**. The issues are synthetic.
4. Confirm a recurring medication pattern and the open high-priority count.
5. Click **Draft QI action** and open the new issue.
6. Open one sample incident and read the **Incident pattern** panel.
7. In Confluence, insert the **Safety huddle brief** macro.
8. In Rovo Chat, ask the Clinical Incident Reviewer: "Are there recurring incident patterns we should investigate?"

Full click path: `PLAN/DEPLOY.md` in the repo. Demo narration: `PLAN/DEMO_SCRIPT.md`.

## Video checklist

- Public on YouTube.
- Under 5 minutes.
- The working desk appears in the first 20 seconds.
- Shows the QI issue, the issue context, the Confluence brief, and one Rovo answer.
- No copyrighted music. No real patient information.
