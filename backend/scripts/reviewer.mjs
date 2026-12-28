// A dedicated TLS edge must terminate HTTPS. Only the gateway port is exposed.
import http from 'node:http';
import https from 'node:https';
import { readFileSync } from 'node:fs';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { request } from './http.mjs';

const landing = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Review a campaign · DevWorkspace</title>
<style>
*{box-sizing:border-box}body{margin:0;color:#152941;background:#eef3f7;font:17px/1.55 system-ui;display:grid;place-items:center;min-height:100svh}
main{max-width:33rem;margin:18px;padding:clamp(22px,6vw,46px);background:white;border-radius:20px;box-shadow:0 12px 50px #16396012}
b{color:#076a65}h1{font-size:2rem;line-height:1.15;letter-spacing:-1px}p,small{color:#485e72}input,button{padding:13px;width:100%;font:inherit;border-radius:9px;border:1px solid #8497a7;margin:6px 0 14px}button{background:#08655e;border:none;color:white;cursor:pointer;font-weight:650}label{font-weight:600}
</style><main><b>DevWorkspace &nbsp; / &nbsp; Review demo</b><h1>Review a campaign proof</h1>
<p>Use the studio code to leave a private note and a shared comment. Open a private window with the client code to review the artwork and approve it.</p>
<form method="post" action="/enter"><label for="code">Invitation code</label><input id="code" name="code" type="password" required maxlength="128" autocomplete="off"><button>Open review →</button></form>
<small>Shared test workspace. Use fictional notes only. The decision is final for this demo. Data resets when the service is recreated.</small></main></html>`;

export async function serveReviewer(test) {
  const origin = test
    ? 'https://localhost:9443'
    : process.env.REVIEW_ORIGIN || process.env.RENDER_EXTERNAL_URL;
  const url = new URL(origin);
  if (url.protocol !== 'https:' || url.origin !== origin)
    throw Error('Expected exact HTTPS origin');
  const keys = ['STUDIO_CODE', 'CLIENT_CODE'].map((k) =>
    test ? randomBytes(24).toString('hex') : process.env[k],
  );
  if (keys[0] === keys[1] || keys.some((k) => !k || !/^[a-zA-Z0-9_-]{32,128}$/.test(k)))
    throw Error('Set distinct random invitation codes');
  const data = JSON.parse(readFileSync('.local/demo-users.json'));
  const access = randomBytes(32).toString('hex');
  const gate = '__Host-review=' + access;
  const base = '/api/v1/organizations/' + data.org;
  const detail = '/projects/' + data.project + '/reviews/' + data.review;
  const writes = new Set([
    base + detail + '/feedback',
    base + '/portal' + detail + '/feedback',
    base + '/portal' + detail + '/decisions',
    '/api/v1/identity/logout',
  ]);
  let attempts = 0,
    reset = Date.now() + 60000;
  async function handle(req, res) {
    const send = (status, body = '', type = 'text/plain') =>
      res.writeHead(status, { 'Content-Type': type + '; charset=utf-8' }).end(body);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader(
      'Content-Security-Policy',
      "frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    );
    if (req.url === '/healthz' && req.method === 'GET') return send(200, 'ok');
    if (
      req.headers.host !== url.host ||
      !/^\/[a-zA-Z0-9_./-]*(?:\?[^#]*)?$/.test(req.url) ||
      req.url.includes('..') ||
      req.url.startsWith('//')
    )
      return send(403);
    const path = req.url.split('?')[0];
    const post = req.method === 'POST';
    if (!post && req.method !== 'GET') return send(405);
    if ((post || req.headers.origin) && req.headers.origin !== origin) return send(403);
    if (path === '/' && !post) return send(200, landing, 'text/html');
    const enter = path === '/enter' && post;
    if (!enter && !req.headers.cookie?.split(/; */).includes(gate))
      return send(403, 'Open the invitation page first.');
    if (post && !enter && !writes.has(path)) return send(403);
    let body = '';
    if (post) {
      let size = 0;
      const chunks = [];
      for await (const c of req) {
        size += c.length;
        if (size > 32768) return send(413);
        chunks.push(c);
      }
      body = Buffer.concat(chunks).toString();
    }
    if (enter) {
      if (Date.now() > reset) {
        attempts = 0;
        reset = Date.now() + 60000;
      }
      if (++attempts > 20) return send(429, 'Try again in a minute.');
      const input = Buffer.from(new URLSearchParams(body).get('code') || '');
      const i = keys.findIndex(
        (k) => input.length === k.length && timingSafeEqual(input, Buffer.from(k)),
      );
      if (i < 0) return send(403, 'Invalid invitation code. Go back and try again.');
      const csrf = await request('/api/v1/identity/csrf');
      const cookies = csrf.headers['set-cookie'] || [];
      const login = await request('/api/v1/identity/login', {
        method: 'POST',
        headers: {
          Origin: 'https://localhost:8443',
          Cookie: cookies.map((c) => c.split(';')[0]).join('; '),
          'X-CSRF-Token': csrf.json().token,
        },
        body: JSON.stringify(i ? data.client : data.team),
      });
      if (login.status !== 200 || !login.headers['set-cookie'])
        return send(503, 'Sign-in unavailable.');
      res.setHeader('Set-Cookie', [
        ...cookies,
        ...login.headers['set-cookie'],
        gate + '; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=3600',
      ]);
      res.setHeader(
        'Location',
        (i ? '/portal/portal-review' : '/project/project-review') +
          '?' +
          new URLSearchParams({ id: data.project, review: data.review }),
      );
      return send(303);
    }
    if (
      !post &&
      (/^\/assets\/[\w.-]+\.(js|css)$/.test(path) ||
        ['/project/project-review', '/portal/portal-review'].includes(path))
    ) {
      const asset = path.startsWith('/assets/');
      return send(
        200,
        readFileSync('../frontend/dist' + path + (asset ? '' : '.html')),
        asset ? (path.endsWith('.js') ? 'text/javascript' : 'text/css') : 'text/html',
      );
    }
    if (!path.startsWith('/api/v1/')) return send(404);
    const headers = { origin: 'https://localhost:8443', host: 'localhost:8443' };
    for (const name of [
      'cookie',
      'x-organization-principal',
      'x-csrf-token',
      'idempotency-key',
      'if-match',
      'accept',
    ])
      if (req.headers[name]) headers[name] = req.headers[name];
    if (post) {
      headers['content-type'] = 'application/json';
      headers['content-length'] = Buffer.byteLength(body);
    }
    const upstream = http.request(
      { host: '127.0.0.1', port: 3001, path: req.url, method: req.method, headers },
      (r) => {
        for (const k of [
          'content-type',
          'set-cookie',
          'etag',
          'content-disposition',
          'content-length',
        ])
          if (r.headers[k]) res.setHeader(k, r.headers[k]);
        res.writeHead(r.statusCode);
        r.on('error', () => res.destroy());
        r.pipe(res);
      },
    );
    upstream.on('error', () => (res.headersSent ? res.destroy() : send(502)));
    upstream.setTimeout(15000, () => upstream.destroy());
    upstream.end(body);
  }
  const server = test
    ? https.createServer({
        key: readFileSync('.local/tls/localhost-key.pem'),
        cert: readFileSync('.local/tls/localhost.pem'),
      })
    : http.createServer();
  server.requestTimeout = 15000;
  server.on('request', (req, res) =>
    handle(req, res).catch(() => (res.headersSent ? res.destroy() : res.writeHead(500).end())),
  );
  await new Promise((done, fail) =>
    server
      .once('error', fail)
      .listen(
        test ? 9443 : Number(process.env.PORT || 10000),
        test ? '127.0.0.1' : '0.0.0.0',
        done,
      ),
  );
  return { server, keys };
}
