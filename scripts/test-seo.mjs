import assert from 'node:assert/strict';
import { launchBrowser, openBuiltPage, serveDist } from './prerender.mjs';

const site = 'https://ritzyard.com';
const categories = ['mild-steel', 'stainless-steel', 'construction-materials', 'electrical-materials'];
const server = await serveDist();
let browser;
try {
  const get = (path) => fetch(server.origin + path, {redirect: 'manual'});
  const sitemap = await get('/sitemap.xml');
  assert.equal(sitemap.status, 200);
  const sitemapText = await sitemap.text();
  const urls = [...sitemapText.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  const inventory = new Set(urls);
  assert.equal(inventory.size, urls.length);
  assert(await (await get('/robots.txt')).text().then((body) => body.includes(`Sitemap: ${site}/sitemap.xml`)));
  for (const path of ['/', '/products', '/inquiry', ...categories.map((slug) => `/products/${slug}`), '/product/featured-1']) {
    assert(inventory.has(site + path), `${path} missing from sitemap`);
  }

  for (const path of ['/rfq', '/login', '/forgot-password', '/reset-password', '/dashboard', '/my-orders', '/track-inquiry', '/track/mock-order', '/chat/mock-inquiry', '/milo']) {
    assert(!inventory.has(site + path));
    const response = await get(path);
    assert.equal(response.status, 200, path);
    assert.match(await response.text(), /name="robots" content="noindex/);
  }
  for (const path of ['/unrecognized-route', '/product/no-such-catalog-id', '/products/no-such-category', '/blog/999']) {
    const response = await get(path);
    assert.equal(response.status, 404, path);
    assert.match(await response.text(), /name="robots" content="noindex/);
  }
  for (const [path, destination] of [['/product/10', '/product/featured-1'], ['/material-inquiry', '/inquiry'], ['/get-quote', '/inquiry']]) {
    assert(!inventory.has(site + path));
    const response = await get(`${path}?category=mild-steel`);
    assert.equal(response.status, 308, path);
    assert.equal(response.headers.get('location'), `${destination}?category=mild-steel`);
  }

  browser = await launchBrowser();
  const staticPage = await browser.newPage({javaScriptEnabled: false, serviceWorkers: 'block'});
  const allowLocalGet = (route) => route.request().url().startsWith(`${server.origin}/`) && route.request().method() === 'GET' && !['fetch', 'xhr'].includes(route.request().resourceType()) ? route.continue() : route.abort();
  await staticPage.route('**/*', allowLocalGet);
  const titles = new Set();
  for (const url of urls) {
    const {origin, pathname, search, hash} = new URL(url);
    assert.equal(origin, site, url);
    assert.equal(search + hash, '', url);
    const response = await openBuiltPage(staticPage, server.origin + pathname);
    assert.equal(response.status(), 200, pathname);
    const head = await readPage(staticPage);
    assert.deepEqual(head.canonicals, [url]);
    assert(head.title && !titles.has(head.title), `${pathname}: missing or duplicate title`);
    titles.add(head.title);
    assert(head.description.length === 1 && head.description[0].trim());
    assert(!head.robots.includes('noindex'));
    assert(head.heading && head.content.length >= 50, `${pathname}: no content without JavaScript`);
    assert(head.schema.every((entry) => entry['@context'] === 'https://schema.org' && (entry['@type'] || entry['@graph']?.every((node) => node['@type']))));
    const entities = head.schema.flatMap((entry) => entry['@graph'] ?? [entry]);
    assert(entities.some((entry) => entry['@type'] === 'Organization' && new URL(entry.url).origin === site));
    assert(entities.some((entry) => entry['@type'] === 'WebSite' && new URL(entry.url).origin === site));
    if (pathname.startsWith('/product/')) {
      const product = head.schema.find((data) => data['@type'] === 'Product');
      assert(product?.name && product.url === url && product.image && !product.offers && !product.aggregateRating, pathname);
    }
    if (pathname.startsWith('/blog/')) {
      const article = head.schema.find((data) => data['@type'] === 'BlogPosting');
      assert(article?.headline && article.datePublished && article.mainEntityOfPage, pathname);
    }
    if (pathname.startsWith('/product/') || pathname.startsWith('/products/')) {
      const crumbs = head.schema.find((data) => data['@type'] === 'BreadcrumbList')?.itemListElement;
      assert(crumbs?.length >= 2 && crumbs.every((item, index) => item.name && item.position === index + 1), pathname);
    }
    if (pathname.startsWith('/products/')) {
      const links = await staticPage.locator('main a[href^="/product/"]').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('href')));
      assert(links.length && links.every((link) => inventory.has(site + link)), pathname);
    }
  }
  const browserPage = await browser.newPage({serviceWorkers: 'block'});
  await browserPage.addInitScript(() => {
    localStorage.setItem('hasVisitedBefore', 'true');
    localStorage.setItem('preferredLanguage', 'en');
  });
  await browserPage.route('**/*', allowLocalGet);
  for (const [path, canonical] of [['/products?category=electrical&search=cable', '/products'], ['/products/mild-steel', '/products/mild-steel']]) {
    await browserPage.goto(server.origin + path);
    await checkClientHead(browserPage, canonical);
  }
  const before = await browserPage.title();
  await browserPage.locator('main a[href="/inquiry?category=mild-steel"]').click();
  await checkClientHead(browserPage, '/inquiry');
  assert.notEqual(await browserPage.title(), before);
  assert(!(await readPage(browserPage)).schema.some((entry) => entry['@type'] === 'BreadcrumbList'));
  console.log(`SEO checks passed for ${urls.length} buyer URLs, redirects, 404s and noindex routes.`);
  if (process.argv.includes('--lab')) await compareInitialRendering(browser, allowLocalGet, ['/', '/products/mild-steel', '/product/featured-1', '/inquiry']);
} finally {
  try { await browser?.close(); } finally { await server.close(); }
}

async function checkClientHead(page, path) {
  await page.waitForFunction((expected) => document.head.dataset.seoReady === expected, path);
  const seo = await readPage(page);
  assert.deepEqual(seo.canonicals, [site + path]);
  assert.equal(seo.description.length, 1);
  assert(!seo.robots.includes('noindex'));
}

function readPage(page) {
  return page.evaluate(() => ({
    title: document.title,
    canonicals: Array.from(document.querySelectorAll('link[rel="canonical"]'), (element) => element.href),
    description: Array.from(document.querySelectorAll('meta[name="description"]'), (element) => element.content),
    robots: document.querySelector('meta[name="robots"]').content,
    heading: document.querySelector('#root h1, #root h2, #root [role="heading"]')?.textContent.trim(),
    content: document.getElementById('root').textContent.trim(),
    schema: Array.from(document.querySelectorAll('script[type="application/ld+json"]'), (element) => JSON.parse(element.textContent)),
  }));
}

async function compareInitialRendering(browser, allowLocalGet, paths) {
  const page = await browser.newPage({viewport: {width: 393, height: 852}, isMobile: true, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block'});
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setCPUThrottlingRate', {rate: 4});
  let withSnapshot;
  await page.route('**/*', async (route) => {
    if (route.request().isNavigationRequest() && route.request().url().startsWith(`${server.origin}/`)) {
      const url = withSnapshot ? route.request().url() : `${server.origin}/spa-shell.html`;
      return route.fulfill({response: await route.fetch({url})});
    }
    return allowLocalGet(route);
  });
  await page.addInitScript(() => {
    localStorage.setItem('hasVisitedBefore', 'true');
    localStorage.setItem('preferredLanguage', 'en');
    const lab = window.ritzyardLab = {lcp: 0, cls: 0};
    let first = -Infinity;
    let previous = -Infinity;
    let value = 0;
    new PerformanceObserver((list) => {
      lab.lcp = list.getEntries().at(-1)?.startTime ?? lab.lcp;
    }).observe({type: 'largest-contentful-paint', buffered: true});
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.hadRecentInput) continue;
        if (entry.startTime - previous >= 1000 || entry.startTime - first >= 5000) {
          first = entry.startTime;
          value = 0;
        }
        value += entry.value;
        previous = entry.startTime;
        lab.cls = Math.max(lab.cls, value);
      }
    }).observe({type: 'layout-shift', buffered: true});
  });
  console.log('Local mobile lab, 4× CPU slowdown, external requests blocked (SPA shell → prerender):');
  for (const path of paths) {
    const results = [];
    for (withSnapshot of [false, true]) {
      await page.goto(server.origin + path);
      await page.waitForFunction(() => window.ritzyardLab.lcp > 0);
      // Give the application time to finish replacing the initial markup and lay out images.
      await new Promise((done) => setTimeout(done, 1200));
      const {lcp, cls} = await page.evaluate(() => window.ritzyardLab);
      results.push(`${Math.round(lcp)} ms LCP, ${cls.toFixed(3)} CLS`);
    }
    console.log(`${path}: ${results.join(' → ')}`);
  }
}
