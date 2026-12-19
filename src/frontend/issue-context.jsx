import React, { useEffect, useState } from 'react';
import { Heading, Inline, Lozenge, SectionMessage, Spinner, Stack, Text } from '@forge/react';
import { invoke } from '@forge/bridge';
import { IssueKey } from './parts.jsx';
import { QiDraftButton } from './qi-draft.jsx';

function issueKeyFrom(context) {
  return context?.extension?.issue?.key || context?.extension?.issueKey || '';
}

const IssueContext = ({ context }) => {
  const issueKey = issueKeyFrom(context);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    invoke('getIssueContext', { issueKey, days: 30 })
      .then((result) => {
        if (cancelled) return;
        if (result?.ok) setData(result);
        else setError(result?.error || 'Could not load this issue.');
      })
      .catch((err) => {
        if (!cancelled) setError(err?.message || 'Could not load this issue.');
      });
    return () => {
      cancelled = true;
    };
  }, [issueKey, reloadKey]);

  if (error) {
    return (
      <SectionMessage appearance="error" title="Could not load the incident pattern">
        <Text>{error}</Text>
      </SectionMessage>
    );
  }
  if (!data) return <Spinner label="Loading incident pattern" />;

  if (!data.isIncident) {
    return (
      <SectionMessage title="Not a clinical incident">
        <Text>{data.message}</Text>
      </SectionMessage>
    );
  }

  return (
    <Stack space="space.150" alignInline="start">
      <Heading size="small">{data.key}</Heading>
      <Text>{data.summary}</Text>
      <Text>
        {data.key} is one of {data.count} {data.category} incidents in the last {data.days} days.
      </Text>
      <Lozenge appearance={data.recurring ? 'moved' : 'default'}>{data.recurring ? 'Recurring' : 'Not recurring'}</Lozenge>
      {data.siblingKeys.length > 0 ? (
        <Stack space="space.050" alignInline="start">
          <Text>Related keys</Text>
          <Inline space="space.100" alignInline="start" shouldWrap>
            {data.siblingKeys.map((key) => (
              <IssueKey key={key} issueKey={key} />
            ))}
          </Inline>
        </Stack>
      ) : (
        <Text>No other {data.category} incidents in this window.</Text>
      )}
      {data.recurring && (
        <QiDraftButton category={data.category} days={data.days} onCreated={() => setReloadKey((value) => value + 1)} />
      )}
    </Stack>
  );
};

export default IssueContext;
