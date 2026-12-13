import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Button, ButtonGroup, Heading, HelperMessage, Label, Stack, Text, Textfield } from '@forge/react';
import { view } from '@forge/bridge';

const WINDOWS = ['7', '30', '90'];

const Config = () => {
  const [days, setDays] = useState('30');
  const [projectKey, setProjectKey] = useState('');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    view.getContext().then((ctx) => {
      const config = ctx?.extension?.config || {};
      if (WINDOWS.includes(String(config.days))) setDays(String(config.days));
      if (config.projectKey) setProjectKey(String(config.projectKey));
      setReady(true);
    });
  }, []);

  if (!ready) return null;

  return (
    <Stack space="space.200">
      <Heading size="medium">Safety huddle brief</Heading>
      <Text>Choose the window for this meeting page. Leave the project key blank to include every project you can view.</Text>
      <Label labelFor="window">Window</Label>
      <ButtonGroup>
        {WINDOWS.map((window) => (
          <Button key={window} appearance={days === window ? 'primary' : 'subtle'} onClick={() => setDays(window)}>
            {window} days
          </Button>
        ))}
      </ButtonGroup>
      <Label labelFor="project-key">Project key</Label>
      <Textfield
        id="project-key"
        value={projectKey}
        placeholder="PSI"
        onChange={(event) => setProjectKey(String(event?.target?.value ?? event ?? '').toUpperCase())}
      />
      <HelperMessage>Optional. Use the project where the sample ward was loaded.</HelperMessage>
      <Button appearance="primary" onClick={() => view.submit({ days, projectKey: projectKey.trim() })}>
        Save
      </Button>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <Config />
  </React.StrictMode>,
);
