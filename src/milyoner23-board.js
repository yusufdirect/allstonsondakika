import { createHmac, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import express from 'express';
import rateLimit from 'express-rate-limit';

const lifetime = 12 * 60 * 60 * 1000;
const topTen = `SELECT id, name, score, played_at AS "playedAt"
  FROM milyoner23_runs ORDER BY score DESC, played_at ASC, id ASC LIMIT 10`;

// Match the browser's first-seen ordering. The board needs only option
// numbers, never classmates' names, schools or the shared code.
function answerTable(people) {
  const standard = people.filter(p => p.answers?.country && p.answers.university && !p.tentative);
  const columns = ['country', 'university'].map(kind => {
    const values = [...new Set(standard.map(p => p.answers[kind]))];
    return standard.map(p => values.indexOf(p.answers[kind]));
  });
  return columns;
}

function scoreRun(answers, table, order) {
  if (!Array.isArray(answers) || answers.length !== 30) return null;
  let score = 0, streak = 0;
  const sizes = table.map(column => new Set(column).size);
  for (let i = 0; i < answers.length; i++) {
    const { pick, ms } = answers[i] ?? {};
    const kind = i % 2;
    if (!Number.isInteger(pick) || pick < -1 || pick >= sizes[kind] ||
        !Number.isFinite(ms) || ms < 0 || ms > lifetime) return null;
    if (pick === table[kind][order[Math.floor(i / 2)]]) {
      score += 100 + Math.max(0, Math.round(50 - ms / 200)) + Math.min(50, 10 * streak);
      streak++;
    } else {
      streak = 0;
    }
  }
  return score;
}

function drawPlayers(count) {
  const indices = Array.from({length: count}, (_, i) => i);
  for (let i = 0; i < 15; i++) {
    const other = randomInt(i, count);
    [indices[i], indices[other]] = [indices[other], indices[i]];
  }
  return indices.slice(0, 15);
}

function displayName(value) {
  if (typeof value !== 'string') return '';
  const name = value.normalize('NFC').trim().replace(/\s+/g, ' ');
  if (name.length > 28 || !/[\p{L}\p{N}]/u.test(name)) return '';
  return /^[\p{L}\p{M}\p{N} ._’'-]+$/u.test(name) ? name : '';
}

export function registerBoard(app, base, pack, { pool, secret }) {
  // Bind all tickets to this game and pack so rotating the code invalidates them.
  const key = createHmac('sha256', secret).update('milyoner23:v1:').update(pack).digest();
  const mac = text => createHmac('sha256', key).update(text).digest();
  function sign(data) {
    const payload = Buffer.from(JSON.stringify(data)).toString('base64url');
    return payload + '.' + mac(payload).toString('base64url');
  }
  function read(ticket, purpose) {
    if (typeof ticket !== 'string' || ticket.length > 4096) return null;
    const [payload, signature, extra] = ticket.split('.');
    if (!payload || !signature || extra !== undefined) return null;
    const supplied = Buffer.from(signature, 'base64url');
    if (supplied.length !== 32 || !timingSafeEqual(supplied, mac(payload))) return null;
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return data.purpose === purpose && data.expires > Date.now() ? data : null;
  }

  const router = express.Router();
  router.use((req, res, next) => {
    const token = req.get('Authorization')?.match(/^Bearer (.+)$/)?.[1];
    const session = read(token, 'access');
    if (!session) return res.sendStatus(401);
    res.locals.game = session;
    next();
  });
  router.use(express.json({limit: '8kb'}));
  router.use((err, req, res, next) => {
    if (err.status === 400 || err.status === 413) return res.sendStatus(err.status);
    next(err);
  });
  const limit = rateLimit({
    windowMs: 5 * 60 * 1000, limit: 30, standardHeaders: 'draft-7',
    legacyHeaders: false, keyGenerator: (_req, res) => res.locals.game.id
  });

  router.get('/leaderboard', async (_req, res) => {
    try {
      res.json({runs: (await pool.query(topTen)).rows});
    } catch {
      res.sendStatus(503);
    }
  });

  router.post('/runs', limit, (req, res) => {
    const session = res.locals.game;
    const name = displayName(req.body?.name);
    if (!name) return res.sendStatus(400);
    if (session.table[0].length < 15) return res.sendStatus(409);
    const order = drawPlayers(session.table[0].length);
    const run = sign({purpose: 'run', owner: session.id, expires: session.expires,
      id: randomUUID(), name, order});
    res.json({run, order});
  });

  router.post('/runs/finish', limit, async (req, res) => {
    const session = res.locals.game;
    const run = read(req.body?.run, 'run');
    if (!run || run.owner !== session.id) return res.sendStatus(403);
    const score = scoreRun(req.body?.answers, session.table, run.order);
    if (score === null) return res.sendStatus(400);
    try {
      // A network retry can neither create a duplicate nor change a result.
      await pool.query(`INSERT INTO milyoner23_runs (id, name, score) VALUES ($1, $2, $3)
        ON CONFLICT (id) DO NOTHING`, [run.id, run.name, score]);
      const runs = (await pool.query(topTen)).rows;
      res.json({runs, id: run.id, score});
    } catch {
      res.sendStatus(503);
    }
  });

  app.use(base, router);
  return people => sign({purpose: 'access', id: randomUUID(), expires: Date.now() + lifetime,
    table: answerTable(people)});
}
