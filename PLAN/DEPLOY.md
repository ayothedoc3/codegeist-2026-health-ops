# Deploy Health Ops

The owner runs these steps. The coding agent does not have an Atlassian account. Nothing below asks you to paste a token into the repo, the README, or the Devpost text.

The app is **Health Ops** in `https://github.com/ayothedoc3/codegeist-2026-health-ops`. GitHub identity: `ayothedoc3`.

## 1. Machine

- Node.js 20 or newer (`node --version`).
- A clone of this repo and `npm install`.
- `npm test` passes before you deploy.

## 2. Forge CLI

```bash
npm install -g @forge/cli
forge --version
```

16.1.0 was current on 10 Dec 2026. If `npm install -g` is blocked, use a prefix you can write to and put that `bin` directory on `PATH`.

When the CLI asks about usage analytics:

```bash
forge settings set usage-analytics false
```

## 3. API token

1. Open https://id.atlassian.com/manage-profile/security/api-tokens
2. Create a token. Name it `codegeist26`.
3. Copy it into a password manager. You will paste it into `forge login` once.

The token stays on this machine. Do not commit it, do not put it in `manifest.yml`, and do not put it in the Devpost form.

## 4. Log in

```bash
forge login
```

Email: the Atlassian account email. Token: the value from step 3.

## 5. Developer site

Codegeist provides a free site with Jira, Confluence, and Rovo:

```bash
forge site provision
```

You can interrupt the wait with Ctrl+C. Run `forge site provision` again to see the URL. One provisioned site at a time. The site lasts 90 days.

Open the URL and confirm:

- Jira loads and you can create an issue.
- Confluence loads at `/wiki` and you can create a page.
- Rovo Chat is available.

If provision fails, create a site from https://go.atlassian.com/cloud-dev and use that URL in `forge install` instead of `--demo-site`. Rovo has to be on the site or the agent half of the demo cannot be recorded.

## 6. Register

From the repo root:

```bash
forge register
```

Forge writes `app.id` into `manifest.yml`. Commit and push that change. The id is public app metadata.

If the manifest still has an `app.rovo` block and register or deploy reports an unknown property, remove that block, deploy, and add it back when `forge lint` accepts it. The exact block is in [SPEC.md](SPEC.md). Check `npm view @forge/cli version` first. A newer CLI may already accept it.

## 7. Deploy to development

```bash
forge deploy
```

Install on the provisioned site for **Jira** and again for **Confluence**:

```bash
forge install --demo-site
```

Run install twice if the command asks for one product at a time. Choose the site from step 5.

After any later scope change:

```bash
forge install --upgrade
```

UI iteration:

```bash
forge tunnel
```

## 8. Load the sample ward

1. In Jira, open **Apps → Health Ops**.
2. Enter the project key you can create issues in.
3. Click **Load sample ward**.

The button creates synthetic issues labelled `clinical-incident` and `health-ops-sample`, assigned to you. Running it again skips summaries that already exist.

CSV fallback, if the button cannot create issues: Jira → Filters → Import issues from CSV, file `sample-data/incidents.csv`. Map Summary, Issue Type, Status, Priority, Labels, and Description. Labels must include `clinical-incident` and one category (`medication`, `falls`, `documentation`, `infection-control`, `equipment`, `communication`).

You should see at least one recurring medication pattern and an open high-priority count that is lower than the total.

## 9. Check the product

- Desk: change 7 / 30 / 90 days. Draft a QI action from the medication card. Open the new issue. The description has keys and counts.
- Open a sample incident. The **Incident pattern** context lists sibling keys.
- Confluence: create a page, insert **Safety huddle brief**.
- Rovo Chat: ask "Are there recurring incident patterns we should investigate?" The reply cites issue keys.
- If you added a Teamwork Graph connector in the stretch milestone, create the connection in Atlassian Administration using the register name only. There is no API key. Then use **Publish brief** on the desk.

`forge lint` should pass while you are logged in.

## 10. Production and the judge link

Judges install from a sharing link, which requires a production deploy.

```bash
forge deploy -e production
```

Install production on the same site if you want the recording to match what judges get:

```bash
forge install -e production --demo-site
```

Turn on sharing:

1. Open the Forge developer console: https://developer.atlassian.com/console/
2. Select the app → **Distribution**.
3. Enable sharing.
4. Copy the installation link.

The official steps are [Start sharing your app](https://developer.atlassian.com/platform/forge/distribute-your-apps/#start-sharing-your-app).

Put that link in the Devpost submission and in the README. Judges need Jira and Confluence. Tell them to open **Apps → Health Ops** and click **Load sample ward** before they expect data.

## 11. If a judge or a new scope breaks install

- Missing permission after a scope change: `forge install --upgrade` on each environment that has the app.
- Rovo does not list the agent: confirm the production deploy, then refresh Rovo Chat. The agent name is **Clinical Incident Reviewer**.
- Graph section says unavailable: the desk still counts incidents. Check the scope named in the error, add it, upgrade the install, and reload.
- Blank desk: the project has no `clinical-incident` labels yet. Load the sample ward.
