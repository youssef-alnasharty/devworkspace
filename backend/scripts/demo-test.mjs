import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
const data = JSON.parse(readFileSync('.local/demo-users.json'));
const keys = JSON.parse(process.env.REVIEW_TEST || 'null');
const root = keys ? 'https://localhost:9443' : 'https://localhost:8443';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
async function enter(role) {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true });
  const p = await ctx.newPage();
  p.setDefaultTimeout(12000);
  p.on('pageerror', (e) => console.log(role, e.message));
  p.on('response', (r) => {
    if (r.status() >= 400 && r.status() !== 401 && !r.url().endsWith('/me/image'))
      console.log(role, r.status(), new URL(r.url()).pathname);
  });
  p.on('dialog', async (d) => {
    console.log(role, d.message());
    await d.dismiss();
  });
  if (keys) {
    assert.equal((await p.request.get(root + '/healthz', { timeout: 6000 })).status(), 200);
    assert.equal((await p.request.get(root + '/api/v1/me')).status(), 403);
    assert.equal(
      (
        await p.request.post(root + '/enter', {
          headers: { Origin: root },
          form: { code: 'wrong' },
        })
      ).status(),
      403,
    );
    assert.equal(
      (
        await p.request.post(root + '/enter', {
          headers: { Origin: 'https://other.invalid' },
          form: { code: keys[0] },
        })
      ).status(),
      403,
    );
    await p.goto(root);
    await p.fill('#code', keys[role === 'team' ? 0 : 1]);
    await p.click('button');
    await p.waitForURL(
      root + (role === 'team' ? '/project/project-review' : '/portal/portal-review') + path,
    );
    assert.equal(
      (
        await p.request.post(root + '/api/v1/identity/register', { headers: { Origin: root } })
      ).status(),
      403,
    );
    return p;
  }
  await p.goto(root + '/login');
  await p.fill('#e', data[role].email);
  await p.fill('#p', data[role].password);
  await p.click('button[type=submit]');
  await p.waitForURL(root + (role === 'team' ? '/workspace/dashboard' : '/portal/portal-projects'));
  console.log(role, 'signed in');
  return p;
}
const path = '?id=' + data.project + '&review=' + data.review;
const pages = [];
try {
  const team = await enter('team');
  pages.push(team);
  const client = await enter('client');
  pages.push(client);
  await team.goto(root + '/project/project-review' + path);
  await team.locator('#dlog').getByText('Pending').waitFor();
  await team.waitForFunction(() => document.querySelector('#pvimg')?.naturalWidth === 1000);
  await team.getByText(/Who can decide: Client Demo/).waitFor();
  for (const [visibility, note] of [
    ['INTERNAL', 'Studio private'],
    ['CLIENT', 'Please review'],
  ]) {
    await team.selectOption('#noteVisibility', visibility);
    await team.fill('#nn', note);
    await team.click('#an');
    await team.locator('#cm').getByText(note, { exact: false }).first().waitFor();
  }
  await client.goto(root + '/portal/portal-review' + path);
  await client.waitForFunction(() => document.querySelector('#pvImg')?.naturalWidth === 1000);
  await client.getByText('Please review', { exact: false }).first().waitFor();
  assert(!(await client.locator('body').innerText()).includes('Studio private'));
  const url =
    root +
    '/api/v1/organizations/' +
    data.org +
    '/projects/' +
    data.project +
    '/reviews/' +
    data.review;
  const portal =
    root +
    '/api/v1/organizations/' +
    data.org +
    '/portal/projects/' +
    data.project +
    '/reviews/' +
    data.review;
  const visible = await client.request.get(portal + '/feedback', {
    headers: { 'X-Organization-Principal': data.contact },
  });
  assert.equal(visible.status(), 200);
  assert.deepEqual(
    (await visible.json()).items.map((item) => item.body),
    ['Please review'],
  );
  const denied = await client.request.get(url, {
    headers: { 'X-Organization-Principal': data.principal },
  });
  assert([403, 404].includes(denied.status()));
  await client.fill('#nc', 'Looks good');
  await client.click('#ac');
  await client.getByText('Looks good', { exact: false }).first().waitFor();
  const stale = await client.context().newPage();
  stale.setDefaultTimeout(12000);
  await stale.goto(client.url());
  await stale.locator('#ap').waitFor();
  await client.click('#ap');
  await client.click('#confirmBtn');
  await client.getByText('Decision history').waitFor();
  await stale.click('#rq');
  await stale.fill('#rt', 'This must not overwrite approval');
  stale.on('dialog', (d) => d.dismiss());
  const conflict = stale.waitForResponse((r) => r.url().endsWith('/decisions'));
  await stale.click('#sr');
  if (await stale.locator('#confirmBtn').isVisible()) await stale.click('#confirmBtn');
  assert([409, 412].includes((await conflict).status()));
  await stale.getByText('Decision history').waitFor();
  assert.equal(await stale.locator('#ap').count(), 0);
  const final = await team.request.get(url, {
    headers: { 'X-Organization-Principal': data.principal },
  });
  assert.equal(final.status(), 200);
  const record = await final.json();
  assert.equal(record.decision.decision, 'APPROVED');
  assert.equal(record.decision.version_id, record.version.id);
  assert.equal(record.decision.digest, record.version.digest);
  await stale.close();
  await team.reload();
  await team
    .locator('#dlog')
    .getByText(/Approved/)
    .waitFor();
  assert((await team.locator('#cm').innerText()).includes('Looks good'));
  console.log(
    'PASS shared notes, private note exclusion, access denial, exact-version approval and team reload, conflicting second tab',
  );
} catch (e) {
  for (const p of pages)
    console.log(new URL(p.url()).pathname, (await p.locator('body').innerText()).slice(-450));
  throw e;
} finally {
  await browser.close();
}
