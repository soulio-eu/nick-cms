import { defineCollection } from '@nick-cms/core';
import type { RequestEvent } from '@sveltejs/kit';
import { z } from 'zod';

export const testimonials = defineCollection({
  type: 'testimonial',
  schema: z.object({
    author: z.string().min(1).meta({ title: 'Author' }),
    quote: z.string().meta({ widget: 'textarea' }),
    rating: z.number().int().min(1).max(5).optional(),
    featured: z.boolean().default(true),
    kind: z.enum(['short', 'long']).optional(),
  }),
});

/** A request to the admin mounted at `[...path]`, as SvelteKit would pass it. */
export function requestEvent(
  pathname: string,
  path: string,
  form?: Record<string, string>,
): RequestEvent {
  const url = new URL(pathname, 'http://localhost');
  const request = new Request(
    url,
    form === undefined ? undefined : { method: 'POST', body: new URLSearchParams(form) },
  );
  return { url, params: { path }, request } as unknown as RequestEvent;
}

/** What a promise threw; fails when it resolves. */
export async function thrown(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (e) {
    return e;
  }
  throw new Error('Expected a throw.');
}
