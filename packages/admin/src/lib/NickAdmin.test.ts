import { createNick } from '@nick-cms/core';
import { createMemoryStore } from '@nick-cms/core/testing';
import { render } from 'svelte/server';
import { expect, test } from 'vitest';

import { requestEvent, testimonials } from '../test-support.js';
import { createAdmin } from './admin.js';
import type { AdminFailure } from './admin.js';
import NickAdmin from './NickAdmin.svelte';

function setup() {
  const store = createMemoryStore();
  const nick = createNick({ store, collections: [testimonials] });
  return {
    admin: createAdmin({ nick, authorize: () => 'admin' }),
    repo: nick.collection(testimonials),
  };
}

async function page(
  admin: ReturnType<typeof setup>['admin'],
  path: string,
  form: AdminFailure | null = null,
) {
  const data = await admin.load(requestEvent(`/admin/${path}`, path));
  return render(NickAdmin, { props: { data, form, classes: { input: 'styled' } } }).body;
}

/** The opening tag of the form control named `name`, or `undefined`. */
function control(html: string, name: string): string | undefined {
  const escaped = name.replace(/\$/g, '\\$');
  return new RegExp(`<(?:input|textarea|select)\\b[^>]*\\bname="${escaped}"[^>]*>`).exec(html)?.[0];
}

test('the new form renders a control per field', async () => {
  const html = await page(setup().admin, 'testimonial/new');

  expect(html).toMatch(/<form\b[^>]*action="\?\/save"/);
  expect(control(html, '$key')).toContain('type="text"');
  expect(control(html, 'author')).toContain('type="text"');
  expect(control(html, 'author')).toContain('class="styled"');
  expect(control(html, 'quote')).toMatch(/^<textarea/);
  expect(control(html, 'rating')).toMatch(/(?=.*type="number")(?=.*step="1")/);
  expect(control(html, 'rating')).not.toContain('required');
  expect(control(html, 'featured')).toMatch(/(?=.*type="checkbox")(?=.*checked)/);
  expect(html).toMatch(/<select\b[^>]*name="kind"[^>]*>\s*<option value=""/);
  expect(html).toMatch(/<label\b[^>]*for="nick-field-author"[^>]*>Author<\/label>/);
});

test('a failed save re-renders the submitted values and links the errors', async () => {
  const html = await page(setup().admin, 'testimonial/new', {
    values: { $key: 'jana', author: '', quote: 'Q', rating: 'abc', featured: false, kind: '' },
    errors: { fields: { rating: ['Not a number.'] }, key: ['Key taken.'], form: ['Stale.'] },
  });

  expect(control(html, '$key')).toContain('value="jana"');
  expect(control(html, 'rating')).toMatch(
    /(?=.*value="abc")(?=.*aria-invalid="true")(?=.*aria-describedby="nick-field-rating-errors")/,
  );
  expect(control(html, 'author')).not.toContain('aria-invalid');
  expect(control(html, 'featured')).not.toContain('checked');
  expect(html).toMatch(/id="nick-field-rating-errors">(?:(?!<\/div>)[\s\S])*Not a number\./);
  for (const message of ['Key taken.', 'Stale.']) expect(html).toContain(message);
});

test('the edit form shows stored values, the key read-only, and a delete form', async () => {
  const { admin, repo } = setup();
  const doc = await repo.create(
    { author: 'Jana', quote: 'Great.', rating: 4, featured: false },
    { key: 'jana' },
  );

  const html = await page(admin, `testimonial/${doc.id}`);

  expect(control(html, 'author')).toContain('value="Jana"');
  expect(control(html, 'rating')).toContain('value="4"');
  expect(control(html, '$key')).toBeUndefined();
  expect(html).toContain('Key: jana');
  expect(html).toMatch(/<form\b[^>]*action="\?\/delete"/);
  expect(html).toMatch(/<a\b[^>]*href="\/admin\/testimonial"/);
});
