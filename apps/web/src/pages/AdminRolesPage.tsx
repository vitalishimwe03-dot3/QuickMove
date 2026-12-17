import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isApiError, roleApi } from '@qmr/api-client';
import type { AdminRolePermission } from '@qmr/api-client';
import { PERMISSIONS, type Permission } from '@qmr/shared-types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { RowSkeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { ApiErrorBanner, PageTitle } from '@/pages/AdminShell';
import { error as toastError, success as toastSuccess } from '@/stores/toastStore';
import { cn } from '@/lib/utils';

const PERMISSION_LABELS: Record<Permission, string> = {
  'dashboard:read': 'View admin dashboard',
  'product:read': 'View listings',
  'product:create': 'Create listings',
  'product:update': 'Edit listings',
  'product:delete': 'Delete listings',
  'product:publish': 'Publish and feature listings',
  'category:manage': 'Manage categories',
  'customer:manage': 'View customer accounts',
  'inquiry:manage': 'Manage inquiries',
  'advertisement:manage': 'Manage advertisements',
  'settings:manage': 'Manage site settings',
  'audit:read': 'View audit logs',
  'user:manage': 'Manage staff accounts and roles',
};

function RolePermissionsCard({
  role,
  availablePermissions,
  onSave,
  saving,
}: {
  role: AdminRolePermission;
  availablePermissions: Permission[];
  onSave?: (permissions: Permission[]) => void;
  saving: boolean;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(role.permissions);
  const locked = role.name === 'SUPER_ADMIN';
  const options = locked
    ? availablePermissions
    : availablePermissions.filter((permission) => permission !== 'user:manage');
  const hasChanges =
    draft.length !== role.permissions.length ||
    draft.some((permission) => !role.permissions.includes(permission));

  useEffect(() => setDraft(role.permissions), [role.permissions]);

  function togglePermission(permission: Permission, checked: boolean) {
    setDraft((current) =>
      checked ? [...current, permission] : current.filter((value) => value !== permission),
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle>{role.name.replace(/_/g, ' ')}</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">
              {locked
                ? t('admin.superAdminPermissionsLocked', {
                    defaultValue: 'All permissions are enabled and cannot be changed.',
                  })
                : t('admin.rolePermissionsChoose', {
                    defaultValue: 'Choose which website operations this role can access.',
                  })}
            </p>
          </div>
          {onSave && (
            <Button
              type="button"
              variant="brand"
              disabled={!hasChanges || saving}
              onClick={() => onSave(draft)}
            >
              {saving
                ? t('admin.savingPermissions', { defaultValue: 'Saving…' })
                : t('admin.savePermissions', { defaultValue: 'Save permissions' })}
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid gap-3 sm:grid-cols-2">
          {options.map((permission) => (
            <label
              key={permission}
              className={cn(
                'flex min-h-14 items-center justify-between gap-3 rounded-lg border px-3 py-2.5',
                locked && 'bg-muted/40',
              )}
            >
              <span className="text-sm font-medium">{PERMISSION_LABELS[permission]}</span>
              <Switch
                checked={draft.includes(permission)}
                disabled={locked || saving}
                onCheckedChange={(checked) => togglePermission(permission, checked)}
                aria-label={`${PERMISSION_LABELS[permission]} for ${role.name}`}
              />
            </label>
          ))}
        </div>
        {locked && (
          <p className="mt-3 text-xs text-muted-foreground">
            {t('admin.userManagementReserved', {
              defaultValue: 'User and role management is reserved for Super Admins.',
            })}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

export function AdminRolesPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const roles = useQuery({
    queryKey: ['admin', 'roles'],
    queryFn: () => roleApi.list(),
  });

  const updatePermissions = useMutation({
    mutationFn: ({
      roleName,
      permissions,
    }: {
      roleName: 'ADMIN' | 'CONTENT_MANAGER';
      permissions: Permission[];
    }) => roleApi.updatePermissions(roleName, permissions),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin', 'roles'] });
      toastSuccess(t('admin.saved', { defaultValue: 'Permissions saved' }));
    },
    onError: (error) =>
      toastError(
        t('common.error', { defaultValue: 'Something went wrong' }),
        isApiError(error) ? error.message : undefined,
      ),
  });

  return (
    <div>
      <PageTitle
        title={t('admin.rolePermissions', { defaultValue: 'Role permissions' })}
        subtitle={t('admin.rolePermissionsHint', {
          defaultValue: 'Control which operations staff roles can access.',
        })}
      />
      {roles.isLoading ? (
        <RowSkeleton count={6} />
      ) : roles.isError ? (
        <ApiErrorBanner error={roles.error} />
      ) : (
        <div className="space-y-5">
          {(roles.data?.roles ?? []).map((role) => {
            const roleName = role.name;
            const onSave =
              roleName === 'ADMIN' || roleName === 'CONTENT_MANAGER'
                ? (permissions: Permission[]) =>
                    updatePermissions.mutate({ roleName, permissions })
                : undefined;
            return (
              <RolePermissionsCard
                key={roleName}
                role={role}
                availablePermissions={roles.data?.availablePermissions ?? Array.from(PERMISSIONS)}
                saving={updatePermissions.isPending}
                onSave={onSave}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
