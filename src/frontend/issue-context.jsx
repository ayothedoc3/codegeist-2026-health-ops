import React, { useEffect, useState } from 'react';
import { Button, Heading, Lozenge, SectionMessage, Spinner, Stack, Text } from '@forge/react';
import { invoke } from '@forge/bridge';
import { IssueKey } from './parts.jsx';

function issueKeyFrom(context) {
  return context?.extension?.issue?.key || context?.extension?.issueKey || '';
}

const IssueContext = ({ context }) => {
  const issueKey = issueKeyFrom(context);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [drafting, setDrafting] = useState(false);
  const [draft, setDraft] = useState(null);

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
  }, [issueKey]);

  const draftAction = async () => {
    setDrafting(true);
    try {
      const result = await invoke('draftQiAction', { category: data.category, days: 30 });
      if (result?.ok) setDraft({ ok: true, text: `${result.key}: ${result.summary}` });
      else setDraft({ ok: false, text: result?.error || 'The issue was not created.' });
    } catch (err) {
      setDraft({ ok: false, text: err?.message || 'The issue was not created.' });
    } finally {
      setDrafting(false);
    }
  };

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
    <Stack space="space.150">
      <Heading size="medium">Incident pattern</Heading>
      <Text>
        {data.category} · last {data.days} days · {data.count} in this category
      </Text>
      <Lozenge appearance={data.recurring ? 'moved' : 'default'}>{data.recurring ? 'Recurring' : 'Not recurring'}</Lozenge>
      {data.siblingKeys.length > 0 ? (
        <Stack space="space.050">
          <Text>Related keys</Text>
          {data.siblingKeys.map((key) => (
            <IssueKey key={key} issueKey={key} />
          ))}
        </Stack>
      ) : (
        <Text>No other {data.category} incidents in this window.</Text>
      )}
      {data.recurring && (
        <Button appearance="primary" isDisabled={drafting} onClick={draftAction}>
          {drafting ? 'Drafting QI action' : 'Draft QI action'}
        </Button>
      )}
      {draft && (
        <SectionMessage appearance={draft.ok ? 'success' : 'error'} title={draft.ok ? 'QI action drafted' : 'Could not draft the QI action'}>
          <Text>{draft.text}</Text>
        </SectionMessage>
      )}
    </Stack>
  );
};

export default IssueContext;
