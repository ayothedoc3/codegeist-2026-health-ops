# Handoff for the coding agent

Build the app described in [SPEC.md](SPEC.md), in the order in [BUILD_PLAN.md](BUILD_PLAN.md). The product case is [CONCEPT.md](CONCEPT.md). Deploy, demo, and Devpost drafts are in this folder. Update those drafts if a click path changes. This environment has no Atlassian credentials. Leave the app ready to deploy.

## Identity

The GitHub account is `ayothedoc3`. The owner is Ayokunle Ademola-John, MD, MPH (Ayothedoc). Commits, the README, the license, and the Devpost draft use that name. Do not introduce any other personal or company identity.

## Read this first

1. [SPEC.md](SPEC.md) is the contract. The manifest outline and the privacy rules win over a clever variant.
2. The starter already implements JQL, pattern counts, three read actions, a desk, a prompt, and a skill. Extend those files.
3. [Manifest findings](SPEC.md#manifest-findings) record a real schema check. Repeat it after every manifest edit.

## Repo layout

```text
manifest.yml
package.json                 # "type": "module", test script: node --test
src/incidents.js             # pure helpers + Jira search
src/actions/incidents.js     # Rovo action handlers
src/resolvers/index.js       # UI Kit resolver
src/frontend/index.jsx       # UI Kit entry
resources/prompts/clinical-incident-reviewer.txt
skills/clinical-incident-review/SKILL.md
sample-data/incidents.csv
test/incidents.test.js
PLAN/                        # these docs
```

Keep new pure helpers in `src/` where the tests can import them. Keep `@forge/api` calls in the action and resolver files.

## Commands

```bash
npm install
npm test
```

Node 22 is installed here. The Forge runtime in the manifest is `nodejs26.x`, which CLI 16.1.0 accepts. The app does not need Node 26 on the laptop.

Forge CLI, from 10 Dec 2026:

```bash
npm install -g @forge/cli
forge --version    # 16.1.0 was current
```

If a global install is not permitted, install with `npm install --prefix /tmp/forge-cli @forge/cli` and call the binary under that prefix. Set `forge settings set usage-analytics false` when the CLI asks, so lint can run non-interactively.

### Offline schema check

`forge lint` does not fully run without the owner:

- No `app.id`: `Invalid app details... Register your app by running forge register.`
- With `app.id`: `Not logged in. Run forge login...`

Validate with Ajv against the schema file shipped in the CLI:

`node_modules/@forge/cli/node_modules/@forge/manifest/out/schema/manifest-schema.json`

or, on a global install, the same path under the CLI package. Parse `manifest.yml` with the `yaml` package, compile the schema with Ajv `allErrors: true` and `strict: false`, and print every error. On 10 Dec 2026 that check was valid only after `app.rovo` was removed.

After the owner logs in, `forge lint` is the final manifest check. Run it once they have.

## Owner account (the coding agent cannot do these)

1. Create a free Atlassian developer site. Prefer `forge site provision` (Codegeist path: Jira, Confluence, Jira Service Management, Rovo, 90 days, one site at a time).
2. Create an API token at https://id.atlassian.com/manage-profile/security/api-tokens
3. `forge login` with the Atlassian email and that token.
4. `forge register` in this repo. Commit the `app.id` it writes. The id is not a secret.
5. `forge deploy`, then `forge install` on Jira and on Confluence (`forge install --demo-site` when the provisioned site should be selected).
6. After any scope change: `forge install --upgrade`.
7. `forge deploy -e production`, then sharing, as in [DEPLOY.md](DEPLOY.md).

`forge tunnel` is the UI iteration loop once the app is installed. The coding agent should document it and not claim the tunnel was exercised.

## Pitfalls

- **`app.rovo` is invalid on CLI 16.1.0** and required by the public docs from 5 Jan 2027. Ship without it until the schema accepts it, then add the block in the spec. Do not invent a workaround object.
- **Function keys.** The docs say 23 characters. This CLI's schema does not enforce that, and it accepted the longer starter keys. New keys in the spec are already short. Keep them that way.
- **Conversation starters** are max 85 characters in this schema. Agent name max 30. MCP name max 30. Skill `name` must equal the directory name.
- **`allowed-tools`** must include every `dependencies.tools` entry.
- **Closed status.** Exact names only. The substring test marks Abandoned as closed.
- **Search API.** `POST /rest/api/3/search/jql` with `nextPageToken`. The old search GET is gone.
- **QI text** is keys and counts. Incident descriptions stay out of the new issue.
- **MCP is read-only.** `draft-qi-action` is `actionVerb: CREATE`. Automation-triggered agents will not call CREATE. The chat agent can. MCP does not list it.
- **Graph.** Curated query, `first: 25`, as the user. Raw `cypherQuery` will fail for a new app. A graph error must not blank the desk.
- **Scopes.** Adding a scope does nothing until `forge install --upgrade`.
- **Two products.** The macro needs the app installed on Confluence. The desk needs Jira.
- **Issue type Task** may not exist. Fall back to the first non-subtask type.
- **Sample assignee** is the current user, so the assigned-work query has a chance to overlap.
- **PHI.** Synthetic operational sentences only. No names, record numbers, dates of birth, addresses, emails, or phone numbers in code, tests, CSV, prompts, or docs.
- **Secrets.** No API tokens, no `.env`, no credential files. `.gitignore` already ignores `.env` and `.forge/`.
- **Forge LLM.** Do not add `@forge/llm`, an LLM module, or a remote model. Rovo is the language layer. Counts are code.
- **Egress.** Do not add `permissions.external`. The app calls Atlassian APIs only.
- **Placeholders.** M2 may render a placeholder for a new module. M3–M5 replace it before the code freeze. A placeholder in the production deploy is a failed milestone.

## Definition of done

The coding agent is done when all of these are true:

- `npm test` passes, including the new cases in the spec.
- Ajv accepts `manifest.yml` on the installed CLI schema.
- Every module key points at a handler, resource, or skill directory that exists.
- The desk, issue context, and macro are implemented, with empty and error states.
- Sample load and QI draft share the tested builders.
- The agent, skill, and MCP match the spec, and MCP does not expose the create action.
- The Teamwork Graph read returns overlap data or `available: false` without throwing.
- The root README points at this `PLAN/` folder and matches the shipped click path.
- `app.rovo` is included only if the schema accepts it, and the README says which choice was made.
- The tree has no token, no `.env`, and no patient identifiers.
- [DEPLOY.md](DEPLOY.md), [DEMO_SCRIPT.md](DEMO_SCRIPT.md), and [DEVPOST_SUBMISSION.md](DEVPOST_SUBMISSION.md) still match the UI.

The owner is done when [BUILD_PLAN.md](BUILD_PLAN.md) owner steps are done: production install link, a public YouTube video under five minutes, and a Devpost submission before 22 Dec 2026, 12:00 PST.

## Git

Branch from `main` with the repo's branch prefix when you implement. Open a pull request to `main`. Do not force-push `main`. Commit `app.id` after the owner registers. Leave the API token out of commits, PR text, and logs.
