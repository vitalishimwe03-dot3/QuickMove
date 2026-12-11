// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------

export const USER_ROLES = ['SUPER_ADMIN', 'ADMIN', 'CONTENT_MANAGER', 'CUSTOMER'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const USER_STATUSES = ['ACTIVE', 'INACTIVE', 'SUSPENDED'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const PRODUCT_STATUSES = ['DRAFT', 'PENDING', 'ACTIVE', 'EXPIRED', 'REJECTED'] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

export const INQUIRY_STATUSES = ['NEW', 'CONTACTED', 'CLOSED'] as const;
export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];

export const AD_STATUSES = ['PENDING', 'ACTIVE', 'PAUSED', 'REJECTED', 'EXPIRED'] as const;
export type AdStatus = (typeof AD_STATUSES)[number];

export const AD_TYPES = ['STANDARD', 'FEATURED', 'PREMIUM'] as const;
export type AdType = (typeof AD_TYPES)[number];

export const NOTIFICATION_TYPES = ['INQUIRY', 'SYSTEM', 'PROMOTION', 'MESSAGE'] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const LOCATION_TYPES = ['PROVINCE', 'DISTRICT', 'SECTOR', 'CELL'] as const;
export type LocationType = (typeof LOCATION_TYPES)[number];

export const ATTRIBUTE_TYPES = ['TEXT', 'NUMBER', 'BOOLEAN', 'SELECT'] as const;
export type AttributeType = (typeof ATTRIBUTE_TYPES)[number];

export const SORT_OPTIONS = [
  'newest',
  'oldest',
  'price_asc',
  'price_desc',
  'popular',
] as const;
export type SortOption = (typeof SORT_OPTIONS)[number];

// ---------------------------------------------------------------------------
// Permissions & RBAC
// ---------------------------------------------------------------------------

export const PERMISSIONS = [
  'dashboard:read',
  'product:read',
  'product:create',
  'product:update',
  'product:delete',
  'product:publish',
  'category:manage',
  'customer:manage',
  'inquiry:manage',
  'advertisement:manage',
  'settings:manage',
  'audit:read',
  'user:manage',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  SUPER_ADMIN: PERMISSIONS,
  ADMIN: [
    'dashboard:read',
    'product:read',
    'product:create',
    'product:update',
    'product:delete',
    'product:publish',
    'category:manage',
    'customer:manage',
    'inquiry:manage',
    'advertisement:manage',
    'settings:manage',
  ],
  CONTENT_MANAGER: [
    'dashboard:read',
    'product:read',
    'product:create',
    'product:update',
    'product:publish',
    'category:manage',
    'advertisement:manage',
  ],
  CUSTOMER: [],
};

// ---------------------------------------------------------------------------
// Entities (mirror the Prisma models)
// ---------------------------------------------------------------------------

export interface User {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  role: UserRole;
  status: UserStatus;
  avatarUrl: string | null;
  emailVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  image: string | null;
  parentId: string | null;
  active: boolean;
  sortOrder: number;
  attributeDefs: AttributeDefinition[];
  createdAt: string;
  updatedAt: string;
  _count?: { products: number };
}

export interface AttributeDefinition {
  key: string;
  label: string;
  type: AttributeType;
  required?: boolean;
  unit?: string;
  options?: string[];
}

export interface ProductImage {
  id: string;
  url: string;
  publicId: string | null;
  alt: string | null;
  sortOrder: number;
}

export interface ProductAttribute {
  id: string;
  key: string;
  value: string;
  label: string | null;
}

export interface Product {
  id: string;
  title: string;
  slug: string;
  description: string;
  price: number;
  currency: string;
  categoryId: string;
  category?: Category;
  status: ProductStatus;
  featured: boolean;
  featuredAt: string | null;
  publishedAt: string | null;
  expiresAt: string | null;
  views: number;
  province: string | null;
  district: string | null;
  sector: string | null;
  address: string | null;
  contactName: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  images: ProductImage[];
  attributes: ProductAttribute[];
  createdAt: string;
  updatedAt: string;
  favoriteCount?: number;
  isInFavorite?: boolean;
}

export interface Location {
  id: string;
  type: LocationType;
  name: string;
  code: string | null;
  parentId: string | null;
}

export interface Inquiry {
  id: string;
  productId: string | null;
  product?: Product | null;
  name: string;
  email: string;
  phone: string;
  message: string | null;
  status: InquiryStatus;
  adminReply: string | null;
  emailSent: boolean;
  emailError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Advertisement {
  id: string;
  productId: string;
  product?: Product;
  type: AdType;
  status: AdStatus;
  startsAt: string;
  endsAt: string;
  amount: number | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Favorite {
  id: string;
  userId: string;
  productId: string;
  product?: Product;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  userId: string | null;
  type: NotificationType;
  title: string;
  body: string;
  link: string | null;
  read: boolean;
  createdAt: string;
}

export interface Setting {
  id: string;
  key: string;
  value: unknown;
  group: string;
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  userId: string | null;
  user?: Pick<User, 'id' | 'name' | 'email' | 'role'> | null;
  action: string;
  entity: string;
  entityId: string | null;
  metadata: Record<string, unknown> | null;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// API envelope & pagination
// ---------------------------------------------------------------------------

export interface ApiError {
  success: false;
  message: string;
  code?: string;
  errors?: Record<string, string[]>;
}

export interface ApiOk<T> {
  success: true;
  data: T;
}

export type ApiResponse<T> = ApiOk<T> | ApiError;

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface Paginated<T> {
  items: T[];
  meta: PaginationMeta;
}

export interface ProductQuery {
  page?: number;
  pageSize?: number;
  q?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  province?: string;
  district?: string;
  sort?: SortOption;
  featured?: boolean;
  status?: ProductStatus;
}

// ---------------------------------------------------------------------------
// Auth DTOs
// ---------------------------------------------------------------------------

export interface AuthTokens {
  accessToken: string;
  expiresIn: number;
}

export interface AuthSession extends AuthTokens {
  user: User;
}

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
  permissions: Permission[];
  type: 'access' | 'refresh';
  iat?: number;
  exp?: number;
}

// ---------------------------------------------------------------------------
// Dashboard statistics
// ---------------------------------------------------------------------------

export interface DashboardStats {
  totalProducts: number;
  totalCategories: number;
  totalCustomers: number;
  totalInquiries: number;
  activeAds: number;
  pendingAds: number;
  expiredAds: number;
  featuredAds: number;
  pendingProducts: number;
  expiredProducts: number;
  publishedProducts: number;
  newInquiries: number;
}

export interface ChartPoint {
  label: string;
  value: number;
}

export interface ActivityItem {
  id: string;
  action: string;
  entity: string;
  description: string;
  createdAt: string;
  userName: string | null;
}
