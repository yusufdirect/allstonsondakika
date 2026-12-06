import bcrypt from 'bcryptjs';

export function normalizeAdminUsername(value) {
  const username = String(value ?? '').trim().toLowerCase();
  if (!/^[a-z0-9_.-]{3,64}$/.test(username)) throw new Error('Enter a valid admin username.');
  return username;
}

export function validateAdminPassword(password) {
  if (typeof password !== 'string' || [...password].length < 6) {
    throw new Error('Use a password of at least 6 characters.');
  }
  if (Buffer.byteLength(password, 'utf8') > 72) {
    throw new Error('The password must fit within bcrypt\'s 72-byte limit.');
  }
}

// Only called from the owner's server terminal, never through a public route.
export async function resetAdminPassword(pool, rawUsername, password) {
  const username = normalizeAdminUsername(rawUsername);
  validateAdminPassword(password);
  const passwordHash = await bcrypt.hash(password, 12);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query('SELECT id FROM admins WHERE username=$1 FOR UPDATE', [username]);
    if (result.rows.length !== 1) throw new Error('Admin not found. No account was changed.');
    const id = String(result.rows[0].id);
    await client.query('UPDATE admins SET password_hash=$1 WHERE id=$2', [passwordHash, id]);
    const sessions = await client.query("SELECT to_regclass('public.session') AS name");
    if (sessions.rows[0]?.name) {
      await client.query('DELETE FROM "session" WHERE sess->>\'adminId\'=$1', [id]);
    }
    await client.query('COMMIT');
    return username;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
