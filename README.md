# Health Ops: Atlassian Codegeist 2026

A **Forge app for healthcare quality-improvement and patient-safety teams** that track clinical
incidents in Jira. It adds:

- a **Jira global page dashboard** of clinical incidents (totals, open, open high-priority, recurring patterns);
- a **Rovo agent, "Clinical Incident Reviewer"**, that summarises incidents and flags patterns;
- a reusable **Rovo skill** (`clinical-incident-review`) describing how to run an incident review;
- **MCP tools** (`rovo:mcp`) so Rovo Studio agents and third-party MCP clients can query incidents.

Built by **Ayokunle Ademola-John, MD, MPH**, founder of [Ayothedoc](https://ayothedoc.com)
(healthcare AI consulting and implementation, including African markets).

- **Hackathon:** [Codegeist 2026: Build with context. Ship with confidence.](https://codegeist2026.devpost.com)
- **Deadline:** **Tuesday 22 December 2026, 22:00 Vilnius time (EET)** = 22 Dec 2026, 12:00 pm Pacific
- **Prize pool:** USD 120,000
- **Target category:** *Apps for Specialized Industries* (explicitly names healthcare)
- **Bonus prizes targeted:** *Best Agents - Rovo/Assignable agents* (`rovo:agent` + `rovo:skill`) and
  *Best app with Atlassian MCP* (`rovo:mcp`)
- **Repo visibility:** private for now. Codegeist does **not** require a public code repo (judges install
  the app via a Forge installation link), but you can make it public if you want to share it.

> **Data note:** use synthetic incident data only (see `sample-data/incidents.csv`). Do not put real
> patient information into Jira for this demo.

## Concept

Hospitals and clinics log incidents (medication errors, falls, documentation gaps, infection-control
issues) but reviewing them is slow: quality teams export lists, read each ticket and look for repeats
by hand. **Health Ops** brings that review into Jira and Rovo:

1. Incidents are Jira issues labelled `clinical-incident`, plus a category label
   (`medication`, `falls`, `documentation`, `infection-control`, `equipment`, `communication`).
2. The **dashboard** (Apps → Health Ops) shows counts and highlights categories with 3+ incidents.
3. The **Rovo agent** answers questions such as "Summarise clinical incidents from the last 30 days"
   or "Are there recurring patterns?" using three read-only actions.
4. The same actions are exposed as **MCP tools** for custom agents.

Guardrails in the agent prompt and skill: only report data returned by the tools, never include patient
identifiers, and frame findings as operational quality-improvement observations, not clinical judgements.

### Alternative concepts (if you want to pivot)

- **Referral / care-coordination tracker** for clinics and NGOs (Jira Service Management requests).
- **Clinical protocol / guideline assistant** in Confluence (Rovo agent answers from approved pages).
- **Health-tech product compliance tracker** (regulatory tasks, audit readiness) for healthtech startups.
- **Outbreak / public-health incident desk** for ministries of health and African market programmes.

## How it meets the main technology requirement

The app is built entirely on **Atlassian Forge** (`manifest.yml` declares Forge modules) and integrates
with **Jira** (global page, Jira REST search via `@forge/api` as the current user) and **Rovo**
(`rovo:agent`, `rovo:skill`, `rovo:mcp`, `action`).

## Project structure

```text
.
├── manifest.yml                          # Forge app manifest (modules, permissions, runtime, app.rovo)
├── src/
│   ├── incidents.js                      # JQL builder, Jira search (enhanced /search/jql), pattern analysis
│   ├── actions/incidents.js              # Rovo action handlers (get incidents / patterns / details)
│   ├── resolvers/index.js                # Resolver for the dashboard UI
│   └── frontend/index.jsx                # UI Kit dashboard (Jira global page)
├── resources/prompts/
│   └── clinical-incident-reviewer.txt    # Rovo agent prompt (loaded as a manifest resource)
├── skills/clinical-incident-review/
│   └── SKILL.md                          # Rovo skill instructions
├── sample-data/incidents.csv             # Synthetic incidents to import into Jira
├── test/incidents.test.js                # Unit tests (npm test)
├── .gitignore
└── LICENSE                               # MIT
```

## Setup (Forge CLI)

From the [Codegeist resources page](https://codegeist2026.devpost.com/resources):

1. **Node.js 20+**: `node --version`
2. **Install the Forge CLI**: `npm install -g @forge/cli` then `forge --version` (16.1.0 is current)
3. **Atlassian account + API token**: create one at
   [id.atlassian.com API tokens](https://id.atlassian.com/manage-profile/security/api-tokens), then `forge login`
   (enter your Atlassian email and paste the token).
4. **Free developer site**: `forge site provision` (free pre-configured site with Jira, Confluence,
   JSM, Rovo Enterprise and demo data, valid 90 days).
5. **Install dependencies**: `npm install`
6. **Register the app** (adds `app.id` to `manifest.yml`): `forge register`
7. **Deploy**: `forge deploy` (development), and `forge deploy -e production` before sharing with judges.
8. **Install on your site**: `forge install --demo-site` (or `forge install` and pick the site/product Jira).
9. **Seed demo data**: in Jira, import `sample-data/incidents.csv` (or create issues with the label
   `clinical-incident` and a category label).
10. Open Jira → **Apps** → *Health Ops - Clinical Incident Dashboard*, and open **Rovo Chat** to talk to
    *Clinical Incident Reviewer*.

Local iteration: `forge tunnel`.
After changing permissions: `forge install --upgrade`.

### Sharing with judges (installation link)

Follow [Distribute your apps → Start sharing your app](https://developer.atlassian.com/platform/forge/distribute-your-apps/#start-sharing-your-app):
deploy to **production** (`forge deploy -e production`), enable **Sharing** under *Distribution* in the
developer console, and copy the installation link. Judges install from that link, so the app must be
deployed to production.

## Hackathon requirements checklist

From the [official rules](https://codegeist2026.devpost.com/rules):

- [ ] **Register** on Devpost ("Join Hackathon" on codegeist2026.devpost.com).
- [ ] **Sign up for a free Atlassian Cloud Developer License** / developer site (`forge site provision`).
- [ ] **Build on Atlassian Forge** and integrate with at least one Atlassian product/capability
      (Jira, Confluence, JSM, Bitbucket, Teamwork Graph, Rovo). *(This scaffold: Jira + Rovo.)*
- [ ] Choose a category: **Apps for Specialized Industries** (healthcare).
- [ ] Bonus: **Best Agents** (`rovo:agent`, `rovo:skill`), **Best app with Atlassian MCP** (`rovo:mcp`).
- [ ] **Demo video < 5 minutes**, publicly on **YouTube**, showing the app working.
- [ ] **Installation link** for judges + configuration/testing instructions.
- [ ] **Text description** of features and functionality.
- [ ] **Explain how the project meets the main technology requirement** (Forge).
- [ ] Select category and bonus prizes, with any bonus-prize write-up.
- [ ] App installable in the judges' environment and runs consistently.

**Judging criteria (equally weighted):** Technological Implementation, Design, Potential Impact,
Innovation/Idea, Presentation.

### Manifest notes

- Runtime is `nodejs26.x` (recommended by Atlassian as of the 7 Dec 2026 changelog; needs Forge CLI ≥ 16.1.0).
- `app.id` is added by `forge register`.
- `app.rovo` (tag / description / keywords) is included because **from 5 January 2027** apps that define
  `rovo:skill` or `rovo:mcp` must declare it. The manifest schema bundled with Forge CLI 16.1.0 on the box
  still flags it as an unknown property, so if `forge deploy` complains, remove the `app.rovo` block
  (it only becomes mandatory on 5 Jan 2027, after the 22 Dec deadline) or upgrade the CLI.

## Roadmap

- [ ] `forge register`, deploy, install on the developer site; verify dashboard and Rovo agent.
- [ ] Seed synthetic incidents; refine category labels.
- [ ] Add a "draft QI action" feature (create a follow-up Jira task for a recurring pattern).
- [ ] Optional: Confluence integration (link incident reviews to QI meeting notes).
- [ ] Optional: Teamwork Graph bonus (connect incident data into the graph).
- [ ] Production deploy + installation link; record demo video.

## Licence

[MIT](LICENSE) © 2026 Ayokunle Ademola-John (Ayothedoc)
