import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCipheriv, randomBytes, scryptSync } from 'node:crypto';
import { once } from 'node:events';
import { gzipSync } from 'node:zlib';
import express from 'express';
import { registerMilyoner23 } from '../src/milyoner23.js';

const code = 'TEST2345TEST6789';
const players = Array.from({ length: 20 }, (_, i) => ({
  name: 'Example Classmate ' + i,
  answers: { country: 'Country ' + i % 5, university: 'School ' + i }
}));

function gamePack() {
  const people = [{ name: 'Excluded Example', lead: players[1].answers }, ...players];
  const salt = randomBytes(16), iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', scryptSync(code, salt, 32), iv);
  const bytes = Buffer.concat([cipher.update(gzipSync(JSON.stringify({ people }))), cipher.final()]);
  return Buffer.concat([salt, iv, cipher.getAuthTag(), bytes]).toString('base64');
}

async function preview(t) {
  const saved = [];
  const pool = {
    async query(sql, params) {
      if (/^\s*INSERT\b/i.test(sql)) {
        assert.match(sql, /ON CONFLICT[\s\S]+DO NOTHING/i);
        const [id, name, score] = params;
        if (saved.some(r => r.id === id)) return { rows: [], rowCount: 0 };
        const playedAt = new Date(Date.UTC(2026, 0, 1 + saved.length)).toISOString();
        saved.push({ id, name, score, playedAt });
        return { rows: [saved.at(-1)], rowCount: 1 };
      }
      assert.match(sql, /ORDER BY\s+score DESC,\s*played_at(?: ASC)?\b[\s\S]*LIMIT 10/i);
      const rows = [...saved].sort((a,b) => b.score-a.score || a.playedAt.localeCompare(b.playedAt));
      return { rows: rows.slice(0, 10) };
    }
  };
  const app = express();
  app.use(express.urlencoded({ extended: false }));
  registerMilyoner23(app, gamePack(), { pool, secret: 'synthetic-secret-for-tests-only-12345' });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}/minigames/milyoner23`;
  const unlock = await fetch(base + '/unlock', { method: 'POST', body: new URLSearchParams({ code }) });
  assert.equal(unlock.status, 200);
  const token = unlock.headers.get('X-Game-Token');
  assert.ok(token);
  async function request(path, body, auth = token) {
    const headers = { 'Content-Type': 'application/json' };
    if (auth) headers.Authorization = 'Bearer ' + auth;
    return fetch(base + path, { method: body ? 'POST' : 'GET', body: JSON.stringify(body), headers });
  }
  async function ok(path, body) {
    const result = await request(path, body);
    assert.equal(result.status, 200, path);
    assert.match(result.headers.get('cache-control'), /no-store/);
    return result.json();
  }
  return { request, ok, saved };
}

const correct = order => order.flatMap(i => [{ pick: i % 5, ms: 0 }, { pick: i, ms: 0 }]);

test('only unlocked players can see the board or submit a complete named run', async t => {
  const { request, ok, saved } = await preview(t);
  for (const [path, body] of [['/leaderboard'], ['/runs', {name:'Player'}], ['/runs/finish', {}]]) {
    assert.equal((await request(path, body, '')).status, 401);
    assert.equal((await request(path, body, 'invalid')).status, 401);
  }
  assert.deepEqual((await ok('/leaderboard')).runs, []);
  for (const name of ['', '   ', '<script>', 'A'.repeat(50)]) {
    assert.equal((await request('/runs', { name })).ok, false);
  }
  const { run, order } = await ok('/runs', { name: 'Örnek' });
  assert.equal(order.length, 15);
  assert.equal(new Set(order).size, 15);
  assert.ok(order.every(i => players[i]));
  const answers = correct(order);
  for (const body of [{run, score:5850}, {run: 'invalid', answers}, {run, answers: answers.slice(1)},
    {run, answers: [{pick:0,ms:-1}, ...answers.slice(1)]},
    {run, answers: [{pick:99,ms:0}, ...answers.slice(1)]}]) {
    assert.equal((await request('/runs/finish', body)).ok, false);
  }
  assert.equal(saved.length, 0);
});

test('the server recomputes points, resets streaks on skips and mistakes, and saves a run once', async t => {
  const { ok, request, saved } = await preview(t);
  const { run, order } = await ok('/runs', { name: 'Player' });
  const answers = correct(order);
  answers[2].pick = -1;
  answers[4].pick = (answers[4].pick + 1) % 5;
  for (const answer of answers.slice(6)) answer.pick = -1;
  const result = await ok('/runs/finish', { run, answers });
  assert.equal(result.score, 150 + 160 + 150 + 150);
  await request('/runs/finish', { run, answers: correct(order) });
  assert.equal(saved.length, 1);
  assert.equal(saved[0].score, result.score);
  assert.equal(saved[0].id, result.id);
});

test('the best ten runs retain repeated nicknames, dates and earlier ties', async t => {
  const { ok, saved } = await preview(t);
  for (let i = 0; i < 10; i++) {
    saved.push({ id: String(i), name: 'Player', score: i === 9 ? 5850 : i * 100,
      playedAt: new Date(Date.UTC(2026, 0, i+1)).toISOString() });
  }
  const { run, order } = await ok('/runs', { name: 'Player' });
  const result = await ok('/runs/finish', { run, answers: correct(order) });
  assert.equal(result.score, 5850);
  const { runs } = await ok('/leaderboard');
  assert.deepEqual(runs, result.runs);
  assert.deepEqual(runs.map(r => r.score), [5850,5850,800,700,600,500,400,300,200,100]);
  assert.deepEqual(runs.slice(0,2), saved.slice(9));
});
