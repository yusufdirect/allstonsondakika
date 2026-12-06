import { createInterface } from 'node:readline/promises';
import { normalizeAdminUsername, resetAdminPassword, validateAdminPassword } from '../src/admin-password.js';
import { hiddenPrompt } from './hidden-prompt.js';

let pool;
try {
  if (!process.stdin.isTTY || !process.stdout.isTTY) throw new Error('Run this command in an interactive server terminal.');
  if (process.argv.length !== 2) throw new Error('Run npm run admin:reset without arguments. Enter credentials at the prompts.');
  if (!process.env.DATABASE_URL) throw new Error('Run this command inside the Railway web service, where DATABASE_URL is set.');
  ({ pool } = await import('../src/db.js'));
  const result = await pool.query('SELECT username FROM admins ORDER BY username');
  if (!result.rows.length) throw new Error('No existing admin accounts were found.');
  console.log('Existing admins:');
  for (const row of result.rows) console.log(`  ${row.username}`);
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  let username;
  try {
    username = normalizeAdminUsername(await rl.question('Username to reset: '));
  } finally {
    rl.close();
  }
  if (!result.rows.some((row) => row.username === username)) throw new Error('Admin not found. No account was changed.');
  const password = await hiddenPrompt('New password (at least 6 characters; input is hidden): ');
  validateAdminPassword(password);
  const confirmation = await hiddenPrompt('Repeat new password: ');
  if (password !== confirmation) throw new Error('Passwords did not match. No account was changed.');
  await resetAdminPassword(pool, username, password);
  console.log(`Password reset for ${username}. Existing sessions for this account were signed out.`);
  console.log('Sign in at /admin/login with your new password.');
} catch (error) {
  // Do not print database errors that might contain connection details or inputs.
  console.error(error.code ? 'Database operation failed. Check the service connection and try again.' : error.message);
  process.exitCode = 1;
} finally {
  if (pool) await pool.end();
}
