<script lang="ts">
  import type { AdminData, AdminFailure } from './admin.js';
  import type { AdminClasses } from './classes.js';
  import FieldControl from './FieldControl.svelte';
  import { keyInput } from './form-data.js';

  let {
    data,
    form = null,
    classes = {},
  }: {
    data: { admin: AdminData };
    form?: AdminFailure | null | undefined;
    classes?: AdminClasses;
  } = $props();

  const admin = $derived(data.admin);
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- hrefs come from load, built from the request URL, which already includes the app's base path. -->

<div class={classes.root}>
  <nav class={classes.nav}>
    <a class={classes.link} href={admin.base === '' ? '/' : admin.base}>Collections</a>
    {#if admin.screen !== 'index' && admin.screen !== 'list'}
      <a class={classes.link} href={admin.listHref}>{admin.type}</a>
    {/if}
  </nav>

  {#if admin.screen === 'index'}
    <h1 class={classes.heading}>Collections</h1>
    <ul>
      {#each admin.collections as collection (collection.type)}
        <li><a class={classes.link} href={collection.href}>{collection.type}</a></li>
      {/each}
    </ul>
  {:else if admin.screen === 'list'}
    <h1 class={classes.heading}>{admin.type}</h1>
    <a class={classes.link} href={admin.newHref}>New</a>
    <table class={classes.table}>
      <thead>
        <tr><th>Document</th><th>Key</th><th>Updated</th></tr>
      </thead>
      <tbody>
        {#each admin.rows as row (row.id)}
          <tr>
            <td><a class={classes.link} href={row.href}>{row.summary ?? row.id}</a></td>
            <td>{row.key ?? ''}</td>
            <td><time datetime={row.updatedAt}>{row.updatedAt}</time></td>
          </tr>
        {/each}
      </tbody>
    </table>
    {#if admin.nextHref !== null}
      <a class={classes.link} href={admin.nextHref}>Next page</a>
    {/if}
  {:else}
    {@const values = form?.values ?? admin.values}
    <h1 class={classes.heading}>{admin.screen === 'new' ? 'New' : 'Edit'} {admin.type}</h1>
    {#each form?.errors.form ?? [] as message, i (i)}
      <p class={classes.error}>{message}</p>
    {/each}
    <form class={classes.form} method="post" action="?/save">
      {#if admin.screen === 'new'}
        {@const keyErrors = form?.errors.key ?? []}
        <div class={classes.field}>
          <label class={classes.label} for="nick-key">Key</label>
          <input
            class={classes.input}
            id="nick-key"
            type="text"
            name={keyInput}
            value={values[keyInput] ?? ''}
            aria-invalid={keyErrors.length > 0 ? 'true' : undefined}
            aria-describedby={keyErrors.length > 0 ? 'nick-key-errors' : undefined}
          />
          {#if keyErrors.length > 0}
            <div id="nick-key-errors">
              {#each keyErrors as message, i (i)}
                <p class={classes.error}>{message}</p>
              {/each}
            </div>
          {/if}
        </div>
      {:else if admin.key !== null}
        <p>Key: {admin.key}</p>
      {/if}
      {#each admin.fields as field (field.name)}
        <FieldControl
          {field}
          value={values[field.name]}
          errors={form?.errors.fields[field.name]}
          {classes}
        />
      {/each}
      <button class={classes.button}>Save</button>
    </form>
    {#if admin.screen === 'edit'}
      <form class={classes.form} method="post" action="?/delete">
        <button class={classes.button}>Delete</button>
      </form>
    {/if}
  {/if}
</div>
