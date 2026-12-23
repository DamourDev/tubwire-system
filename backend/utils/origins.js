/**
 * CORS origin allowlist shared by Express and Socket.io.
 */

export function getAllowedOrigins() {
  const raw = process.env.ALLOWED_ORIGINS;
  const list = raw
    ? raw.split(',').map((o) => o.trim().replace(/\/+$/, '')).filter(Boolean)
    : [];

  if (list.length === 0 && process.env.NODE_ENV !== 'production') {
    return ['http://localhost:5173'];
  }
  return list;
}

/**
 * `origin` callback for the cors package and Socket.io.
 * Requests with no Origin header (curl, Postman, server-to-server) are allowed.
 */
export function originCallback(origin, callback) {
  if (!origin) return callback(null, true);
  const allowed = getAllowedOrigins();
  return callback(null, allowed.includes(origin.replace(/\/+$/, '')));
}
