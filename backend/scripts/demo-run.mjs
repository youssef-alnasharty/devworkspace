// Start a dedicated local PostgreSQL cluster in a fresh checkout. Never adopt a developer's DB.
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { request } from './http.mjs';

const hosted = process.argv.includes('--reviewer');
const smoke = process.argv.includes('--test');
const db = '.local/review-demo-pg',
  marker = '.local/pg-owner.json';
const run = (cmd, args) => execFileSync(cmd, args, { stdio: 'inherit' });
const node = (script) => run(process.execPath, ['scripts/' + script + '.mjs']);
if (
  process.env.NODE_ENV === 'production' ||
  [
    'POSTGRES_USER',
    'POSTGRES_PASSWORD',
    'PRODUCT_API_URL',
    'DATABASE_URL',
    'PGHOST',
    'PGPORT',
    'DW_PREVIEW',
  ].some((k) => process.env[k])
)
  throw Error('Use a clean local shell without database or preview overrides.');
if (!existsSync(db)) {
  if (
    existsSync('.env.local') ||
    existsSync(marker) ||
    existsSync('.local/phase2-credentials.json') ||
    existsSync('.local/tls/localhost.pem')
  )
    throw Error('Use a fresh checkout for this demo. Existing local configuration is not reused.');
  run('initdb', ['--version']);
  node('setup-local');
  const env = parseEnv(readFileSync('.env.local', 'utf8'));
  const pw = '.local/review-demo-password';
  writeFileSync(pw, env.POSTGRES_PASSWORD + '\n', { flag: 'wx', mode: 0o600 });
  try {
    run('initdb', [
      '-D',
      db,
      '-U',
      env.POSTGRES_USER,
      '--pwfile=' + pw,
      '--auth=scram-sha-256',
      '--no-locale',
      '--encoding=UTF8',
    ]);
  } finally {
    unlinkSync(pw);
  }
  writeFileSync(marker, JSON.stringify({ root: resolve('.'), port: 55432, demo: true }), {
    flag: 'wx',
  });
}
const owner = JSON.parse(readFileSync(marker, 'utf8'));
if (!owner.demo || owner.root !== resolve('.') || owner.port !== 55432)
  throw Error('Unexpected PostgreSQL cluster');
const args = ['-D', db];
run('pg_ctl', [
  ...args,
  '-l',
  resolve('.local/review-demo.log'),
  '-o',
  "-p 55432 -h 127.0.0.1 -c unix_socket_directories=''",
  'start',
]);
let server;
try {
  node('prepare-phase2');
  server = spawn(process.execPath, ['scripts/demo-local.mjs'], { stdio: 'inherit' });
  const closed = new Promise((done) => server.once('exit', done));
  const stop = () => server.kill();
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
  for (let i = 0; i < 100; i++) {
    if (server.exitCode !== null || server.signalCode) throw Error('Demo server stopped');
    try {
      if ((await request('/api/v1/identity/csrf')).status === 200) break;
    } catch {
      /* starting */
    }
    if (i === 99) throw Error('Local HTTPS API unavailable');
    await delay(200);
  }
  if (smoke || process.argv.includes('--fresh') || !existsSync('.local/demo-users.json'))
    node('demo-seed');
  if (hosted) {
    const { serveReviewer } = await import('./reviewer.mjs');
    const { server: gateway, keys } = await serveReviewer(smoke);
    try {
      if (smoke)
        await new Promise((done, fail) => {
          const child = spawn(process.execPath, ['scripts/demo-test.mjs'], {
            stdio: 'inherit',
            env: { ...process.env, REVIEW_TEST: JSON.stringify(keys) },
          });
          child.once('error', fail);
          child.once('exit', (code) =>
            code === 0 ? done() : fail(Error('Reviewer check failed')),
          );
        });
      else {
        console.log('Invitation gateway ready');
        if (await closed) throw Error('API stopped');
      }
    } finally {
      gateway.close();
    }
  } else if (smoke) node('demo-test');
  else {
    console.log(
      'Sign in at https://localhost:8443/login using backend/.local/demo-users.json in separate browser profiles. Press Ctrl+C to stop.',
    );
    const { project, review } = JSON.parse(readFileSync('.local/demo-users.json'));
    const query = new URLSearchParams({ id: project, review });
    console.log('Studio https://localhost:8443/project/project-review?' + query);
    console.log('Client https://localhost:8443/portal/portal-review?' + query);
    if (await closed) throw Error('Demo server exited unexpectedly');
  }
} finally {
  if (server && server.exitCode === null) server.kill();
  run('pg_ctl', [...args, 'stop']);
}
