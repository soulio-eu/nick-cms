/** The fixed set of user roles. */
export const roles = ['admin', 'editor', 'author'] as const;

export type Role = (typeof roles)[number];

export function isRole(value: unknown): value is Role {
  return roles.includes(value as Role);
}
