import { expect, test } from 'vitest';

import { isRole } from './role.js';

test('isRole accepts only the fixed roles', () => {
  expect(['admin', 'editor', 'author'].every(isRole)).toBe(true);
  expect([undefined, null, '', 'Admin', 'owner', 1].some(isRole)).toBe(false);
});
