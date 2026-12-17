import { describe, expect, it } from 'vitest';
import { simulateFtpTest, validateFtp, type FtpForm } from './ftp';

const ok: FtpForm = { host: 'sftp.example.org', port: '22', folder: '/exports', type: 'SFTP', username: 'cvu', password: 'x' };

describe('FTP fields and the simulated Test connection', () => {
  it('requires host, port, type, user name and password; folder is optional', () => {
    expect(validateFtp(ok)).toEqual({});
    expect(Object.keys(validateFtp({ host: '', port: '', folder: '', type: '', username: '', password: '' })).sort()).toEqual(['host', 'password', 'port', 'type', 'username']);
  });
  it('checks the host and the port range', () => {
    expect(validateFtp({ ...ok, host: 'not a host' }).host).toBeDefined();
    expect(validateFtp({ ...ok, port: '70000' }).port).toBeDefined();
  });
  it('does not ask again for a password the prototype never stored', () => {
    expect(validateFtp({ ...ok, password: '' }, false)).toEqual({});
  });
  it('succeeds for an ordinary host and fails for one that says it is down', () => {
    expect(simulateFtpTest(ok).ok).toBe(true);
    expect(simulateFtpTest({ ...ok, host: 'ftp.down.example.org' })).toMatchObject({ ok: false, message: expect.stringMatching(/Couldn't connect/) });
    expect(simulateFtpTest({ ...ok, username: '' }).ok).toBe(false);
  });
});
