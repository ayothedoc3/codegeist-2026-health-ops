// Synthetic ward used by the desk button and sample-data/incidents.csv.
// Operational sentences only. No names, record numbers, or contact details.

export const SAMPLE_INCIDENTS = [
  {
    summary: 'Medication given late during shift handover on Ward B',
    issueType: 'Task',
    status: 'To Do',
    priority: 'High',
    labels: ['clinical-incident', 'medication'],
    description: 'Synthetic demo. An oral medication was given late during shift handover on Ward B.',
  },
  {
    summary: 'Duplicate medication dose charted on the morning round on Ward B',
    issueType: 'Task',
    status: 'In Progress',
    priority: 'High',
    labels: ['clinical-incident', 'medication'],
    description: 'Synthetic demo. The same dose was charted twice during the morning round on Ward B.',
  },
  {
    summary: 'Medication label did not match the prescription in the Ward B treatment room',
    issueType: 'Task',
    status: 'Done',
    priority: 'Highest',
    labels: ['clinical-incident', 'medication'],
    description:
      'Synthetic demo. A prepared syringe label did not match the prescription and was caught before administration.',
  },
  {
    summary: 'Missed medication administration window on the Ward B evening shift',
    issueType: 'Task',
    status: 'To Do',
    priority: 'High',
    labels: ['clinical-incident', 'medication'],
    description: 'Synthetic demo. A scheduled dose was missed during the evening administration window on Ward B.',
  },
  {
    summary: 'Fall recorded on Ward B while getting out of bed',
    issueType: 'Task',
    status: 'To Do',
    priority: 'Medium',
    labels: ['clinical-incident', 'falls'],
    description: 'Synthetic demo. A fall was recorded on Ward B while getting out of bed. No injury was noted.',
  },
  {
    summary: 'Discharge summary left the allergy section blank on Ward B',
    issueType: 'Task',
    status: 'In Progress',
    priority: 'Medium',
    labels: ['clinical-incident', 'documentation'],
    description: 'Synthetic demo. The allergy section was left blank on a Ward B discharge summary.',
  },
  {
    summary: 'Hand hygiene audit on Ward B was below the monthly target',
    issueType: 'Task',
    status: 'To Do',
    priority: 'Low',
    labels: ['clinical-incident', 'infection-control'],
    description: 'Synthetic demo. The monthly hand hygiene audit on Ward B was below the target.',
  },
  {
    summary: 'Infusion pump alarm silenced and not reset on Ward B',
    issueType: 'Task',
    status: 'To Do',
    priority: 'Medium',
    labels: ['clinical-incident', 'equipment'],
    description: 'Synthetic demo. An infusion pump alarm on Ward B was silenced and was not reset before the next check.',
  },
  {
    summary: 'Shift handover omitted a pending laboratory result on Ward B',
    issueType: 'Task',
    status: 'Done',
    priority: 'Low',
    labels: ['clinical-incident', 'communication'],
    description: 'Synthetic demo. The shift handover on Ward B did not mention a pending laboratory result.',
  },
  {
    summary: 'Wheelchair brake did not hold during a routine check on Ward B',
    issueType: 'Task',
    status: 'To Do',
    priority: 'Low',
    labels: ['clinical-incident', 'equipment'],
    description: 'Synthetic demo. A routine check found a wheelchair brake on Ward B that did not hold.',
  },
];

export const CSV_HEADERS = ['Summary', 'Issue Type', 'Status', 'Priority', 'Labels', 'Description'];

function csvCell(value) {
  const text = String(value ?? '');
  if (/[",\n]/.test(text)) return `"${text.replaceAll('"', '""')}"`;
  return text;
}

export function catalogToCsv(rows = SAMPLE_INCIDENTS) {
  const lines = [CSV_HEADERS.join(',')];
  for (const row of rows) {
    lines.push(
      [row.summary, row.issueType, row.status, row.priority, row.labels.join(' '), row.description].map(csvCell).join(','),
    );
  }
  return `${lines.join('\n')}\n`;
}

export function findUnsafeSampleText(text) {
  const problems = [];
  if (String(text).includes('@')) problems.push('@');
  if (/MRN/i.test(text)) problems.push('MRN');
  if (/\d{6,}/.test(text)) problems.push('long digit run');
  return problems;
}
