import React, { useCallback, useEffect, useState } from 'react';
import {
  Button,
  ButtonGroup,
  DynamicTable,
  Heading,
  HelperMessage,
  Inline,
  Label,
  Lozenge,
  SectionMessage,
  Select,
  Spinner,
  Stack,
  Text,
  Textfield,
  Box,
} from '@forge/react';
import { invoke, router } from '@forge/bridge';
import { CountLozenges, IssueKey, fieldValue, priorityAppearance } from './parts.jsx';
import { QiDraftButton } from './qi-draft.jsx';
import { Trends } from './trends.jsx';

const WINDOWS = [7, 30, 90];

const Desk = () => {
  const [days, setDays] = useState(30);
  const [projectKey, setProjectKey] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState(null);
  const [seeding, setSeeding] = useState(false);
  const [spaceKey, setSpaceKey] = useState('');
  const [spaces, setSpaces] = useState([]);
  const [spacesError, setSpacesError] = useState('');
  const [spacesLoading, setSpacesLoading] = useState(true);
  const [reporting, setReporting] = useState(false);
  const [report, setReport] = useState(null);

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

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setSpacesLoading(true);
      try {
        const result = await invoke('listSpaces');
        if (cancelled) return;
        if (!result?.ok) {
          setSpacesError(result?.error || 'Could not list Confluence spaces.');
          return;
        }
        const nextSpaces = result.spaces || [];
        setSpaces(nextSpaces);
        setSpaceKey((current) => current || result.defaultKey || nextSpaces[0]?.key || '');
      } catch (error) {
        if (!cancelled) setSpacesError(error?.message || 'Could not list Confluence spaces.');
      } finally {
        if (!cancelled) setSpacesLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const changeDays = (next) => {
    setDays(next);
    load(next, projectKey);
  };

  const seed = async () => {
    if (!projectKey.trim()) {
      setBanner({ appearance: 'warning', title: 'Project key needed', text: 'Enter a project key such as HOPS, then load the sample ward.' });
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

  const publishReport = async (allowAnother) => {
    if (!spaceKey.trim()) {
      setBanner({
        appearance: 'warning',
        title: 'Space key needed',
        text: spaces.length
          ? 'Choose a Confluence space you can view.'
          : 'No Confluence space was found. Create a space, or type a space key you can view.',
      });
      return;
    }
    setReporting(true);
    setReport(null);
    try {
      const result = await invoke('createSafetyReport', {
        days,
        projectKey: projectKey.trim() || undefined,
        spaceKey: spaceKey.trim(),
        allowAnother: Boolean(allowAnother),
      });
      if (!result?.ok) {
        setBanner({ appearance: 'error', title: 'Could not create the safety report', text: result?.error || 'The page was not created.' });
        return;
      }
      setReport(result);
      setBanner({
        appearance: 'success',
        title: result.existing ? 'Safety report already exists' : 'Safety report created',
        text: result.title || 'The Confluence page is ready.',
      });
    } catch (error) {
      setBanner({ appearance: 'error', title: 'Could not create the safety report', text: error?.message || 'The page was not created.' });
    } finally {
      setReporting(false);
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
        <Stack space="space.050">
          <Label labelFor="project-key">Project key</Label>
          <Textfield id="project-key" value={projectKey} placeholder="HOPS" onChange={(event) => setProjectKey(fieldValue(event).toUpperCase())} />
          <HelperMessage>
            {projectKey.trim()
              ? `Showing project ${projectKey.trim().toUpperCase()} only. Refresh to apply it.`
              : 'Blank includes every project you can view.'}
          </HelperMessage>
        </Stack>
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
          <Text>Project keys look like HOPS. The desk is showing every project you can view.</Text>
        </SectionMessage>
      )}

      {data?.ok && (
        <Stack space="space.300">
          <Inline space="space.200" alignBlock="center">
            <CountLozenges patterns={patterns} />
          </Inline>
          <Text>
            {data.projectKey
              ? `Limited to project ${data.projectKey}. `
              : 'No project key is set, so this is every project you can view. '}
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
                      <QiDraftButton
                        category={pattern.category}
                        days={days}
                        projectKey={projectKey.trim()}
                        onCreated={() => load(days, projectKey)}
                      />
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

          <Trends trends={data.trends} patterns={patterns} />
          <QiList actions={data.qiActions} />
          <ReportSection
            spaceKey={spaceKey}
            setSpaceKey={setSpaceKey}
            spaces={spaces}
            spacesError={spacesError}
            spacesLoading={spacesLoading}
            reporting={reporting}
            report={report}
            onCreate={publishReport}
          />
          <GraphSection graph={data.graph} />
        </Stack>
      )}
    </Stack>
  );
};

function QiList({ actions }) {
  if (!actions?.length) return null;
  return (
    <Stack space="space.100" alignInline="start">
      <Heading size="medium">Open QI actions</Heading>
      {actions.map((action) => (
        <Text key={action.key}>
          {action.key} · {action.category || 'uncategorised'} · {action.summary}
        </Text>
      ))}
    </Stack>
  );
}

function spaceKeyFromSelect(option) {
  if (!option) return '';
  if (typeof option === 'string') return option.toUpperCase();
  if (typeof option.value === 'string') return option.value.toUpperCase();
  return fieldValue(option).toUpperCase();
}

function ReportSection({ spaceKey, setSpaceKey, spaces, spacesError, spacesLoading, reporting, report, onCreate }) {
  const options = (spaces || []).map((space) => ({
    label: space.name ? `${space.key} · ${space.name}` : space.key,
    value: space.key,
  }));
  const selected = options.find((option) => option.value === spaceKey) || null;
  const hasPreferred = options.some((option) => option.value === 'QS');
  const known = options.length === 0 || !spaceKey || Boolean(selected);
  return (
    <Stack space="space.100" alignInline="start">
      <Heading size="medium">Safety report</Heading>
      <Text>Creates a Confluence page with the period summary, patterns, high-priority items, the trend table, and open QI actions.</Text>
      <Label labelFor="space-key">Confluence space</Label>
      {spacesLoading && <Spinner size="small" label="Loading spaces" />}
      {spacesError && (
        <SectionMessage appearance="warning" title="Could not list Confluence spaces">
          <Text>{spacesError} Type a space key you can view.</Text>
        </SectionMessage>
      )}
      {!spacesLoading && !spacesError && options.length === 0 && (
        <SectionMessage appearance="warning" title="No Confluence space found">
          <Text>No current space was returned for your account. Create a space in Confluence, then refresh this page.</Text>
        </SectionMessage>
      )}
      {options.length > 0 ? (
        <Select
          inputId="space-key"
          options={options}
          value={selected}
          placeholder="Choose a space"
          onChange={(option) => setSpaceKey(spaceKeyFromSelect(option))}
        />
      ) : (
        !spacesLoading && (
          <Textfield
            id="space-key"
            value={spaceKey}
            placeholder="Space key"
            onChange={(event) => setSpaceKey(fieldValue(event).toUpperCase())}
          />
        )
      )}
      {!spacesLoading && spaceKey && !known && (
        <SectionMessage appearance="warning" title="Space not in the list">
          <Text>Confluence space {spaceKey} is not one of the spaces you can view. Choose another space before creating the report.</Text>
        </SectionMessage>
      )}
      <HelperMessage>
        {spaceKey ? `The report is created in ${spaceKey}, as you.` : 'Choose a space you can view.'}
      </HelperMessage>
      {!spacesLoading && !spacesError && options.length > 0 && !hasPreferred && (
        <HelperMessage>QS was not found. The first space you can view is selected.</HelperMessage>
      )}
      <Button appearance="primary" isDisabled={reporting || spacesLoading} onClick={() => onCreate(false)}>
        {reporting ? 'Creating safety report' : 'Create safety report'}
      </Button>
      {report?.existing && (
        <Button appearance="subtle" onClick={() => onCreate(true)}>
          Create another
        </Button>
      )}
      {report?.url && (
        <Button appearance="subtle" onClick={() => router.open(report.url)}>
          Open report
        </Button>
      )}
    </Stack>
  );
}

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
