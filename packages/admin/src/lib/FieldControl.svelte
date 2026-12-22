<script lang="ts">
  import type { AdminClasses } from './classes.js';
  import type { Field } from './fields.js';

  let {
    field,
    value,
    errors = [],
    classes = {},
  }: {
    field: Field;
    value: string | boolean | undefined;
    errors?: string[] | undefined;
    classes?: AdminClasses;
  } = $props();

  const id = $derived(`nick-field-${field.name}`);
  const errorsId = $derived(`${id}-errors`);
  const text = $derived(typeof value === 'string' ? value : '');
  const control = $derived({
    class: classes.input,
    id,
    name: field.name,
    'aria-invalid': errors.length > 0 ? ('true' as const) : undefined,
    'aria-describedby': errors.length > 0 ? errorsId : undefined,
  });
</script>

<div class={classes.field}>
  <label class={classes.label} for={id}>{field.label}</label>
  {#if field.kind === 'boolean'}
    <input {...control} type="checkbox" checked={value === true} />
  {:else if field.kind === 'textarea'}
    <textarea {...control}>{text}</textarea>
  {:else if field.kind === 'number'}
    <input
      {...control}
      type="number"
      step={field.integer ? '1' : 'any'}
      value={text}
      required={field.required}
    />
  {:else if field.kind === 'enum'}
    <select {...control} required={field.required}>
      <option value="" selected={text === ''}></option>
      {#each field.options as option (option)}
        <option value={option} selected={option === text}>{option}</option>
      {/each}
    </select>
  {:else}
    <input {...control} type="text" value={text} />
  {/if}
  {#if errors.length > 0}
    <div id={errorsId}>
      {#each errors as message, i (i)}
        <p class={classes.error}>{message}</p>
      {/each}
    </div>
  {/if}
</div>
