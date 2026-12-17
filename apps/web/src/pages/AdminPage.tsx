import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Eye,
  Star,
  RefreshCw,
  Reply,
  CircleAlert,
  Check,
} from 'lucide-react';
import {
  auditApi,
  advertisementApi,
  categoryApi,
  inquiryApi,
  isApiError,
  productApi,
  roleApi,
  settingsApi,
  uploadApi,
  userApi,
} from '@qmr/api-client';
import {
  PERMISSIONS,
  type Advertisement,
  type Category,
  type Inquiry,
  type Permission,
  type Product,
  type ProductStatus,
  type User,
  type UserRole,
  type UserStatus,
} from '@qmr/shared-types';
import { formatPrice } from '@qmr/shared-utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { RowSkeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { success as toastSuccess, error as toastError } from '@/stores/toastStore';
import { ApiErrorBanner, Pagination, PageTitle, StatusBadge } from './AdminShell';
import { cn } from '@/lib/utils';

function useApiErrorToast() {
  const { t } = useTranslation();
  return (err: unknown) =>
    toastError(
      t('common.error', { defaultValue: 'Something went wrong' }),
      isApiError(err) ? err.message : undefined,
    );
}
/* ------------------------------------------------------------------ */
/* Products                                                            */
/* ------------------------------------------------------------------ */

interface ProductFormValues {
  title: string;
  description: string;
  price: string;
  currency: string;
  categoryId: string;
  province: string;
  district: string;
  sector: string;
  address: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  featured: boolean;
  status: ProductStatus;
  imageUrls: string;
  attributesText: string;
}

const MAX_PRODUCT_IMAGES = 20;

const EMPTY_PRODUCT: ProductFormValues = {
  title: '',
  description: '',
  price: '',
  currency: 'RWF',
  categoryId: '',
  province: '',
  district: '',
  sector: '',
  address: '',
  contactName: '',
  contactPhone: '',
  contactEmail: '',
  featured: false,
  status: 'DRAFT',
  imageUrls: '',
  attributesText: '',
};

function parseAttributes(text: string): Array<{ key: string; value: string }> {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [key, ...rest] = line.split('=');
      return { key: (key ?? '').trim(), value: rest.join('=').trim() };
    })
    .filter((a) => a.key);
}

