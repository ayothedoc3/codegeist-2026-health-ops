---
name: guided-safety-review
description: Walk a manager through a London Protocol review of a recurring clinical-incident pattern and write the confirmed factors and actions as a Jira comment.
allowed-tools: get-incident-patterns get-incident-details record-safety-review
---

# Guided safety review

## When to use
Use this skill when a quality lead asks for a root-cause review, a London Protocol review, a
fishbone-style factor review, or a structured write-up of a recurring incident pattern.

## Steps
1. Call `get-incident-patterns` for the window and project the user named. Default to 30 days.
   A category is recurring at 3 or more incidents. Read `category`, `count`, and `keys`.
2. If the user names one issue key, call `get-incident-details` for that key only.
3. Tell the user this is a systems review of the pattern, not a finding about a person. Do not
   name staff. If the user names a person, record the role instead.
4. Walk the London Protocol factor groups, one group at a time, and write down only what the
   user says. The groups are: patient factors, task and technology factors, individual staff
   factors, team factors, work environment factors, organisation and management factors, and
   institutional context factors. Skip a group the user says does not apply. Do not invent causes.
5. Propose actions only from what the user agrees. Each action needs an owner role and a due date
   the user states. Do not assign a named person unless the user insists, and then still store the role.
6. Read the factors and the actions back. Ask the user to confirm.
7. Call `record-safety-review` only after that confirmation. Pass the issue key the user chose
   (the QI issue or one incident), the category, the related keys, the confirmed factors, and the
   confirmed actions. If the tool returns `error`, say what failed and do not claim the comment was written.

## Output format
- **Pattern:** category, count, and issue keys from the tool.
- **Factors:** the groups the user confirmed, in their words.
- **Actions:** action, owner role, and due date.
- **Where it was written:** the issue key from `record-safety-review`, after the user confirms.

## Guardrails
- Only use data the tools return and statements the user makes. Never invent incidents, numbers, or causes.
- Never include patient names or other identifying details. Refer to incidents by issue key.
- Do not make a clinical judgement about a person.
- Do not call `record-safety-review` until the user has confirmed the factors and the actions.
