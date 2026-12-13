import React, { useState } from 'react';
import {
  Button,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  ModalTitle,
  ModalTransition,
  SectionMessage,
  Stack,
  Text,
} from '@forge/react';
import { invoke, router } from '@forge/bridge';

export function QiDraftButton({ category, days, projectKey, onCreated }) {
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  const close = () => {
    if (!busy) setPreview(null);
  };

  const openPreview = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const result = await invoke('previewQiAction', {
        category,
        days,
        projectKey: projectKey || undefined,
      });
      if (result?.ok) setPreview(result);
      else setNotice({ ok: false, title: 'Could not prepare the QI draft', text: result?.error || 'The draft was not prepared.' });
    } catch (error) {
      setNotice({ ok: false, title: 'Could not prepare the QI draft', text: error?.message || 'The draft was not prepared.' });
    } finally {
      setBusy(false);
    }
  };

  const create = async (allowDuplicate) => {
    setBusy(true);
    try {
      const result = await invoke('draftQiAction', {
        category,
        days,
        projectKey: projectKey || undefined,
        allowDuplicate: Boolean(allowDuplicate),
      });
      if (!result?.ok) {
        setNotice({ ok: false, title: 'Could not draft the QI action', text: result?.error || 'The issue was not created.' });
        setPreview(null);
        return;
      }
      if (result.existing && !result.created) {
        setPreview({ ...preview, existing: { key: result.key, summary: result.summary } });
        return;
      }
      setPreview(null);
      setNotice({ ok: true, title: 'QI action drafted', text: `${result.key}: ${result.summary}` });
      if (onCreated) await onCreated(result);
    } catch (error) {
      setNotice({ ok: false, title: 'Could not draft the QI action', text: error?.message || 'The issue was not created.' });
      setPreview(null);
    } finally {
      setBusy(false);
    }
  };

  const openExisting = () => {
    if (preview?.existing?.key) router.navigate({ target: 'issue', issueKey: preview.existing.key });
  };

  return (
    <Stack space="space.100" alignInline="start">
      <Button appearance="primary" isDisabled={busy} onClick={openPreview}>
        {busy && !preview ? 'Preparing QI draft' : 'Draft QI action'}
      </Button>
      {notice && (
        <SectionMessage appearance={notice.ok ? 'success' : 'error'} title={notice.title}>
          <Text>{notice.text}</Text>
        </SectionMessage>
      )}
      <ModalTransition>
        {preview && (
          <Modal onClose={close} label="QI action draft">
            <ModalHeader>
              <ModalTitle>
                {preview.existing ? 'An open QI action already exists' : 'Confirm QI action'}
              </ModalTitle>
            </ModalHeader>
            <ModalBody>
              <Stack space="space.150" alignInline="start">
                {preview.existing ? (
                  <Text>
                    {preview.existing.key}: {preview.existing.summary}. Open that issue instead of creating another one.
                  </Text>
                ) : (
                  <Text>This creates a Jira issue in {preview.projectKey}. Incident write-ups stay on the original issues.</Text>
                )}
                <Text>{preview.summary}</Text>
                <Text>{preview.description}</Text>
                <Text>Linked keys: {(preview.keys || []).join(', ') || 'none'}</Text>
              </Stack>
            </ModalBody>
            <ModalFooter>
              <Button appearance="subtle" isDisabled={busy} onClick={close}>
                Cancel
              </Button>
              {preview.existing ? (
                <Button appearance="primary" onClick={openExisting}>
                  Open {preview.existing.key}
                </Button>
              ) : (
                <Button appearance="primary" isDisabled={busy} onClick={() => create(false)}>
                  {busy ? 'Creating QI action' : 'Create QI action'}
                </Button>
              )}
              {preview.existing && (
                <Button appearance="subtle" isDisabled={busy} onClick={() => create(true)}>
                  Create another
                </Button>
              )}
            </ModalFooter>
          </Modal>
        )}
      </ModalTransition>
    </Stack>
  );
}
