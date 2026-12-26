export function applicationOrigin(value: { APP_ORIGIN?: string; NODE_ENV?: string }) {
  const origin = new URL(value.APP_ORIGIN ?? 'https://localhost:8443');
  const localHttp =
    value.NODE_ENV !== 'production' &&
    origin.protocol === 'http:' &&
    ['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname);
  if (
    (origin.protocol !== 'https:' && !localHttp) ||
    origin.username ||
    origin.password ||
    origin.href !== origin.origin + '/'
  )
    throw new Error('APP_ORIGIN must be an HTTPS origin (HTTP only for local development)');
  return origin.origin;
}
