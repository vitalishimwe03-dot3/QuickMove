import type {
  ActivityItem,
  Advertisement,
  ApiResponse,
  AppNotification,
  AuditLog,
  AuthSession,
  AuthTokens,
  Category,
  DashboardStats,
  Inquiry,
  InquiryStatus,
  Location,
  Paginated,
  Permission,
  Product,
  ProductQuery,
  ProductStatus,
  Setting,
  User,
} from '@qmr/shared-types';

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly errors?: Record<string, string[]>;

  constructor(status: number, message: string, code?: string, errors?: Record<string, string[]>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

// ---------------------------------------------------------------------------
// Access token storage (refresh token lives in an http-only cookie)
// ---------------------------------------------------------------------------

const STORAGE_KEY = 'qmr_access_token';

function readStoredToken(): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
  } catch {
    return null;
  }
}

let accessToken: string | null = readStoredToken();

export const tokenStore = {
  get(): string | null {
    return accessToken;
  },
  set(token: string | null): void {
    accessToken = token;
    try {
      if (typeof localStorage === 'undefined') return;
      if (token) localStorage.setItem(STORAGE_KEY, token);
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* private mode — memory only */
    }
  },
  clear(): void {
    tokenStore.set(null);
  },
};

// ---------------------------------------------------------------------------
// Client
// ---------------------------------------------------------------------------

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  signal?: AbortSignal;
  auth?: boolean;
  headers?: Record<string, string>;
  /** Skip the automatic refresh-and-retry (used by the refresh call itself). */
  skipRefresh?: boolean;
}

export interface ApiClientOptions {
  baseUrl?: string;
  onUnauthorized?: () => void;
}

