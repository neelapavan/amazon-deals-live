// 365-Day Autonomous Cloud Amazon India Trending Deals Agent (Runs 3x/day on GitHub Actions Ubuntu — Zero Laptop Needed!)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer-core';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SITE_DIR = path.join(ROOT, 'site');
const POSTERS_DIR = path.join(SITE_DIR, 'posters');
const STATE_FILE = path.join(SITE_DIR, 'deals-data.json');
fs.mkdirSync(POSTERS_DIR, { recursive: true });

const STORE_ID = process.env.AMAZON_STORE_ID || 'pavan1999087-21';
const CHROME = process.env.CHROME_BIN || (process.platform === 'win32' ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' : '/usr/bin/google-chrome-stable');
const GEMINI_KEY = (process.env.GEMINI_API_KEY || '').trim();
const PUBLIC_SITE_URL = process.env.PUBLIC_SITE_URL || 'https://neelapavan.github.io/amazon-deals-live';

const DEALS_PER_RUN = 5;
const MIN_PRICE_INR = 349; // Skip cheap ₹99-₹299 items so every sale earns meaningful ₹₹₹ commission!
const SEED_POSTED_ASINS = [
  'B0821PN8L4', 'B0FMDL81GS', 'B0GPN9R146', 'B098NS6PVG',
  'B07F8H9NYY', 'B0C7CD6S9F', 'B0CWGMLVRD', 'B078HC9V8B',
];
const SEED_TITLE_KEYS = [
  'presto garbage bags', 'oneplus nord buds', 'happi planet magic', 'ambrane unbreakable fast',
  'comfort morning fresh', 'vim bar superfast', 'godrej fab liquid', 'exo dishwash bar',
];
// Block Amazon's 0.5%-1% Smartphone trap, bullion, gift cards, and cheap household consumables!
const LOW_COMM_RE = /\b(smartphone|5g mobile|5g phone|iphone \d|galaxy s2|redmi note|gold coin|silver coin|gift card|e-gift|voucher|dishwash|detergent|garbage bag|trash bag|fabric conditioner|floor cleaner|toilet cleaner|soap|shampoo)\b/i;

// 90% Verified Live Amazon.in Electronics Sub-Categories + 10% Smart Kitchen Electronic Appliances
const CATEGORIES = [
  { name: 'TWS Earbuds & Headphones', url: 'https://www.amazon.in/gp/bestsellers/electronics/1388921031' },
  { name: 'Smartwatches & Wearable Tech', url: 'https://www.amazon.in/gp/bestsellers/electronics/11599648031' },
  { name: 'Keyboards, Mice & Input Devices', url: 'https://www.amazon.in/gp/bestsellers/computers/1375412031' },
  { name: 'Bluetooth Speakers & Home Audio', url: 'https://www.amazon.in/gp/bestsellers/electronics/1389335031' },
  { name: 'Car & Vehicle Electronics', url: 'https://www.amazon.in/gp/bestsellers/electronics/1389221031' },
  { name: 'Cameras, Webcams & Action Tech', url: 'https://www.amazon.in/gp/bestsellers/electronics/1388977031' },
  { name: 'Wi-Fi Routers & Networking Tech', url: 'https://www.amazon.in/gp/bestsellers/computers/1375427031' },
  { name: 'Laptop & Computer Accessories', url: 'https://www.amazon.in/gp/bestsellers/computers/1375248031' },
  { name: 'Chargers, Power & Tech Accessories', url: 'https://www.amazon.in/gp/bestsellers/electronics/1388867031' },
  { name: 'Kitchen & Home Smart Appliances (9% Comm)', url: 'https://www.amazon.in/gp/bestsellers/kitchen' },
];

function makeTitleKey(title) {
  const stop = new Set(['amazon', 'brand', 'with', 'pack', 'for', 'and', 'the', 'new', 'combo', 'set', 'upto', 'hours', 'free', 'refill', 'pouch', 'men', 'women', 'unisex']);
  const words = String(title || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length >= 3 && !stop.has(w) && !/^\d+$/.test(w));
  return words.slice(0, 3).join(' ');
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const readJson = (f, fb) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : fb);
const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

async function writeBilingualCopy(deal) {
  if (!GEMINI_KEY) {
    return {
      headlineTe: 'ప్రతి ఇంటికి కావాల్సిన అమెజాన్ బెస్ట్ సెల్లర్!',
      subEn: deal.title.slice(0, 56),
      bullets: ['Top Rated Bestseller', 'Verified Everyday Value'],
      captionHook: `🔥 ${deal.discount ? deal.discount + ' OFF ' : ''}Amazon Trending Deal!`,
    };
  }
  const prompt = `Write a catchy Bilingual (Telugu + English) deal highlight for an Amazon India trending product:
Product: ${deal.title}
Category: ${deal.category} (${deal.rating}★, ${deal.discount || deal.rank})
Return STRICT JSON:
{
  "headlineTe": "4-7 word conversational Telugu benefit headline!",
  "subEn": "5-8 word English value subtitle!",
  "bullets": ["Short feature 1", "Short feature 2"],
  "captionHook": "1-line Bilingual Telugu+English deal hook <= 80 chars (no URLs)"
}`;
  for (const mdl of ['gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-3.5-flash', 'gemini-2.5-flash', 'gemini-3.5-flash-lite', 'gemini-2.5-flash-lite']) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${mdl}:generateContent`, {
        method: 'POST',
        headers: { 'x-goog-api-key': GEMINI_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json' } }),
      });
      if (!r.ok) continue;
      const j = await r.json();
      return JSON.parse(j.candidates?.[0]?.content?.parts?.[0]?.text || '{}');
    } catch {}
  }
  return {
    headlineTe: 'ప్రతి ఇంటికి కావాల్సిన అమెజాన్ బెస్ట్ సెల్లర్!',
    subEn: deal.title.slice(0, 56),
    bullets: ['Top Rated Bestseller', 'Verified Everyday Value'],
    captionHook: `🔥 ${deal.discount ? deal.discount + ' OFF ' : ''}Amazon Trending Deal!`,
  };
}

const state = readJson(STATE_FILE, { deals: [], allPostedAsins: [], allTitleKeys: [], catIndex: 0 });
if (process.env.GITHUB_EVENT_NAME === 'schedule') {
  if (state.deals?.[0]?.postedAt) {
    const ageMs = Date.now() - Date.parse(state.deals[0].postedAt);
    if (ageMs >= 0 && ageMs < 2 * 3600 * 1000) {
      console.log(`Primary cron window already published a deal ${Math.round(ageMs / 60000)}m ago — backup tick exiting cleanly.`);
      process.exit(0);
    }
  }
  // Also skip if open Laptop already published an Instagram/Facebook Story within the last 2 hours!
  if (process.env.IG_BUSINESS_ID && process.env.FB_PAGE_ACCESS_TOKEN) {
    try {
      const stChk = await (await fetch(`https://graph.facebook.com/v21.0/${process.env.IG_BUSINESS_ID}/stories?fields=id,timestamp&access_token=${encodeURIComponent(process.env.FB_PAGE_ACCESS_TOKEN)}`)).json();
      const newestTs = stChk?.data?.[0]?.timestamp ? Date.parse(stChk.data[0].timestamp) : 0;
      if (newestTs && (Date.now() - newestTs) < 2 * 3600 * 1000) {
        console.log('Open laptop already published a clickable-sticker Story <2h ago — Cloud skipping duplicate slot.');
        process.exit(0);
      }
    } catch {}
  }
}

