import type { Role } from '../api/types';

const ROLES: readonly Role[] = ['viewer', 'operator', 'admin'];

/** Whether the role may do everything `needed` may (a role may do all that the weaker ones may). `false` when nobody is signed in. */
export function atLeast(role: Role | undefined, needed: Role): boolean {
  return role !== undefined && ROLES.indexOf(role) >= ROLES.indexOf(needed);
}
