import { defineCollection } from '@nick-cms/core';
import { expect, test } from 'vitest';
import { z } from 'zod';

import { deriveFields } from './fields.js';

const collection = (schema: z.ZodType) => defineCollection({ type: 'thing', schema });

test.each([
  ['an array', z.object({ tags: z.array(z.string()) })],
  ['a nested object', z.object({ author: z.object({ name: z.string() }) })],
  ['a nullable field', z.object({ note: z.string().nullable() })],
  ['a union', z.object({ value: z.union([z.string(), z.number()]) })],
  ['a literal', z.object({ kind: z.literal('a') })],
  ['a shared definition', z.object({ name: z.string().meta({ id: 'name' }) })],
  ['a reserved name', z.object({ $key: z.string() })],
])('rejects %s, naming the field', (_, schema) => {
  expect(() => deriveFields(collection(schema))).toThrow(/"thing" field "/);
});

test.each([
  ['a schema that is not an object', z.string()],
  ['a schema JSON Schema cannot express', z.object({ at: z.date() })],
])('rejects %s, naming the collection', (_, schema) => {
  expect(() => deriveFields(collection(schema))).toThrow(/Collection "thing"/);
});
