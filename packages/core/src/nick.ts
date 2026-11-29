import type { z } from 'zod';

import type { Collection } from './collection.js';
import { createDocumentRepository } from './document-repository.js';
import type { DocumentRepository } from './document-repository.js';
import type { Store } from './store.js';

/** A store, or a function called once per operation to get one. */
export type StoreSource = Store | (() => Store | Promise<Store>);

export interface NickOptions {
  store: StoreSource;
  collections?: readonly Collection<z.ZodType>[] | undefined;
}

/** Nick's server composition root. */
export interface Nick {
  /** The registered collections, in registration order. */
  readonly collections: readonly Collection<z.ZodType>[];
  /** Throws `TypeError` for a collection not registered with `createNick`. */
  collection<S extends z.ZodType>(collection: Collection<S>): DocumentRepository<S>;
}

/** Throws `TypeError` when two registered collections share a type. */
export function createNick(options: NickOptions): Nick {
  const source = options.store;
  const resolveStore = async (): Promise<Store> =>
    typeof source === 'function' ? source() : source;
  const collections = Object.freeze([...(options.collections ?? [])]);
  const registered = new Map<string, Collection<z.ZodType>>();
  for (const collection of collections) {
    if (registered.has(collection.type)) {
      throw new TypeError(`Collection type "${collection.type}" is registered more than once.`);
    }
    registered.set(collection.type, collection);
  }

  return {
    collections,
    collection<S extends z.ZodType>(collection: Collection<S>): DocumentRepository<S> {
      if (registered.get(collection.type) !== collection) {
        throw new TypeError(`Collection "${collection.type}" is not registered with createNick.`);
      }
      // Resolved per operation, never kept, so request-scoped stores don't leak across requests.
      const current = async () =>
        createDocumentRepository((await resolveStore()).documents, collection);
      return {
        get: async (id) => (await current()).get(id),
        getByKey: async (key) => (await current()).getByKey(key),
        list: async (listOptions) => (await current()).list(listOptions),
        create: async (data, createOptions) => (await current()).create(data, createOptions),
        update: async (id, data) => (await current()).update(id, data),
        delete: async (id) => (await current()).delete(id),
      };
    },
  };
}
