import { createNick, defineCollection } from '@nick-cms/core';
import type { Store } from '@nick-cms/core';
import { createMemoryStore } from '@nick-cms/core/testing';
import { error, isHttpError, isRedirect } from '@sveltejs/kit';
import { describe, expect, test, vi } from 'vitest';
import { z } from 'zod';

import { requestEvent, testimonials, thrown } from '../test-support.js';
import { createAdmin } from './admin.js';
import type { AdminOptions } from './admin.js';

function setup(authorize: AdminOptions['authorize'] = () => 'admin') {
  const store = createMemoryStore();
  const nick = createNick({ store, collections: [testimonials] });
  const repo = nick.collection(testimonials);
  return { admin: createAdmin({ nick, authorize }), repo, store };
}

const jana = { author: 'Jana', quote: 'Great.', featured: false };
const janaForm = { author: 'Jana', quote: 'Great.' };

async function screen(admin: ReturnType<typeof setup>['admin'], pathname: string, path: string) {
  return (await admin.load(requestEvent(pathname, path))).admin;
}

describe('load', () => {
  test('the index links each collection under the mount point', async () => {
    const { admin } = setup();

    expect(await screen(admin, '/admin', '')).toEqual({
      base: '/admin',
      screen: 'index',
      collections: [{ type: 'testimonial', href: '/admin/testimonial' }],
    });
  });

  test.each([
    ['/', '', ''],
    ['/admin/', '', '/admin'],
    ['/testimonial', 'testimonial', ''],
    ['/x/admin/testimonial/new', 'testimonial/new', '/x/admin'],
  ])('at %s the admin is mounted at "%s"', async (pathname, path, base) => {
    const { admin } = setup();

    expect((await screen(admin, pathname, path)).base).toBe(base);
  });

  test('encodes types in links', async () => {
    const odd = defineCollection({ type: 'my type', schema: z.object({ name: z.string() }) });
    const nick = createNick({ store: createMemoryStore(), collections: [odd] });
    const admin = createAdmin({ nick, authorize: () => 'admin' });

    const list = await screen(admin, '/admin/my%20type', 'my type');

    expect(list).toMatchObject({ base: '/admin', newHref: '/admin/my%20type/new' });
  });

  test('lists documents in pages, with the first text field as summary', async () => {
    const { admin, repo } = setup();
    const first = await repo.create(jana, { key: 'jana' });
    for (let i = 0; i < 50; i += 1) {
      await repo.create({ ...jana, author: `Author ${String(i)}` });
    }

    const page = await screen(admin, '/admin/testimonial', 'testimonial');
    if (page.screen !== 'list' || page.nextHref === null) throw new Error('Expected a next page.');
    const next = await screen(admin, page.nextHref, 'testimonial');
    if (next.screen !== 'list') throw new Error('Expected a list.');
    const rows = [...page.rows, ...next.rows];

    expect([page.rows.length, next.rows.length, next.nextHref]).toEqual([50, 1, null]);
    expect(new Set(rows.map((r) => r.id)).size).toBe(51);
    expect(rows.find((r) => r.id === first.id)).toMatchObject({
      href: `/admin/testimonial/${first.id}`,
      key: 'jana',
      summary: 'Jana',
    });
  });

  test('a tampered cursor is a 400', async () => {
    const { admin } = setup();

    const e = await thrown(
      admin.load(requestEvent('/admin/testimonial?cursor=nope', 'testimonial')),
    );

    expect(isHttpError(e, 400)).toBe(true);
  });

  test('the new form starts from schema defaults', async () => {
    const { admin } = setup();

    expect(await screen(admin, '/admin/testimonial/new', 'testimonial/new')).toMatchObject({
      values: { author: '', quote: '', rating: '', featured: true, kind: '' },
    });
  });

  test('the edit form shows the stored values', async () => {
    const { admin, repo } = setup();
    const doc = await repo.create({ ...jana, rating: 4 }, { key: 'jana' });

    expect(
      await screen(admin, `/admin/testimonial/${doc.id}`, `testimonial/${doc.id}`),
    ).toMatchObject({
      screen: 'edit',
      key: 'jana',
      values: { author: 'Jana', quote: 'Great.', rating: '4', featured: false, kind: '' },
    });
  });

  test.each([['nope'], ['testimonial/missing-id'], ['testimonial/a/b'], ['testimonial//x']])(
    '%s is a 404',
    async (path) => {
      const { admin } = setup();

      expect(isHttpError(await thrown(admin.load(requestEvent(`/admin/${path}`, path))), 404)).toBe(
        true,
      );
    },
  );
});