function buildQuery(query?: RequestOptions['query']): string {
  if (!query) return '';
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    params.append(key, String(value));
  }
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export class ApiClient {
  readonly baseUrl: string;
  onUnauthorized?: () => void;
  private refreshPromise: Promise<boolean> | null = null;

  constructor(options: ApiClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? '/api').replace(/\/+$/, '');
    this.onUnauthorized = options.onUnauthorized;
  }

  setBaseUrl(baseUrl: string): void {
    (this as { baseUrl: string }).baseUrl = baseUrl.replace(/\/+$/, '');
  }

  async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const {
      method = 'GET',
      body,
      query,
      signal,
      auth = true,
      headers = {},
      skipRefresh = false,
    } = options;

    const url = `${this.baseUrl}${path.startsWith('/') ? path : `/${path}`}${buildQuery(query)}`;

    const finalHeaders: Record<string, string> = {
      Accept: 'application/json',
      ...headers,
    };
    if (body !== undefined && !(body instanceof FormData)) {
      finalHeaders['Content-Type'] = 'application/json';
    }
    if (auth) {
      const token = tokenStore.get();
      if (token) finalHeaders.Authorization = `Bearer ${token}`;
    }

    let response: Response;
    try {
      response = await fetch(url, {
        method,
        headers: finalHeaders,
        body:
          body instanceof FormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
        credentials: 'include',
        signal,
      });
    } catch (cause) {
      if ((cause as Error)?.name === 'AbortError') throw cause;
      throw new ApiError(0, 'Unable to reach the server. Check your connection and try again.');
    }

    if (response.status === 204) return undefined as T;

    const payload = (await response.json().catch(() => null)) as ApiResponse<T> | null;

    if (response.ok) {
      if (payload && payload.success === true) return payload.data;
      return payload as T;
    }

    if (response.status === 401 && auth && !skipRefresh) {
      const refreshed = await this.refresh();
      if (refreshed) {
        return this.request<T>(path, { ...options, skipRefresh: true });
      }
      tokenStore.clear();
      this.onUnauthorized?.();
      throw new ApiError(401, 'Your session has expired. Please sign in again.');
    }

    const message =
      payload && payload.success === false
        ? payload.message
        : `Request failed (${response.status})`;
    throw new ApiError(
      response.status,
      message,
      payload && payload.success === false ? payload.code : undefined,
      payload && payload.success === false ? payload.errors : undefined,
    );
  }

  /** Single-flight refresh: concurrent 401s share one refresh round-trip. */
  refresh(): Promise<boolean> {
    if (!this.refreshPromise) {
      this.refreshPromise = this.performRefresh().finally(() => {
        this.refreshPromise = null;
      });
    }
    return this.refreshPromise;
  }

  private async performRefresh(): Promise<boolean> {
    try {
      const data = await this.request<AuthTokens>('/auth/refresh', {
        method: 'POST',
        auth: false,
        skipRefresh: true,
      });
      if (data?.accessToken) {
        tokenStore.set(data.accessToken);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  async logout(): Promise<void> {
    try {
      await this.request('/auth/logout', { method: 'POST', auth: false, skipRefresh: true });
    } catch {
      /* best effort */
    } finally {
      tokenStore.clear();
    }
  }
}

function defaultBaseUrl(): string {
  if ('window' in globalThis) return '/api';
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process
    ?.env;
  return env?.API_URL || 'http://localhost:4000/api';
}

/** Shared application client. Configured once at startup. */
export const api = new ApiClient({ baseUrl: defaultBaseUrl() });

// ---------------------------------------------------------------------------
// Typed endpoint groups
// ---------------------------------------------------------------------------

export const authApi = {
  register: (input: { name: string; email: string; password: string; phone?: string }) =>
    api.request<AuthSession>('/auth/register', { method: 'POST', body: input, auth: false }),
  login: (input: { email: string; password: string }) =>
    api.request<AuthSession>('/auth/login', { method: 'POST', body: input, auth: false }),
  me: () => api.request<User>('/auth/me'),
  logout: () => api.logout(),
  refresh: () => api.refresh(),
  forgotPassword: (input: { email: string }) =>
    api.request<{ message: string }>('/auth/forgot-password', { method: 'POST', body: input, auth: false }),
  resetPassword: (input: { token: string; password: string }) =>
    api.request<{ message: string }>('/auth/reset-password', { method: 'POST', body: input, auth: false }),
};

export const productApi = {
  list: (query: Partial<ProductQuery> = {}) =>
    api.request<Paginated<Product>>('/products', { query: query as never, auth: false }),
  bySlug: (slug: string) =>
    api.request<Product>(`/products/${encodeURIComponent(slug)}`, { auth: false }),
  /** Same-category, similar-price ACTIVE listings (detail-page rail). */
  related: (slugOrId: string, limit = 4) =>
    api.request<Product[]>(`/products/${encodeURIComponent(slugOrId)}/related`, {
      query: { limit },
      auth: false,
    }),
  featured: (limit = 8) =>
    api.request<Paginated<Product>>('/products', {
      query: { featured: 'true', pageSize: limit, sort: 'newest' },
      auth: false,
    }),
  recent: (limit = 8) =>
    api.request<Paginated<Product>>('/products', {
      query: { pageSize: limit, sort: 'newest' },
      auth: false,
    }),
  visit: (id: string) =>
    api.request<void>(`/products/${id}/visit`, { method: 'POST', auth: false }),
  create: (input: unknown) => api.request<Product>('/products', { method: 'POST', body: input }),
  update: (id: string, input: unknown) =>
    api.request<Product>(`/products/${id}`, { method: 'PATCH', body: input }),
  remove: (id: string) => api.request<void>(`/products/${id}`, { method: 'DELETE' }),
  adminList: (query: Record<string, string | number | undefined> = {}) =>
    api.request<Paginated<Product>>('/admin/products', { query: query as never }),
  setStatus: (id: string, status: ProductStatus) =>
    api.request<Product>(`/products/${id}/status`, { method: 'PATCH', body: { status } }),
  setFeatured: (id: string, featured: boolean) =>
    api.request<Product>(`/products/${id}/feature`, { method: 'PATCH', body: { featured } }),
};

export const categoryApi = {
  list: (includeInactive = false) =>
    api.request<Category[]>('/categories', { query: { includeInactive }, auth: false }),
  bySlug: (slug: string) =>
    api.request<Category>(`/categories/${encodeURIComponent(slug)}`, { auth: false }),
  create: (input: unknown) => api.request<Category>('/categories', { method: 'POST', body: input }),
  update: (id: string, input: unknown) =>
    api.request<Category>(`/categories/${id}`, { method: 'PATCH', body: input }),
  remove: (id: string) => api.request<void>(`/categories/${id}`, { method: 'DELETE' }),
};

export const inquiryApi = {
  create: (input: {
    productId?: string;
    name: string;
    email: string;
    phone: string;
    message?: string;
  }) => api.request<Inquiry>('/inquiries', { method: 'POST', body: input, auth: false }),
  list: (query: Record<string, string | number | undefined> = {}) =>
    api.request<Paginated<Inquiry>>('/admin/inquiries', { query: query as never }),
  update: (id: string, input: { status?: InquiryStatus; adminReply?: string }) =>
    api.request<Inquiry>(`/admin/inquiries/${id}`, { method: 'PATCH', body: input }),
  reply: (id: string, reply: string) =>
    api.request<Inquiry>(`/admin/inquiries/${id}/reply`, { method: 'POST', body: { reply } }),
  retryEmail: (id: string) =>
    api.request<Inquiry>(`/admin/inquiries/${id}/retry-email`, { method: 'POST' }),
  remove: (id: string) => api.request<void>(`/admin/inquiries/${id}`, { method: 'DELETE' }),
};

export const favoriteApi = {
  list: () => api.request<Product[]>('/favorites'),
  add: (productId: string) =>
    api.request<{ productId: string }>('/favorites', { method: 'POST', body: { productId } }),
  remove: (productId: string) => api.request<void>(`/favorites/${productId}`, { method: 'DELETE' }),
};

export const notificationApi = {
  list: () => api.request<AppNotification[]>('/notifications'),
  markRead: (id: string) =>
    api.request<AppNotification>(`/notifications/${id}/read`, { method: 'PATCH' }),
  markAllRead: () => api.request<void>('/notifications/read-all', { method: 'PATCH' }),
};

export interface PublicSettings {
  values: Record<string, unknown>;
  groups: Setting[];
}

export interface AdminRolePermission {
  name: 'SUPER_ADMIN' | 'ADMIN' | 'CONTENT_MANAGER';
  description: string | null;
  permissions: Permission[];
}

export interface AdminRoles {
  roles: AdminRolePermission[];
  availablePermissions: Permission[];
}

export const settingsApi = {
  public: () => api.request<PublicSettings>('/settings', { auth: false }),
  update: (settings: Array<{ key: string; value: unknown; group?: string }>) =>
    api.request<Setting[]>('/admin/settings', { method: 'PUT', body: { settings } }),
};

export const locationApi = {
  list: () => api.request<Location[]>('/locations', { auth: false }),
};

export const statsApi = {
  dashboard: () => api.request<DashboardStats>('/admin/stats'),
  // Backend mounts the activity feed under /admin/stats/activity — see stats.routes.ts.
  activity: (limit = 8) =>
    api.request<ActivityItem[]>('/admin/stats/activity', { query: { limit } }),
  inquiriesPerDay: (days = 14) =>
    api.request<Array<{ label: string; value: number }>>('/admin/stats/inquiries', {
      query: { days },
    }),
  productsByCategory: () =>
    api.request<Array<{ label: string; value: number }>>('/admin/stats/products-by-category'),
};

export const userApi = {
  list: (query: Record<string, string | number | undefined> = {}) =>
    api.request<Paginated<User>>('/admin/users', { query: query as never }),
  update: (id: string, input: unknown) =>
    api.request<User>(`/admin/users/${id}`, { method: 'PATCH', body: input }),
};

export const roleApi = {
  list: () => api.request<AdminRoles>('/admin/roles'),
  updatePermissions: (roleName: 'ADMIN' | 'CONTENT_MANAGER', permissions: Permission[]) =>
    api.request<{ name: string; permissions: Permission[] }>(
      `/admin/roles/${roleName}/permissions`,
      { method: 'PUT', body: { permissions } },
    ),
};

export const auditApi = {
  list: (query: Record<string, string | number | undefined> = {}) =>
    api.request<Paginated<AuditLog>>('/admin/audit-logs', { query: query as never }),
};

export const advertisementApi = {
  listPublic: () => api.request<Advertisement[]>('/advertisements', { auth: false }),
  adminList: (query: Record<string, string | number | undefined> = {}) =>
    api.request<Paginated<Advertisement>>('/admin/advertisements', { query: query as never }),
  create: (input: unknown) =>
    api.request<Advertisement>('/admin/advertisements', { method: 'POST', body: input }),
  update: (id: string, input: unknown) =>
    api.request<Advertisement>(`/admin/advertisements/${id}`, { method: 'PATCH', body: input }),
  remove: (id: string) => api.request<void>(`/admin/advertisements/${id}`, { method: 'DELETE' }),
};

export const uploadApi = {
  image: async (file: File): Promise<{ url: string; publicId?: string }> => {
    const form = new FormData();
    form.append('image', file);
    return api.request<{ url: string; publicId?: string }>('/uploads/images', {
      method: 'POST',
      body: form,
    });
  },
};

export const contactApi = {
  send: (input: { name: string; email: string; phone?: string; message: string }) =>
    api.request<{ id: string }>('/inquiries', { method: 'POST', body: input, auth: false }),
};

export type { Permission };
