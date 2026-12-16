// Parcours E2E Playwright sur l'interface réelle (Chrome) et l'API de test isolée.
// Les données sont préparées dans tasktimer_test avant l'ouverture de la page,
// puis l'état réel est contrôlé par GET /api/tasks, jamais dans la base de démo.
import { test, expect } from '@playwright/test';
import { createRequire } from 'node:module';

const TEST_URI = 'mongodb://127.0.0.1:27017/tasktimer_test';
const API_URL = 'http://127.0.0.1:3100/api/tasks';
process.env.MONGODB_URI = TEST_URI;

const { connectMongo } = await import('../../backend/src/db/mongo.js');
const { default: Task } = await import('../../backend/src/models/task.js');
const requireFromBackend = createRequire(new URL('../../backend/package.json', import.meta.url));
const mongoose = requireFromBackend('mongoose');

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

async function seedReferenceTasks() {
  const low = await seedTask({ title: 'TEST-basse', priority: 'low', description: '' });
  const medium = await seedTask({ title: 'TEST-moyenne', priority: 'medium' });
  const high = await seedTask({ title: 'TEST-haute', priority: 'high' });
  return { low, medium, high };
}

async function apiTasks() {
  const response = await fetch(API_URL);
  expect(response.status).toBe(200);
  return response.json();
}

test.describe('Interface TaskTimer (E2E, Chrome, base tasktimer_test)', () => {
  test.beforeAll(async () => {
    if (!TEST_URI.includes('tasktimer_test')) {
      throw new Error('Les tests E2E destructifs exigent la base tasktimer_test');
    }
    await connectMongo();
  });

  test.beforeEach(async () => {
    await Task.deleteMany({});
  });

  test.afterAll(async () => {
    await Task.deleteMany({});
    await mongoose.disconnect();
  });

  test('loads the three seeded tasks on mount (TC-17)', async ({ page }) => {
    await seedReferenceTasks();
    await page.goto('/');

    const items = page.locator('.list li');
    await expect(items).toHaveCount(3);
    for (const title of ['TEST-basse', 'TEST-moyenne', 'TEST-haute']) {
      await expect(page.locator('.list li', { hasText: title })).toBeVisible();
    }
  });

  test('creates a task from the interface and keeps it after reload (TC-18)', async ({ page }) => {
    await page.goto('/');

    const titleInput = page.getByPlaceholder('Titre…');
    const descriptionInput = page.getByPlaceholder('Description…');
    const addButton = page.getByRole('button', { name: '+ Ajouter une tâche', exact: true });

    await titleInput.fill('TEST-création');
    await page.locator('.card select').selectOption('low');
    await descriptionInput.fill('TEST-description');
    await expect(addButton).toBeVisible();

    const [response] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().endsWith('/api/tasks') && r.request().method() === 'POST'
      ),
      addButton.click()
    ]);
    expect(response.status()).toBe(201);

    const items = page.locator('.list li', { hasText: 'TEST-création' });
    await expect(items).toHaveCount(1);

    const stored = await apiTasks();
    expect(stored.filter((t) => t.title === 'TEST-création')).toHaveLength(1);

    await page.reload();
    await expect(page.locator('.list li', { hasText: 'TEST-création' })).toHaveCount(1);
  });

  test('updates the right task using its id (TC-19)', async ({ page }) => {
    const { medium } = await seedReferenceTasks();
    await page.goto('/');

    const secondItem = page.locator('.list li', { hasText: 'TEST-moyenne' });
    await expect(page.locator('.list li')).toHaveCount(3);
    await secondItem.locator('.actions button').first().click();
    await secondItem.locator('input').first().fill('TEST-modifiée');

    const [response] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes('/api/tasks/') && r.request().method() === 'PUT'
      ),
      secondItem.locator('.actions button').first().click()
    ]);
    expect(response.status()).toBe(200);
    expect(response.url()).toContain(`/api/tasks/${medium._id}`);

    const stored = await apiTasks();
    const updated = stored.find((t) => t._id === medium._id);
    expect(updated.title).toBe('TEST-modifiée');
    expect(stored.filter((t) => t._id !== medium._id).map((t) => t.title).sort()).toEqual([
      'TEST-basse',
      'TEST-haute'
    ]);
  });

  test('deletes a task from the interface (TC-20)', async ({ page }) => {
    const { medium } = await seedReferenceTasks();
    await page.goto('/');

    const secondItem = page.locator('.list li', { hasText: 'TEST-moyenne' });
    await expect(page.locator('.list li')).toHaveCount(3);

    const [response] = await Promise.all([
      page.waitForResponse(
        (r) => r.url().includes('/api/tasks/') && r.request().method() === 'DELETE'
      ),
      secondItem.locator('.actions button').last().click()
    ]);
    expect(response.status()).toBe(204);

    await expect(page.locator('.list li', { hasText: 'TEST-moyenne' })).toHaveCount(0);
    const stored = await apiTasks();
    expect(stored.find((t) => t._id === medium._id)).toBeUndefined();
    expect(stored).toHaveLength(2);
  });

  test('shows an error message and keeps the input when the title is empty (TC-21)', async ({
    page
  }) => {
    await page.goto('/');

    const titleInput = page.getByPlaceholder('Titre…');
    const descriptionInput = page.getByPlaceholder('Description…');
    const addButton = page.getByRole('button', { name: '+ Ajouter une tâche', exact: true });

    await titleInput.fill('');
    await descriptionInput.fill('TEST-description conservée');
    await addButton.click();

    const errorMessage = page.getByText(/^Erreur :\s*.+/);
    await expect(errorMessage).toBeVisible();
    await expect(errorMessage).toHaveCSS('color', 'rgb(193, 18, 31)');
    await expect(errorMessage).toHaveCSS('background-color', 'rgb(255, 238, 240)');

    await expect(page.locator('.list li')).toHaveCount(0);
    await expect(titleInput).toHaveValue('');
    await expect(descriptionInput).toHaveValue('TEST-description conservée');

    const stored = await apiTasks();
    expect(stored).toHaveLength(0);
  });

  test('displays French priorities, French labels and the UI charter (TC-22)', async ({
    page
  }) => {
    await seedReferenceTasks();
    await page.goto('/');

    await expect(page.locator('.list li')).toHaveCount(3);
    const expected = [
      { title: 'TEST-basse', label: 'Faible', raw: 'low' },
      { title: 'TEST-moyenne', label: 'Moyenne', raw: 'medium' },
      { title: 'TEST-haute', label: 'Élevée', raw: 'high' }
    ];
    for (const { title, label, raw } of expected) {
      const item = page.locator('.list li', { hasText: title });
      await expect(item).toContainText(label);
      await expect(item).not.toContainText(`[${raw}]`);
    }

    const addButton = page.getByRole('button', { name: '+ Ajouter une tâche', exact: true });
    await expect(addButton).toBeVisible();
    await expect(addButton).toHaveCSS('background-color', 'rgb(0, 123, 255)');
    await addButton.hover();
    await expect(addButton).toHaveCSS('background-color', 'rgb(0, 86, 179)');

    const container = page.locator('.container');
    await expect(container).toHaveCSS('font-size', '14px');
    const fontFamily = await container.evaluate((el) => getComputedStyle(el).fontFamily);
    expect(fontFamily).toMatch(/Arial|Roboto/i);

    await expect(
      page.getByRole('button', { name: /^(Create|Create task|Edit|Delete|Save|Cancel)$/ })
    ).toHaveCount(0);
  });
});