describe('save', () => {
  test('creates a document from the form and redirects to the list', async () => {
    const { admin, repo } = setup();

    const e = await thrown(
      admin.actions.save(
        requestEvent('/admin/testimonial/new', 'testimonial/new', {
          $key: 'jana',
          author: 'Jana',
          quote: 'Great.',
          rating: ' 4 ',
          featured: 'on',
          kind: '',
          extra: 'ignored',
        }),
      ),
    );

    expect(isRedirect(e) && e.status === 303 && e.location).toBe('/admin/testimonial');
    expect((await repo.getByKey('jana'))?.data).toEqual({
      author: 'Jana',
      quote: 'Great.',
      rating: 4,
      featured: true,
    });
  });

  test('updates a document; a cleared optional field is removed', async () => {
    const { admin, repo } = setup();
    const doc = await repo.create({ ...jana, rating: 4, kind: 'short' });

    await thrown(
      admin.actions.save(
        requestEvent(`/admin/testimonial/${doc.id}`, `testimonial/${doc.id}`, {
          author: 'Jana N.',
          quote: 'Great.',
          rating: '',
          kind: '',
        }),
      ),
    );

    expect((await repo.get(doc.id))?.data).toEqual({
      author: 'Jana N.',
      quote: 'Great.',
      featured: false,
    });
  });

  test('a validation failure returns field errors and the submitted values', async () => {
    const { admin } = setup();
    const form = { author: '', quote: 'Great.', rating: 'abc', kind: 'long' };

    const result = await admin.actions.save(
      requestEvent('/admin/testimonial/new', 'testimonial/new', form),
    );

    expect(result.status).toBe(400);
    expect(result.data.values).toEqual({ ...form, featured: false });
    expect(Object.keys(result.data.errors.fields).sort()).toEqual(['author', 'rating']);
  });

  test('a taken key is a 409 on the key', async () => {
    const { admin, repo } = setup();
    await repo.create(jana, { key: 'jana' });

    const result = await admin.actions.save(
      requestEvent('/admin/testimonial/new', 'testimonial/new', {
        $key: 'jana',
        author: 'Jo',
        quote: 'Fine.',
      }),
    );

    expect(result.status).toBe(409);
    expect(result.data.errors.key).toHaveLength(1);
    expect(result.data.values.$key).toBe('jana');
  });

  test.each([
    ['', ''],
    ['/testimonial', 'testimonial'],
  ])('on %s it is a 404', async (pathname, path) => {
    const { admin } = setup();

    const e = await thrown(admin.actions.save(requestEvent(`/admin${pathname}`, path, {})));

    expect(isHttpError(e, 404)).toBe(true);
  });

  test('updating a missing document is a 404', async () => {
    const { admin } = setup();

    const e = await thrown(
      admin.actions.save(requestEvent('/admin/testimonial/gone', 'testimonial/gone', janaForm)),
    );

    expect(isHttpError(e, 404)).toBe(true);
  });
});

describe('delete', () => {
  test('deletes the document and redirects to the list', async () => {
    const { admin, repo } = setup();
    const doc = await repo.create(jana);

    const e = await thrown(
      admin.actions.delete(
        requestEvent(`/admin/testimonial/${doc.id}`, `testimonial/${doc.id}`, {}),
      ),
    );

    expect(isRedirect(e) && e.location).toBe('/admin/testimonial');
    expect(await repo.get(doc.id)).toBeNull();
  });

  test.each([['testimonial/new'], ['testimonial'], ['testimonial/gone']])(
    'on %s it is a 404',
    async (path) => {
      const { admin } = setup();

      const e = await thrown(admin.actions.delete(requestEvent(`/admin/${path}`, path, {})));

      expect(isHttpError(e, 404)).toBe(true);
    },
  );
});

describe('authorize', () => {
  test('runs before the store is touched, on load and on actions', async () => {
    const store = vi.fn<() => Store>(createMemoryStore);
    const nick = createNick({ store, collections: [testimonials] });
    const admin = createAdmin({ nick, authorize: () => error(403) });
    const event = () => requestEvent('/admin/testimonial', 'testimonial', {});

    for (const e of [
      await thrown(admin.load(event())),
      await thrown(admin.actions.save(event())),
      await thrown(admin.actions.delete(event())),
    ]) {
      expect(isHttpError(e, 403)).toBe(true);
    }
    expect(store).not.toHaveBeenCalled();
  });

  test('a result that is not a role is a 403', async () => {
    const { admin } = setup(() => undefined as unknown as 'admin');

    expect(isHttpError(await thrown(admin.load(requestEvent('/admin', ''))), 403)).toBe(true);
  });
});

describe('createAdmin', () => {
  test('rejects a collection type containing "/"', () => {
    const slashed = defineCollection({ type: 'a/b', schema: z.object({ name: z.string() }) });
    const nick = createNick({ store: createMemoryStore(), collections: [slashed] });

    expect(() => createAdmin({ nick, authorize: () => 'admin' })).toThrow(TypeError);
  });

  test('requires the route parameter to be named path', async () => {
    const { admin } = setup();
    const event = requestEvent('/admin', '');
    (event as unknown as { params: object }).params = { rest: '' };

    await expect(admin.load(event)).rejects.toThrow('[...path]');
  });
});
