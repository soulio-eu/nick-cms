import { expect, test } from 'vitest';

import { testimonials } from '../test-support.js';
import { deriveFields } from './fields.js';
import { readForm, readKey } from './form-data.js';

const fields = deriveFields(testimonials);

function submit(entries: Record<string, string>) {
  const data = new FormData();
  for (const [name, value] of Object.entries(entries)) data.append(name, value);
  const { input } = readForm(fields, data);
  return { input, parsed: testimonials.schema.safeParse(input) };
}

test('a complete form parses', () => {
  expect(
    submit({ author: 'Jana', quote: 'Great.', rating: '5', featured: 'on', kind: 'long' }).parsed
      .data,
  ).toEqual({ author: 'Jana', quote: 'Great.', rating: 5, featured: true, kind: 'long' });
});

test.each([
  [' 5 ', 5],
  ['1e0', 1],
])('number "%s" reads as %d', (rating, expected) => {
  expect(submit({ author: 'A', quote: 'Q', rating }).input.rating).toBe(expected);
});

test('an unparsable number reaches the schema as text and fails there', () => {
  const { input, parsed } = submit({ author: 'A', quote: 'Q', rating: 'abc' });

  expect(input.rating).toBe('abc');
  expect(parsed.error?.issues.map((i) => i.path)).toEqual([['rating']]);
});

test('empty optional fields are omitted; an absent checkbox is false', () => {
  expect(submit({ author: 'A', quote: 'Q', rating: '', kind: '' }).input).toEqual({
    author: 'A',
    quote: 'Q',
    featured: false,
  });
});

test('an empty required text field is the empty string, so the schema decides', () => {
  const { input, parsed } = submit({ author: '', quote: '' });

  expect([input.author, input.quote]).toEqual(['', '']);
  expect(parsed.error?.issues.map((i) => i.path)).toEqual([['author']]);
});

test('an empty key is no key', () => {
  const data = new FormData();
  data.append('$key', '');

  expect(readKey(data)).toBeUndefined();
});
