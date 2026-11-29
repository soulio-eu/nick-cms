# Getting started

A consumer goes from a fresh SvelteKit template to rendered content in four files.

1. Install Nick and the D1 adapter, add a D1 binding `DB` to `wrangler.jsonc`, and run `wrangler types`:

   ```sh
   pnpm add @nick-cms/core @nick-cms/kit @nick-cms/svelte @nick-cms/d1 zod
   ```

2. Copy the library's migrations with `nick migrations sync`, then apply them with wrangler. The binding settings and the migration layout are in [Storage](storage.md#migrations).

3. Compose on the server in `src/lib/server/nick.ts`:

   ```ts
   import { env } from 'cloudflare:workers';
   import { createNick } from '@nick-cms/core';
   import { createD1Store } from '@nick-cms/d1';
   import { testimonials } from '#lib/collections';

   export const nick = createNick({
     store: () => createD1Store(env.DB),
     collections: [testimonials],
   });
   ```

4. Load and mount in the root layout:

   ```ts
   // src/routes/+layout.server.ts
   import { nick } from '#lib/server/nick';

   export const load = () => ({ nick: nick.loadApp() });
   ```

   ```svelte
   <!-- src/routes/+layout.svelte -->
   <NickApp data={data.nick}>
     {#snippet fallback(error)}<SiteOffline {error} />{/snippet}
     {@render children()}
   </NickApp>
   ```

From there, route `load` functions call `nick`, and components call the library's context getters for what `NickApp` provides. Collections such as `testimonials` are defined with `defineCollection`; see [Document store](document-store.md).
