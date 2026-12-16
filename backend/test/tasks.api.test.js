// Tests d'intégration de l'API /api/tasks : vraie application Express, vrai Mongoose,
// vraie base MongoDB isolée (tasktimer_test). Aucun accès à Vue ni au navigateur.
// Les échecs révèlent les anomalies B-xx : un test qui échoue est un résultat, pas une erreur.
// L'explication détaillée du code est dans backend/test/README.md.
import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import mongoose from 'mongoose';

// La base de test doit être choisie AVANT d'importer db/mongo.js : ce module lit
// process.env.MONGODB_URI au moment de son import. Le test ne modifie jamais backend/.env.
const TEST_URI = 'mongodb://127.0.0.1:27017/tasktimer_test';
process.env.MONGODB_URI = TEST_URI;

const { connectMongo } = await import('../src/db/mongo.js');
const { default: app } = await import('../src/server.js');
const { default: Task } = await import('../src/models/task.js');

const UNKNOWN_ID = '0123456789abcdef01234567';

let server;
let baseUrl;

function assertErrorBody(res, label) {
  assert.ok(
    res.body && typeof res.body === 'object',
    `${label} : corps JSON attendu, obtenu ${JSON.stringify(res.body)}`
  );
  assert.equal(
    typeof res.body.error,
    'string',
    `${label} : propriété error attendue, obtenu ${JSON.stringify(res.body)}`
  );
  assert.ok(
    res.body.error.trim().length > 0,
    `${label} : le message error ne doit pas être vide`
  );
}

async function api(method, path, body) {
  const options = { method, headers: {} };
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = typeof body === 'string' ? body : JSON.stringify(body);
  }
  const response = await fetch(`${baseUrl}${path}`, options);
  const raw = await response.text();
  let parsed = null;
  if (raw.length > 0) {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = raw;
    }
  }
  return { status: response.status, body: parsed, raw };
}

// Insère une tâche directement dans la base de test, sans passer par l'API.
// Insertion brute : elle accepte priority en chaîne, comme l'exige le contrat.
async function seedTask(overrides = {}) {
  const doc = {
    title: 'TEST-tâche',
    description: 'TEST-description',
    priority: 'medium',
    createdAt: new Date('2026-12-01T10:00:00.000Z'),
    updatedAt: new Date('2026-12-01T10:00:00.000Z'),
    ...overrides
  };
  const result = await Task.collection.insertOne(doc);
  return { ...doc, _id: result.insertedId.toString() };
}

