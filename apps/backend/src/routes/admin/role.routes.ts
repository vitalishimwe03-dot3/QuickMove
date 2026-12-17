import { Router } from 'express';
import { PERMISSIONS, type Permission } from '@qmr/shared-types';
import { z } from 'zod';
import prisma from '../../lib/prisma';
import { asyncHandler, badRequest, notFound, validate } from '../../lib/errors';
import { authenticate } from '../../middleware/authenticate';
import { requirePermission } from '../../middleware/authorize';
import { audit } from '../../lib/audit';
import { clearPermissionCache } from '../../lib/permissions';

const router = Router();

const editableRoleSchema = z.enum(['ADMIN', 'CONTENT_MANAGER']);
const roleParamsSchema = z.object({ roleName: editableRoleSchema });
const permissionUpdateSchema = z.object({
  permissions: z
    .array(z.enum(PERMISSIONS))
    .max(PERMISSIONS.length)
    .refine((permissions) => new Set(permissions).size === permissions.length, {
      message: 'Each permission may only be selected once',
    })
    .refine((permissions) => !permissions.includes('user:manage'), {
      message: 'User management is reserved for super administrators',
    }),
});

router.use(authenticate, requirePermission('user:manage'));

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const [roles, permissions] = await Promise.all([
      prisma.role.findMany({
        where: { name: { in: ['SUPER_ADMIN', 'ADMIN', 'CONTENT_MANAGER'] } },
        include: { permissions: { include: { permission: true } } },
        orderBy: { name: 'asc' },
      }),
      prisma.permission.findMany({ orderBy: { key: 'asc' } }),
    ]);

    res.json({
      success: true,
      data: {
        roles: roles.map((role) => ({
          name: role.name,
          description: role.description,
          permissions: role.permissions.map((item) => item.permission.key as Permission),
        })),
        availablePermissions: permissions.map((permission) => permission.key as Permission),
      },
    });
  }),
);

router.put(
  '/:roleName/permissions',
  validate(roleParamsSchema, 'params'),
  validate(permissionUpdateSchema),
  asyncHandler(async (req, res) => {
    const { roleName } = req.params as z.infer<typeof roleParamsSchema>;
    const { permissions: permissionKeys } = req.body as z.infer<typeof permissionUpdateSchema>;
    const role = await prisma.role.findUnique({ where: { name: roleName } });
    if (!role) throw notFound('Role not found');

    const permissionRecords = await prisma.permission.findMany({
      where: { key: { in: permissionKeys } },
    });
    if (permissionRecords.length !== permissionKeys.length) {
      throw badRequest('One or more selected permissions are unavailable');
    }

    await prisma.$transaction(async (transaction) => {
      await transaction.rolePermission.deleteMany({ where: { roleId: role.id } });
      if (permissionRecords.length > 0) {
        await transaction.rolePermission.createMany({
          data: permissionRecords.map((permission) => ({
            roleId: role.id,
            permissionId: permission.id,
          })),
        });
      }
    });

    clearPermissionCache();
    await audit(req, 'role.permissions.update', 'Role', role.id, {
      role: roleName,
      permissions: permissionKeys,
    });

    res.json({
      success: true,
      data: { name: roleName, permissions: permissionKeys },
    });
  }),
);

export default router;
