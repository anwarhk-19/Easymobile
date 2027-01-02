const { chromium } = require('playwright');
/**
 * Browser smoke test: visits every customer, merchant, technician and admin screen against seeded data
 * and fails on any JS error or 5xx API response.
 * Usage: php artisan migrate:fresh --seed && php artisan serve --port=8011 & npm run build && npm run e2e
 */
const fs = require('fs');
const OUT = process.argv[2] || 'storage/e2e-screenshots';
const B = process.env.E2E_BASE_URL || 'http://127.0.0.1:8011';
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const browser = await chromium.launch();
  const errors = [];
  async function session(name, setup) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    page.on('console', (m) => m.type() === 'error' && errors.push(`[${name}] console: ${m.text()} @ ${page.url()}`));
    page.on('pageerror', (e) => errors.push(`[${name}] pageerror: ${e.message} @ ${page.url()}`));
    page.on('response', (r) => { if (r.url().includes('/api/') && r.status() >= 500) errors.push(`[${name}] ${r.status()} ${r.url()}`); });
    if (setup) await setup(page);
    return page;
  }
  // Signs in by email code (or signs up, giving a name, role and contact mobile) with the dev-mode code or the
  // testing-phase master OTP. Email is the default sign-in method; mobile sign-in is off unless enabled in Admin.
  async function login(page, email, name, role, mobile) {
    const headers = { Accept: 'application/json' };
    const r = await page.request.post(B + '/api/v1/auth/otp/send', { data: { email }, headers });
    const sent = await r.json();
    if (!r.ok()) throw new Error(`otp/send failed for ${email}: ${r.status()} ${JSON.stringify(sent)}`);
    const code = sent.debug_code || process.env.E2E_TEST_OTP || '998001'; // dev-mode code, or the testing-phase master OTP
    const v = await page.request.post(B + '/api/v1/auth/otp/verify', { data: { email, code, name, role, mobile }, headers });
    const body = await v.json();
    if (!v.ok() || !body.token) throw new Error(`otp/verify failed for ${email}: ${v.status()} ${JSON.stringify(body)}`);
    await page.goto(B + '/');
    await page.evaluate((t) => localStorage.setItem('bmh_token', t), body.token);
  }
  async function visit(page, name, paths) {
    for (const p of paths) {
      await page.goto(B + p);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(250);
      const file = `${OUT}/${name}${p.replace(/[\/?=&]/g, '_') || '_home'}.png`;
      await page.screenshot({ path: file, fullPage: false });
    }
  }
  const pub = await session('public');
  await visit(pub, 'public', ['/', '/search?q=charger', '/search?q=nokia%203310', '/shops', '/shops/cellular-shop', '/repairs', '/login', '/staff']);
  await pub.goto(B + '/search?category=chargers'); await pub.waitForLoadState('networkidle');
  await pub.locator('a[href^="/products/"]').first().click(); await pub.waitForLoadState('networkidle');
  await pub.screenshot({ path: `${OUT}/public_product.png` });

  const cust = await session('customer', (p) => login(p, 'smoke-customer@example.test', 'Smoke Customer', undefined, '9811100001'));
  await visit(cust, 'customer', ['/account', '/orders', '/enquiries', '/my-repairs', '/repairs/new', '/support', '/support/new', '/notifications']);

  const merch = await session('merchant', (p) => login(p, 'cellularshop@bhatkalmobilehub.in'));
  await visit(merch, 'merchant', ['/merchant', '/merchant/products', '/merchant/products/new', '/merchant/products/1', '/merchant/orders', '/merchant/enquiries', '/merchant/reports', '/merchant/settlements', '/merchant/shop']);

  const tech = await session('technician', (p) => login(p, 'smoke-technician@example.test', 'Smoke Technician', 'technician', '9811100002'));
  await visit(tech, 'tech', ['/technician/profile']);

  const adm = await session('admin', async (p) => {
    const r = await p.request.post(B + '/api/v1/auth/staff/login', { data: { email: 'admin@bhatkalmobilehub.in', password: 'ChangeMe@2026' }, headers: { Accept: 'application/json' } });
    const tok = (await r.json()).token; await p.goto(B + '/'); await p.evaluate((t) => localStorage.setItem('bmh_token', t), tok);
  });
  await adm.setViewportSize({ width: 1366, height: 900 });
  await visit(adm, 'admin', ['/admin', '/admin/shops', '/admin/shops/1', '/admin/technicians', '/admin/users', '/admin/users/1', '/admin/products', '/admin/orders', '/admin/repairs', '/admin/tickets', '/admin/reviews', '/admin/refunds', '/admin/settlements', '/admin/commissions', '/admin/catalogue', '/admin/templates', '/admin/reports', '/admin/searches', '/admin/logs', '/admin/settings']);
  console.log(errors.length ? errors.join('\n') : 'NO ERRORS');
  await browser.close();
  process.exit(errors.length ? 1 : 0);
})();
