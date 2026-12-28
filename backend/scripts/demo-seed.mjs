// Only for a disposable local Phase 2 database, with its worker stopped.
import { randomBytes, randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Browser, admin, tenant, runtime } from '../tests/phase2/helpers.mjs';
import { openMail } from '../packages/server/dist/security.js';
const marker = JSON.parse(readFileSync('.local/pg-owner.json'));
if (
  !marker.demo ||
  marker.root !== resolve('.') ||
  marker.port !== 55432 ||
  process.env.NODE_ENV === 'production'
)
  throw Error('Local demo only');
const run = randomUUID().slice(0, 10);
function check(r) {
  if (r.status >= 400)
    throw Error('Demo API ' + r.status + ' ' + r.json().code + ' ' + r.json().title);
  return r.json();
}
async function proof(email, invitation = false) {
  const q = invitation
    ? 'SELECT m.envelope FROM tenant_mail m JOIN invitation i ON i.id=m.invitation_id WHERE i.email=$1'
    : 'SELECT m.envelope FROM identity_mail m JOIN identity_user u ON u.id=m."userId" WHERE u.email=$1';
  const { rows } = await admin.query(q, [email]);
  if (rows.length !== 1) throw Error('Expected one local demo message');
  const mail = openMail(runtime.PRODUCT_MAIL_KEY, rows[0].envelope);
  const link = new URL(mail.text);
  if (mail.to !== email || link.origin !== 'https://localhost:8443')
    throw Error('Unexpected local recipient');
  return link.searchParams.get('token');
}
async function account(role) {
  const email = role.toLowerCase() + '-' + run + '@example.test',
    password = randomBytes(18).toString('hex') + 'aA!';
  const browser = new Browser();
  check(
    await browser.request('/api/v1/identity/register', 'POST', {
      name: role + ' Demo',
      email,
      password,
    }),
  );
  check(await browser.request('/api/v1/identity/verify', 'POST', { token: await proof(email) }));
  await browser.login(email, password);
  return { browser, email, password };
}
try {
  const team = await account('Studio'),
    client = await account('Client');
  const owner = await team.browser.me();
  const org = await tenant(team, 'Studio Velocity', team.password);
  const call = async (path, body, method = 'POST', headers = {}) =>
    check(
      await team.browser.request(org.path + path, method, body, {
        ...org.headers,
        'Idempotency-Key': randomUUID(),
        ...headers,
      }),
    );
  const customer = await call('/clients', {
    name: 'Nile Beverages',
    description: 'Local review',
    status: 'ACTIVE',
  });
  const project = await call('/projects', {
    client_id: customer.id,
    name: 'Summer campaign',
    description: 'Artwork review',
    status: 'ACTIVE',
    portal_enabled: true,
    due_at: null,
  });
  const contacts = '/clients/' + customer.id + '/contacts';
  const contact = await call(contacts, {
    name: 'Client Demo',
    email: client.email,
    status: 'ACTIVE',
  });
  await call(contacts + '/' + contact.id + '/invitations', {
    project_id: project.id,
    role: 'APPROVER',
  });
  check(
    await client.browser.request(
      '/api/v1/invitations/accept',
      'POST',
      { token: await proof(client.email, true) },
      { 'Idempotency-Key': randomUUID() },
    ),
  );
  const { digest, size } = JSON.parse(readFileSync('.local/sample.json'));
  const asset = randomUUID(),
    scope = [org.organizationId, project.id, asset];
  const db = await admin.connect();
  try {
    await db.query('BEGIN');
    await db.query(
      "INSERT INTO project_upload(id,organization_id,project_id,initiator_id,purpose,name,staging_key,expected_size,expected_digest,mime,status) VALUES($3,$1,$2,$4,'DELIVERABLE','Artwork.png',$5,$6,$7,'image/png','READY')",
      [...scope, owner.id, 'local/' + asset, size, digest],
    );
    await db.query(
      "INSERT INTO file_asset(id,organization_id,project_id,upload_id,canonical_key,storage_version,digest,byte_size,mime,width,height,pages,tool_version) VALUES($3,$1,$2,$3,$4,$5,$5,$6,'image/png',1000,600,1,'local sample')",
      [...scope, 'sample/' + asset, digest, size],
    );
    await db.query(
      'INSERT INTO file_access(organization_id,project_id,asset_id) VALUES($1,$2,$3)',
      scope,
    );
    await db.query(
      'INSERT INTO file_preview(organization_id,project_id,asset_id,page,object_key,storage_version,digest,width,height) VALUES($1,$2,$3,1,$4,$5,$5,1000,600)',
      [...scope, 'sample/' + asset, digest],
    );
    await db.query('COMMIT');
  } catch (err) {
    await db.query('ROLLBACK');
    throw err;
  } finally {
    db.release();
  }
  const base = '/projects/' + project.id;
  const d = await call(base + '/deliverables', {
    title: 'Campaign dashboard',
    description: 'Design proof',
    task_id: null,
    status: 'ACTIVE',
  });
  const version = await call(
    base + '/deliverables/' + d.id + '/versions',
    { asset_id: asset },
    'POST',
    { 'If-Match': '"' + d.revision + '"' },
  );
  await call(base + '/versions/' + version.id + '/share', { status: 'ACTIVE' }, 'PATCH', {
    'If-Match': '"1"',
  });
  const review = await call(base + '/reviews', {
    version_id: version.id,
    digest,
    approver_ids: [contact.id],
    due_at: null,
  });
  const credentials = ({ email, password }) => ({ email, password });
  writeFileSync(
    '.local/demo-users.json',
    JSON.stringify(
      {
        team: credentials(team),
        client: credentials(client),
        project: project.id,
        review: review.id,
        org: org.organizationId,
        principal: org.principal.id,
        contact: contact.id,
      },
      null,
      2,
    ),
    { mode: 0o600 },
  );
  console.log('Independent studio and client accounts created in .local/demo-users.json');
} finally {
  await admin.end();
}
