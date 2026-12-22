import type { Collection } from '@nick-cms/core';
import { z } from 'zod';

/** A form control derived from one top-level schema property. */
export type Field = {
  name: string;
  label: string;
  required: boolean;
  default: string | number | boolean | undefined;
} & (
  | { kind: 'text' | 'textarea' | 'boolean' }
  | { kind: 'number'; integer: boolean }
  | { kind: 'enum'; options: string[] }
);

type JsonObject = Record<string, unknown>;

const isObject = (value: unknown): value is JsonObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Names the admin's own form inputs use; schema properties may not start with it. */
export const reservedPrefix = '$';

/**
 * The form fields for a collection's schema, in property order. Throws `TypeError` naming the
 * collection and field for a shape the admin can't render.
 */
export function deriveFields(collection: Collection<z.ZodType>): Field[] {
  const { type } = collection;
  let schema: unknown;
  try {
    schema = z.toJSONSchema(collection.schema, { io: 'input' });
  } catch (cause) {
    throw new TypeError(`Collection "${type}" has a schema the admin can't render.`, { cause });
  }
  if (!isObject(schema) || schema.type !== 'object' || !isObject(schema.properties)) {
    throw new TypeError(`Collection "${type}" must have an object schema.`);
  }
  const required = new Set(Array.isArray(schema.required) ? schema.required : []);

  return Object.entries(schema.properties).map(([name, property]): Field => {
    const unsupported = () =>
      new TypeError(`Collection "${type}" field "${name}" has a shape the admin can't render.`);
    if (name.startsWith(reservedPrefix)) {
      throw new TypeError(
        `Collection "${type}" field "${name}" starts with "${reservedPrefix}", which the admin reserves.`,
      );
    }
    if (
      !isObject(property) ||
      ['$ref', 'anyOf', 'oneOf', 'allOf', 'const', 'not'].some((k) => k in property)
    ) {
      throw unsupported();
    }
    const base = {
      name,
      label: typeof property.title === 'string' ? property.title : name,
      required: required.has(name),
      default: primitive(property.default),
    };
    switch (property.type) {
      case 'string':
        if (property.enum === undefined) {
          return { ...base, kind: property.widget === 'textarea' ? 'textarea' : 'text' };
        }
        if (!Array.isArray(property.enum) || !property.enum.every((o) => typeof o === 'string')) {
          throw unsupported();
        }
        return { ...base, kind: 'enum', options: property.enum };
      case 'number':
      case 'integer':
        return { ...base, kind: 'number', integer: property.type === 'integer' };
      case 'boolean':
        return { ...base, kind: 'boolean' };
      default:
        throw unsupported();
    }
  });
}

function primitive(value: unknown): string | number | boolean | undefined {
  return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
    ? value
    : undefined;
}
