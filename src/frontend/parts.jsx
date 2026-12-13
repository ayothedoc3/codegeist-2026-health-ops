import React from 'react';
import { Button, Lozenge, Text } from '@forge/react';
import { router } from '@forge/bridge';

export const priorityAppearance = (priority = '') => {
  if (/^(highest|high|critical)$/i.test(priority)) return 'removed';
  if (/^medium$/i.test(priority)) return 'moved';
  return 'default';
};

export function fieldValue(event) {
  if (typeof event === 'string') return event;
  return event?.target?.value ?? '';
}

export function IssueKey({ issueKey }) {
  if (!issueKey) return <Text>—</Text>;
  return (
    <Button appearance="subtle" onClick={() => router.navigate({ target: 'issue', issueKey })}>
      {issueKey}
    </Button>
  );
}

export function CountLozenges({ patterns }) {
  const high = patterns?.openHighPriority?.length || 0;
  return (
    <>
      <Lozenge appearance="inprogress">Total: {patterns?.total || 0}</Lozenge>
      <Lozenge appearance="moved">Open: {patterns?.open || 0}</Lozenge>
      <Lozenge appearance="removed">Open high priority: {high}</Lozenge>
    </>
  );
}