function ProductFormDialog({
  open,
  onClose,
  editing,
}: {
  open: boolean;
  onClose: () => void;
  editing: Product | null;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const onApiError = useApiErrorToast();
  const [values, setValues] = useState<ProductFormValues>(EMPTY_PRODUCT);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const categories = useQuery({ queryKey: ['categories'], queryFn: () => categoryApi.list(true) });

  useMemo(() => {
    if (!open) return;
    if (editing) {
      setValues({
        title: editing.title,
        description: editing.description,
        price: String(editing.price),
        currency: editing.currency,
        categoryId: editing.categoryId,
        province: editing.province ?? '',
        district: editing.district ?? '',
        sector: editing.sector ?? '',
        address: editing.address ?? '',
        contactName: editing.contactName ?? '',
        contactPhone: editing.contactPhone ?? '',
        contactEmail: editing.contactEmail ?? '',
        featured: editing.featured,
        status: editing.status,
        imageUrls: (editing.images ?? []).map((i) => i.url).join('\n'),
        attributesText: (editing.attributes ?? []).map((a) => `${a.key}=${a.value}`).join('\n'),
      });
    } else {
      setValues(EMPTY_PRODUCT);
    }
    setLocalError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing?.id]);

  function set<K extends keyof ProductFormValues>(key: K, value: ProductFormValues[K]) {
    setValues((v) => ({ ...v, [key]: value }));
  }

  async function onFiles(files: File[]) {
    if (files.length === 0) return;
    const currentImageCount = values.imageUrls.split('\n').filter((url) => url.trim()).length;
    if (currentImageCount + files.length > MAX_PRODUCT_IMAGES) {
      setLocalError(
        t('admin.imageLimit', {
          defaultValue: `A listing can have at most ${MAX_PRODUCT_IMAGES} images.`,
        }),
      );
      return;
    }

    setLocalError(null);
    setUploading(true);
    const urls: string[] = [];
    let firstError: unknown;
    let uploadFailed = false;
    try {
      for (const file of files) {
        try {
          const stored = await uploadApi.image(file);
          urls.push(stored.url);
        } catch (err) {
          if (!uploadFailed) firstError = err;
          uploadFailed = true;
        }
      }
      if (urls.length > 0) {
        setValues((v) => ({
          ...v,
          imageUrls: [v.imageUrls, ...urls].filter(Boolean).join('\n'),
        }));
      }
      if (uploadFailed) onApiError(firstError);
      else toastSuccess(t('admin.uploaded', { defaultValue: 'Images uploaded' }));
    } finally {
      setUploading(false);
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLocalError(null);
    const price = Number(values.price);
    if (!values.title.trim() || values.title.trim().length < 4)
      return setLocalError(
        t('admin.titleTooShort', { defaultValue: 'Title must be at least 4 characters' }),
      );
    if (!values.description.trim() || values.description.trim().length < 20)
      return setLocalError(
        t('admin.descriptionTooShort', {
          defaultValue: 'Description must be at least 20 characters',
        }),
      );
    if (!Number.isFinite(price) || price < 0)
      return setLocalError(t('admin.invalidPrice', { defaultValue: 'Enter a valid price' }));
    if (!values.categoryId)
      return setLocalError(t('admin.categoryRequired', { defaultValue: 'Choose a category' }));

    const imageUrls = values.imageUrls
      .split('\n')
      .map((url) => url.trim())
      .filter(Boolean);
    if (imageUrls.length > MAX_PRODUCT_IMAGES)
      return setLocalError(
        t('admin.imageLimit', {
          defaultValue: `A listing can have at most ${MAX_PRODUCT_IMAGES} images.`,
        }),
      );

    const payload = {
      title: values.title.trim(),
      description: values.description.trim(),
      price,
      currency: values.currency.trim() || 'RWF',
      categoryId: values.categoryId,
      province: values.province.trim() || null,
      district: values.district.trim() || null,
      sector: values.sector.trim() || null,
      address: values.address.trim() || null,
      contactName: values.contactName.trim() || null,
      contactPhone: values.contactPhone.trim() || null,
      contactEmail: values.contactEmail.trim() || null,
      featured: values.featured,
      status: values.status,
      images: imageUrls.map((url, i) => ({ url, sortOrder: i })),
      attributes: parseAttributes(values.attributesText),
    };

    setSaving(true);
    try {
      if (editing) {
        await productApi.update(editing.id, payload);
        toastSuccess(t('admin.saved', { defaultValue: 'Saved' }));
      } else {
        await productApi.create(payload);
        toastSuccess(t('admin.saved', { defaultValue: 'Saved' }));
      }
      queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'stats'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      onClose();
    } catch (err) {
      onApiError(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {editing
              ? t('admin.editProduct', { defaultValue: 'Edit listing' })
              : t('admin.newProduct', { defaultValue: 'New listing' })}
          </DialogTitle>
          <DialogDescription>
            {t('admin.productFormHint', {
              defaultValue:
                'Attributes: one per line as key=value (e.g. bedrooms=3). Add up to 20 images by URL or upload multiple files below.',
            })}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          {localError && (
            <p
              className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
              role="alert"
            >
              {localError}
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="pf-title">{t('common.title', { defaultValue: 'Title' })} *</Label>
              <Input
                id="pf-title"
                value={values.title}
                onChange={(e) => set('title', e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="pf-desc">{t('common.description')} *</Label>
              <Textarea
                id="pf-desc"
                rows={4}
                value={values.description}
                onChange={(e) => set('description', e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pf-price">{t('common.price')} *</Label>
              <Input
                id="pf-price"
                type="number"
                min={0}
                step="any"
                value={values.price}
                onChange={(e) => set('price', e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pf-currency">
                {t('common.currency', { defaultValue: 'Currency' })}
              </Label>
              <Input
                id="pf-currency"
                value={values.currency}
                onChange={(e) => set('currency', e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pf-category">
                {t('admin.category', { defaultValue: 'Category' })} *
              </Label>
              <select
                id="pf-category"
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
                value={values.categoryId}
                onChange={(e) => set('categoryId', e.target.value)}
                required
              >
                <option value="">
                  {t('admin.selectCategory', { defaultValue: 'Select a category' })}
                </option>
                {(categories.data ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pf-status">{t('common.status')}</Label>
              <select
                id="pf-status"
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
                value={values.status}
                onChange={(e) => set('status', e.target.value as ProductStatus)}
              >
                {['DRAFT', 'PENDING', 'ACTIVE', 'EXPIRED', 'REJECTED'].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pf-province">
                {t('browse.province', { defaultValue: 'Province' })}
              </Label>
              <Input
                id="pf-province"
                value={values.province}
                onChange={(e) => set('province', e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pf-district">
                {t('browse.district', { defaultValue: 'District' })}
              </Label>
              <Input
                id="pf-district"
                value={values.district}
                onChange={(e) => set('district', e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pf-sector">{t('browse.sector', { defaultValue: 'Sector' })}</Label>
              <Input
                id="pf-sector"
                value={values.sector}
                onChange={(e) => set('sector', e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pf-address">{t('common.address', { defaultValue: 'Address' })}</Label>
              <Input
                id="pf-address"
                value={values.address}
                onChange={(e) => set('address', e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pf-contact-name">{t('common.name')}</Label>
              <Input
                id="pf-contact-name"
                value={values.contactName}
                onChange={(e) => set('contactName', e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pf-contact-phone">{t('common.phone')}</Label>
              <Input
                id="pf-contact-phone"
                value={values.contactPhone}
                onChange={(e) => set('contactPhone', e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pf-contact-email">{t('common.email')}</Label>
              <Input
                id="pf-contact-email"
                type="email"
                value={values.contactEmail}
                onChange={(e) => set('contactEmail', e.target.value)}
              />
            </div>
            <div className="flex items-center justify-between rounded-lg border p-3">
              <Label htmlFor="pf-featured" className="cursor-pointer">
                {t('admin.featuredToggle', { defaultValue: 'Feature on homepage' })}
              </Label>
              <Switch
                id="pf-featured"
                checked={values.featured}
                onCheckedChange={(v) => set('featured', v)}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="pf-images">
                {t('admin.productImagesLabel', {
                  defaultValue: 'Images (up to 20, URL per line)',
                })}
              </Label>
              <Textarea
                id="pf-images"
                rows={3}
                value={values.imageUrls}
                onChange={(e) => set('imageUrls', e.target.value)}
                placeholder="https://…"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="pf-upload">
                {t('admin.uploadImages', { defaultValue: 'Upload images' })}
              </Label>
              <Input
                id="pf-upload"
                type="file"
                accept="image/*"
                multiple
                disabled={
                  uploading ||
                  values.imageUrls.split('\n').filter((url) => url.trim()).length >=
                    MAX_PRODUCT_IMAGES
                }
                onChange={(e) => {
                  const files = Array.from(e.currentTarget.files ?? []);
                  e.currentTarget.value = '';
                  void onFiles(files);
                }}
              />
              <p className="text-sm text-muted-foreground">
                {t('admin.imageCount', {
                  count: values.imageUrls.split('\n').filter((url) => url.trim()).length,
                  defaultValue: '{{count}}/20 images',
                })}
              </p>
              {uploading && (
                <p className="text-sm text-muted-foreground">
                  {t('common.uploading', { defaultValue: 'Uploading…' })}
                </p>
              )}
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="pf-attrs">
                {t('admin.attributes', { defaultValue: 'Attributes (key=value per line)' })}
              </Label>
              <Textarea
                id="pf-attrs"
                rows={3}
                value={values.attributesText}
                onChange={(e) => set('attributesText', e.target.value)}
                placeholder={'bedrooms=3\nbathrooms=2'}
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" variant="brand" disabled={saving || uploading}>
              {saving ? t('common.saving') : t('common.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AdminProductsPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const onApiError = useApiErrorToast();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState<Product | null>(null);

  const products = useQuery({
    queryKey: ['admin', 'products', { q, status, page }],
    queryFn: () =>
      productApi.adminList({
        q: q || undefined,
        status: status || undefined,
        page,
        pageSize: 15,
      }),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });
    queryClient.invalidateQueries({ queryKey: ['admin', 'stats'] });
    queryClient.invalidateQueries({ queryKey: ['products'] });
  };

  const setStatusMutation = useMutation({
    mutationFn: ({ id, next }: { id: string; next: ProductStatus }) =>
      productApi.setStatus(id, next),
    onSuccess: () => {
      refresh();
      toastSuccess(t('admin.saved', { defaultValue: 'Saved' }));
    },
    onError: onApiError,
  });
  const setFeaturedMutation = useMutation({
    mutationFn: ({ id, featured }: { id: string; featured: boolean }) =>
      productApi.setFeatured(id, featured),
    onSuccess: () => {
      refresh();
      toastSuccess(t('admin.saved', { defaultValue: 'Saved' }));
    },
    onError: onApiError,
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => productApi.remove(id),
    onSuccess: () => {
      refresh();
      setDeleting(null);
      toastSuccess(t('admin.deleted', { defaultValue: 'Deleted' }));
    },
    onError: onApiError,
  });

  function nextStatusAction(p: Product): { label: string; next: ProductStatus } | null {
    if (p.status === 'DRAFT' || p.status === 'PENDING')
      return { label: t('admin.publish', { defaultValue: 'Publish' }), next: 'ACTIVE' };
    if (p.status === 'ACTIVE')
      return { label: t('admin.unpublish', { defaultValue: 'Unpublish' }), next: 'DRAFT' };
    if (p.status === 'REJECTED' || p.status === 'EXPIRED')
      return { label: t('admin.publish', { defaultValue: 'Publish' }), next: 'ACTIVE' };
    return null;
  }

  return (
    <div>
      <PageTitle
        title={t('admin.products')}
        subtitle={t('admin.manageListings', { defaultValue: 'Manage listings' })}
        action={
          <Button
            type="button"
            variant="brand"
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> {t('admin.newProduct', { defaultValue: 'New listing' })}
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder={t('admin.searchProducts', { defaultValue: 'Search listings…' })}
            className="pl-9"
            aria-label={t('admin.searchProducts', { defaultValue: 'Search listings…' })}
          />
        </div>
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="h-10 rounded-md border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
          aria-label={t('admin.allStatuses', { defaultValue: 'All statuses' })}
        >
          <option value="">{t('admin.allStatuses', { defaultValue: 'All statuses' })}</option>
          {['DRAFT', 'PENDING', 'ACTIVE', 'EXPIRED', 'REJECTED'].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {products.isLoading ? (
        <RowSkeleton count={8} />
      ) : products.isError ? (
        <ApiErrorBanner error={products.error} />
      ) : (products.data?.items ?? []).length === 0 ? (
        <p className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
          {t('admin.emptyProducts', { defaultValue: 'No listings yet' })}
        </p>
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border bg-card">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-semibold">
                    {t('common.title', { defaultValue: 'Title' })}
                  </th>
                  <th className="px-4 py-3 font-semibold">{t('common.price')}</th>
                  <th className="px-4 py-3 font-semibold">{t('common.status')}</th>
                  <th className="px-4 py-3 font-semibold">{t('common.views')}</th>
                  <th className="px-4 py-3 text-right font-semibold">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {(products.data?.items ?? []).map((p) => {
                  const action = nextStatusAction(p);
                  return (
                    <tr key={p.id} className="hover:bg-muted/40">
                      <td className="px-4 py-3">
                        <p className="font-medium">{p.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {p.category?.name ?? '—'} · /{p.slug}
                        </p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {formatPrice(p.price, p.currency)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={p.status} />
                      </td>
                      <td className="px-4 py-3 tabular-nums">{p.views ?? 0}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            asChild
                            variant="ghost"
                            size="icon-sm"
                            aria-label={t('common.viewDetails')}
                            title={t('common.viewDetails')}
                          >
                            <Link to={`/product/${p.slug || p.id}`}>
                              <Eye className="h-4 w-4" />
                            </Link>
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={t('common.edit')}
                            title={t('common.edit')}
                            onClick={() => {
                              setEditing(p);
                              setFormOpen(true);
                            }}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={
                              p.featured
                                ? t('admin.unfeature', { defaultValue: 'Unfeature' })
                                : t('admin.featureToggle', { defaultValue: 'Feature' })
                            }
                            title={
                              p.featured
                                ? t('admin.unfeature', { defaultValue: 'Unfeature' })
                                : t('admin.featureToggle', { defaultValue: 'Feature' })
                            }
                            disabled={setFeaturedMutation.isPending}
                            onClick={() =>
                              setFeaturedMutation.mutate({ id: p.id, featured: !p.featured })
                            }
                          >
                            <Star
                              className={cn(
                                'h-4 w-4',
                                p.featured && 'fill-brand-orange text-brand-orange',
                              )}
                            />
                          </Button>
                          {action && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={setStatusMutation.isPending}
                              onClick={() =>
                                setStatusMutation.mutate({ id: p.id, next: action.next })
                              }
                            >
                              {p.status === 'ACTIVE' ? (
                                action.label
                              ) : (
                                <>
                                  <Check className="h-3.5 w-3.5" /> {action.label}
                                </>
                              )}
                            </Button>
                          )}
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            className="text-destructive hover:text-destructive"
                            aria-label={t('common.delete')}
                            title={t('common.delete')}
                            onClick={() => setDeleting(p)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination
            page={products.data?.meta.page ?? page}
            totalPages={products.data?.meta.totalPages ?? 1}
            onChange={setPage}
          />
        </>
      )}

      <ProductFormDialog open={formOpen} onClose={() => setFormOpen(false)} editing={editing} />

      <Dialog open={Boolean(deleting)} onOpenChange={(o) => !o && setDeleting(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {t('common.delete')} — {deleting?.title}
            </DialogTitle>
            <DialogDescription>
              {t('admin.confirmDeleteProduct', {
                defaultValue: 'This listing will be permanently removed. This cannot be undone.',
              })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleting(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => deleting && deleteMutation.mutate(deleting.id)}
            >
              {t('common.delete')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
} /* ------------------------------------------------------------------ */
/* Categories                                                          */
/* ------------------------------------------------------------------ */

export function AdminCategoriesPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const onApiError = useApiErrorToast();
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [active, setActive] = useState(true);
  const [attrsText, setAttrsText] = useState('');
  const [editing, setEditing] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);
  const [saving, setSaving] = useState(false);

  const categories = useQuery({
    queryKey: ['categories', 'admin'],
    queryFn: () => categoryApi.list(true),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => categoryApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      setDeleting(null);
      toastSuccess(t('admin.deleted', { defaultValue: 'Deleted' }));
    },
    onError: onApiError,
  });

  function startEdit(c: Category) {
    setEditing(c);
    setName(c.name);
    setSlug(c.slug);
    setDescription(c.description ?? '');
    setActive(c.active);
    setAttrsText(
      (c.attributeDefs ?? [])
        .map(
          (d) =>
            `${d.key}|${d.label}|${d.type}${d.unit ? `|${d.unit}` : ''}${d.required ? '|required' : ''}`,
        )
        .join('\n'),
    );
  }

  function resetForm() {
    setEditing(null);
    setName('');
    setSlug('');
    setDescription('');
    setActive(true);
    setAttrsText('');
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const attributeDefs = attrsText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .map((line) => {
        const [key, label, type, extra] = line.split('|').map((s) => s.trim());
        return {
          key: key ?? '',
          label: label ?? key ?? '',
          type: (['TEXT', 'NUMBER', 'BOOLEAN', 'SELECT'].includes(type ?? '')
            ? type
            : 'TEXT') as Category['attributeDefs'][number]['type'],
          ...(extra === 'required' ? { required: true } : extra ? { unit: extra } : {}),
        };
      })
      .filter((d) => d.key);
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        slug: slug.trim() || undefined,
        description: description.trim() || null,
        active,
        attributeDefs,
      };
      if (editing) await categoryApi.update(editing.id, payload);
      else await categoryApi.create(payload);
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      resetForm();
      toastSuccess(t('admin.saved', { defaultValue: 'Saved' }));
    } catch (err) {
      onApiError(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <PageTitle
        title={t('admin.categories')}
        subtitle={t('admin.categoriesHint', {
          defaultValue: 'Attribute lines: key|Label|TYPE|unit-or-required',
        })}
      />
      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>{editing ? t('common.edit') : t('common.create')}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={onSubmit} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="cat-name">{t('common.name')} *</Label>
                <Input
                  id="cat-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cat-slug">Slug</Label>
                <Input
                  id="cat-slug"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="houses"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cat-desc">{t('common.description')}</Label>
                <Textarea
                  id="cat-desc"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cat-attrs">
                  {t('admin.attributes', { defaultValue: 'Attributes' })}
                </Label>
                <Textarea
                  id="cat-attrs"
                  rows={4}
                  value={attrsText}
                  onChange={(e) => setAttrsText(e.target.value)}
                  placeholder={'bedrooms|Bedrooms|NUMBER|required'}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="cat-active">{t('common.active', { defaultValue: 'Active' })}</Label>
                <Switch id="cat-active" checked={active} onCheckedChange={setActive} />
              </div>
              <div className="flex gap-2">
                <Button type="submit" variant="brand" disabled={saving} className="flex-1">
                  {saving ? t('common.saving') : t('common.save')}
                </Button>
                {editing && (
                  <Button type="button" variant="outline" onClick={resetForm}>
                    {t('common.cancel')}
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>

        <div>
          {categories.isLoading ? (
            <RowSkeleton count={6} />
          ) : categories.isError ? (
            <ApiErrorBanner error={categories.error} />
          ) : (
            <div className="space-y-3">
              {(categories.data ?? []).map((c) => (
                <div
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4"
                >
                  <div className="min-w-0">
                    <p className="font-medium">
                      {c.name}{' '}
                      {!c.active && (
                        <Badge variant="muted" className="ml-1">
                          {t('common.inactive', { defaultValue: 'inactive' })}
                        </Badge>
                      )}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      /{c.slug} · {(c._count?.products ?? 0).toLocaleString()}{' '}
                      {t('common.listings', { defaultValue: 'listings' })} ·{' '}
                      {(c.attributeDefs ?? []).length}{' '}
                      {t('admin.attributes', { defaultValue: 'attributes' })}
                    </p>
                  </div>
                  <div className="flex gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t('common.edit')}
                      onClick={() => startEdit(c)}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="text-destructive hover:text-destructive"
                      aria-label={t('common.delete')}
                      onClick={() => setDeleting(c)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <Dialog open={Boolean(deleting)} onOpenChange={(o) => !o && setDeleting(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {t('common.delete')} — {deleting?.name}
            </DialogTitle>
            <DialogDescription>
              {t('admin.confirmDeleteCategory', {
                defaultValue: 'Categories with listings or subcategories cannot be deleted.',
              })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleting(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => deleting && deleteMutation.mutate(deleting.id)}
            >
              {t('common.delete')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Inquiries                                                           */
/* ------------------------------------------------------------------ */

export function AdminInquiriesPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const onApiError = useApiErrorToast();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [openInquiry, setOpenInquiry] = useState<Inquiry | null>(null);
  const [reply, setReply] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  const inquiries = useQuery({
    queryKey: ['admin', 'inquiries', { q, status, page }],
    queryFn: () =>
      inquiryApi.list({ q: q || undefined, status: status || undefined, page, pageSize: 15 }),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['admin', 'inquiries'] });
    queryClient.invalidateQueries({ queryKey: ['admin', 'stats'] });
  };

  const updateMutation = useMutation({
    mutationFn: ({ id, input }: { id: string; input: { status?: Inquiry['status'] } }) =>
      inquiryApi.update(id, input),
    onSuccess: () => {
      refresh();
      toastSuccess(t('admin.saved', { defaultValue: 'Saved' }));
    },
    onError: onApiError,
  });
  const retryMutation = useMutation({
    mutationFn: (id: string) => inquiryApi.retryEmail(id),
    onSuccess: () => {
      refresh();
      toastSuccess(t('admin.emailRetried', { defaultValue: 'Email retry queued' }));
    },
    onError: onApiError,
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => inquiryApi.remove(id),
    onSuccess: () => {
      refresh();
      toastSuccess(t('admin.deleted', { defaultValue: 'Deleted' }));
    },
    onError: onApiError,
  });

  async function sendReply() {
    if (!openInquiry || reply.trim().length < 2) return;
    setSendingReply(true);
    try {
      await inquiryApi.reply(openInquiry.id, reply.trim());
      toastSuccess(t('admin.replySent', { defaultValue: 'Reply sent' }));
      setReply('');
      setOpenInquiry(null);
      refresh();
    } catch (err) {
      onApiError(err);
    } finally {
      setSendingReply(false);
    }
  }

  return (
    <div>
      <PageTitle
        title={t('admin.inquiries')}
        subtitle={t('admin.inquiriesHint', { defaultValue: 'Customer inquiries and replies' })}
      />
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder={t('admin.searchInquiries', {
              defaultValue: 'Search name, email or phone…',
            })}
            className="pl-9"
            aria-label={t('admin.searchInquiries')}
          />
        </div>
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="h-10 rounded-md border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
          aria-label={t('common.status')}
        >
          <option value="">{t('admin.allStatuses', { defaultValue: 'All statuses' })}</option>
          {['NEW', 'CONTACTED', 'CLOSED'].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {inquiries.isLoading ? (
        <RowSkeleton count={8} />
      ) : inquiries.isError ? (
        <ApiErrorBanner error={inquiries.error} />
      ) : (inquiries.data?.items ?? []).length === 0 ? (
        <p className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
          {t('admin.emptyInquiries', { defaultValue: 'No inquiries yet' })}
        </p>
      ) : (
        <>
          <div className="space-y-3">
            {(inquiries.data?.items ?? []).map((inq) => (
              <article key={inq.id} className="rounded-xl border bg-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium">
                      {inq.name}{' '}
                      <span className="font-normal text-muted-foreground">
                        · {new Date(inq.createdAt).toLocaleString()}
                      </span>
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {inq.email} · {inq.phone}
                    </p>
                    {inq.product && (
                      <p className="mt-1 text-sm">
                        <Link
                          to={`/product/${inq.product.slug || inq.product.id}`}
                          className="font-medium text-brand-orange hover:underline"
                        >
                          {inq.product.title}
                        </Link>
                        {inq.product.price != null && (
                          <> — {formatPrice(inq.product.price, inq.product.currency)}</>
                        )}
                      </p>
                    )}
                    {inq.message && (
                      <p className="mt-2 whitespace-pre-line text-sm">{inq.message}</p>
                    )}
                    {inq.adminReply && (
                      <div className="mt-3 rounded-lg bg-muted/60 p-3 text-sm">
                        <p className="font-semibold">
                          {t('admin.reply', { defaultValue: 'Reply' })}
                        </p>
                        <p className="mt-1 whitespace-pre-line">{inq.adminReply}</p>
                      </div>
                    )}
                    {inq.emailError && (
                      <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-destructive/10 px-2.5 py-1 text-xs font-medium text-destructive">
                        <CircleAlert className="h-3.5 w-3.5" />{' '}
                        {t('admin.emailFailed', { defaultValue: 'Email delivery failed' })}:{' '}
                        {inq.emailError}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-2">
                    <StatusBadge status={inq.status} />
                    <div className="flex flex-wrap justify-end gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setOpenInquiry(inq);
                          setReply(inq.adminReply ?? '');
                        }}
                      >
                        <Reply className="h-3.5 w-3.5" />{' '}
                        {t('admin.reply', { defaultValue: 'Reply' })}
                      </Button>
                      {inq.status === 'NEW' && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={updateMutation.isPending}
                          onClick={() =>
                            updateMutation.mutate({ id: inq.id, input: { status: 'CONTACTED' } })
                          }
                        >
                          {t('admin.markContacted', { defaultValue: 'Mark contacted' })}
                        </Button>
                      )}
                      {inq.status !== 'CLOSED' && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={updateMutation.isPending}
                          onClick={() =>
                            updateMutation.mutate({ id: inq.id, input: { status: 'CLOSED' } })
                          }
                        >
                          {t('admin.markClosed', { defaultValue: 'Close' })}
                        </Button>
                      )}
                      {inq.emailError && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={retryMutation.isPending}
                          onClick={() => retryMutation.mutate(inq.id)}
                        >
                          <RefreshCw className="h-3.5 w-3.5" />{' '}
                          {t('admin.resendEmail', { defaultValue: 'Resend email' })}
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="text-destructive hover:text-destructive"
                        aria-label={t('common.delete')}
                        onClick={() => deleteMutation.mutate(inq.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
          <Pagination
            page={inquiries.data?.meta.page ?? page}
            totalPages={inquiries.data?.meta.totalPages ?? 1}
            onChange={setPage}
          />
        </>
      )}

      <Dialog open={Boolean(openInquiry)} onOpenChange={(o) => !o && setOpenInquiry(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {t('admin.reply', { defaultValue: 'Reply' })} — {openInquiry?.name}
            </DialogTitle>
            <DialogDescription>{openInquiry?.email}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="inq-reply">
              {t('admin.replyMessage', { defaultValue: 'Reply message' })}
            </Label>
            <Textarea
              id="inq-reply"
              rows={5}
              value={reply}
              onChange={(e) => setReply(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpenInquiry(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              type="button"
              variant="brand"
              disabled={sendingReply || reply.trim().length < 2}
              onClick={() => void sendReply()}
            >
              <Reply className="h-4 w-4" /> {t('common.send')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
} /* ------------------------------------------------------------------ */
/* Advertisements                                                      */
/* ------------------------------------------------------------------ */

export function AdminAdsPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const onApiError = useApiErrorToast();
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [productId, setProductId] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [type, setType] = useState<Advertisement['type']>('STANDARD');
  const [amount, setAmount] = useState('');
  const [creating, setCreating] = useState(false);

  const ads = useQuery({
    queryKey: ['admin', 'advertisements', { status, page }],
    queryFn: () => advertisementApi.adminList({ status: status || undefined, page, pageSize: 15 }),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['admin', 'advertisements'] });
    queryClient.invalidateQueries({ queryKey: ['admin', 'stats'] });
    queryClient.invalidateQueries({ queryKey: ['ads', 'public'] });
  };

  const updateMutation = useMutation({
    mutationFn: ({ id, input }: { id: string; input: Partial<Advertisement> }) =>
      advertisementApi.update(id, input),
    onSuccess: () => {
      refresh();
      toastSuccess(t('admin.saved', { defaultValue: 'Saved' }));
    },
    onError: onApiError,
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => advertisementApi.remove(id),
    onSuccess: () => {
      refresh();
      toastSuccess(t('admin.deleted', { defaultValue: 'Deleted' }));
    },
    onError: onApiError,
  });

  async function createAd(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      await advertisementApi.create({
        productId: productId.trim(),
        type,
        status: 'PENDING',
        startsAt: new Date(startsAt).toISOString(),
        endsAt: new Date(endsAt).toISOString(),
        amount: amount ? Number(amount) : undefined,
      });
      setProductId('');
      setAmount('');
      refresh();
      toastSuccess(t('admin.adCreated', { defaultValue: 'Advertisement created' }));
    } catch (err) {
      onApiError(err);
    } finally {
      setCreating(false);
    }
  }

  return (
    <div>
      <PageTitle
        title={t('admin.advertisements')}
        subtitle={t('admin.adsHint', {
          defaultValue: 'Paid promotion slots (Standard / Featured / Premium)',
        })}
      />
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>
            {t('common.create')} — {t('admin.advertisements')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={createAd} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <div className="space-y-1.5 lg:col-span-2">
              <Label htmlFor="ad-product">Product ID *</Label>
              <Input
                id="ad-product"
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
                required
                placeholder="cuid…"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ad-type">{t('common.type', { defaultValue: 'Type' })}</Label>
              <select
                id="ad-type"
                value={type}
                onChange={(e) => setType(e.target.value as Advertisement['type'])}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
              >
                {(['STANDARD', 'FEATURED', 'PREMIUM'] as const).map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ad-start">{t('admin.startsAt', { defaultValue: 'Starts' })} *</Label>
              <Input
                id="ad-start"
                type="datetime-local"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ad-end">{t('admin.endsAt', { defaultValue: 'Ends' })} *</Label>
              <Input
                id="ad-end"
                type="datetime-local"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ad-amount">
                {t('common.amount', { defaultValue: 'Amount (RWF)' })}
              </Label>
              <Input
                id="ad-amount"
                type="number"
                min={0}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-6">
              <Button type="submit" variant="brand" disabled={creating}>
                <Plus className="h-4 w-4" /> {t('common.create')}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="mb-4">
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="h-10 rounded-md border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
          aria-label={t('common.status')}
        >
          <option value="">{t('admin.allStatuses', { defaultValue: 'All statuses' })}</option>
          {['PENDING', 'ACTIVE', 'PAUSED', 'REJECTED', 'EXPIRED'].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {ads.isLoading ? (
        <RowSkeleton count={6} />
      ) : ads.isError ? (
        <ApiErrorBanner error={ads.error} />
      ) : (ads.data?.items ?? []).length === 0 ? (
        <p className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
          {t('admin.emptyAds', { defaultValue: 'No advertisements yet' })}
        </p>
      ) : (
        <>
          <div className="space-y-3">
            {(ads.data?.items ?? []).map((ad) => (
              <div
                key={ad.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4"
              >
                <div className="min-w-0">
                  <p className="font-medium">{ad.product?.title ?? ad.productId}</p>
                  <p className="text-xs text-muted-foreground">
                    {ad.type} · {new Date(ad.startsAt).toLocaleDateString()} →{' '}
                    {new Date(ad.endsAt).toLocaleDateString()}
                    {ad.amount != null && <> · {formatPrice(ad.amount)}</>}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={ad.status} />
                  {ad.status === 'PENDING' && (
                    <>
                      <Button
                        type="button"
                        variant="brand"
                        size="sm"
                        disabled={updateMutation.isPending}
                        onClick={() =>
                          updateMutation.mutate({ id: ad.id, input: { status: 'ACTIVE' } })
                        }
                      >
                        {t('admin.activate', { defaultValue: 'Activate' })}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={updateMutation.isPending}
                        onClick={() =>
                          updateMutation.mutate({ id: ad.id, input: { status: 'REJECTED' } })
                        }
                      >
                        {t('admin.reject', { defaultValue: 'Reject' })}
                      </Button>
                    </>
                  )}
                  {ad.status === 'ACTIVE' && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={updateMutation.isPending}
                      onClick={() =>
                        updateMutation.mutate({ id: ad.id, input: { status: 'PAUSED' } })
                      }
                    >
                      {t('admin.pause', { defaultValue: 'Pause' })}
                    </Button>
                  )}
                  {ad.status === 'PAUSED' && (
                    <Button
                      type="button"
                      variant="brand"
                      size="sm"
                      disabled={updateMutation.isPending}
                      onClick={() =>
                        updateMutation.mutate({ id: ad.id, input: { status: 'ACTIVE' } })
                      }
                    >
                      {t('admin.activate', { defaultValue: 'Activate' })}
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="text-destructive hover:text-destructive"
                    aria-label={t('common.delete')}
                    onClick={() => deleteMutation.mutate(ad.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
          <Pagination
            page={ads.data?.meta.page ?? page}
            totalPages={ads.data?.meta.totalPages ?? 1}
            onChange={setPage}
          />
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Customers                                                           */
/* ------------------------------------------------------------------ */

export function AdminCustomersPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const onApiError = useApiErrorToast();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);

  const users = useQuery({
    queryKey: ['admin', 'users', { q, page }],
    queryFn: () => userApi.list({ q: q || undefined, page, pageSize: 15 }),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, input }: { id: string; input: { role?: UserRole; status?: UserStatus } }) =>
      userApi.update(id, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'stats'] });
      toastSuccess(t('admin.saved', { defaultValue: 'Saved' }));
    },
    onError: onApiError,
  });

  return (
    <div>
      <PageTitle
        title={t('admin.customers')}
        subtitle={t('admin.customersHint', { defaultValue: 'Accounts, roles and status' })}
      />
      <div className="mb-4 max-w-md">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder={t('admin.searchUsers', { defaultValue: 'Search name or email…' })}
            className="pl-9"
            aria-label={t('common.search')}
          />
        </div>
      </div>

      {users.isLoading ? (
        <RowSkeleton count={8} />
      ) : users.isError ? (
        <ApiErrorBanner error={users.error} />
      ) : (users.data?.items ?? []).length === 0 ? (
        <p className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
          {t('common.noResults')}
        </p>
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border bg-card">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-semibold">{t('common.name')}</th>
                  <th className="px-4 py-3 font-semibold">
                    {t('admin.role', { defaultValue: 'Role' })}
                  </th>
                  <th className="px-4 py-3 font-semibold">
                    {t('admin.accountStatus', { defaultValue: 'Account status' })}
                  </th>
                  <th className="px-4 py-3 font-semibold">
                    {t('admin.joined', { defaultValue: 'Joined' })}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {(users.data?.items ?? []).map((u: User) => (
                  <tr key={u.id} className="hover:bg-muted/40">
                    <td className="px-4 py-3">
                      <p className="font-medium">{u.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {u.email}
                        {u.phone ? ` · ${u.phone}` : ''}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={u.role}
                        disabled={updateMutation.isPending}
                        onChange={(e) =>
                          updateMutation.mutate({
                            id: u.id,
                            input: { role: e.target.value as UserRole },
                          })
                        }
                        className="h-9 rounded-md border border-input bg-background px-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                        aria-label={`${t('admin.role', { defaultValue: 'Role' })} — ${u.name}`}
                      >
                        {(['SUPER_ADMIN', 'ADMIN', 'CONTENT_MANAGER', 'CUSTOMER'] as const).map(
                          (r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ),
                        )}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={u.status}
                        disabled={updateMutation.isPending}
                        onChange={(e) =>
                          updateMutation.mutate({
                            id: u.id,
                            input: { status: e.target.value as UserStatus },
                          })
                        }
                        className="h-9 rounded-md border border-input bg-background px-2 text-sm outline-none focus:ring-2 focus:ring-ring"
                        aria-label={`${t('admin.accountStatus', { defaultValue: 'Account status' })} — ${u.name}`}
                      >
                        {(['ACTIVE', 'INACTIVE', 'SUSPENDED'] as const).map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                      {new Date(u.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            page={users.data?.meta.page ?? page}
            totalPages={users.data?.meta.totalPages ?? 1}
            onChange={setPage}
          />
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Settings + Audit                                                    */
/* ------------------------------------------------------------------ */

const SETTING_GROUPS: Array<{
  group: string;
  titleKey: string;
  fallback: string;
  fields: Array<{ key: string; label: string; multiline?: boolean }>;
}> = [
  {
    group: 'company',
    titleKey: 'admin.companyInfo',
    fallback: 'Company information',
    fields: [
      { key: 'company.name', label: 'Name' },
      { key: 'company.tagline', label: 'Tagline' },
      { key: 'company.description', label: 'Description', multiline: true },
      { key: 'company.logo', label: 'Logo URL' },
    ],
  },
  {
    group: 'contact',
    titleKey: 'admin.contactDetails',
    fallback: 'Contact details',
    fields: [
      { key: 'contact.email', label: 'Email' },
      { key: 'contact.phone', label: 'Phone' },
      { key: 'contact.whatsapp', label: 'WhatsApp' },
      { key: 'contact.address', label: 'Address' },
      { key: 'contact.hours', label: 'Opening hours' },
    ],
  },
  {
    group: 'social',
    titleKey: 'admin.socialMedia',
    fallback: 'Social media',
    fields: [
      { key: 'social.facebook', label: 'Facebook URL' },
      { key: 'social.instagram', label: 'Instagram URL' },
      { key: 'social.linkedin', label: 'LinkedIn URL' },
      { key: 'social.twitter', label: 'Twitter / X URL' },
    ],
  },
  {
    group: 'homepage',
    titleKey: 'admin.homepage',
    fallback: 'Homepage',
    fields: [
      { key: 'homepage.bannerTitle', label: 'Banner title' },
      { key: 'homepage.bannerSubtitle', label: 'Banner subtitle', multiline: true },
    ],
  },
];

export function AdminSettingsPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const onApiError = useApiErrorToast();
  const [values, setValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const settings = useQuery({
    queryKey: ['admin', 'settings'],
    queryFn: () => settingsApi.public(),
  });

  const current = useMemo(() => settings.data?.values ?? {}, [settings.data]);
  const dirty = useMemo(
    () => Object.entries(values).some(([k, v]) => v !== String(current[k] ?? '')),
    [values, current],
  );

  function fieldValue(key: string): string {
    return values[key] ?? (current[key] != null ? String(current[key]) : '');
  }

  async function save() {
    setSaving(true);
    try {
      const payload = SETTING_GROUPS.flatMap((g) =>
        g.fields.map((f) => ({ key: f.key, value: fieldValue(f.key), group: g.group })),
      );
      await settingsApi.update(payload);
      queryClient.invalidateQueries({ queryKey: ['settings'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] });
      toastSuccess(t('admin.savedSettings', { defaultValue: 'Settings saved' }));
    } catch (err) {
      onApiError(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <PageTitle
        title={t('admin.settings')}
        action={
          <Button
            type="button"
            variant="brand"
            disabled={saving || !dirty}
            onClick={() => void save()}
          >
            {saving ? t('common.saving') : t('common.save')}
          </Button>
        }
      />
      {settings.isLoading ? (
        <RowSkeleton count={6} />
      ) : settings.isError ? (
        <ApiErrorBanner error={settings.error} />
      ) : (
        <div className="space-y-6">
          {SETTING_GROUPS.map((group) => (
            <Card key={group.group}>
              <CardHeader>
                <CardTitle>{t(group.titleKey, { defaultValue: group.fallback })}</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                {group.fields.map((field) => (
                  <div
                    key={field.key}
                    className={cn('space-y-1.5', field.multiline && 'sm:col-span-2')}
                  >
                    <Label htmlFor={`set-${field.key}`}>{field.label}</Label>
                    {field.multiline ? (
                      <Textarea
                        id={`set-${field.key}`}
                        rows={3}
                        value={fieldValue(field.key)}
                        onChange={(e) => setValues((v) => ({ ...v, [field.key]: e.target.value }))}
                      />
                    ) : (
                      <Input
                        id={`set-${field.key}`}
                        value={fieldValue(field.key)}
                        onChange={(e) => setValues((v) => ({ ...v, [field.key]: e.target.value }))}
                      />
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminAuditPage() {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);

  const audit = useQuery({
    queryKey: ['admin', 'audit', { page }],
    queryFn: () => auditApi.list({ page, pageSize: 20 }),
  });

  return (
    <div>
      <PageTitle
        title={t('admin.auditLogs')}
        subtitle={t('admin.auditHint', { defaultValue: 'Every administrative action, recorded' })}
      />
      {audit.isLoading ? (
        <RowSkeleton count={10} />
      ) : audit.isError ? (
        <ApiErrorBanner error={audit.error} />
      ) : (audit.data?.items ?? []).length === 0 ? (
        <p className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
          {t('common.noResults')}
        </p>
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border bg-card">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-semibold">
                    {t('admin.action', { defaultValue: 'Action' })}
                  </th>
                  <th className="px-4 py-3 font-semibold">
                    {t('admin.entity', { defaultValue: 'Entity' })}
                  </th>
                  <th className="px-4 py-3 font-semibold">
                    {t('admin.user', { defaultValue: 'User' })}
                  </th>
                  <th className="px-4 py-3 font-semibold">
                    {t('admin.metadata', { defaultValue: 'Details' })}
                  </th>
                  <th className="px-4 py-3 font-semibold">{t('common.date')}</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {(audit.data?.items ?? []).map((row) => (
                  <tr key={row.id} className="hover:bg-muted/40">
                    <td className="px-4 py-3 font-mono text-xs">{row.action}</td>
                    <td className="px-4 py-3">{row.entity}</td>
                    <td className="px-4 py-3">
                      {row.user ? `${row.user.name} (${row.user.email})` : '—'}
                    </td>
                    <td
                      className="max-w-[280px] truncate px-4 py-3 font-mono text-xs text-muted-foreground"
                      title={row.metadata ? JSON.stringify(row.metadata) : ''}
                    >
                      {row.metadata ? JSON.stringify(row.metadata) : '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                      {new Date(row.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            page={audit.data?.meta.page ?? page}
            totalPages={audit.data?.meta.totalPages ?? 1}
            onChange={setPage}
          />
        </>
      )}
    </div>
  );
}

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
  name,
  permissions,
  availablePermissions,
  onSave,
  saving,
}: {
  name: 'SUPER_ADMIN' | 'ADMIN' | 'CONTENT_MANAGER';
  permissions: Permission[];
  availablePermissions: Permission[];
  onSave?: (permissions: Permission[]) => void;
  saving: boolean;
}) {
  const [draft, setDraft] = useState(permissions);
  useEffect(() => setDraft(permissions), [permissions]);
  const locked = name === 'SUPER_ADMIN';
  const options = locked
    ? availablePermissions
    : availablePermissions.filter((permission) => permission !== 'user:manage');
  const hasChanges =
    draft.length !== permissions.length ||
    draft.some((permission) => !permissions.includes(permission));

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
            <CardTitle>{name.replace(/_/g, ' ')}</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">
              {locked
                ? 'All available permissions are permanently enabled for this role.'
                : 'Choose which website operations this role can access.'}
            </p>
          </div>
          {onSave && (
            <Button
              type="button"
              variant="brand"
              disabled={!hasChanges || saving}
              onClick={() => onSave(draft)}
            >
              {saving ? 'Saving…' : 'Save permissions'}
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
                aria-label={`${PERMISSION_LABELS[permission]} for ${name}`}
              />
            </label>
          ))}
        </div>
        {locked && (
          <p className="mt-3 text-xs text-muted-foreground">
            Staff roles cannot be granted the ability to manage users and roles.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

export function AdminRolesPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const onApiError = useApiErrorToast();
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
    onError: onApiError,
  });

  return (
    <div>
      <PageTitle
        title={t('admin.rolePermissions', { defaultValue: 'Role permissions' })}
        subtitle={t('admin.rolePermissionsHint', {
          defaultValue: 'Control which website operations staff roles can access.',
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
                name={roleName}
                permissions={role.permissions}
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
