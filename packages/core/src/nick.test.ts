import { describe, expect, expectTypeOf, test, vi } from 'vitest';
import { z } from 'zod';

import { defineCollection } from './collection.js';
import type { Collection } from './collection.js';
import type { DocumentRepository } from './document-repository.js';
import { createMemoryStore } from './memory-store.test-support.js';
import { createNick } from './nick.js';
import type { Nick } from './nick.js';
import type { Store } from './store.js';

const testimonials = defineCollection({
  type: 'testimonial',
  schema: z.object({ author: z.string(), quote: z.string() }),
});

const posts = defineCollection({
  type: 'post',
  schema: z.object({ title: z.string() }),
  version: 2,
  migrate: (old) => old as { title: string },
});

const lookalike = defineCollection({ type: 'testimonial', schema: testimonials.schema });

const jana = { author: 'Jana', quote: 'Great.' };

describe('createNick', () => {
  test('a registered collection reads back what it wrote', async () => {
    const nick = createNick({ store: createMemoryStore(), collections: [testimonials] });

    const created = await nick.collection(testimonials).create(jana);

    expect((await nick.collection(testimonials).get(created.id))?.data).toEqual(jana);
  });

  test('calls a store function once per operation, not when creating a repository', async () => {
    const store = createMemoryStore();
    const resolve = vi.fn(() => store);
    const repo = createNick({ store: resolve, collections: [testimonials] }).collection(
      testimonials,
    );
    expect(resolve).not.toHaveBeenCalled();

    const created = await repo.create(jana);
    await repo.get(created.id);

    expect(resolve).toHaveBeenCalledTimes(2);
  });

  test('accepts an async store function', async () => {
    const store = createMemoryStore();
    const repo = createNick({
      store: () => Promise.resolve(store),
      collections: [testimonials],
    }).collection(testimonials);

    const created = await repo.create(jana);

    expect((await repo.get(created.id))?.data).toEqual(jana);
  });

  test('a long-lived repository uses the store current at each operation', async () => {
    const first = createMemoryStore();
    const second = createMemoryStore();
    let current = first;
    const repo = createNick({ store: () => current, collections: [testimonials] }).collection(
      testimonials,
    );

    const created = await repo.create(jana);
    current = second;

    expect(await repo.get(created.id)).toBeNull();
    expect(await first.documents.get(testimonials.type, created.id)).not.toBeNull();
  });

  test.each([
    [
      'throws',
      () => {
        throw new Error('database unreachable');
      },
    ],
    ['rejects', () => Promise.reject(new Error('database unreachable'))],
  ])('a store function that %s fails that operation, and the next one retries', async (_, fail) => {
    const resolve = vi
      .fn<() => Store | Promise<Store>>()
      .mockImplementationOnce(fail)
      .mockImplementation(createMemoryStore);
    const repo = createNick({ store: resolve, collections: [testimonials] }).collection(
      testimonials,
    );

    await expect(repo.list({ limit: 1 })).rejects.toThrow('database unreachable');
    await expect(repo.list({ limit: 1 })).resolves.toEqual({ items: [], nextCursor: null });
  });

  test('rejects an unregistered collection without resolving a store', () => {
    const resolve = vi.fn(createMemoryStore);
    const nick = createNick({ store: resolve, collections: [testimonials] });

    expect(() => nick.collection(posts)).toThrow(TypeError);
    expect(() => nick.collection(lookalike)).toThrow(TypeError);
    expect(resolve).not.toHaveBeenCalled();
  });

  test('rejects two registrations of one type', () => {
    const store = createMemoryStore();
    expect(() => createNick({ store, collections: [testimonials, lookalike] })).toThrow(TypeError);
    expect(() => createNick({ store, collections: [testimonials, testimonials] })).toThrow(
      TypeError,
    );
  });

  test('keeps the registered collections when the options array changes later', () => {
    const collections: Collection<z.ZodType>[] = [testimonials];
    const nick = createNick({ store: createMemoryStore(), collections });
    collections.push(posts);

    expect(nick.collections).toEqual([testimonials]);
    expect(() => nick.collection(posts)).toThrow(TypeError);
  });

  test('types the repositories it returns', () => {
    expectTypeOf((nick: Nick) => nick.collection(testimonials)).returns.toEqualTypeOf<
      DocumentRepository<typeof testimonials.schema>
    >();
  });
});
