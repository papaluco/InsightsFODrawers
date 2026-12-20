// Screen 6: Save drawer. Name (unique within the district), Description (up to 250), Owner (defaults to the current user;
// changing it reassigns the report), Module (read-only). The server checks the name and the permission again.

import { useState } from 'react';
import { MODULE_LABEL } from '../listModel';
import type { ReportModule, DistrictUser } from '../../service/reportsService';
import { ScDrawer } from '../ui/ScDrawer';
import { ScSelect, ScTextArea, ScTextField } from '../ui/ScForm';
import { ScButton } from '../ui/ScUi';

export interface SaveValues {
  name: string;
  description: string;
  ownerUserId: number;
}

interface Props {
  isNew: boolean;
  isTemplate: boolean;
  initial: { name: string; description: string; ownerUserId: number | null };
  module: ReportModule;
  users: DistrictUser[];
  /** The signed-in user (may not be in the district's list: Global roles). */
  me: { userId: number; name: string };
  /** Where a new report will live, for Global users ("Cedar Valley Unified" or "All districts"). */
  scopeNote?: string;
  onSave: (v: SaveValues) => Promise<string | null>;
  onClose: () => void;
}

export function SaveDrawer({ isNew, isTemplate, initial, module, users, me, scopeNote, onSave, onClose }: Props) {
  const [name, setName] = useState(initial.name);
  const [description, setDescription] = useState(initial.description);
  const [owner, setOwner] = useState<number>(initial.ownerUserId ?? me.userId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const people = [...users.filter((u) => u.active || u.userId === owner)];
  if (!people.some((u) => u.userId === me.userId)) people.unshift({ userId: me.userId, name: me.name, active: true });
  if (!people.some((u) => u.userId === owner)) people.push({ userId: owner, name: `User ${owner}`, active: true });

  const nameError = name.trim() === '' ? 'Name is required.' : null;

  const submit = async () => {
    if (nameError) return setError(nameError);
    setBusy(true);
    setError(null);
    const message = await onSave({ name: name.trim(), description: description.trim(), ownerUserId: owner });
    setBusy(false);
    if (message) setError(message);
  };

  return (
    <ScDrawer
      title={isTemplate ? 'Save template' : isNew ? 'Save Query Report' : 'Save changes'}
      onClose={onClose}
      locked={busy}
      footer={
        <>
          <ScButton variant="text" onClick={onClose} disabled={busy}>Cancel</ScButton>
          <ScButton onClick={() => void submit()} disabled={busy}>{busy ? 'Saving…' : 'Save'}</ScButton>
        </>
      }
    >
      <form className="space-y-7" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <ScTextField
          label="Name"
          required
          value={name}
          maxLength={200}
          onChange={(e) => { setName(e.target.value); if (error) setError(null); }}
          error={error && /name/i.test(error) ? error : null}
          hint="Must be unique within the district."
        />
        <ScTextArea label="Description" value={description} maxLength={250} counter={`${description.length}/250`} onChange={(e) => setDescription(e.target.value.slice(0, 250))} />
        {!isTemplate && (
          <ScSelect label="Owner" required value={owner} onChange={(e) => setOwner(Number(e.target.value))} hint="Changing the owner reassigns the report. The new owner can change and delete it with the Create permission.">
            {people.map((u) => (
              <option key={u.userId} value={u.userId}>{u.name}{u.userId === me.userId ? ' (you)' : ''}{u.active ? '' : ' (inactive)'}</option>
            ))}
          </ScSelect>
        )}
        <ScTextField label="Module" value={MODULE_LABEL[module]} readOnly disabled hint="A saved report keeps its module. Clone it to use another." />
        {isNew && scopeNote && <p className="text-[13px] text-gray-600">Saved for: <strong className="text-gray-900">{scopeNote}</strong></p>}
        {error && !/name/i.test(error) && <p role="alert" className="text-[13px] text-red-700">{error}</p>}
      </form>
    </ScDrawer>
  );
}
