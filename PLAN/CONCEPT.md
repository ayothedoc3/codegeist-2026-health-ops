# Health Ops

Health Ops is a Forge app for the weekly patient-safety huddle. Quality and patient-safety leads already log clinical incidents as Jira issues. The app counts those issues, flags categories that keep recurring, drafts a quality-improvement (QI) action from the keys and counts, and puts the same brief on the Confluence page where the huddle happens. A Rovo agent, a reusable skill, and MCP tools answer the same questions in chat.

The starter's concept is the right one for Apps for Specialized Industries. This plan keeps it and sharpens the product around that huddle, so the app is a working operations tool for a named audience.

## Problem

Hospitals and clinics record medication errors, falls, documentation gaps, infection-control misses, equipment faults, and communication failures. The signal that a process is failing is repetition: the same category, several times, in a short window. Quality teams still export the list, recount it, and look for repeats by hand before a huddle. The meeting then starts with arithmetic instead of a decision.

Health Ops does that preparation inside Jira and Confluence. It reports operational patterns. It does not diagnose patients, score clinical risk, or give treatment advice.

## User

The primary user is a quality-improvement or patient-safety lead in a hospital or clinic who already tracks incidents in Jira, or who can adopt Jira for that log.

The owner, Ayokunle Ademola-John, MD, MPH, runs [Ayothedoc](https://ayothedoc.com), a healthcare AI consulting practice. He can speak to this workflow from clinical and public-health practice. A secondary audience is a health-programme or NGO operations lead who already runs work in Jira. The demo persona stays the quality lead and the weekly huddle. That is the specific audience the judges should remember.

## Value

In one place the lead can see:

- how many clinical incidents were opened in the selected window
- how many are still open, and which open ones are high priority
- which category has reached the recurrence bar (3 or more incidents)
- a drafted QI issue that names the category, the count, and the issue keys
- the same brief inserted into the Confluence huddle page
- a Rovo answer that uses those tools and stays inside the returned data

The time saved is the hour before the huddle. The decision the app supports is "which process do we review this week?"

## Category

**Apps for Specialized Industries**, healthcare.

The category asks for tools that give experts in a field the context to do their work, and that turn insider knowledge into a product. The insider knowledge here is the huddle itself: a small, stable category taxonomy, a recurrence threshold, a separation between an incident log and a QI action, and a hard rule that patient identifiers never enter the summary.

## Bonus prizes

Enter all three. The rules allow one grand prize and one bonus prize per submission. The sponsor can also move a submission between bonuses. Building all three makes the implementation non-trivial and keeps every bonus available. Marketplace listing is out of scope: review would compete with the demo, and a fourth bonus cannot be won alongside another bonus.

| Bonus | How Health Ops qualifies |
| --- | --- |
| Best Agents, $1,500 | `rovo:agent` (Clinical Incident Reviewer), `rovo:skill` (`clinical-incident-review`), and `action` modules those agents call |
| Best app with Atlassian MCP, $1,500 | One `rovo:mcp` module exposing the read actions |
| Best apps with Teamwork Graph integration, $1,500 | The dashboard reads a curated Teamwork Graph query (`api.asUser().requestTeamworkGraph`) and shows which of the user's assigned Jira work items are clinical incidents |

A Teamwork Graph connector that writes objects back into the graph is a stretch milestone. The curated read is enough for the bonus wording ("connects data into the graph and/or consumes data from the Teamwork Graph API") and it does not depend on an admin connection wizard.

## Why it can win

Judging is 20% on each criterion.

**Technological implementation.** The app searches live Jira issues, paginates the current `/rest/api/3/search/jql` endpoint, computes patterns in code, creates a follow-up issue, renders three Forge surfaces, and calls Rovo tools plus a Teamwork Graph query. Pattern detection is deterministic. There is no hardcoded demo path and no paid Forge LLM.

**Design.** One job, three surfaces: the Jira safety desk, the issue context beside a single incident, and the Confluence huddle brief. Empty, loading, and error states are specified. Sample incidents load from a button on the desk, so a judge is not left with a blank page.

**Potential impact.** The audience, the weekly ritual, and the decision are specific. The owner can explain them from clinical and public-health experience. The privacy boundary is part of the product: synthetic operational text only, and QI issues carry keys and counts.

**Innovation.** A generic "summarise my Jira project" agent is a common hackathon shape. Health Ops is narrower: a clinical-incident label, a six-category taxonomy, a recurrence rule, a QI draft that omits incident narrative, and a huddle page. The Rovo skill makes that playbook reusable by other agents.

**Presentation.** The demo opens on a populated desk. Within 20 seconds the judge sees a recurring medication pattern and the open high-priority count. The script, Devpost draft, and deploy steps are in this folder so the video and the submission match the product.

## What would weaken the submission

- A dashboard that only restates a table, with no recurrence rule and no QI action.
- Real patient data, or sample rows that include names, record numbers, dates of birth, or addresses.
- A Forge LLM call, which is paid and unnecessary. Rovo is the language layer. The counts come from code.
- An external connector with a fake API key. Judges will see that it is not a system of record.
- A demo that spends the first minute on install or on an empty state.

## Non-goals

- Clinical decision support, diagnosis, triage scores, or treatment recommendations.
- Marketplace submission for this hackathon.
- Bitbucket, Compass, or Jira Service Management, unless a later milestone is already done and the owner asks.
- Storing incident text in Forge storage. Jira is the system of record.
- Any identity other than Ayokunle Ademola-John / Ayothedoc / GitHub `ayothedoc3`.
