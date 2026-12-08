import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  DynamicTable,
  Heading,
  Inline,
  Lozenge,
  SectionMessage,
  Spinner,
  Stack,
  Text,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const priorityAppearance = (priority = '') => {
  if (/highest|high|critical/i.test(priority)) return 'removed';
  if (/medium/i.test(priority)) return 'moved';
  return 'default';
};

const App = () => {
  const [data, setData] = useState(null);

  useEffect(() => {
    invoke('getDashboard', { days: 30 }).then(setData);
  }, []);

  if (!data) {
    return (
      <Inline alignInline="center">
        <Spinner size="large" label="Loading incidents" />
      </Inline>
    );
  }

  if (!data.ok) {
    return (
      <SectionMessage appearance="error" title="Could not load incidents">
        <Text>{data.error}</Text>
      </SectionMessage>
    );
  }

  const { incidents, patterns } = data;

  const rows = incidents.map((incident) => ({
    key: incident.key,
    cells: [
      { key: 'key', content: <Text>{incident.key}</Text> },
      { key: 'summary', content: <Text>{incident.summary}</Text> },
      { key: 'status', content: <Lozenge>{incident.status || 'Unknown'}</Lozenge> },
      {
        key: 'priority',
        content: <Lozenge appearance={priorityAppearance(incident.priority)}>{incident.priority || 'None'}</Lozenge>,
      },
      { key: 'labels', content: <Text>{incident.labels.join(', ')}</Text> },
    ],
  }));

  return (
    <Stack space="space.300">
      <Heading size="large">Health Ops: Clinical Incident Dashboard</Heading>
      <Text>
        Incidents labelled clinical-incident created in the last 30 days. Ask the{' '}
        Clinical Incident Reviewer Rovo agent to summarise them or find patterns.
      </Text>

      <Inline space="space.200">
        <Lozenge appearance="inprogress">Total: {patterns.total}</Lozenge>
        <Lozenge appearance="moved">Open: {patterns.open}</Lozenge>
        <Lozenge appearance="removed">Open high priority: {patterns.openHighPriority.length}</Lozenge>
      </Inline>

      {patterns.recurringPatterns.length > 0 && (
        <SectionMessage appearance="warning" title="Recurring patterns to review">
          <Stack space="space.050">
            {patterns.recurringPatterns.map((pattern) => (
              <Text key={pattern}>{pattern}</Text>
            ))}
          </Stack>
        </SectionMessage>
      )}

      {incidents.length === 0 ? (
        <SectionMessage title="No clinical incidents found">
          <Text>Create Jira issues labelled clinical-incident (see sample-data/) to populate this dashboard.</Text>
        </SectionMessage>
      ) : (
        <DynamicTable
          head={{
            cells: [
              { key: 'key', content: 'Key' },
              { key: 'summary', content: 'Summary' },
              { key: 'status', content: 'Status' },
              { key: 'priority', content: 'Priority' },
              { key: 'labels', content: 'Categories' },
            ],
          }}
          rows={rows}
        />
      )}
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
