import React, { useEffect, useState } from 'react';
import { Heading, Inline, Lozenge, SectionMessage, Spinner, Stack, Text, useConfig } from '@forge/react';
import { invoke } from '@forge/bridge';
import { CountLozenges } from './parts.jsx';

const HuddleBrief = ({ context }) => {
  const liveConfig = useConfig();
  const config = liveConfig || context?.extension?.config || {};
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    invoke('getDashboard', {
      days: config.days || 30,
      projectKey: config.projectKey || undefined,
    })
      .then((result) => {
        if (cancelled) return;
        if (result?.ok) {
          setData(result);
          setError('');
        } else {
          setError(result?.error || 'Jira could not be reached from Confluence. The Jira desk is the system of record.');
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err?.message || 'Jira could not be reached from Confluence. The Jira desk is the system of record.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [context, liveConfig, config.days, config.projectKey]);

  if (loading && !data) return <Spinner size="large" label="Loading huddle brief" />;
  if (error && !data) {
    return (
      <SectionMessage appearance="error" title="Could not load the huddle brief">
        <Text>{error}</Text>
      </SectionMessage>
    );
  }
  if (!data) return <Spinner size="large" label="Loading huddle brief" />;

  const patterns = data.patterns;
  return (
    <Stack space="space.200">
      <Heading size="medium">Safety huddle brief</Heading>
      <Text>
        Last {data.days} days. {data.projectKey ? `Project ${data.projectKey}.` : 'All projects you can view. Edit the macro to change the window or project.'}
      </Text>
      {loading && <Spinner size="medium" label="Refreshing huddle brief" />}
      {error && (
        <SectionMessage appearance="error" title="Could not refresh the huddle brief">
          <Text>{error}</Text>
        </SectionMessage>
      )}
      <Inline space="space.200" alignBlock="center">
        <CountLozenges patterns={patterns} />
      </Inline>
      {patterns.recurringPatterns.length === 0 ? (
        <Text>No category has 3 or more incidents in this window.</Text>
      ) : (
        patterns.recurringPatterns.map((pattern) => (
          <Stack key={pattern.category} space="space.050">
            <Inline space="space.100" alignBlock="center">
              <Lozenge appearance="moved">{pattern.category}</Lozenge>
              <Text>
                {pattern.count} incidents: {pattern.keys.join(', ')}
              </Text>
            </Inline>
          </Stack>
        ))
      )}
      <Text>
        Open high priority:{' '}
        {patterns.openHighPriority.length
          ? patterns.openHighPriority.map((item) => `${item.key} (${item.priority})`).join(', ')
          : 'none'}
      </Text>
    </Stack>
  );
};

export default HuddleBrief;
