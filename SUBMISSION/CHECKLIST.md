# Owner checklist

The app is built and the checks that can run without an Atlassian login are green. Everything below needs your Atlassian account. Do not paste the API token into the repo, the README, a commit, or the Devpost form.

Deadline: **Tuesday 22 December 2026, 22:00 Vilnius (UTC+2)** / 12:00 Pacific. Submit on 21 December and leave the 22nd as buffer.

Identity on the form: Ayokunle Ademola-John, MD, MPH. GitHub `ayothedoc3`. [Ayothedoc](https://ayothedoc.com).

## 1. Confirm the tree

- [ ] `node --version` is 20 or newer.
- [ ] `npm install`
- [ ] `npm test` passes.
- [ ] `npm run lint` passes. This is the offline schema check. It does not log you in.
- [ ] No `.env`, token, or fake `app.id` in the commit you deploy.

## 2. Atlassian account

- [ ] Create an API token at https://id.atlassian.com/manage-profile/security/api-tokens. Name it `codegeist26`. Store it in a password manager.
- [ ] `npm install -g @forge/cli` and `forge --version`.
- [ ] `forge settings set usage-analytics false` if the CLI asks.
- [ ] `forge login` with your Atlassian email and the token.

## 3. Developer site

- [ ] `forge site provision` (Jira, Confluence, Rovo, 90 days). If it fails, create a site at https://go.atlassian.com/cloud-dev.
- [ ] Confirm you can create a Jira issue, open Confluence at `/wiki`, and open Rovo Chat.

## 4. Register and the `app.rovo` decision

- [ ] From the repo root, `forge register`. Forge writes `app.id` into `manifest.yml`. Commit and push that id. It is public app metadata, not a secret.
- [ ] `npm view @forge/cli version`. 16.1.0 rejects `app.rovo`. If the CLI is newer, paste the block from `PLAN/SPEC.md` into `app:`, run `npm run lint`, and keep the block only if lint stays green.
- [ ] `forge lint` while logged in. This is the check the offline script cannot finish.

## 5. Development install

- [ ] `forge deploy`
- [ ] `forge install` (or `forge install --demo-site`) for **Jira**.
- [ ] Run install again for **Confluence** on the same site.
- [ ] This build adds `read:space:confluence`, `read:page:confluence`, and `write:page:confluence`. Run `forge install --upgrade` for Jira and again for Confluence, then `forge deploy`. Without the upgrade, **Create safety report** returns 403.
- [ ] UI tweaks after this: `forge tunnel`.

## 6. Click-through

- [ ] Jira → **Apps → Health Ops**.
- [ ] Enter a project key you can create issues in. Click **Load sample ward**.
- [ ] You see a medication card with 3 or more incidents, and an open high-priority count lower than the total.
- [ ] **Draft QI action**. Open the new issue. Description is keys and counts. Summary starts with `QI action: review medication`.
- [ ] Open one sample incident. **Incident pattern** lists sibling keys.
- [ ] Confluence: insert **Safety huddle brief**. Same counts. Optional: edit the macro and set 7, 30, or 90 days and the project key.
- [ ] Rovo Chat: "Are there recurring incident patterns we should investigate?" The reply cites issue keys. Agent name: **Clinical Incident Reviewer**.
- [ ] Desk section **Assigned to you in Teamwork Graph** shows overlap keys, "no assigned work", or "query was unavailable". The table is still there in every case.
- [ ] If the graph section is empty and the browser console or the message names a missing scope, add that scope, `forge install --upgrade`, and reload. Do not add a connector or an API key.

CSV fallback, only if the button cannot create issues: Jira → Filters → Import issues from CSV, file `sample-data/incidents.csv`. Map Summary, Issue Type, Status, Priority, Labels, and Description. Labels must include `clinical-incident` and one category.

## 7. Production link for judges

- [ ] `forge deploy -e production`
- [ ] `forge install -e production` on Jira and on Confluence if the recording site should match what judges install.
- [ ] Developer console → your app → **Distribution** → enable sharing. Steps: https://developer.atlassian.com/platform/forge/distribute-your-apps/#start-sharing-your-app
- [ ] Copy the installation link.
- [ ] Put the link in the README and in the Devpost testing instructions. Tell judges to install on Jira and Confluence, open **Apps → Health Ops**, and click **Load sample ward**.

## 8. Video

- [ ] Record from `SUBMISSION/DEMO_SCRIPT.md` (about three minutes) or `PLAN/DEMO_SCRIPT.md` (about five).
- [ ] Public on YouTube. Under 5 minutes. No copyrighted music. No real patient information.
- [ ] The working desk is on screen in the first 20 seconds.
- [ ] The video shows the QI issue, the issue context, the Confluence brief, and one Rovo answer.
- [ ] If Teamwork Graph says unavailable, leave that frame in. Say the line in the script.

## 9. Devpost

- [ ] Paste `SUBMISSION/DEVPOST.md` into https://codegeist2026.devpost.com/.
- [ ] Replace `[paste the production sharing link]` and `[paste the public YouTube URL, under 5 minutes]`.
- [ ] Category: **Apps for Specialized Industries**.
- [ ] Select all three bonuses: Best Agents, Best app with Atlassian MCP, Best apps with Teamwork Graph. Leave Marketplace unselected.
- [ ] Submit on 21 December 2026.

## Not in this build

- No `app.id` until you run `forge register`.
- No `app.rovo` until a CLI release accepts it.
- No Teamwork Graph connector. The bonus path is the curated read.
- No Marketplace listing.
- No deploy was run from the coding environment. There is no Atlassian login there.
