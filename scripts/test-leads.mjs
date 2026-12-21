import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { devices } from 'playwright';
import { build } from 'vite';
import { launchBrowser, serveDist } from './prerender.mjs';

process.env.VITE_ENABLE_LEAD_EVENTS = process.argv.includes('--events-off') ? 'false' : 'true';
const api = 'https://mock.ritzyard.invalid/api';
process.env.VITE_API_URL = api;
const root = fileURLToPath(new URL('../', import.meta.url));
const directory = fileURLToPath(new URL('../node_modules/.cache/ritzyard-lead-test', import.meta.url));
await build({root, mode: 'production', logLevel: 'warn', build: {outDir: directory, emptyOutDir: true}});
const server = await serveDist({capture: true, directory});
let browser;
try {
  const {origin} = server;
  browser = await launchBrowser();
  const page = await browser.newPage({...devices['Pixel 7'], locale: 'en-IN', serviceWorkers: 'block', reducedMotion: 'reduce'});
  page.setDefaultTimeout(15000);
  await page.addInitScript(() => {
    localStorage.setItem('hasVisitedBefore', 'true');
    localStorage.setItem('preferredLanguage', 'en');
    window.dataLayer = [];
  });
  let submissions = [];
  let rfqHealthProbes = null;
  await page.route('**/*', async (route) => {
    const request = route.request();
    const url = request.url();
    if (url.startsWith(`${origin}/`) && request.method() === 'GET') return route.continue();
    if (!url.startsWith(`${api}/`)) return route.abort();
    const headers = {'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type'};
    if (request.method() === 'OPTIONS') return route.fulfill({status: 204, headers});
    if (request.method() === 'GET') {
      if (url === `${api}/health` && rfqHealthProbes !== null) {
        rfqHealthProbes++;
        if (rfqHealthProbes === 1) return route.fulfill({status: 502, body: 'Bad Gateway'});
        return route.fulfill({headers, json: {success: true, ready: rfqHealthProbes > 2}});
      }
      return route.fulfill({headers, json: {success: true}});
    }
    if (request.method() !== 'POST' || ![`${api}/rfqs`, `${api}/material-inquiries`].includes(url)) return route.abort();
    submissions.push({url, body: request.postDataJSON(), healthProbes: rfqHealthProbes});
    if (rfqHealthProbes !== null && submissions.length === 1) return route.abort('connectionreset');
    const json = submissions.length === 1 ? {success: false, message: 'Mock rejection'} : {
      success: true, rfqNumber: 'MOCK-RFQ', data: {inquiryNumber: 'MOCK-INQUIRY'},
    };
    return route.fulfill({headers, json});
  });

  await page.goto(`${origin}/products/mild-steel`, {waitUntil: 'domcontentloaded'});
  await page.getByRole('link', {name: 'Request a material quote'}).click();
  await page.waitForURL('**/inquiry?category=mild-steel');
  await page.getByText(/Sourcing mild steel/).waitFor();
  await fillContact(page);
  await page.locator('#location').fill('Pune, Maharashtra');
  await page.locator('#material').click();
  await page.getByRole('option', {name: /TMT Bars/}).click();
  await page.locator('#quantity').fill('3.5');
  await page.locator('#inquiry-unit').click();
  await page.getByRole('option', {name: 'bars', exact: true}).click();
  await submitTwice(page.locator('form button[type="submit"]'), /Mock rejection/, /Inquiry Submitted!/, 'buyer_material_inquiry_accepted');
  assert(submissions.every(({url, body}) => url === `${api}/material-inquiries` && body.deliveryLocation === 'Pune, Maharashtra' && body.materials[0].quantity === 3.5 && body.materials[0].unit === 'bars'));

  submissions = [];
  await selectProduct();
  await page.locator('#cart-quantity').fill('12.5');
  await page.locator('#cart-unit').click();
  await page.getByRole('option', {name: 'kg', exact: true}).click();
  await page.getByRole('button', {name: 'Add to Cart'}).click();
  await page.waitForURL('**/rfq');
  await page.evaluate(() => {
    const cart = JSON.parse(sessionStorage.getItem('rfq_cart'));
    const {unit, ...legacyItem} = cart[0];
    sessionStorage.setItem('rfq_cart', JSON.stringify([...cart, legacyItem]));
  });
  await page.reload({waitUntil: 'domcontentloaded'});
  await page.getByText('12.5 kg', {exact: true}).waitFor();
  await page.getByText('12.5 MT', {exact: true}).waitFor();
  await page.getByRole('button', {name: 'Next', exact: true}).click();
  await fillContact(page);
  await page.locator('#company').fill('Test Buyer Company');
  await page.locator('#location').fill('Pune, Maharashtra');
  rfqHealthProbes = 0;
  await submitTwice(page.getByRole('button', {name: 'Submit RFQ'}), /could not confirm your RFQ was received/, /RFQ Submitted!/, 'buyer_rfq_accepted');
  assert.equal(submissions[0].healthProbes, 3, 'No RFQ was sent before the API reported readiness');
  checkRFQPayload(12.5, ['kg', 'MT']);

  rfqHealthProbes = null;
  submissions = [];
  await selectProduct();
  await page.getByRole('button', {name: 'Quick RFQ'}).click();
  const dialog = page.getByRole('dialog');
  await fillContact(dialog);
  await dialog.locator('#quick-rfq-quantity').fill('35');
  await dialog.locator('#quick-rfq-unit').click();
  await page.getByRole('option', {name: 'bars', exact: true}).click();
  await dialog.locator('#quick-rfq-location').fill('Pune, Maharashtra');
  await submitTwice(dialog.getByRole('button', {name: 'Submit RFQ'}), /Mock rejection/, /RFQ submitted!/, 'buyer_rfq_accepted');
  await dialog.waitFor({state: 'hidden'});
  checkRFQPayload(35, ['bars']);

  console.log(`Mobile buyer inquiry, cart RFQ and Quick RFQ passed (events ${process.env.VITE_ENABLE_LEAD_EVENTS === 'true' ? 'enabled' : 'disabled'}).`);

  async function selectProduct() {
    await page.goto(`${origin}/product/featured-1`, {waitUntil: 'domcontentloaded'});
    for (const field of ['brand', 'grade']) {
      await page.locator(`#${field}`).click();
      await page.getByRole('option').first().click();
    }
  }

  async function submitTwice(button, rejection, confirmation, event) {
    await button.click();
    await page.getByText(rejection).first().waitFor();
    assert.equal(submissions.length, 1);
    assert.deepEqual(await page.evaluate(() => window.dataLayer), []);
    await button.click();
    await page.getByText(confirmation).first().waitFor();
    assert.equal(submissions.length, 2);
    assert.deepEqual(await page.evaluate(() => window.dataLayer), process.env.VITE_ENABLE_LEAD_EVENTS === 'true' ? [{event}] : []);
  }

  function checkRFQPayload(quantity, units) {
    for (const {url, body} of submissions) {
      assert.equal(url, `${api}/rfqs`);
      assert.equal(body.location, 'Pune, Maharashtra');
      assert(body.items.every((item) => item.productId === 'featured-1' && item.quantity === quantity));
      assert.deepEqual(body.items.map((item) => item.unit), units);
    }
  }
} finally {
  try { await browser?.close(); } finally { await server.close(); }
}

async function fillContact(root) {
  for (const [id, value] of Object.entries({name: 'Test Buyer', email: 'buyer@example.test', phone: '9000000000'})) {
    await root.locator(`#${id}`).fill(value);
  }
}