describe('API /api/tasks (intégration, base tasktimer_test)', () => {
  before(async () => {
    if (!TEST_URI.includes('tasktimer_test')) {
      throw new Error('Les tests destructifs exigent la base tasktimer_test');
    }
    await connectMongo();
    server = app.listen(0);
    await once(server, 'listening');
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  beforeEach(async () => {
    await Task.deleteMany({});
  });

  after(async () => {
    await Task.deleteMany({});
    await new Promise((resolve) => {
      server.close(resolve);
      server.closeAllConnections();
    });
    await mongoose.disconnect();
  });

  it('creates a valid task and persists it (TC-05)', async () => {
    const res = await api('POST', '/api/tasks', { title: 'TEST-création', priority: 'low' });
    assert.equal(
      res.status,
      201,
      `statut 201 attendu, obtenu ${res.status} (${JSON.stringify(res.body)})`
    );
    assert.equal(typeof res.body._id, 'string', 'un _id est attendu dans la réponse');
    assert.equal(res.body.title, 'TEST-création');
    assert.equal(res.body.priority, 'low');
    assert.ok(!Number.isNaN(Date.parse(res.body.createdAt)), 'createdAt doit être une date');
    assert.ok(!Number.isNaN(Date.parse(res.body.updatedAt)), 'updatedAt doit être une date');

    const list = await api('GET', '/api/tasks');
    const found = Array.isArray(list.body)
      ? list.body.find((task) => task._id === res.body._id)
      : undefined;
    assert.ok(found, 'la tâche créée doit être persistée et relue par GET /api/tasks');
  });

  it('refuses a creation with an empty title (TC-06)', async () => {
    const res = await api('POST', '/api/tasks', { title: '', priority: 'low' });
    assert.equal(
      res.status,
      400,
      `statut 400 attendu, obtenu ${res.status} (${JSON.stringify(res.body)})`
    );
    assertErrorBody(res, 'TC-06');

    const list = await api('GET', '/api/tasks');
    assert.equal(list.body.length, 0, 'aucune tâche ne doit être créée');
  });

  it('refuses a creation with an invalid priority (TC-07)', async () => {
    const res = await api('POST', '/api/tasks', { title: 'TEST-priorité', priority: 'urgent' });
    assert.equal(
      res.status,
      400,
      `statut 400 attendu, obtenu ${res.status} (${JSON.stringify(res.body)})`
    );
    assertErrorBody(res, 'TC-07');

    const list = await api('GET', '/api/tasks');
    assert.equal(list.body.length, 0, 'aucune tâche ne doit être créée');
  });

  it('returns an empty array when the test base is empty (TC-08)', async () => {
    const res = await api('GET', '/api/tasks');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, []);
  });

  it('returns the three seeded tasks with the contract fields (TC-09)', async () => {
    await seedTask({ title: 'TEST-basse', priority: 'low' });
    await seedTask({ title: 'TEST-moyenne', priority: 'medium' });
    await seedTask({ title: 'TEST-haute', priority: 'high' });

    const res = await api('GET', '/api/tasks');
    assert.equal(res.status, 200);
    assert.equal(res.body.length, 3);
    for (const task of res.body) {
      assert.equal(typeof task._id, 'string');
      assert.equal(typeof task.title, 'string');
      assert.equal(typeof task.priority, 'string');
      assert.ok(['low', 'medium', 'high'].includes(task.priority));
      assert.equal(typeof task.description, 'string');
      assert.ok(!Number.isNaN(Date.parse(task.createdAt)));
      assert.ok(!Number.isNaN(Date.parse(task.updatedAt)));
    }
  });

  it('keeps createdAt and updates updatedAt on PUT (TC-10)', async () => {
    const original = await seedTask();
    const res = await api('PUT', `/api/tasks/${original._id}`, { title: 'TEST-modifié' });
    assert.equal(
      res.status,
      200,
      `statut 200 attendu, obtenu ${res.status} (${JSON.stringify(res.body)})`
    );
    assert.equal(res.body.title, 'TEST-modifié');
    assert.equal(
      Date.parse(res.body.createdAt),
      Date.parse(original.createdAt),
      'createdAt ne doit pas être écrasé par PUT'
    );
    assert.ok(
      Date.parse(res.body.updatedAt) > Date.parse(original.createdAt),
      'updatedAt doit être postérieur à createdAt après PUT'
    );
  });

  it('returns 404 for PUT on an unknown id (TC-11)', async () => {
    const res = await api('PUT', `/api/tasks/${UNKNOWN_ID}`, { title: 'TEST-fantôme' });
    assert.equal(
      res.status,
      404,
      `statut 404 attendu, obtenu ${res.status} (${JSON.stringify(res.body)})`
    );
    assertErrorBody(res, 'TC-11');
  });

  it('refuses a PUT with an empty title and keeps the original title (TC-12)', async () => {
    const original = await seedTask({ title: 'TEST-original' });
    const res = await api('PUT', `/api/tasks/${original._id}`, { title: '' });
    assert.equal(
      res.status,
      400,
      `statut 400 attendu, obtenu ${res.status} (${JSON.stringify(res.body)})`
    );
    assertErrorBody(res, 'TC-12');

    const list = await api('GET', '/api/tasks');
    const stored = list.body.find((task) => task._id === original._id);
    assert.equal(stored.title, 'TEST-original', 'le titre d origine doit être conservé');
  });

  it('deletes a task with 204 and no body (TC-13)', async () => {
    const original = await seedTask();
    const res = await api('DELETE', `/api/tasks/${original._id}`);
    assert.equal(res.status, 204, `statut 204 attendu, obtenu ${res.status}`);
    assert.equal(res.raw, '', 'une réponse 204 ne doit pas contenir de corps');

    const list = await api('GET', '/api/tasks');
    const found = list.body.find((task) => task._id === original._id);
    assert.equal(found, undefined, 'la tâche supprimée ne doit plus être listée');
  });

  it('returns 404 for DELETE on an unknown id (TC-14)', async () => {
    const res = await api('DELETE', `/api/tasks/${UNKNOWN_ID}`);
    assert.equal(
      res.status,
      404,
      `statut 404 attendu, obtenu ${res.status} (${JSON.stringify(res.body)})`
    );
    assertErrorBody(res, 'TC-14');
  });

  it('returns 400 for a malformed id on PUT and DELETE (TC-15)', async () => {
    const original = await seedTask({ title: 'TEST-intacte' });

    const putRes = await api('PUT', '/api/tasks/abc', { title: 'TEST-modifié' });
    assert.equal(putRes.status, 400);
    assertErrorBody(putRes, 'TC-15 PUT');

    const deleteRes = await api('DELETE', '/api/tasks/abc');
    assert.equal(deleteRes.status, 400);
    assertErrorBody(deleteRes, 'TC-15 DELETE');

    const list = await api('GET', '/api/tasks');
    assert.equal(list.body.length, 1);
    assert.equal(list.body[0].title, 'TEST-intacte', 'aucune écriture ne doit avoir lieu');
  });

  it('returns 400 for malformed JSON and never 200 (TC-16)', async () => {
    const res = await api('POST', '/api/tasks', '{"title": "x",');
    assert.equal(
      res.status,
      400,
      `statut 400 attendu, obtenu ${res.status} (${JSON.stringify(res.body)})`
    );
    assertErrorBody(res, 'TC-16');
  });
});
