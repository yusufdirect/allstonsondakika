import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import bcrypt from 'bcryptjs';
import { normalizeAdminUsername, resetAdminPassword, validateAdminPassword } from '../src/admin-password.js';
import { hiddenPrompt } from '../scripts/hidden-prompt.js';

function database({ found = true, sessionTable = true, failRevoke = false } = {}) {
  const calls = [];
  let released = false;
  const client = {
    async query(sql, parameters) {
      calls.push({ sql, parameters });
      if (sql.startsWith('SELECT id')) return { rows: found ? [{ id: '42' }] : [] };
      if (sql.startsWith('SELECT to_regclass')) return { rows: [{ name: sessionTable ? 'session' : null }] };
      if (sql.startsWith('DELETE') && failRevoke) throw new Error('Session deletion failed');
      return { rows: [], rowCount: 1 };
    },
    release() { released = true; }
  };
  return { pool: { connect: async () => client }, calls, released: () => released };
}

test('reset hashes a new password and revokes only the selected admin sessions', async () => {
  const db = database();
  assert.equal(await resetAdminPassword(db.pool, ' Editor.One ', 'new-test-passphrase'), 'editor.one');
  const update = db.calls.find(({ sql }) => sql.startsWith('UPDATE admins'));
  assert.equal(update.parameters[1], '42');
  assert.notEqual(update.parameters[0], 'new-test-passphrase');
  assert.equal(await bcrypt.compare('new-test-passphrase', update.parameters[0]), true);
  assert.equal(await bcrypt.compare('old-test-passphrase', update.parameters[0]), false);
  const revoke = db.calls.find(({ sql }) => sql.startsWith('DELETE'));
  assert.match(revoke.sql, /WHERE sess->>'adminId'=\$1/);
  assert.deepEqual(revoke.parameters, ['42']);
  assert.equal(db.calls.at(-1).sql, 'COMMIT');
  assert.equal(db.released(), true);
});

test('an unknown account cannot update a password or revoke sessions', async () => {
  const db = database({ found: false });
  await assert.rejects(resetAdminPassword(db.pool, 'missing', 'new-test-passphrase'), /Admin not found/);
  assert.equal(db.calls.some(({ sql }) => /^(UPDATE|DELETE)/.test(sql)), false);
  assert.equal(db.calls.at(-1).sql, 'ROLLBACK');
  assert.equal(db.released(), true);
});

test('a session revocation failure rolls back the password change', async () => {
  const db = database({ failRevoke: true });
  await assert.rejects(resetAdminPassword(db.pool, 'editor', 'new-test-passphrase'), /Session deletion failed/);
  assert.equal(db.calls.some(({ sql }) => sql === 'COMMIT'), false);
  assert.equal(db.calls.at(-1).sql, 'ROLLBACK');
  assert.equal(db.released(), true);
});

test('reset also works before the session store has created its table', async () => {
  const db = database({ sessionTable: false });
  await resetAdminPassword(db.pool, 'editor', 'new-test-passphrase');
  assert.equal(db.calls.some(({ sql }) => sql.startsWith('DELETE')), false);
  assert.equal(db.calls.at(-1).sql, 'COMMIT');
});

test('invalid credentials are rejected, including bcrypt truncation of multibyte input', async () => {
  assert.throws(() => normalizeAdminUsername(''), /valid admin username/);
  assert.throws(() => validateAdminPassword('short'), /at least 6/);
  assert.doesNotThrow(() => validateAdminPassword('a'.repeat(72)));
  assert.throws(() => validateAdminPassword('a'.repeat(73)), /72-byte/);
  assert.throws(() => validateAdminPassword('😀'.repeat(19)), /72-byte/);
  assert.doesNotThrow(() => validateAdminPassword('😀'.repeat(18)));
  const db = database();
  await assert.rejects(resetAdminPassword(db.pool, 'editor', 'short'));
  assert.equal(db.calls.length, 0);
});

function terminal() {
  const input = new PassThrough();
  input.isTTY = true;
  input.setRawMode = () => {};
  const output = new PassThrough();
  output.isTTY = true;
  let text = '';
  output.on('data', (chunk) => { text += chunk.toString(); });
  return { input, output, text: () => text };
}

test('the private prompt accepts a password without echoing it to the terminal', async () => {
  const tty = terminal();
  const answer = hiddenPrompt('Password: ', tty.input, tty.output);
  tty.input.write('test-only-hidden-input\r');
  assert.equal(await answer, 'test-only-hidden-input');
  assert.equal(tty.text(), 'Password: \n');
});

test('the private prompt cancels on Ctrl+C and refuses an unprotected stream', async () => {
  const tty = terminal();
  const answer = hiddenPrompt('Password: ', tty.input, tty.output);
  tty.input.write('\x03');
  await assert.rejects(answer, /cancelled/);
  assert.throws(() => hiddenPrompt('Password: ', new PassThrough(), tty.output), /interactive terminal/);
});
