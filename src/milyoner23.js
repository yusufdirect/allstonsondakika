import { createDecipheriv, scrypt } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { gunzipSync } from 'node:zlib';
import rateLimit from 'express-rate-limit';
import { registerBoard } from './milyoner23-board.js';

const deriveKey = promisify(scrypt);
const base = '/minigames/milyoner23';
const asset = name => fileURLToPath(new URL('../public/milyoner23/' + name, import.meta.url));

// The service stores only an encrypted game pack. The shared code is the key
// material. Neither the code nor any class records belong in the repository.
export function registerMilyoner23(app, encrypted = process.env.MILYONER23_DATA, board) {
  const pack = Buffer.from(encrypted || '', 'base64');
  app.use(base, (_req, res, next) => {
    res.set({
      'Cache-Control': 'private, no-store',
      'X-Robots-Tag': 'noindex, nofollow, noarchive',
      'Referrer-Policy': 'no-referrer'
    });
    next();
  });

  app.get(base, (_req, res) => res.sendFile(asset('index.html'), { cacheControl: false }));
  for (const name of ['game.css', 'game.js']) {
    app.get(base + '/' + name, (_req, res) => res.sendFile(asset(name), { cacheControl: false }));
  }

  const limit = rateLimit({
    windowMs: 5 * 60 * 1000, limit: 15, standardHeaders: 'draft-7',
    legacyHeaders: false, skipSuccessfulRequests: true
  });
  app.post(base + '/unlock', limit, async (req, res) => {
    if (pack.length <= 44) return res.sendStatus(503);
    if (req.get('Sec-Fetch-Site') === 'cross-site') return res.sendStatus(403);
    const input = req.body?.code;
    if (typeof input !== 'string' || input.length > 64) return res.sendStatus(401);
    const code = input.replace(/[\s-]/g, '').toUpperCase();
    if (!/^[A-Z0-9]{14,64}$/.test(code)) return res.sendStatus(401);

    // 16-byte salt | 12-byte IV | 16-byte GCM tag | encrypted gzip JSON
    let payload;
    try {
      const key = await deriveKey(code, pack.subarray(0, 16), 32);
      const decipher = createDecipheriv('aes-256-gcm', key, pack.subarray(16, 28));
      decipher.setAuthTag(pack.subarray(28, 44));
      payload = Buffer.concat([decipher.update(pack.subarray(44)), decipher.final()]);
    } catch {
      return res.sendStatus(401);
    }
    try {
      const json = gunzipSync(payload, { maxOutputLength: 256 * 1024 });
      if (issueToken) res.set('X-Game-Token', issueToken(JSON.parse(json).people));
      return res.type('json').send(json);
    } catch {
      return res.sendStatus(503);
    }
  });
  const issueToken = board ? registerBoard(app, base, pack, board) : null;
}
