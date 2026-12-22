# Admin UI

The admin UI's design is in [ADR 0013](adr/0013-unstyled-overridable-admin-components.md). It edits the collections registered with `createNick`.

## Mounting

The route's rest parameter must be named `path`; the admin works at any mount point.

```ts
// src/routes/admin/[...path]/+page.server.ts
import { createAdmin } from '@nick-cms/admin';
import { nick } from '#lib/server/nick';

export const { load, actions } = createAdmin({ nick, authorize: (event) => 'admin' });
```

```svelte
<!-- src/routes/admin/[...path]/+page.svelte -->
<script lang="ts">
  import { NickAdmin } from '@nick-cms/admin';

  let { data, form } = $props();
</script>

<NickAdmin {data} {form} classes={{ input: 'border rounded px-2' }} />
```

- `authorize(event)` runs on every load and action. It returns a `Role` or throws, e.g. `redirect` or `error(403)`. Any other result is a 403.
- `load` returns its data under `admin`.

## Styling

No styles ship, and no CSS custom properties yet. `classes` sets class strings on the parts: `root`, `nav`, `heading`, `table`, `form`, `field`, `label`, `input`, `error`, `button`, `link`.

## Forms

Forms are generated from the collection schema's top-level object properties.

| Schema                                    | Control      |
| ----------------------------------------- | ------------ |
| `z.string()`                              | Text input   |
| `z.string().meta({ widget: 'textarea' })` | Textarea     |
| `z.number()`, `z.number().int()`          | Number input |
| `z.boolean()`                             | Checkbox     |
| `z.enum([...])`                           | Select       |

- Labels come from `.meta({ title })`, else the property name. Defaults pre-fill the create form.
- An empty optional field is omitted; an empty required text field is `''`.
- Other shapes (arrays, nested objects, nullable fields, unions) and property names starting with `$` make `createAdmin` throw.
- A document key can be set on create and not changed.
- Forms post without client JavaScript. Delete has no confirmation.
