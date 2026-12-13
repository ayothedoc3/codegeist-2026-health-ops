import React, { useCallback, useEffect, useState } from 'react';
import {
  Button,
  ButtonGroup,
  DynamicTable,
  Heading,
  Inline,
  Label,
  Lozenge,
  SectionMessage,
  Spinner,
  Stack,
  Text,
  Textfield,
  Box,
} from '@forge/react';
import { invoke } from '@forge/bridge';
import { CountLozenges, IssueKey, fieldValue, priorityAppearance } from './parts.jsx';

const WINDOWS = [7, 30, 90];

const Desk = () => {
  const [days, setDays] = useState(30);
  const [projectKey, setProjectKey] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState(null);
  const [drafting, setDrafting] = useState('');
  const [seeding, setSeeding] = useState(false);

  const load = useCallback(async (nextDays, nextKey) => {
    setLoading(true);
    try {
      const result = await invoke('getDashboard', {
        days: nextDays,
        projectKey: nextKey.trim() || undefined,
      });
      if (result?.ok) {
        setData(result);
      } else {
        setBanner({ appearance: 'error', title: 'Could not load incidents', text: result?.error || 'Jira search failed.' });
      }
    } catch (error) {
      setBanner({
        appearance: 'error',
        title: 'Could not load incidents',
        text: error?.message || 'Jira search failed.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(30, '');
  }, [load]);

  const changeDays = (next) => {
    setDays(next);
    load(next, projectKey);
  };

  const seed = async () => {
    if (!projectKey.trim()) {
      setBanner({ appearance: 'warning', title: 'Project key needed', text: 'Enter a project key such as PSI, then load the sample ward.' });
      return;
    }
    setSeeding(true);
    setBanner(null);
    try {
      const result = await invoke('seedSampleWard', { projectKey: projectKey.trim() });
      const created = result?.created?.length || 0;
      const skipped = result?.skipped?.length || 0;
      if (result?.ok) {
        const warning = result.warnings?.length ? ` ${result.warnings[0]}` : '';
        setBanner({
          appearance: result.warnings?.length ? 'warning' : 'success',
          title: 'Sample ward loaded',
          text: `Created ${created} synthetic issues. Skipped ${skipped} that were already there.${warning}`,
        });
      } else {
        setBanner({
          appearance: 'error',
          title: 'Could not load the sample ward',
          text: result?.error || 'No issues were created.',
        });
      }
      if (created || skipped) await load(days, projectKey);
    } catch (error) {
      setBanner({ appearance: 'error', title: 'Could not load the sample ward', text: error?.message || 'No issues were created.' });
    } finally {
      setSeeding(false);
    }
  };

  const draft = async (category) => {
    setDrafting(category);
    try {
      const result = await invoke('draftQiAction', {
        category,
        days,
        projectKey: projectKey.trim() || undefined,
      });
      if (result?.ok) {
        setBanner({ appearance: 'success', title: 'QI action drafted', text: `${result.key}: ${result.summary}` });
      } else {
        setBanner({ appearance: 'error', title: 'Could not draft the QI action', text: result?.error || 'The issue was not created.' });
      }
    } catch (error) {
      setBanner({ appearance: 'error', title: 'Could not draft the QI action', text: error?.message || 'The issue was not created.' });
    } finally {
      setDrafting('');
    }
  };

  const patterns = data?.patterns;
  const incidents = data?.incidents || [];
  const rows = incidents.map((incident) => ({
    key: incident.key,
    cells: [
      { key: 'key', content: <IssueKey issueKey={incident.key} /> },
      { key: 'summary', content: <Text>{incident.summary}</Text> },
      { key: 'status', content: <Lozenge>{incident.status || 'Unknown'}</Lozenge> },
      {
        key: 'priority',
        content: <Lozenge appearance={priorityAppearance(incident.priority)}>{incident.priority || 'None'}</Lozenge>,
      },
      { key: 'labels', content: <Text>{incident.labels?.length ? incident.labels.join(', ') : 'uncategorised'}</Text> },
    ],
  }));

  return (
    <Stack space="space.300">
      <Stack space="space.100">
        <Heading size="large">Health Ops</Heading>
        <Text>
          Weekly patient-safety huddle. Counts come from Jira issues labelled clinical-incident. The sample ward is synthetic operational text.
        </Text>
      </Stack>

      <Inline space="space.100" alignBlock="end">
        <ButtonGroup>
          {WINDOWS.map((window) => (
            <Button key={window} appearance={days === window ? 'primary' : 'subtle'} onClick={() => changeDays(window)}>
              {window} days
            </Button>
          ))}
        </ButtonGroup>
        <Label labelFor="project-key">Project key</Label>
        <Textfield id="project-key" value={projectKey} placeholder="PSI" onChange={(event) => setProjectKey(fieldValue(event).toUpperCase())} />
        <Button onClick={() => load(days, projectKey)}>Refresh</Button>
        <Button appearance="primary" isDisabled={seeding} onClick={seed}>
          {seeding ? 'Loading sample ward' : 'Load sample ward'}
        </Button>
      </Inline>

      {loading && <Spinner size={data ? 'medium' : 'large'} label="Loading incidents" />}

      {banner && (
        <SectionMessage appearance={banner.appearance} title={banner.title}>
          <Text>{banner.text}</Text>
        </SectionMessage>
      )}

      {data?.projectKeyIgnored && (
        <SectionMessage appearance="warning" title="Project key ignored">
          <Text>Project keys look like PSI. The desk is showing every project you can view.</Text>
        </SectionMessage>
      )}

      {data?.ok && (
        <Stack space="space.300">
          <Inline space="space.200" alignBlock="center">
            <CountLozenges patterns={patterns} />
          </Inline>
          <Text>
            {data.projectKey ? `Project ${data.projectKey}. ` : 'All projects you can view. '}
            Last {data.days} days.
            {patterns.openHighPriority.length > 0
              ? ` Open high priority: ${patterns.openHighPriority.map((item) => item.key).join(', ')}.`
              : ''}
          </Text>

          {patterns.recurringPatterns.length > 0 ? (
            <Stack space="space.150">
              <Heading size="medium">Recurring patterns</Heading>
              {patterns.recurringPatterns.map((pattern) => {
                const members = incidents.filter((incident) => incident.labels?.includes(pattern.category));
                return (
                  <Box key={pattern.category} padding="space.200" backgroundColor="color.background.warning">
                    <Stack space="space.100">
                      <Inline space="space.100" alignBlock="center">
                        <Heading size="small">{pattern.category}</Heading>
                        <Lozenge appearance="moved">{pattern.count} incidents</Lozenge>
                      </Inline>
                      {members.map((incident) => (
                        <Text key={incident.key}>
                          {incident.key} · {incident.summary} · {incident.priority || 'None'} · {incident.status || 'Unknown'}
                        </Text>
                      ))}
                      <Button appearance="primary" isDisabled={drafting === pattern.category} onClick={() => draft(pattern.category)}>
                        {drafting === pattern.category ? 'Drafting QI action' : 'Draft QI action'}
                      </Button>
                    </Stack>
                  </Box>
                );
              })}
            </Stack>
          ) : (
            incidents.length > 0 && (
              <SectionMessage title="No recurring category">
                <Text>A category is recurring when it has 3 or more incidents in this window.</Text>
              </SectionMessage>
            )
          )}

          {incidents.length === 0 ? (
            <SectionMessage title="No clinical incidents in this window">
              <Text>
                Health Ops counts issues labelled clinical-incident, plus one category: medication, falls, documentation,
                infection-control, equipment, or communication. Enter a project key and click Load sample ward.
              </Text>
            </SectionMessage>
          ) : (
            <DynamicTable
              head={{
                cells: [
                  { key: 'key', content: 'Key' },
                  { key: 'summary', content: 'Summary' },
                  { key: 'status', content: 'Status' },
                  { key: 'priority', content: 'Priority' },
                  { key: 'labels', content: 'Category' },
                ],
              }}
              rows={rows}
            />
          )}

          <GraphSection graph={data.graph} />
        </Stack>
      )}
    </Stack>
  );
};

function GraphSection({ graph }) {
  return (
    <Stack space="space.100">
      <Heading size="medium">Assigned to you in Teamwork Graph</Heading>
      {!graph?.available && (
        <SectionMessage appearance="warning" title="Teamwork Graph query was unavailable">
          <Text>{graph?.reason || 'The query was unavailable. Incident counts above are unchanged.'}</Text>
        </SectionMessage>
      )}
      {graph?.available && graph.overlapKeys?.length > 0 && (
        <Text>
          {graph.overlapKeys.length} assigned work {graph.overlapKeys.length === 1 ? 'item is' : 'items are'} in this incident window:{' '}
          {graph.overlapKeys.join(', ')}.
        </Text>
      )}
      {graph?.available && !graph.overlapKeys?.length && !graph.assigned?.length && (
        <Text>The query returned no assigned work.</Text>
      )}
      {graph?.available && !graph.overlapKeys?.length && graph.assigned?.length > 0 && (
        <Text>None of the assigned work items are clinical incidents in this window.</Text>
      )}
    </Stack>
  );
}

export default Desk;