const postedSet = new Set([
  ...SEED_POSTED_ASINS,
  ...(state.deals || []).map((d) => d.asin),
  ...(state.allPostedAsins || []),
]);
const titleKeysSet = new Set([
  ...SEED_TITLE_KEYS,
  ...(state.deals || []).map((d) => makeTitleKey(d.title)).filter(Boolean),
  ...(state.allTitleKeys || []),
]);

// Also sync recent Facebook Page post messages so anything Laptop posted is never repeated by Cloud!
if (process.env.FB_PAGE_ID && process.env.FB_PAGE_ACCESS_TOKEN) {
  try {
    const fbp = await (await fetch(`https://graph.facebook.com/v21.0/${process.env.FB_PAGE_ID}/published_posts?limit=40&fields=message&access_token=${encodeURIComponent(process.env.FB_PAGE_ACCESS_TOKEN)}`)).json();
    for (const post of fbp.data || []) {
      for (const m of (post.message || '').matchAll(/\/dp\/([A-Z0-9]{10})/gi)) postedSet.add(m[1].toUpperCase());
    }
  } catch {}
}

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: [
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    '--disable-blink-features=AutomationControlled',
    '--allow-file-access-from-files',
  ],
});

const pickedDeals = [];
const sparePool = [];
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1366, height: 950 });
  await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36');
  await page.setExtraHTTPHeaders({ 'Accept-Language': 'en-IN,en-GB;q=0.9,en;q=0.8' });

  async function tryAcceptCandidate(fresh, catName) {
    if (postedSet.has(fresh.asin)) return false;
    await page.goto(`https://www.amazon.in/dp/${fresh.asin}`, { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(() => {});
    await sleep(2600);

    await page.evaluate(() => {
      for (const el of document.querySelectorAll('[id*="ssf"], [class*="ssf"], [id*="wishlist"], .maple-banner')) {
        el.style.display = 'none';
      }
    }).catch(() => {});

    const details = await page.evaluate(() => ({
      fullTitle: (document.querySelector('#productTitle')?.innerText || '').trim(),
      priceWhole: (document.querySelector('.a-price-whole')?.innerText || '').replace(/[^\d,]/g, '').trim(),
      discount: (document.querySelector('.savingsPercentage')?.innerText || '').trim(),
      reviews: (document.querySelector('#acrCustomerReviewText')?.innerText || '').trim(),
    })).catch(() => ({}));

    const finalTitle = details.fullTitle || fresh.title;
    if (LOW_COMM_RE.test(finalTitle)) return false;
    const numericPrice = parseInt(String(details.priceWhole || '0').replace(/,/g, ''), 10) || 0;
    if (numericPrice > 0 && numericPrice < MIN_PRICE_INR) return false;
    const tk = makeTitleKey(finalTitle);
    if (tk && titleKeysSet.has(tk)) return false;

    const imgHandle = await page.$('#landingImage, #imgTagWrapperId img');
    if (!imgHandle) return false;
    const rawProdPng = path.join(POSTERS_DIR, `prod_${fresh.asin}.png`);
    await imgHandle.screenshot({ path: rawProdPng });

    postedSet.add(fresh.asin);
    if (tk) titleKeysSet.add(tk);

    pickedDeals.push({
      asin: fresh.asin,
      category: catName.replace(/\s*\([^)]*\)/, ''),
      rank: fresh.rank,
      rating: fresh.rating,
      title: finalTitle,
      priceWhole: details.priceWhole,
      discount: details.discount,
      reviews: details.reviews,
      assocUrl: `https://www.amazon.in/dp/${fresh.asin}?tag=${encodeURIComponent(STORE_ID)}&linkCode=ll1`,
      rawProdPng,
    });
    console.log(`[Cloud Picked ${pickedDeals.length}/${DEALS_PER_RUN}] ${fresh.asin} | ${catName} | ₹${details.priceWhole || '?'} | ${finalTitle.slice(0, 52)}`);
    return true;
  }

  for (let off = 0; off < CATEGORIES.length && pickedDeals.length < DEALS_PER_RUN; off++) {
    const cat = CATEGORIES[((state.catIndex || 0) + off) % CATEGORIES.length];
    await page.goto(cat.url, { waitUntil: 'domcontentloaded', timeout: 45000 }).catch(() => {});
    await sleep(2800);

    const list = await page.evaluate(() => {
      const cards = [...document.querySelectorAll('[data-asin], #gridItemRoot')];
      const out = [];
      for (const c of cards) {
        const asin = c.getAttribute('data-asin') || c.querySelector('[data-asin]')?.getAttribute('data-asin') || (c.innerHTML.match(/\/dp\/([A-Z0-9]{10})/) || [])[1];
        if (!asin || asin.length !== 10) continue;
        const tEl = c.querySelector('a[href*="/dp/"] span div, ._cDEzb_p13n-sc-css-line-clamp-3_g3dy1, img[alt]');
        const title = (tEl?.getAttribute?.('alt') || tEl?.innerText || '').trim();
        if (!title || title.length < 10) continue;
        const rTxt = c.querySelector('span.a-icon-alt')?.textContent || '';
        const rating = parseFloat((rTxt.match(/([\d.]+)\s*out of 5/) || [])[1] || '4.3');
        if (rating < 4.0) continue;
        const rank = c.querySelector('.zg-bdg-text')?.textContent?.trim() || '#Trending';
        out.push({ asin, title, rating, rank });
      }
      return out;
    }).catch(() => []);

    const unique = [...new Map(list.map((x) => [x.asin, x])).values()];
    const candidates = unique.filter((x) => {
      if (postedSet.has(x.asin)) return false;
      if (LOW_COMM_RE.test(x.title)) return false;
      const tk = makeTitleKey(x.title);
      if (tk && titleKeysSet.has(tk)) return false;
      return true;
    });

    // Save extra candidates in sparePool so we ALWAYS hit 5/5 even if another page throttles!
    for (const extra of candidates.slice(1, 8)) sparePool.push({ item: extra, catName: cat.name });

    for (const fresh of candidates.slice(0, 3)) {
      if (await tryAcceptCandidate(fresh, cat.name)) break;
    }
  }

  // Pass 2 Guarantee: Fill any remaining slots up to DEALS_PER_RUN (5) from sparePool!
  for (const sp of sparePool) {
    if (pickedDeals.length >= DEALS_PER_RUN) break;
    await tryAcceptCandidate(sp.item, sp.catName);
  }

  if (!pickedDeals.length) throw new Error('No fresh trending Amazon products found');

  const newEntries = [];
  for (const picked of pickedDeals) {
    const copy = await writeBilingualCopy(picked);
    const posterRel = `posters/deal_${picked.asin}.jpg`;
    const posterFull = path.join(SITE_DIR, posterRel);
    const prodUrl = pathToFileURL(picked.rawProdPng).href;
    const offerBadge = picked.discount ? `🔥 ${picked.discount} OFF DEAL!` : `🏆 ${picked.rank} BESTSELLER`;
    const priceText = picked.priceWhole ? `₹${picked.priceWhole} (Check Live Offer 👇)` : 'Check Live Offer 👇';

    const posterHtml = `<!DOCTYPE html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Telugu:wght@700;800&family=Poppins:wght@700;800&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{width:1080px;height:1920px;overflow:hidden;background:radial-gradient(circle at 50% 32%,#232f3e 0%,#131921 72%,#0b0f14 100%);font-family:'Poppins','Noto Sans Telugu',sans-serif;color:#fff;position:relative}
.top-bar{position:absolute;top:114px;left:50%;transform:translateX(-50%);background:linear-gradient(90deg,#ff9900,#ff6600);color:#111;padding:14px 40px;border-radius:999px;font-weight:800;font-size:28px;white-space:nowrap}
.head-te{position:absolute;top:202px;left:56px;right:56px;text-align:center;font-family:'Noto Sans Telugu',sans-serif;font-weight:800;font-size:48px;line-height:1.26;color:#ffd84d}
.head-en{position:absolute;top:330px;left:64px;right:64px;text-align:center;font-weight:700;font-size:30px;color:#e8f1f8}
.card{position:absolute;top:415px;left:74px;width:932px;height:955px;background:#ffffff;border-radius:44px;box-shadow:0 30px 80px rgba(0,0,0,0.65);display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:44px 48px;border:5px solid #ff9900}
.badge-offer{position:absolute;top:-26px;right:38px;background:linear-gradient(135deg,#cc0c39,#a30629);color:#fff;font-weight:800;font-size:30px;padding:12px 30px;border-radius:999px}
.badge-rate{position:absolute;top:-26px;left:38px;background:#232f3e;color:#ffd84d;border:3px solid #ff9900;font-weight:800;font-size:28px;padding:10px 26px;border-radius:999px}
.prod-img-wrap{width:100%;height:640px;display:flex;align-items:center;justify-content:center;margin-top:20px}
.prod-img-wrap img{max-width:92%;max-height:610px;object-fit:contain}
.prod-title{color:#131921;font-weight:700;font-size:28px;line-height:1.35;text-align:center;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;width:100%}
.price-pill{margin-top:12px;background:#fff4e0;border:3px solid #ff9900;color:#b12704;font-weight:800;font-size:36px;padding:10px 36px;border-radius:20px}
.bullets{position:absolute;top:1410px;left:74px;right:74px;display:flex;gap:22px;justify-content:center}
.b-chip{background:rgba(255,255,255,0.1);border:2px solid rgba(255,153,0,0.6);border-radius:20px;padding:14px 26px;font-weight:700;font-size:26px;color:#ffd84d}
.cta{position:absolute;bottom:135px;left:64px;right:64px;background:linear-gradient(90deg,#ffd814,#ffa41c);color:#111;border-radius:30px;padding:24px 30px;text-align:center}
.cta-t1{font-family:'Noto Sans Telugu',sans-serif;font-weight:800;font-size:36px}
.cta-t2{font-weight:800;font-size:25px;color:#232f3e;margin-top:6px}
.disc{position:absolute;bottom:68px;left:0;right:0;text-align:center;font-size:21px;color:rgba(255,255,255,0.65)}
</style></head><body>
  <div class="top-bar">🛒 AMAZON INDIA TRENDING FIND</div>
  <div class="head-te">${esc(copy.headlineTe)}</div>
  <div class="head-en">${esc(copy.subEn)}</div>
  <div class="card">
    <div class="badge-rate">⭐ ${esc(picked.rating)}★ ${esc(picked.rank)}</div>
    <div class="badge-offer">${esc(offerBadge)}</div>
    <div class="prod-img-wrap"><img src="${prodUrl}"/></div>
    <div class="prod-title">${esc(picked.title)}</div>
    <div class="price-pill">${esc(priceText)}</div>
  </div>
  <div class="bullets">
    ${(copy.bullets || []).slice(0, 2).map((b) => `<div class="b-chip">✅ ${esc(b)}</div>`).join('')}
  </div>
  <div class="cta">
    <div class="cta-t1">కింద ఉన్న Amazon లింక్ క్లిక్ చేసి ఆఫర్ చూడండి!</div>
    <div class="cta-t2">🔗 amazon.in/dp/${esc(picked.asin)}?tag=${esc(STORE_ID)}</div>
  </div>
  <div class="disc">#AmazonFinds #TrendingDeals #ad (Amazon Associate Link)</div>
</body></html>`;

    const tmpCardHtml = path.join(POSTERS_DIR, `_tmp_${picked.asin}.html`);
    fs.writeFileSync(tmpCardHtml, posterHtml, 'utf8');
    const cardPage = await browser.newPage();
    await cardPage.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });
    await cardPage.goto(pathToFileURL(tmpCardHtml).href, { waitUntil: 'networkidle0', timeout: 30000 }).catch(() => {});
    await cardPage.evaluate(() => document.fonts.ready);
    await cardPage.screenshot({ path: posterFull, type: 'jpeg', quality: 91 });
    await cardPage.close();
    try { fs.unlinkSync(tmpCardHtml); fs.unlinkSync(picked.rawProdPng); } catch {}

    newEntries.push({
      asin: picked.asin,
      category: picked.category,
      rank: picked.rank,
      rating: picked.rating,
      title: picked.title,
      priceWhole: picked.priceWhole,
      discount: picked.discount,
      headlineTe: copy.headlineTe,
      subEn: copy.subEn,
      captionHook: copy.captionHook,
      assocUrl: picked.assocUrl,
      posterRel,
      posterFull,
      posterPublicUrl: `${PUBLIC_SITE_URL}/${posterRel}`,
      postedAt: new Date().toISOString(),
    });
  }

  const updatedDeals = [...newEntries, ...(state.deals || [])];
  for (const old of updatedDeals.slice(60)) {
    const oldP = path.join(SITE_DIR, old.posterRel || '');
    if (fs.existsSync(oldP)) { try { fs.unlinkSync(oldP); } catch {} }
  }
  state.deals = updatedDeals.slice(0, 60);
  state.allPostedAsins = [...postedSet].slice(-5000);
  state.allTitleKeys = [...titleKeysSet].slice(-5000);
  state.catIndex = ((state.catIndex || 0) + pickedDeals.length) % CATEGORIES.length;
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2) + '\n', 'utf8');

  const istStr = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
  const cardsMarkup = state.deals.map((d) => `
    <a class="deal-card" href="${esc(d.assocUrl)}" target="_blank" rel="noopener sponsored">
      <div class="poster-wrap"><img src="${esc(d.posterRel)}" alt="${esc(d.title)}" loading="lazy"/></div>
      <div class="deal-body">
        <div class="cat-row"><span class="cat">${esc(d.category)}</span><span class="rate">⭐ ${esc(d.rating)}★ ${esc(d.discount || d.rank)}</span></div>
        <div class="te-hook">${esc(d.headlineTe)}</div>
        <div class="title">${esc(d.title)}</div>
        <div class="buy-btn">🛒 View Live Deal on Amazon ${d.priceWhole ? `(₹${esc(d.priceWhole)})` : ''} →</div>
      </div>
    </a>`).join('\n');

  const indexHtml = `<!DOCTYPE html><html lang="te"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Today's Trending Amazon India Deals 🔥 | Daily Curated Bestsellers</title>
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Telugu:wght@700;800&family=Poppins:wght@500;700;800&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{background:#0f141a;color:#fff;font-family:'Poppins','Noto Sans Telugu',sans-serif;padding-bottom:60px}
header{background:linear-gradient(135deg,#131921,#232f3e);border-bottom:3px solid #ff9900;padding:24px 18px;text-align:center}
header h1{font-size:24px;font-weight:800;color:#ffd84d}
header p{font-size:13px;color:#cbd5e1;margin-top:6px}
.grid{max-width:1120px;margin:24px auto;padding:0 16px;display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:22px}
.deal-card{background:#1a222d;border:1px solid rgba(255,153,0,0.35);border-radius:20px;overflow:hidden;text-decoration:none;color:#fff;display:flex;flex-direction:column;transition:transform .18s}
.deal-card:hover{transform:translateY(-4px);border-color:#ff9900}
.poster-wrap img{width:100%;display:block}
.deal-body{padding:16px;display:flex;flex-direction:column;gap:8px;flex:1}
.cat-row{display:flex;justify-content:space-between;font-size:12px;font-weight:700;color:#ff9900}
.te-hook{font-family:'Noto Sans Telugu',sans-serif;font-size:17px;font-weight:800;color:#ffd84d;line-height:1.3}
.title{font-size:13px;color:#e2e8f0;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.buy-btn{margin-top:auto;background:linear-gradient(90deg,#ffd814,#ffa41c);color:#111;text-align:center;font-weight:800;padding:12px;border-radius:12px;font-size:14px}
footer{text-align:center;font-size:12px;color:#94a3b8;padding:24px 16px}
</style></head><body>
<header>
  <h1>🔥 Today's Trending Amazon India Bestsellers</h1>
  <p>Auto-updated 3× Daily (${esc(istStr)} IST) • 5 Fresh Curated Deals Every Batch</p>
</header>
<main class="grid">${cardsMarkup}</main>
<footer>As an Amazon Associate I earn from qualifying purchases (#ad). Prices and availability are accurate as of the time posted and subject to change on Amazon.in.</footer>
</body></html>`;

  fs.writeFileSync(path.join(SITE_DIR, 'index.html'), indexHtml, 'utf8');
  console.log(`Cloud Batch Ready (${newEntries.length} fresh deals): ${newEntries.map((x) => x.asin).join(', ')}`);

  // Publish all 5 fresh deals to Facebook Page + Facebook 24h Status + Instagram 24h Status ONLY (NEVER Instagram Feed Posts!)
  for (const dealEntry of newEntries) {
    const captionText = `${dealEntry.captionHook}\n👉 ${dealEntry.assocUrl}\n#AmazonFinds #TrendingDeals #ad`;

    if (process.env.FB_PAGE_ID && process.env.FB_PAGE_ACCESS_TOKEN) {
      try {
        const fd = new FormData();
        fd.append('source', new Blob([fs.readFileSync(dealEntry.posterFull)], { type: 'image/jpeg' }), `deal_${dealEntry.asin}.jpg`);
        fd.append('message', captionText);
        fd.append('access_token', process.env.FB_PAGE_ACCESS_TOKEN);
        const fbRes = await fetch(`https://graph.facebook.com/v21.0/${process.env.FB_PAGE_ID}/photos`, { method: 'POST', body: fd });
        console.log(`[${dealEntry.asin}] Facebook Page Post HTTP:`, fbRes.status);
      } catch (e) { console.warn('FB Page Feed warn:', e.message); }

      try {
        const fdUnpub = new FormData();
        fdUnpub.append('source', new Blob([fs.readFileSync(dealEntry.posterFull)], { type: 'image/jpeg' }), `story_${dealEntry.asin}.jpg`);
        fdUnpub.append('published', 'false');
        fdUnpub.append('access_token', process.env.FB_PAGE_ACCESS_TOKEN);
        const upRes = await fetch(`https://graph.facebook.com/v21.0/${process.env.FB_PAGE_ID}/photos?fields=id,images`, { method: 'POST', body: fdUnpub });
        if (upRes.ok) {
          const upJson = await upRes.json();
          const stRes = await fetch(`https://graph.facebook.com/v21.0/${process.env.FB_PAGE_ID}/photo_stories`, {
            method: 'POST',
            body: new URLSearchParams({ photo_id: upJson.id, access_token: process.env.FB_PAGE_ACCESS_TOKEN }),
          });
          console.log(`[${dealEntry.asin}] Facebook 24h Story HTTP:`, stRes.status);

          // STRICT USER RULE: NEVER publish Instagram Feed Posts — ONLY 24-hour Instagram Stories (media_type: 'STORIES')!
          if (process.env.IG_BUSINESS_ID && upJson.images?.[0]?.source) {
            const cStory = await fetch(`https://graph.facebook.com/v21.0/${process.env.IG_BUSINESS_ID}/media`, {
              method: 'POST',
              body: new URLSearchParams({ image_url: upJson.images[0].source, media_type: 'STORIES', access_token: process.env.FB_PAGE_ACCESS_TOKEN }),
            });
            if (cStory.ok) {
              const { id: storyCreationId } = await cStory.json();
              await sleep(4500);
              const pStory = await fetch(`https://graph.facebook.com/v21.0/${process.env.IG_BUSINESS_ID}/media_publish`, {
                method: 'POST',
                body: new URLSearchParams({ creation_id: storyCreationId, access_token: process.env.FB_PAGE_ACCESS_TOKEN }),
              });
              console.log(`[${dealEntry.asin}] Instagram 24h Story ONLY HTTP:`, pStory.status);
            }
          }
        }
      } catch (e) { console.warn('Story publish warn:', e.message); }
    }
  }

  if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHANNEL_ID) {
    try {
      const tgRes = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendPhoto`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: process.env.TELEGRAM_CHANNEL_ID,
          photo: dealEntry.posterPublicUrl,
          caption: captionText,
          reply_markup: { inline_keyboard: [[{ text: '🛒 View Deal on Amazon India', url: dealEntry.assocUrl }]] },
        }),
      });
      console.log('Telegram Channel Cloud Post HTTP:', tgRes.status);
    } catch (e) { console.warn('Telegram Cloud warn:', e.message); }
  }
} finally {
  await browser.close().catch(() => {});
}
