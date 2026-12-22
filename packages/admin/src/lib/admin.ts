import {
  DocumentKeyConflictError,
  DocumentNotFoundError,
  DocumentSchemaVersionError,
  DocumentValidationError,
  InvalidCursorError,
  isRole,
} from '@nick-cms/core';
import type { Nick, Role } from '@nick-cms/core';
import { error, fail, redirect } from '@sveltejs/kit';
import type { ActionFailure, RequestEvent } from '@sveltejs/kit';

import { deriveFields } from './fields.js';
import type { Field } from './fields.js';
import { keyInput, readForm, readKey, toFormValues } from './form-data.js';
import type { FormValues } from './form-data.js';
import { adminHref, basePath, parsePath } from './routes.js';

const pageSize = 50;

export interface AdminOptions {
  nick: Nick;
  /** Returns the user's role, or throws (e.g. `redirect`, `error(403)`) to reject the request. */
  authorize: (event: RequestEvent) => Role | Promise<Role>;
}

export interface CollectionSummary {
  type: string;
  href: string;
}

export interface DocumentRow {
  id: string;
  href: string;
  key: string | null;
  summary: string | null;
  updatedAt: string;
}

/** What `load` returns under `admin`, by screen. */
export type AdminData = { base: string } & (
  | { screen: 'index'; collections: CollectionSummary[] }
  | {
      screen: 'list';
      type: string;
      newHref: string;
      rows: DocumentRow[];
      nextHref: string | null;
    }
  | { screen: 'new'; type: string; listHref: string; fields: Field[]; values: FormValues }
  | {
      screen: 'edit';
      type: string;
      listHref: string;
      id: string;
      key: string | null;
      fields: Field[];
      values: FormValues;
    }
);

/** What a failed `save` returns as the page's `form`. */
export interface AdminFailure {
  values: FormValues;
  errors: { fields: Record<string, string[]>; key: string[]; form: string[] };
}

export interface Admin {
  load(event: RequestEvent): Promise<{ admin: AdminData }>;
  actions: {
    save(event: RequestEvent): Promise<ActionFailure<AdminFailure>>;
    delete(event: RequestEvent): Promise<never>;
  };
}

/**
 * The `load` and `actions` for a `[...path]` route. Throws `TypeError` when a registered
 * collection's type contains `/` or its schema has a field the admin can't render.
 */
export function createAdmin({ nick, authorize }: AdminOptions): Admin {
  const collections = new Map(
    nick.collections.map((collection) => {
      if (collection.type.includes('/')) {
        throw new TypeError(`Collection type "${collection.type}" contains "/".`);
      }
      return [collection.type, { collection, fields: deriveFields(collection) }];
    }),
  );

  async function resolve(event: RequestEvent) {
    if (!isRole(await authorize(event))) {
      error(403);
    }
    const path = (event.params as Record<string, string | undefined>).path;
    if (path === undefined) {
      throw new Error('The admin route must have a rest parameter named [...path].');
    }
    const route = parsePath(path);
    if (route === null) {
      error(404);
    }
    const base = basePath(event.url.pathname, path);
    if (route.screen === 'index') {
      return { base, route };
    }
    const entry = collections.get(route.type);
    if (entry === undefined) {
      error(404);
    }
    return { base, route, ...entry, repo: nick.collection(entry.collection) };
  }

  return {
    async load(event) {
      const resolved = await resolve(event);
      const { base } = resolved;
      if (!('repo' in resolved)) {
        return {
          admin: {
            base,
            screen: 'index',
            collections: [...collections.keys()].map((type) => ({
              type,
              href: adminHref(base, type),
            })),
          },
        };
      }
      const { route, fields, repo } = resolved;
      const listHref = adminHref(base, route.type);
      switch (route.screen) {
        case 'list': {
          const cursor = event.url.searchParams.get('cursor');
          const page = await repo.list({ limit: pageSize, cursor }).catch((e: unknown) => {
            if (e instanceof InvalidCursorError) error(400, 'Invalid cursor.');
            throw e;
          });
          const summaryField = fields.find((f) => f.kind === 'text' || f.kind === 'textarea');
          return {
            admin: {
              base,
              screen: 'list',
              type: route.type,
              newHref: adminHref(base, route.type, 'new'),
              rows: page.items.map((doc) => ({
                id: doc.id,
                href: adminHref(base, route.type, doc.id),
                key: doc.key,
                summary: summarize(doc.data, summaryField),
                updatedAt: doc.updatedAt.toISOString(),
              })),
              nextHref:
                page.nextCursor === null
                  ? null
                  : `${listHref}?${new URLSearchParams({ cursor: page.nextCursor }).toString()}`,
            },
          };
        }
        case 'new':
          return {
            admin: {
              base,
              screen: 'new',
              type: route.type,
              listHref,
              fields,
              values: toFormValues(fields, {}),
            },
          };
        case 'edit': {
          const doc = await repo.get(route.id);
          if (doc === null) {
            error(404);
          }
          return {
            admin: {
              base,
              screen: 'edit',
              type: route.type,
              listHref,
              id: doc.id,
              key: doc.key,
              fields,
              values: toFormValues(fields, record(doc.data)),
            },
          };
        }
      }
    },

    actions: {
      async save(event) {
        const resolved = await resolve(event);
        if (!('repo' in resolved)) {
          error(404);
        }
        const { base, route, fields, repo } = resolved;
        if (route.screen !== 'new' && route.screen !== 'edit') {
          error(404);
        }
        const data = await event.request.formData();
        const { input, values } = readForm(fields, data);
        const key = route.screen === 'new' ? readKey(data) : undefined;
        if (key !== undefined) {
          values[keyInput] = key;
        }
        try {
          if (route.screen === 'new') {
            await repo.create(input, { key });
          } else {
            await repo.update(route.id, input);
          }
        } catch (e) {
          return failure(e, fields, values);
        }
        redirect(303, adminHref(base, route.type));
      },

      async delete(event) {
        const resolved = await resolve(event);
        if (!('repo' in resolved) || resolved.route.screen !== 'edit') {
          error(404);
        }
        const { base, route, repo } = resolved;
        try {
          await repo.delete(route.id);
        } catch (e) {
          if (e instanceof DocumentNotFoundError) error(404);
          throw e;
        }
        redirect(303, adminHref(base, route.type));
      },
    },
  };
}

function failure(
  e: unknown,
  fields: readonly Field[],
  values: FormValues,
): ActionFailure<AdminFailure> {
  const errors: AdminFailure['errors'] = { fields: {}, key: [], form: [] };
  if (e instanceof DocumentValidationError) {
    const names = new Set(fields.map((f) => f.name));
    for (const issue of e.issues) {
      const [first] = issue.path;
      if (typeof first === 'string' && names.has(first)) {
        (errors.fields[first] ??= []).push(issue.message);
      } else {
        errors.form.push(issue.message);
      }
    }
    return fail(400, { values, errors });
  }
  if (e instanceof DocumentKeyConflictError) {
    errors.key.push(e.message);
    return fail(409, { values, errors });
  }
  if (e instanceof DocumentSchemaVersionError) {
    errors.form.push(e.message);
    return fail(409, { values, errors });
  }
  if (e instanceof DocumentNotFoundError) {
    error(404);
  }
  throw e;
}

function record(data: unknown): Record<string, unknown> {
  return typeof data === 'object' && data !== null ? (data as Record<string, unknown>) : {};
}

function summarize(data: unknown, field: Field | undefined): string | null {
  const value = field === undefined ? undefined : record(data)[field.name];
  return typeof value === 'string' ? value : null;
}
