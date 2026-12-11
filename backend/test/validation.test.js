// Tests unitaires de validateTaskPayload() : aucun accès à MongoDB, à HTTP ni à Vue.
// La décision est ce qui compte : refus quand le payload viole CR-2, acceptation sinon. Le
// commentaire de src/utils/validation.js annonce des objets { ok: false }, donc un refus porté
// par un objet doit aussi fournir un message ; un refus booléen reste accepté.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateTaskPayload } from '../src/utils/validation.js';

const validPayload = () => ({
  title: 'TEST-titre',
  description: 'TEST-description',
  priority: 'medium'
});

function assertAccepted(result, label) {
  const accepted = result === true || result?.ok === true;
  assert.ok(accepted, `${label} : acceptation attendue, obtenu ${JSON.stringify(result)}`);
}

function assertRefused(result, label) {
  const refused = result === false || result?.ok === false;
  assert.ok(refused, `${label} : refus attendu, obtenu ${JSON.stringify(result)}`);
  if (refused && typeof result === 'object' && result !== null) {
    assert.equal(typeof result.error, 'string', `${label} : le refus doit porter un message`);
    assert.ok(result.error.trim().length > 0, `${label} : le message de refus ne doit pas être vide`);
  }
}

describe('validateTaskPayload - title (TC-01, CR-2, B-01)', () => {
  it('accepts a title with visible characters', () => {
    assertAccepted(validateTaskPayload(validPayload()), 'title "TEST-titre"');
  });

  it('refuses an empty title', () => {
    assertRefused(validateTaskPayload({ ...validPayload(), title: '' }), 'title ""');
  });

  it('refuses a title made of spaces only', () => {
    assertRefused(validateTaskPayload({ ...validPayload(), title: '   ' }), 'title "   "');
  });

  it('refuses a missing title', () => {
    const { title, ...payload } = validPayload();
    assertRefused(validateTaskPayload(payload), 'sans title');
  });
});

describe('validateTaskPayload - priority (TC-02, CR-2, B-01)', () => {
  for (const priority of ['low', 'medium', 'high']) {
    it(`accepts the priority ${priority}`, () => {
      assertAccepted(validateTaskPayload({ ...validPayload(), priority }), `priority "${priority}"`);
    });
  }

  it('refuses a priority outside the list', () => {
    assertRefused(validateTaskPayload({ ...validPayload(), priority: 'urgent' }), 'priority "urgent"');
  });

  it('refuses a numeric priority', () => {
    for (const priority of [1, 42]) {
      assertRefused(validateTaskPayload({ ...validPayload(), priority }), `priority ${priority}`);
    }
  });

  it('refuses a missing priority', () => {
    const { priority, ...payload } = validPayload();
    assertRefused(validateTaskPayload(payload), 'sans priority');
  });
});

describe('validateTaskPayload - description (TC-04, CR-2, B-01)', () => {
  it('accepts a missing description', () => {
    const { description, ...payload } = validPayload();
    assertAccepted(validateTaskPayload(payload), 'sans description');
  });

  it('accepts an empty description', () => {
    assertAccepted(validateTaskPayload({ ...validPayload(), description: '' }), 'description ""');
  });

  it('refuses a numeric description', () => {
    assertRefused(validateTaskPayload({ ...validPayload(), description: 42 }), 'description 42');
  });

  it('refuses an object description', () => {
    assertRefused(validateTaskPayload({ ...validPayload(), description: { text: 'TEST' } }), 'description objet');
  });
});
