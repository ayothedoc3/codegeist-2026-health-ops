# Demo video script

About three minutes. Under the five-minute limit. Record on the production install, after **Load sample ward**, so the first frame is a working desk. Speak in plain sentences. No copyrighted music. No real patient information.

On-screen title for the first few seconds: **Health Ops. Synthetic ward data.**

The longer five-minute cut is [PLAN/DEMO_SCRIPT.md](../PLAN/DEMO_SCRIPT.md). Use this one if the take needs to stay near three minutes. The desk and the QI issue are the working feature. The agent is the bonus.

## Shot list

| Time | Shot | On screen | Say |
| --- | --- | --- | --- |
| 0:00–0:08 | 1. Title | Black or the Jira page, with the title "Health Ops. Synthetic ward data." | "Health Ops. Synthetic ward data." |
| 0:08–0:25 | 2. Desk, no clicks | Jira **Apps → Health Ops**. The medication card shows 3 or more. The open high-priority lozenge is visible. | "This is the weekly patient-safety huddle, already in Jira. Ward B has a recurring medication pattern, and these high-priority incidents are still open." |
| 0:25–0:45 | 3. Counts and window | Point at total, open, and open high priority. Click **7 days**, then **30 days**. | "Quality teams already log falls, medication errors, and documentation gaps as issues. Health Ops counts the window and flags any category that has happened three or more times." |
| 0:45–1:05 | 4. Rows | The medication card list: keys, summaries, priorities. Summaries are synthetic. | "Every row is a synthetic incident. There are no patient names and no record numbers. The team reviews the process, not a chart." |
| 1:05–1:30 | 5. QI issue | Click **Draft QI action**. Open the new issue. Show the summary and the description of keys and counts. | "Drafting a QI action creates a follow-up issue: the category, the count, and the issue keys. The incident write-ups stay on the original issues." |
| 1:30–1:50 | 6. Issue context | Open one medication incident. Show **Incident pattern**, the recurring lozenge, and the sibling keys. | "On the issue itself, the context panel says this is part of the medication pattern and lists the related keys." |
| 1:50–2:15 | 7. Confluence | A page. Insert **Safety huddle brief**. The same total, open, open high priority, and medication count appear. | "The huddle meets in Confluence. The brief is the same numbers the desk just showed, so the meeting page matches the log." |
| 2:15–2:40 | 8. Rovo | Rovo Chat. Choose **Clinical Incident Reviewer** if the picker is shown. Ask: "Are there recurring incident patterns we should investigate?" Wait until the answer cites keys. | "The same review is a Rovo agent. It can only report what the Jira tools return. Ask it for the pattern and it names the medication cluster and the open high-priority keys." |
| 2:40–2:52 | 9. Graph | Back on the desk. **Assigned to you in Teamwork Graph**. If it says the query is unavailable, leave that message on screen. | "Teamwork Graph tells us which of these incidents are assigned to me. The desk still works when the graph is quiet." |
| 2:52–3:00 | 10. Close | The desk, then you if you want a face on the last line. | "I'm Ayokunle Ademola-John. I built Health Ops so the huddle is ready before the meeting starts." |

Optional insert, only if shot 8 finishes early: a still of `rovo:agent`, `rovo:skill`, and `rovo:mcp` in `manifest.yml`, with the line "Those read tools are also an MCP server, and the review steps are a Rovo skill other agents can reuse." Do not add this if it pushes the video past five minutes.

## Before you press record

- Production app installed on Jira and Confluence. Rovo Chat opens without a login wall.
- Sample ward loaded. You are the assignee, so the graph section has a chance to overlap.
- One QI draft already created once, off camera, so you know the project has an issue type. Delete that draft. The on-camera click should be the first one the viewer sees.
- Browser zoom is readable. Hide unrelated bookmarks.
- If the graph section is unavailable, leave it. Say the line in shot 9. Do not cut the section out of the build.

## If something fails on camera

- Desk empty: stop, load the sample ward, start again from shot 2.
- Rovo slow: cut to the issue context, then come back if the answer arrives inside the five minutes.
- Macro cannot read Jira: show the error once, say the desk is the system of record, and move to Rovo.
