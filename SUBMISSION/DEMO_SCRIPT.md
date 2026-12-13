# Demo video script

About four minutes. Stay under 4 minutes 30 seconds, and under the five-minute limit. Record on the production install. Speak in plain sentences. No copyrighted music. No real patient information.

On-screen title for the first few seconds: **Health Ops. Synthetic ward data.**

## Shot list

| Time | Shot | On screen | Say |
| --- | --- | --- | --- |
| 0:00–0:10 | 1. Title | Jira, with the title "Health Ops. Synthetic ward data." | "Health Ops. Synthetic ward data. This is the weekly patient-safety huddle, prepared inside Jira." |
| 0:10–0:40 | 2. Load the ward | **Apps → Health Ops**. Point at the project key. The placeholder is HOPS. Clear it for a moment so the helper says a blank key includes every project you can view, then type the project key and click **Load sample ward**. Wait for the success banner. | "Quality teams already log falls, medication errors, and documentation gaps as issues. I load a synthetic ward. There are no patient names and no record numbers." |
| 0:40–1:05 | 3. Patterns | The medication card, the total, open, and open high-priority lozenges, and the issue table. | "A category with three or more incidents is recurring. Ward B has a medication pattern, and these high-priority incidents are still open." |
| 1:05–1:30 | 4. Trends | Scroll to **Trend**. Show the stacked weekly chart, the week table, and the priority chart. | "The same window is a week-by-week trend by category, and a priority breakdown. The huddle can see whether the pattern is still arriving." |
| 1:30–2:25 | 5. Guided review | Rovo Chat. Choose **Clinical Incident Reviewer** if the picker is shown. Ask: "Walk me through a root-cause review of the medication pattern." When it asks about a factor group, answer: "The trolley checklist is easy to skip at handover. No other factors. Action: the ward pharmacist reviews the checklist by Friday. Write that as a comment on the first medication issue." Wait until it reads the text back. Say "Yes, write it." Then open that issue and show the new comment. | "The agent walks a London Protocol review. It does not invent a cause, and it does not write the comment until I confirm. The comment is about the process, not a person." |
| 2:25–3:05 | 6. QI confirm | Back on the desk. Click **Draft QI action** on the medication card. Read the title, the description, and the linked keys in the dialog. Click **Create QI action**. Show the new issue, then click **Draft QI action** again and show **Open** for the existing issue. | "Drafting shows the follow-up before it creates anything. The description is the category, the count, and the keys. The incident write-ups stay on the original issues. A second click opens the QI action that is already open." |
| 3:05–3:40 | 7. Confluence report | On the desk, show the space already selected (ITO or another quality, safety, or IT operations space). Click **Create safety report**. Open the page. Point at the summary, the pattern, the trend table, and the QI action. | "One click writes the safety report into Confluence: the period, the pattern, the high-priority items, the trend, and the QI action." |
| 3:40–4:05 | 8. Huddle macro | On a meeting page, insert **Safety huddle brief**. The same total, open, and medication count appear. | "The huddle meets on this page. The brief is the same numbers, so the meeting matches the log." |
| 4:05–4:25 | 9. Close | Back on the desk. If **Assigned to you in Teamwork Graph** has keys, point at them. If it says the query is unavailable, leave that message. Then you, if you want a face on the last line. | "Teamwork Graph shows which of these incidents are assigned to me. The desk still works when the graph is quiet. I'm Ayokunle Ademola-John. I built Health Ops so the huddle is ready before the meeting starts." |

If shot 5 runs long, skip the second half of the factor answer and go straight to "Yes, write it" once the agent has repeated one factor and one action. Do not add a manifest still if the take is already past four minutes.

## Before you press record

- Production app deployed from this branch. `forge install --upgrade` has been run for Jira and for Confluence, so the report button has its scopes.
- The sample ward is not loaded yet, or you delete the previous `health-ops-sample` issues, so the load click is the one on camera.
- No open issue labelled `health-ops-qi` in the project, so the first **Draft QI action** creates and the second click shows the existing one.
- The desk can read at least one Confluence space, and you can create a page there. No page titled `Health Ops safety report: <PROJECT>, last 30 days` yet, so the first report click creates it.
- Rovo Chat opens without a login wall. Browser zoom is readable. Hide unrelated bookmarks.

## If something fails on camera

- Desk empty after the load: stop, read the banner, start again from shot 2.
- Rovo slow: cut to the trend chart, then come back if the answer arrives inside four and a half minutes.
- Report returns 403: say the Confluence scopes need `forge install --upgrade`, show the huddle macro, and move on.
- Macro cannot read Jira: show the error once, say the desk is the system of record, and close on the desk.
- Graph unavailable: leave the message on screen and say the line in shot 9.
