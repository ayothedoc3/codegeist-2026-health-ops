import React from 'react';
import ForgeReconciler, { Inline, Spinner, useProductContext } from '@forge/react';
import Desk from './desk.jsx';
import IssueContext from './issue-context.jsx';
import HuddleBrief from './brief.jsx';

const App = () => {
  const context = useProductContext();
  if (!context) {
    return (
      <Inline alignInline="center">
        <Spinner size="large" label="Loading Health Ops" />
      </Inline>
    );
  }
  const type = context.extension?.type || '';
  if (type === 'jira:issueContext' || type === 'jira:issuePanel') return <IssueContext context={context} />;
  if (type === 'macro') return <HuddleBrief context={context} />;
  return <Desk />;
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
