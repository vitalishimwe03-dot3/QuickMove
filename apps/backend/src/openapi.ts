/**
 * OpenAPI 3.1 description of the Quick Move Rwanda API.
 * Served at /api/openapi.json and rendered at /api/docs.
 */
export const openApiDocument = {
  openapi: '3.1.0',
  info: {
    title: 'Quick Move Rwanda API',
    version: '1.0.0',
    description:
      'REST API powering the Quick Move Rwanda marketplace: catalogue, inquiries, favourites, authentication and administration.',
    license: { name: 'Proprietary' },
  },
  servers: [
    { url: '/api', description: 'Current host' },
    { url: 'http://localhost:4000/api', description: 'Local development' },
  ],
  tags: [
    { name: 'Auth', description: 'Registration, sign-in, token refresh' },
    { name: 'Catalogue', description: 'Products and categories' },
    { name: 'Inquiries', description: 'Customer "I\'m interested" submissions' },
    { name: 'Account', description: 'Favourites and notifications' },
    { name: 'Admin', description: 'Staff-only management endpoints' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      refreshCookie: { type: 'apiKey', in: 'cookie', name: 'qmr_refresh' },
    },
    schemas: {
      Error: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          message: { type: 'string' },
          code: { type: 'string' },
          errors: { type: 'object', additionalProperties: { type: 'array', items: { type: 'string' } } },
        },
        required: ['success', 'message'],
      },
      PaginationMeta: {
        type: 'object',
        properties: {
          page: { type: 'integer' },
          pageSize: { type: 'integer' },
          total: { type: 'integer' },
          totalPages: { type: 'integer' },
        },
      },
      Product: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          title: { type: 'string' },
          slug: { type: 'string' },
          description: { type: 'string' },
          price: { type: 'number' },
          currency: { type: 'string', example: 'RWF' },
          status: { type: 'string', enum: ['DRAFT', 'PENDING', 'ACTIVE', 'EXPIRED', 'REJECTED'] },
          featured: { type: 'boolean' },
          views: { type: 'integer' },
          district: { type: 'string', nullable: true },
          sector: { type: 'string', nullable: true },
          images: { type: 'array', items: { type: 'object' } },
          attributes: { type: 'array', items: { type: 'object' } },
        },
      },
      Inquiry: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          productId: { type: 'string', nullable: true },
          name: { type: 'string' },
          email: { type: 'string', format: 'email' },
          phone: { type: 'string' },
          message: { type: 'string', nullable: true },
          status: { type: 'string', enum: ['NEW', 'CONTACTED', 'CLOSED'] },
          emailSent: { type: 'boolean' },
        },
      },
      User: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          email: { type: 'string' },
          name: { type: 'string' },
          role: { type: 'string', enum: ['SUPER_ADMIN', 'ADMIN', 'CONTENT_MANAGER', 'CUSTOMER'] },
          status: { type: 'string', enum: ['ACTIVE', 'INACTIVE', 'SUSPENDED'] },
        },
      },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    '/health': {
      get: {
        tags: ['Auth'],
        summary: 'Liveness and readiness probe',
        security: [],
        responses: { '200': { description: 'Service is healthy' } },
      },
    },
    '/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Create a customer account',
        security: [],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'email', 'password'],
                properties: {
                  name: { type: 'string' },
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string', minLength: 8 },
                  phone: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          '200': { description: 'Session issued (accessToken + user)' },
          '409': { description: 'Email already registered' },
        },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Sign in',
        security: [],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: { email: { type: 'string' }, password: { type: 'string' } },
              },
            },
          },
        },
        responses: { '200': { description: 'Session issued' }, '401': { description: 'Invalid credentials' } },
      },
    },
    '/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Rotate the refresh cookie for a new access token',
        security: [{ refreshCookie: [] }],
        responses: { '200': { description: 'New access token' }, '401': { description: 'Session expired' } },
      },
    },
    '/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Revoke the current session',
        security: [{ refreshCookie: [] }],
        responses: { '200': { description: 'Signed out' } },
      },
    },
    '/auth/me': {
      get: { tags: ['Auth'], summary: 'Current user', responses: { '200': { description: 'User object' } } },
    },
    '/products': {
      get: {
        tags: ['Catalogue'],
        summary: 'List products (paginated, filtered, sorted)',
        security: [],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'pageSize', in: 'query', schema: { type: 'integer', default: 12 } },
          { name: 'q', in: 'query', schema: { type: 'string' }, description: 'Free-text search' },
          { name: 'category', in: 'query', schema: { type: 'string' }, description: 'Category slug' },
          { name: 'minPrice', in: 'query', schema: { type: 'number' } },
          { name: 'maxPrice', in: 'query', schema: { type: 'number' } },
          { name: 'district', in: 'query', schema: { type: 'string' } },
          { name: 'province', in: 'query', schema: { type: 'string' } },
          {
            name: 'sort',
            in: 'query',
            schema: { type: 'string', enum: ['newest', 'oldest', 'price_asc', 'price_desc', 'popular'] },
          },
          { name: 'featured', in: 'query', schema: { type: 'boolean' } },
        ],
        responses: {
          '200': {
            description: 'Paginated products',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean' },
                    data: {
                      type: 'object',
                      properties: {
                        items: { type: 'array', items: { $ref: '#/components/schemas/Product' } },
                        meta: { $ref: '#/components/schemas/PaginationMeta' },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      post: {
        tags: ['Catalogue', 'Admin'],
        summary: 'Create a listing (requires product:create)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['title', 'description', 'price', 'categoryId'],
                properties: {
                  title: { type: 'string' },
                  description: { type: 'string' },
                  price: { type: 'number' },
                  categoryId: { type: 'string' },
                  images: { type: 'array', items: { type: 'object' } },
                  attributes: { type: 'array', items: { type: 'object' } },
                },
              },
            },
          },
        },
        responses: { '201': { description: 'Created' }, '403': { description: 'Missing permission' } },
      },
    },
    '/products/{slug}': {
      get: {
        tags: ['Catalogue'],
        summary: 'Product detail by slug or id',
        security: [],
        parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Product' }, '404': { description: 'Not found' } },
      },
      patch: {
        tags: ['Catalogue', 'Admin'],
        summary: 'Update a listing (requires product:update)',
        parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Updated' } },
      },
      delete: {
        tags: ['Catalogue', 'Admin'],
        summary: 'Delete a listing (requires product:delete)',
        parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Deleted' } },
      },
    },
    '/categories': {
      get: {
        tags: ['Catalogue'],
        summary: 'List categories',
        security: [],
        responses: { '200': { description: 'Categories' } },
      },
    },
    '/inquiries': {
      post: {
        tags: ['Inquiries'],
        summary: 'Submit an "I\'m interested" inquiry',
        security: [],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'email', 'phone'],
                properties: {
                  productId: { type: 'string' },
                  name: { type: 'string' },
                  email: { type: 'string', format: 'email' },
                  phone: { type: 'string' },
                  message: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          '201': { description: 'Inquiry stored (email attempted)' },
          '429': { description: 'Rate limited' },
        },
      },
    },
    '/admin/inquiries': {
      get: {
        tags: ['Admin'],
        summary: 'List inquiries (requires inquiry:manage)',
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer' } },
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['NEW', 'CONTACTED', 'CLOSED'] } },
          { name: 'q', in: 'query', schema: { type: 'string' } },
        ],
        responses: { '200': { description: 'Paginated inquiries' } },
      },
    },
    '/admin/inquiries/{id}/reply': {
      post: {
        tags: ['Admin'],
        summary: 'Email a reply to the customer',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object', required: ['reply'], properties: { reply: { type: 'string' } } },
            },
          },
        },
        responses: { '200': { description: 'Reply stored and emailed' } },
      },
    },
    '/admin/inquiries/{id}/retry-email': {
      post: {
        tags: ['Admin'],
        summary: 'Retry a failed notification email',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Email retried' } },
      },
    },
    '/admin/stats': {
      get: {
        tags: ['Admin'],
        summary: 'Dashboard counters (requires dashboard:read)',
        responses: { '200': { description: 'Statistics' } },
      },
    },
    '/admin/users': {
      get: {
        tags: ['Admin'],
        summary: 'List users (requires customer:manage)',
        responses: { '200': { description: 'Paginated users' } },
      },
    },
    '/admin/audit-logs': {
      get: {
        tags: ['Admin'],
        summary: 'Audit trail (requires audit:read)',
        responses: { '200': { description: 'Paginated audit logs' } },
      },
    },
    '/favorites': {
      get: { tags: ['Account'], summary: 'Saved listings', responses: { '200': { description: 'Favourites' } } },
      post: {
        tags: ['Account'],
        summary: 'Save a listing',
        responses: { '201': { description: 'Saved' } },
      },
    },
    '/settings': {
      get: { tags: ['Catalogue'], summary: 'Public application settings', security: [], responses: { '200': { description: 'Settings map' } } },
    },
    '/uploads/images': {
      post: {
        tags: ['Admin'],
        summary: 'Upload an image (multipart/form-data, field "image")',
        requestBody: {
          required: true,
          content: { 'multipart/form-data': { schema: { type: 'object', properties: { image: { type: 'string', format: 'binary' } } } } },
        },
        responses: { '201': { description: '{ url, publicId }' } },
      },
    },
  },
} as const;
