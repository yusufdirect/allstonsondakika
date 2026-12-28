import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCipheriv, randomBytes, scryptSync } from 'node:crypto';
import { once } from 'node:events';
import { gzipSync } from 'node:zlib';
import express from 'express';
import helmet from 'helmet';
import { registerMilyoner23 } from '../src/milyoner23.js';

const fixture = { people: [{ name: 'Synthetic Classmate', answers: {
  university: 'Example University', city: 'Testville', country: 'Testland'
} }] };
const code = 'TEST2345TEST6789';

function encryptFixture(gameCode = code) {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', scryptSync(gameCode, salt, 32), iv);
  const data = cipher.update(gzipSync(JSON.stringify(fixture)));
  const tail = cipher.final();
  return Buffer.concat([salt, iv, cipher.getAuthTag(), data, tail]).toString('base64');
}

async function preview(t, encrypted) {
  const app = express();
  app.use(helmet(), express.urlencoded({ extended: false }));
  registerMilyoner23(app, encrypted);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}/minigames/milyoner23`;
  return async (path, status, input) => {
    const response = await fetch(base + path, input === undefined ? {} : {
      method: 'POST', body: new URLSearchParams({ code: input })
    });
    assert.equal(response.status, status);
    assert.match(response.headers.get('cache-control') || '', /\bno-store\b/i);
    assert.match(response.headers.get('x-robots-tag') || '', /\bnoindex\b/i);
    const body = await response.text();
    assert.ok(!body.includes(code));
    if (encrypted) assert.ok(!body.includes(encrypted));
    if (path !== '/unlock' || status !== 200) {
      assert.doesNotMatch(body, /Synthetic Classmate|Example University|Testville|Testland/);
    }
    return body;
  };
}

test('milyoner23 exposes the entry form and game assets without any roster data', async t => {
  const request = await preview(t, encryptFixture());
  const page = await request('', 200);
  assert.match(page, /milyoner23/);
  assert.match(page, /<form\b/);
  assert.match(page, /action="\/minigames\/milyoner23\/unlock"/);
  assert.match(await request('/game.js', 200), /fetch\(entry\.action/);
  assert.match(await request('/game.css', 200), /\{/);
});

test('only the shared code unlocks the roster, ignoring case, spaces and hyphens', async t => {
  const request = await preview(t, encryptFixture());
  await request('/unlock', 401, 'TEST-2345-TEST-6788');
  const body = await request('/unlock', 200, ' test-2345 TeSt-6789 ');
  assert.deepEqual(JSON.parse(body), fixture);
  await request('/unlock', 401, 'TEST-2345-TEST-6788');
});

test('a rotated 14-letter game code works in lowercase and rejects the old code', async t => {
  const request = await preview(t, encryptFixture('SAMPLEPLAYCODE'));
  await request('/unlock', 401, code);
  const body = await request('/unlock', 200, 'sampleplaycode');
  assert.deepEqual(JSON.parse(body), fixture);
});

test('milyoner23 stays locked without a configured game', async t => {
  const request = await preview(t, '');
  await request('/unlock', 503, code);
});
