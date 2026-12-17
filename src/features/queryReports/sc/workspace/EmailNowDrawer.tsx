// Screen 8: Email Now drawer. To (user search, 3+ characters), External emails, Subject (defaults to "Email report – {name}"),
// Message, Format. Send runs the report, saves the file and emails the link (simulated: the run log records who got what).
// Looks like docs/query-reports/reference/insights-email-now.png.

import { useMemo, useState } from 'react';
import { EXPORT_FORMATS, type ExportFormat } from '../../engine/files';
import { parseEmails, userEmail, type Directory } from '../../workspace/recipients';
import { ScChipPicker } from '../ui/ScChipPicker';
import { ScDrawer } from '../ui/ScDrawer';
import { ScSelect, ScTextArea, ScTextField } from '../ui/ScForm';
import { ScButton } from '../ui/ScUi';

export interface EmailNowValues {
  userIds: number[];
  externalEmails: string[];
  subject: string;
  message: string;
  format: ExportFormat;
}

interface Props {
  reportName: string;
  senderName: string;
  directory: Directory;
  /** Sends; returns an error message, or null when it went. */
  onSend: (v: EmailNowValues) => Promise<string | null>;
  onClose: () => void;
}

export function EmailNowDrawer({ reportName, senderName, directory, onSend, onClose }: Props) {
  const [to, setTo] = useState<number[]>([]);
  const [external, setExternal] = useState('');
  const [subject, setSubject] = useState(`Email report – ${reportName}`);
  const [message, setMessage] = useState(`Hi,\n\n${senderName} has shared Query Report "${reportName}" with you.`);
  const [format, setFormat] = useState<ExportFormat>('CSV');
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const options = useMemo(() => directory.users.filter((u) => u.active).map((u) => ({ id: u.userId, label: u.name, detail: userEmail(u.name) })), [directory]);
  const parsed = parseEmails(external);
  const noRecipient = to.length === 0 && parsed.valid.length === 0;
  const recipientError = tried && noRecipient ? 'Recipient is required to send this email.' : null;
  const externalError = parsed.invalid.length ? `Not an email address: ${parsed.invalid.join(', ')}.` : null;

  const send = async () => {
    setTried(true);
    setError(null);
    if (noRecipient || externalError || !subject.trim()) return;
    setBusy(true);
    const message_ = await onSend({ userIds: to, externalEmails: parsed.valid, subject: subject.trim(), message, format });
    setBusy(false);
    if (message_) setError(message_);
  };

  return (
    <ScDrawer
      title="Email Now"
      subtitle={reportName}
      onClose={onClose}
      locked={busy}
      footer={
        <>
          {(recipientError || error) && <p role="alert" className="mr-auto text-[13px] text-red-700">{recipientError ?? error}</p>}
          <ScButton variant="text" onClick={onClose} disabled={busy}>Cancel</ScButton>
          <ScButton onClick={() => void send()} disabled={busy}>{busy ? 'Sending…' : 'Send'}</ScButton>
        </>
      }
    >
      <form className="space-y-7" onSubmit={(e) => { e.preventDefault(); void send(); }}>
        <ScChipPicker label="To" options={options} value={to} onChange={setTo} minChars={3} placeholder="Type 3+ characters to search users…" error={recipientError} />
        <ScTextField label="External emails" value={external} onChange={(e) => setExternal(e.target.value)} error={externalError} hint="Separate addresses with commas. External addresses never receive PII." />
        <ScTextField label="Subject" required value={subject} maxLength={200} onChange={(e) => setSubject(e.target.value)} error={tried && !subject.trim() ? 'Subject is required.' : null} />
        <ScTextArea label="Message" value={message} onChange={(e) => setMessage(e.target.value)} />
        <ScSelect label="Format" required value={format} onChange={(e) => setFormat(e.target.value as ExportFormat)}>
          {EXPORT_FORMATS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
        </ScSelect>
        <p className="text-[13px] text-gray-600">Sending runs the report with its saved parameters, saves the file and emails each person a link. A person without PII access gets the file without PII columns. Email is simulated in the prototype.</p>
      </form>
    </ScDrawer>
  );
}
