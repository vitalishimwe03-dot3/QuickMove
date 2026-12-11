import type {
  Advertisement,
  AppNotification,
  AuditLog,
  AttributeDefinition,
  Category,
  Inquiry,
  Location,
  Product,
  ProductImage,
  ProductAttribute,
  Setting,
  User,
} from '@qmr/shared-types';
import type {
  Advertisement as DbAdvertisement,
  AppNotification as DbNotification,
  AuditLog as DbAuditLog,
  Category as DbCategory,
  Inquiry as DbInquiry,
  Location as DbLocation,
  Product as DbProduct,
  ProductAttribute as DbProductAttribute,
  ProductImage as DbProductImage,
  Setting as DbSetting,
  User as DbUser,
} from '@prisma/client';

type DateLike = Date | string;

function iso(value: DateLike | null | undefined): string | null {
  if (!value) return null;
  return typeof value === 'string' ? new Date(value).toISOString() : value.toISOString();
}

function num(value: unknown): number {
  if (typeof value === 'number') return value;
  if (typeof value === 'string') return Number(value) || 0;
  if (value && typeof (value as { toNumber?: () => number }).toNumber === 'function') {
    return (value as { toNumber: () => number }).toNumber();
  }
  if (value && typeof (value as { toString?: () => string }).toString === 'function') {
    return Number((value as { toString: () => string }).toString()) || 0;
  }
  return 0;
}

function defs(value: unknown): AttributeDefinition[] {
  if (Array.isArray(value)) return value as AttributeDefinition[];
  return [];
}

export interface ProductRecord extends DbProduct {
  images?: DbProductImage[];
  attributes?: DbProductAttribute[];
  category?: DbCategory | null;
  _count?: { favorites?: number };
}

export function serializeProduct(record: ProductRecord): Product {
  return {
    id: record.id,
    title: record.title,
    slug: record.slug,
    description: record.description,
    price: num(record.price),
    currency: record.currency,
    categoryId: record.categoryId,
    category: record.category ? serializeCategory(record.category) : undefined,
    status: record.status,
    featured: record.featured,
    featuredAt: iso(record.featuredAt),
    publishedAt: iso(record.publishedAt),
    expiresAt: iso(record.expiresAt),
    views: record.views,
    province: record.province,
    district: record.district,
    sector: record.sector,
    address: record.address,
    contactName: record.contactName,
    contactPhone: record.contactPhone,
    contactEmail: record.contactEmail,
    images: (record.images ?? [])
      .slice()
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map(serializeProductImage),
    attributes: (record.attributes ?? []).map(serializeProductAttribute),
    favoriteCount: record._count?.favorites,
    createdAt: iso(record.createdAt)!,
    updatedAt: iso(record.updatedAt)!,
  };
}

export function serializeProductImage(image: DbProductImage): ProductImage {
  return {
    id: image.id,
    url: image.url,
    publicId: image.publicId,
    alt: image.alt,
    sortOrder: image.sortOrder,
  };
}

export function serializeProductAttribute(attribute: DbProductAttribute): ProductAttribute {
  return {
    id: attribute.id,
    key: attribute.key,
    value: attribute.value,
    label: attribute.label,
  };
}

export function serializeCategory(record: DbCategory): Category {
  return {
    id: record.id,
    name: record.name,
    slug: record.slug,
    description: record.description,
    icon: record.icon,
    image: record.image,
    parentId: record.parentId,
    active: record.active,
    sortOrder: record.sortOrder,
    attributeDefs: defs(record.attributeDefs),
    createdAt: iso(record.createdAt)!,
    updatedAt: iso(record.updatedAt)!,
    _count: (record as unknown as { _count?: { products: number } })._count,
  };
}

export function serializeInquiry(record: DbInquiry & { product?: DbProduct | null }): Inquiry {
  return {
    id: record.id,
    productId: record.productId,
    product: record.product ? serializeProduct(record.product) : null,
    name: record.name,
    email: record.email,
    phone: record.phone,
    message: record.message,
    status: record.status,
    adminReply: record.adminReply,
    emailSent: record.emailSent,
    emailError: record.emailError,
    createdAt: iso(record.createdAt)!,
    updatedAt: iso(record.updatedAt)!,
  };
}

export function serializeAdvertisement(
  record: DbAdvertisement & { product?: DbProduct | null },
): Advertisement {
  return {
    id: record.id,
    productId: record.productId,
    product: record.product ? serializeProduct(record.product) : undefined,
    type: record.type,
    status: record.status,
    startsAt: iso(record.startsAt)!,
    endsAt: iso(record.endsAt)!,
    amount: record.amount ? num(record.amount) : null,
    notes: record.notes,
    createdAt: iso(record.createdAt)!,
    updatedAt: iso(record.updatedAt)!,
  };
}

/** Never expose password hashes or internal fields. */
export function serializeUser(record: DbUser): User {
  return {
    id: record.id,
    email: record.email,
    name: record.name,
    phone: record.phone,
    role: record.role,
    status: record.status,
    avatarUrl: record.avatarUrl,
    emailVerified: record.emailVerified,
    createdAt: iso(record.createdAt)!,
    updatedAt: iso(record.updatedAt)!,
  };
}

export function serializeNotification(record: DbNotification): AppNotification {
  return {
    id: record.id,
    userId: record.userId,
    type: record.type,
    title: record.title,
    body: record.body,
    link: record.link,
    read: record.read,
    createdAt: iso(record.createdAt)!,
  };
}

export function serializeAuditLog(
  record: DbAuditLog & { user?: DbUser | null },
): AuditLog {
  return {
    id: record.id,
    userId: record.userId,
    user: record.user
      ? {
          id: record.user.id,
          name: record.user.name,
          email: record.user.email,
          role: record.user.role,
        }
      : null,
    action: record.action,
    entity: record.entity,
    entityId: record.entityId,
    metadata: (record.metadata as Record<string, unknown> | null) ?? null,
    ip: record.ip,
    userAgent: record.userAgent,
    createdAt: iso(record.createdAt)!,
  };
}

export function serializeSetting(record: DbSetting): Setting {
  return {
    id: record.id,
    key: record.key,
    value: record.value,
    group: record.group,
    updatedAt: iso(record.updatedAt)!,
  };
}

export function serializeLocation(record: DbLocation): Location {
  return {
    id: record.id,
    type: record.type,
    name: record.name,
    code: record.code,
    parentId: record.parentId,
  };
}
