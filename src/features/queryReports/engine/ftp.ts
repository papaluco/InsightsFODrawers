// FTP and SFTP "Test connection" (Distribute drawer). SIMULATED: no network call is made. The prototype decides from the host
// name so a demo can show both outcomes: a host containing "invalid", "bad", "down" or "refused" fails; anything else works.
// Production calls the real distribution framework's connection test. The password is checked for presence and is never
// stored or sent anywhere.

export interface FtpForm {
  host: string;
  port: string;
  folder: string;
  type: 'FTP' | 'SFTP' | '';
  username: string;
  password: string;
}

/** Field messages for the FTP block; empty = valid. Folder is optional; the password is required (as in Custom Reports). */
/** `requirePassword` is off when saving an FTP setup that was already saved: the prototype never stores the password. */
export function validateFtp(f: FtpForm, requirePassword = true): Record<string, string> {
  const e: Record<string, string> = {};
  if (!f.host.trim()) e.host = 'Enter the host.';
  else if (!/^[A-Za-z0-9.-]+$/.test(f.host.trim())) e.host = 'Use a host name like sftp.example.org.';
  const port = Number(f.port);
  if (!f.port.trim()) e.port = 'Enter the port.';
  else if (!Number.isInteger(port) || port < 1 || port > 65535) e.port = 'Use a port from 1 to 65535.';
  if (!f.type) e.type = 'Choose FTP or SFTP.';
  if (!f.username.trim()) e.username = 'Enter the user name.';
  if (requirePassword && !f.password) e.password = 'Enter the password.';
  return e;
}

export interface FtpTestResult {
  ok: boolean;
  message: string;
}

export function simulateFtpTest(f: FtpForm): FtpTestResult {
  const problems = validateFtp(f);
  if (Object.keys(problems).length) return { ok: false, message: 'Fill in the required connection fields first.' };
  const host = f.host.trim().toLowerCase();
  if (/(invalid|bad|down|refused)/.test(host)) return { ok: false, message: `Couldn't connect to ${f.host.trim()}:${f.port}. The server didn't answer.` };
  return { ok: true, message: `Connected to ${f.host.trim()}:${f.port} as ${f.username.trim()}. (Simulated: nothing was sent.)` };
}
