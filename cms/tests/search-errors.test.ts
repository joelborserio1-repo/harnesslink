import test from 'node:test';
import assert from 'node:assert/strict';
import extend, { lettingErrorsThrough } from '../src/extensions/meilisearch/strapi-server.ts';

// Behaves like the add-on: anything thrown inside is logged and dropped.
const addOn = (own?: () => void) => async (_ctx: unknown, next: () => Promise<unknown>) => {
  let result: unknown;
  try {
    result = await next();
    own?.();
    return result;
  } catch {
    return result;
  }
};

test('the real reason a publish was refused gets out', async () => {
  const refuse = async () => { throw new Error('Post must have an author before you publish'); };
  assert.equal(await addOn()({}, refuse), undefined); // the add-on alone hides it
  await assert.rejects(lettingErrorsThrough(addOn())({}, refuse), /must have an author/);
});

test('a fault in search itself does not stop a save', async () => {
  const saved = lettingErrorsThrough(addOn(() => { throw new Error('search is down'); }));
  assert.equal(await saved({}, async () => 'saved'), 'saved');
});

test('only the search add-on is wrapped', async () => {
  const added: unknown[] = [];
  const use = (m: unknown) => { added.push(m); };
  const strapi = { documents: { use } };
  const mine = addOn();
  const plugin = extend({ register: async ({ strapi: s }: any) => s.documents.use(mine) });
  await plugin.register({ strapi });
  assert.equal(added.length, 1);
  assert.notEqual(added[0], mine);
  assert.equal(strapi.documents.use, use);
});
