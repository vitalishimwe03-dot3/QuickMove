import type { Permission, UserRole } from '@qmr/shared-types';
import prisma from './prisma';

interface CachedEntry {
  permissions: Permission[];
  expiresAt: number;
}

const cache = new Map<string, CachedEntry>();
const TTL_MS = 60_000;

/** Role → permission keys, cached for one minute to keep requests cheap. */
export async function permissionsForRole(role: UserRole): Promise<Permission[]> {
  const cached = cache.get(role);
  if (cached && cached.expiresAt > Date.now()) return cached.permissions;

  const record = await prisma.role.findUnique({
    where: { name: role },
    include: { permissions: { include: { permission: true } } },
  });

  const permissions = (record?.permissions ?? []).map((rp) => rp.permission.key as Permission);
  cache.set(role, { permissions, expiresAt: Date.now() + TTL_MS });
  return permissions;
}

export function clearPermissionCache(): void {
  cache.clear();
}
