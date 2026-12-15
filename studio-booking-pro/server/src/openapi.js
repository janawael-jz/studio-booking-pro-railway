// OpenAPI 3 specification, served as interactive Swagger docs at /api/docs
const auth = [{ bearerAuth: [] }];
const json = schema => ({ 'application/json': { schema } });
const ref = n => ({ $ref: `#/components/schemas/${n}` });
const idParam = { name: 'id', in: 'path', required: true, schema: { type: 'string' } };
const q = (name, type = 'string', extra = {}) => ({ name, in: 'query', schema: { type, ...extra } });
const paging = [q('page', 'integer', { default: 1 }), q('limit', 'integer', { default: 10 })];
const res = (code, description, schema) => ({ [code]: { description, ...(schema ? { content: json(schema) } : {}) } });
const errs = { 400: { description: 'Validation error' }, 401: { description: 'Not logged in' }, 403: { description: 'Role not allowed' } };
const op = (summary, tag, o = {}) => ({ summary, tags: [tag], ...o, responses: { ...(o.responses || res(200, 'OK')), ...(o.secure ? errs : { 400: errs[400] }) }, ...(o.secure ? { security: auth } : {}) });
const secure = true;

module.exports = {
  openapi: '3.0.3',
  info: { title: 'Studio & Court Booking API', version: '1.0.0', description: 'REST API for booking studios and courts. Roles: admin, staff, user. Authenticate with a Bearer access token (15 min); a rotating refresh token lives in an HTTP-only cookie.' },
  servers: [{ url: '/api/v1' }],
  tags: ['Auth', 'Studios', 'Bookings', 'Reviews', 'Notifications', 'Admin', 'Catalog'].map(name => ({ name })),
  paths: {
    '/auth/register': { post: op('Create an account (always role "user")', 'Auth', { requestBody: { content: json(ref('Register')) }, responses: { ...res(201, 'Created', ref('Session')), 409: { description: 'Email exists' } } }) },
    '/auth/login': { post: op('Log in', 'Auth', { requestBody: { content: json(ref('Login')) }, responses: { ...res(200, 'Access token + refresh cookie', ref('Session')), 401: { description: 'Wrong credentials' } } }) },
    '/auth/refresh': { post: op('Rotate refresh token (cookie) and get a new access token', 'Auth', { responses: { ...res(200, 'New access token', ref('Session')), 401: { description: 'Invalid or reused token' } } }) },
    '/auth/logout': { post: op('Log out (revokes refresh token)', 'Auth') },
    '/auth/me': { get: op('Current user', 'Auth', { secure }) },
    '/studios': {
      get: op('List studios (filter, sort, paginate)', 'Studios', { parameters: [q('category'), q('q'), q('minPrice', 'number'), q('maxPrice', 'number'), q('sort', 'string', { enum: ['name', 'price_asc', 'price_desc', 'rating'] }), ...paging] }),
      post: op('Create a studio (staff, admin)', 'Studios', { secure, requestBody: { content: json(ref('StudioInput')) }, responses: res(201, 'Created') }),
    },
    '/studios/manage/all': { get: op('List all studios incl. inactive (staff, admin)', 'Studios', { secure }) },
    '/studios/{id}': {
      get: op('Studio details', 'Studios', { parameters: [idParam] }),
      put: op('Update studio (staff, admin)', 'Studios', { secure, parameters: [idParam], requestBody: { content: json(ref('StudioInput')) } }),
      delete: op('Delete or deactivate studio (admin)', 'Studios', { secure, parameters: [idParam] }),
    },
    '/studios/{id}/slots': { get: op('Free/booked hourly slots for a date', 'Studios', { parameters: [idParam, { ...q('date'), required: true }] }) },
    '/studios/{id}/image': { post: op('Upload studio image (staff, admin; max 2 MB)', 'Studios', { secure, parameters: [idParam], requestBody: { content: { 'multipart/form-data': { schema: { type: 'object', properties: { image: { type: 'string', format: 'binary' } } } } } } }) },
    '/studios/{id}/reviews': {
      get: op('List reviews', 'Reviews', { parameters: [idParam, ...paging] }),
      post: op('Create/update my review (after using the studio)', 'Reviews', { secure, parameters: [idParam], requestBody: { content: json(ref('ReviewInput')) }, responses: res(201, 'Saved') }),
    },
    '/reviews/{id}': { delete: op('Delete review (owner or admin)', 'Reviews', { secure, parameters: [idParam] }) },
    '/bookings': {
      post: op('Create a booking (409 if the slot is taken)', 'Bookings', { secure, requestBody: { content: json(ref('BookingInput')) }, responses: { ...res(201, 'Created'), 409: { description: 'Slot already booked' } } }),
      get: op('All bookings with filters + pagination (staff, admin)', 'Bookings', { secure, parameters: [q('status'), q('studio'), q('from'), q('to'), q('q'), q('sort'), ...paging] }),
    },
    '/bookings/mine': { get: op('My bookings', 'Bookings', { secure, parameters: [q('status'), q('from'), q('to'), ...paging] }) },
    '/bookings/export/csv': { get: op('Export bookings as CSV (staff, admin)', 'Bookings', { secure }) },
    '/bookings/{id}/cancel': { patch: op('Cancel a booking (owner or staff/admin)', 'Bookings', { secure, parameters: [idParam] }) },
    '/notifications': { get: op('My notifications + unread count', 'Notifications', { secure, parameters: paging }) },
    '/notifications/read-all': { patch: op('Mark all as read', 'Notifications', { secure }) },
    '/notifications/{id}/read': { patch: op('Mark one as read', 'Notifications', { secure, parameters: [idParam] }) },
    '/admin/stats': { get: op('Dashboard analytics (staff, admin)', 'Admin', { secure }) },
    '/admin/users': { get: op('List users (admin)', 'Admin', { secure, parameters: [q('q'), q('role'), ...paging] }) },
    '/admin/users/{id}': { patch: op('Change role / activate / deactivate (admin)', 'Admin', { secure, parameters: [idParam], requestBody: { content: json(ref('UserPatch')) } }) },
    '/categories': { get: op('List categories', 'Catalog'), post: op('Create category (admin)', 'Catalog', { secure }) },
    '/categories/{id}': { delete: op('Delete category (admin)', 'Catalog', { secure, parameters: [idParam] }) },
    '/amenities': { get: op('List amenities', 'Catalog'), post: op('Create amenity (admin)', 'Catalog', { secure }) },
  },
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas: {
      Register: { type: 'object', required: ['name', 'email', 'password'], properties: { name: { type: 'string' }, email: { type: 'string', format: 'email' }, password: { type: 'string', minLength: 8 } } },
      Login: { type: 'object', required: ['email', 'password'], properties: { email: { type: 'string' }, password: { type: 'string' } } },
      Session: { type: 'object', properties: { accessToken: { type: 'string' }, user: { type: 'object', properties: { id: { type: 'string' }, name: { type: 'string' }, email: { type: 'string' }, role: { type: 'string', enum: ['admin', 'staff', 'user'] } } } } },
      StudioInput: { type: 'object', required: ['name', 'category', 'pricePerHour'], properties: { name: { type: 'string' }, category: { type: 'string' }, description: { type: 'string' }, pricePerHour: { type: 'number' }, amenities: { type: 'array', items: { type: 'string' } }, active: { type: 'boolean' } } },
      BookingInput: { type: 'object', required: ['studioId', 'date', 'hour'], properties: { studioId: { type: 'string' }, date: { type: 'string', example: '2026-12-20' }, hour: { type: 'integer', minimum: 9, maximum: 20 } } },
      ReviewInput: { type: 'object', required: ['rating'], properties: { rating: { type: 'integer', minimum: 1, maximum: 5 }, comment: { type: 'string' } } },
      UserPatch: { type: 'object', properties: { role: { type: 'string', enum: ['admin', 'staff', 'user'] }, active: { type: 'boolean' } } },
    },
  },
};
