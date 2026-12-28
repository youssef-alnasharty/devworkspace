// Local-only API with an immutable portfolio sample. No worker, SMTP or cloud credentials.
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import { randomBytes, createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { createApi } from '../apps/api/dist/app.js';
import { PrivateStorage } from '../packages/server/dist/index.js';
import { Problem } from '../packages/server/dist/security.js';
import { pathToFileURL } from 'node:url';
const vite = createRequire(resolve('../frontend/package.json'));
const { preview } = await import(pathToFileURL(vite.resolve('vite')).href);

if (
  process.env.NODE_ENV === 'production' ||
  process.env.PRODUCT_API_URL ||
  process.env.DATABASE_URL
)
  throw Error('Use a clean local shell');
process.loadEnvFile('.local/phase2-api.env');
for (const key of ['PRODUCT_API_URL', 'PRODUCT_IDENTITY_URL']) {
  const u = new URL(process.env[key]);
  if (u.host !== '127.0.0.1:55432' || u.pathname !== '/devworkspace_phase2')
    throw Error('Local DB required');
}
const origin = 'https://localhost:8443';
const secret = '.local/demo-secret';
if (!existsSync(secret))
  writeFileSync(secret, randomBytes(32).toString('hex'), { mode: 0o600, flag: 'wx' });
Object.assign(process.env, {
  APP_ORIGIN: origin,
  BETTER_AUTH_SECRET: readFileSync(secret, 'utf8'),
  PRODUCT_ENABLED: 'true',
});
const sharp = createRequire(resolve('packages/server/package.json'))('sharp');
const bytes = await sharp('../dashboard-preview.jpg').resize(1000, 600).png().toBuffer();
const digest = createHash('sha256').update(bytes).digest('hex');
writeFileSync('.local/sample.json', JSON.stringify({ digest, size: bytes.length }));
class SampleStorage extends PrivateStorage {
  capability() {
    throw new Problem(403, 'READ_ONLY', 'Uploads are disabled in the local demo');
  }
  async request(method, bucket, key, _body, _headers, query) {
    if (
      method !== 'GET' ||
      bucket !== 'dw-canonical' ||
      !/^sample\/[a-f0-9-]{36}$/.test(key) ||
      query.versionId !== digest
    )
      return new Response(null, { status: 404 });
    return new Response(bytes, {
      headers: { 'Content-Type': 'image/png', 'Content-Length': String(bytes.length) },
    });
  }
}
const { app } = await createApi(
  new SampleStorage(randomBytes(16).toString('hex'), randomBytes(32).toString('hex')),
);
await app.listen(3001, '127.0.0.1');
const root = resolve('../frontend');
const page = readFileSync(root + '/dist/login.html', 'utf8');
if (page.includes('/assets/preview-')) throw Error('Build frontend without DW_PREVIEW');
await preview({
  root,
  configFile: false,
  appType: 'mpa',
  preview: {
    host: '127.0.0.1',
    port: 8443,
    strictPort: true,
    https: {
      key: readFileSync('.local/tls/localhost-key.pem'),
      cert: readFileSync('.local/tls/localhost.pem'),
    },
    proxy: { '/api/': { target: 'http://127.0.0.1:3001', changeOrigin: true } },
  },
  plugins: [
    {
      name: 'local-pages',
      configurePreviewServer(server) {
        server.middlewares.use((req, res, next) => {
          if (req.headers.host !== 'localhost:8443') {
            res.writeHead(403).end();
            return;
          }
          const u = new URL(req.url, origin);
          if (
            /^\/(?:[a-z-]+\/)?[a-z0-9-]+$/.test(u.pathname) &&
            existsSync(root + '/dist' + u.pathname + '.html')
          )
            req.url = u.pathname + '.html' + u.search;
          next();
        });
      },
    },
  ],
});
console.log('Local review demo ready at ' + origin + '/login');
