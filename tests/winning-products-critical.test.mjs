import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const policy = require('../.tmp-winning-tests/lib/winning-products-policy.js');
const sync = require('../.tmp-winning-tests/lib/services/winning-products-sync.js');
const china = require('../.tmp-winning-tests/lib/services/china-winning-products-sheet.js');
const main = require('../.tmp-winning-tests/lib/services/winning-products-sheet.js');
const image = require('../.tmp-winning-tests/lib/winning-product-image.js');
const recovery = require('../.tmp-winning-tests/lib/services/winning-image-recovery.js');
const validation = require('../.tmp-winning-tests/lib/services/winning-image-validation.js');
const favoritesTypes = require('../.tmp-winning-tests/lib/favorites/types.js');
const fs = require('node:fs');

let passed = 0;
const check = (name, fn) => { fn(); passed++; console.log('ok -', name); };
const acheck = async (name, fn) => { await fn(); passed++; console.log('ok -', name); };

// Paywall redaction / favorites
check('free main teaser redacts paid links and reason', () => {
  const out = policy.redactWinningProductForTeaser({ id:'1', title:'A', landing_url:'https://x.test', library_url:'https://facebook.com/ads/library/?id=1', ads_spy_url:'https://spy.test', win_reason:'secret' });
  assert.equal(out.landing_url, null); assert.equal(out.library_url, null);
  assert.equal(out.ads_spy_url, null); assert.equal(out.win_reason, null); assert.equal(out.title, 'A');
});
check('free china/favorite redacts source, paid keeps it', () => {
  assert.equal(policy.redactChinaProductForTeaser({source_1688:'https://detail.1688.com/offer/1.html'}).source_1688, null);
  assert.equal(policy.sanitizeWinningFavoriteData({product_kind:'china',source_1688:'https://x.test'}, false).source_1688, null);
  assert.equal(policy.sanitizeWinningFavoriteData({product_kind:'ads',landing_url:'https://x.test'}, true).landing_url, 'https://x.test');
});
check('private cache headers never public', () => {
  assert.match(policy.WINNING_PRIVATE_CACHE_HEADERS['Cache-Control'], /private/);
  assert.match(policy.WINNING_PRIVATE_CACHE_HEADERS['Cache-Control'], /no-store/);
  assert.doesNotMatch(policy.WINNING_PRIVATE_CACHE_HEADERS['Cache-Control'], /public|s-maxage/);
});

// China status
check('Có (ít) is sold=true level=low; unknown explicit', () => {
  assert.deepEqual(policy.parseSoldInVn('Có (ít)'), {sold_in_vn:true,sold_in_vn_label:'Có (ít)',sold_in_vn_level:'low'});
  assert.equal(policy.parseSoldInVn('Có').sold_in_vn, true);
  assert.equal(policy.parseSoldInVn('Không').sold_in_vn, false);
  assert.deepEqual(policy.parseSoldInVn('Chưa rõ'), {sold_in_vn:null,sold_in_vn_label:'Chưa rõ',sold_in_vn_level:'unknown'});
});

// Placeholder / href protocol
check('placeholder landing/price null and unsafe href rejected', () => {
  assert.equal(policy.safeHttpUrl('Không có landing', {rejectFacebookRoot:true}), null);
  assert.equal(policy.safeHttpUrl('https://www.facebook.com/', {rejectFacebookRoot:true}), null);
  assert.equal(policy.safeHttpUrl('javascript:alert(1)'), null);
  assert.equal(policy.placeholderToNull('không lấy được'), null);
  assert.equal(policy.safeHttpUrl('https://example.com/a'), 'https://example.com/a');
});

// CSV row numbers incl blank + XML entities + worksheet gid
check('CSV preserves original row numbers across blank row', () => {
  const rows = sync.parseCSVRows('h1,h2\r\nA,1\r\n\r\nB,2');
  assert.deepEqual(rows.map(r=>[r.rowNumber,r.blank,r.cells[0]]), [[1,false,'h1'],[2,false,'A'],[3,true,''],[4,false,'B']]);
});
check('IMAGE formula decodes &amp; and maps by sheet row', () => {
  const xml = '<c r="E2"><f>IMAGE(&quot;https://img.test/a.jpg?x=1&amp;y=2&quot;)</f></c><c r="E4"><f>IMAGE(&quot;https://img.test/b.jpg&quot;,1)</f></c>';
  const map = china.extractImageFormulaMapFromXml(xml, 'E');
  assert.equal(map.get(2), 'https://img.test/a.jpg?x=1&y=2');
  assert.equal(map.get(4), 'https://img.test/b.jpg');
  assert.equal(sync.columnLetter(27), 'AB');
});
check('worksheet resolved by gid/sheetId, not sheet1 assumption', () => {
  const wb = '<workbook><sheets><sheet name="A" sheetId="0" r:id="rId1"/><sheet name="B" sheetId="123" r:id="rId2"/></sheets></workbook>';
  const rels = '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="worksheets/sheet9.xml"/></Relationships>';
  assert.deepEqual(china.resolveWorksheetPath(wb, rels, '123'), {path:'xl/worksheets/sheet9.xml',fallback:false});
});

// Product image URL normalization / fallback candidates
check('Pancake double-slash colon URL preserved, single-slash is fallback', () => {
  const url = 'https://content.pancake.vn/web-media-264//14/00/b9/ea/758d156c315a050a744ee786242f42df6ad8dedad5bc10bdeb373e57-w:750-h:750-l:62265-t:image/jpeg.jpg';
  const candidates = image.winningImageCandidates(url);
  assert.equal(candidates[0], url);
  assert.equal(candidates[1], url.replace('/web-media-264//','/web-media-264/'));
});
check('image candidates reject Library HTML, upgrade http fallback, dedupe', () => {
  assert.deepEqual(image.winningImageCandidates('https://www.facebook.com/ads/library/?id=1'), []);
  assert.deepEqual(
    image.winningImageCandidates('http://img.test/a.jpg?x=1&amp;y=2','http://img.test/a.jpg?x=1&y=2'),
    ['http://img.test/a.jpg?x=1&y=2','https://img.test/a.jpg?x=1&y=2']
  );
  assert.equal(image.normalizeWinningImageUrl('//cdn.test/a.jpg'), 'https://cdn.test/a.jpg');
  assert.equal(image.normalizeWinningImageUrl('https://cdn.test/a.mp4'), null);
  assert.equal(image.normalizeWinningImageUrl('https://hn.bephoa.vn/assets/mon-an/thumbs/a.jpg'), 'https://hn.bephoa.vn/assets/mon-an/thumbs/a.jpg');
  assert.equal(policy.safeHttpUrl('https://pdpgenerator-cdn.amorepacific.com/gen/assets/a.png'), 'https://pdpgenerator-cdn.amorepacific.com/gen/assets/a.png');
});
check('empty Bing ImgRaw and Lookaside HTML are rejected, valid Bing kept', () => {
  assert.equal(image.normalizeWinningImageUrl('https://th.bing.com/th/id/R.a62c298f93142fd5cf3e31f0a237286d?pid=ImgRaw&r=0'), null);
  assert.equal(image.normalizeWinningImageUrl('https://lookaside.fbsbx.com/lookaside/crawler/media/?media_id=1'), null);
  assert.equal(
    image.normalizeWinningImageUrl('https://th.bing.com/th/id/OIP.abc?w=223&h=229&pid=1.7'),
    'https://th.bing.com/th/id/OIP.abc?w=223&h=229&pid=1.7'
  );
  assert.deepEqual(
    image.winningImageCandidates(
      'https://th.bing.com/th/id/R.dead?pid=ImgRaw&r=0',
      'https://content.pancake.vn/web-media-264//a-w:750-h:750.jpg'
    ),
    ['https://content.pancake.vn/web-media-264//a-w:750-h:750.jpg',
     'https://content.pancake.vn/web-media-264/a-w:750-h:750.jpg']
  );
  assert.equal(image.hasUsableWinningImageDimensions(0, 0), false);
  assert.equal(image.hasUsableWinningImageDimensions(750, 0), false);
  assert.equal(image.hasUsableWinningImageDimensions(750, 750), true);
});
check('China VSTACK array IMAGE formula expands to every row', () => {
  const xml = [
    '<c r="E1" t="s"><v>0</v></c>',
    '<c r="E2"><f>IMAGE(&quot;https://img.test/first.jpg&quot;)</f></c>',
    '<c r="E3"><f t="array" ref="E3:E5">VSTACK(IMAGE(&quot;https://img.test/a.jpg&quot;),IMAGE(&quot;https://img.test/b.jpg&quot;),IMAGE(&quot;https://img.test/c.jpg&quot;))</f></c>',
    '<c r="E4"/><c r="E5"/>',
  ].join('');
  const map = china.extractImageFormulaMapFromXml(xml, 'E');
  assert.equal(map.get(2), 'https://img.test/first.jpg');
  assert.equal(map.get(3), 'https://img.test/a.jpg');
  assert.equal(map.get(4), 'https://img.test/b.jpg');
  assert.equal(map.get(5), 'https://img.test/c.jpg');
});

// Refresh token + rate limiter
check('refresh token timing-safe compare and rate limit', () => {
  assert.equal(policy.timingSafeTokenEqual('secret','secret'), true);
  assert.equal(policy.timingSafeTokenEqual('wrong','secret'), false);
  const limiter = new policy.FixedWindowRateLimiter(2, 60000);
  assert.equal(limiter.check('ip', 1000).allowed, true);
  assert.equal(limiter.check('ip', 1000).allowed, true);
  assert.equal(limiter.check('ip', 1000).allowed, false);
});

// Service single-flight + stale fallback + diagnostics (mock fetch)
const mainCsv = [
  'Tên Hàng,Link Library,Link Landing,Ảnh Sản Phẩm,Giá Sản Phẩm,Bao Nhiêu ADS Chạy,Tổng Số Ngày Chạy,Ngày quét,Thị trường chạy,Link Đến ADS SPY TOOL (nếu có),Tên PAGE,Lý do WIN,Dạng chạy,Link Ảnh/Video',
  'Teaser,https://facebook.com/ads/library/?id=1,Không có landing,https://img.test/a.jpg,không lấy được,3,5 ngày,23/12/2026,Việt Nam,https://spy.test,Page,Win,Landing,https://img.test/a.jpg',
  ',https://facebook.com/ads/library/?id=2,https://landing.test,https://img.test/b.jpg,100k,2,3 ngày,23/12/2026,Việt Nam,,Page,Win,Landing,',
  'No Image,https://facebook.com/ads/library/?id=3,https://landing2.test,,200k,2,3 ngày,23/12/2026,Việt Nam,,Page,Win,Landing,',
].join('\r\n');
let fetchCalls = 0;
let failFetch = false;
global.fetch = async (url) => {
  fetchCalls++;
  await new Promise(r => setTimeout(r, 20));
  if (failFetch) throw new Error('google down');
  return { ok:true, status:200, text: async()=>mainCsv, arrayBuffer: async()=>new ArrayBuffer(0) };
};
await acheck('main refresh single-flight, diagnostics, placeholder null, missing image accepted', async () => {
  const [a,b] = await Promise.all([
    main.getWinningProductsSnapshot({forceRefresh:true}),
    main.getWinningProductsSnapshot({forceRefresh:true}),
  ]);
  assert.equal(fetchCalls, 1);
  assert.equal(a.items.length, 2);
  assert.equal(a.items[0].landing_url, null);
  assert.equal(a.items[0].price, null);
  assert.equal(a.items[1].thumbnail, null);
  assert.equal(a.meta.diagnostics.source_rows, 3);
  assert.equal(a.meta.diagnostics.accepted_rows, 2);
  assert.equal(a.meta.diagnostics.rejected_rows, 1);
  assert.equal(a.meta.diagnostics.missing_thumbnail_rows, 1);
  assert.ok(a.meta.synced_at && a.meta.source_hash);
  assert.equal(b.meta.source_hash, a.meta.source_hash);
});

await acheck('main list hides no-image product; stats/pagination/teaser after image filter', async () => {
  delete process.env.INTERNAL_API_TOKEN;
  const list = await main.getWinningProductsList({page:1, limit:24});
  assert.deepEqual(list.items.map(i=>i.title), ['Teaser']);
  assert.equal(list.pagination.total, 1);
  assert.equal(list.stats.total, 1);
  assert.equal(list.stats.vn_count, 1);
  assert.equal(list.meta.image_filter.hidden_no_image, 1);
  assert.equal(list.meta.image_filter.total_before_image_filter, 2);
  assert.equal(list.meta.image_filter.total_visible, 1);
  assert.match(Object.keys(list.meta.image_filter.reasons)[0], /image_recovery_failed/);
  const teaser = await main.getWinningProductsList({page:1, limit:1});
  assert.equal(teaser.items[0].title, 'Teaser');
  assert.ok(teaser.items[0].thumbnail);
  const searchHidden = await main.getWinningProductsList({q:'No Image'});
  assert.equal(searchHidden.items.length, 0);
  assert.equal(searchHidden.pagination.total, 0);
});
await acheck('main recovered image is included; unrecovered detail is hidden', async () => {
  recovery.clearWinningImageRecoveryCacheForTests();
  validation.clearWinningImageValidationCacheForTests();
  validation.seedWinningImageValidationForTests('https://r2.test/no-image.jpg','valid','image_magic');
  process.env.INTERNAL_API_TOKEN = 'test-token';
  process.env.SEARCH_API_URL = 'https://api.test';
  const sheetFetch = global.fetch;
  global.fetch = async (url, init) => {
    if (String(url).includes('r2.test')) {
      return { status:200, headers:{get:(k)=>k.toLowerCase()==='content-type'?'image/jpeg':null}, body:null, arrayBuffer: async()=>new Uint8Array([0xff,0xd8,0xff,0xe0,0,16]).buffer };
    }
    if (String(url).includes('/api/ads/search')) {
      return { status:200, json: async()=>({success:true,data:[{page_name:'Page',headline:'No Image',thumbnail_r2:'https://r2.test/no-image.jpg'}]}) };
    }
    return sheetFetch(url, init);
  };
  const list = await main.getWinningProductsList({page:1, limit:24});
  assert.deepEqual(list.items.map(i=>i.title).sort(), ['No Image','Teaser']);
  assert.equal(list.stats.total, 2);
  assert.equal(list.meta.image_filter.hidden_no_image, 0);
  delete process.env.INTERNAL_API_TOKEN;
  recovery.clearWinningImageRecoveryCacheForTests();
  assert.equal(await main.getWinningProductDetail('x', 'No Image'), null);
});
check('image filter: dead Bing excluded, recovered/Pancake included; favorites require image', () => {
  const out = image.filterWinningProductsWithImages([
    {title:'Áo dài Tết mẹ và bé gấm Thọ', thumbnail:'https://th.bing.com/th/id/R.a62c298f93142fd5cf3e31f0a237286d?pid=ImgRaw&r=0', image_recovery_status:'failed', image_recovery_reason:'backend_search_not_found'},
    {title:'Bộ len lông thỏ cho bé', thumbnail_r2:'https://r2.test/bo-len.jpg', image_recovery_status:'recovered'},
    {title:'Pancake', thumbnail:'https://content.pancake.vn/web-media-264//a-w:750-h:750.jpg'},
  ]);
  assert.deepEqual(out.items.map(i=>i.title), ['Bộ len lông thỏ cho bé','Pancake']);
  assert.equal(out.summary.hidden_no_image, 1);
  assert.equal(favoritesTypes.validateFavoriteData('winning_product', {title:'Dead', thumbnail:'https://th.bing.com/th/id/R.dead?pid=ImgRaw'}), false);
  assert.equal(favoritesTypes.validateFavoriteData('winning_product', {title:'Ok', thumbnail:'https://img.test/a.jpg'}), true);
});
check('client cards hide entirely when all image candidates fail', () => {
  const productCard = fs.readFileSync('components/winning-products/product-card.tsx','utf8');
  const chinaCard = fs.readFileSync('components/winning-products/china-product-card.tsx','utf8');
  const productImage = fs.readFileSync('components/winning-products/product-image.tsx','utf8');
  assert.match(productImage, /onAllCandidatesFailed/);
  assert.match(productCard, /onAllCandidatesFailed=\{\(\) => setImageFailed\(true\)\}/);
  assert.match(chinaCard, /onAllCandidatesFailed=\{\(\) => setImageFailed\(true\)\}/);
  assert.match(productCard, /if \(imageFailed \|\| !imageKey\) return null/);
  assert.match(chinaCard, /if \(imageFailed \|\| !imageKey\) return null/);
});

await acheck('failed refresh preserves stale fallback', async () => {
  failFetch = true;
  const snap = await main.getWinningProductsSnapshot({forceRefresh:true});
  assert.equal(snap.items.length, 2);
  assert.equal(snap.meta.stale, true);
  assert.match(snap.meta.refresh_error, /google down/);
});

// China service: blank row before product, Có (ít), missing image accepted, diagnostics.
// XLSX fetch returns invalid zip -> warning, thumbnail null but row accepted.
const chinaCsv = [
  'Tên Hàng,Số lượt bán tại TQ,Tỷ lệ mua lại,Tình trạng bán ở Vnam (trả lời Có/Không),Ảnh Sản Phẩm,Giá Sản Phẩm tại TQ,Giá nhập ước tính,Giá bán tại VN ước tính,Ngày quét,Thời điểm bắt đầu bán,Nguồn trên 1688',
  'SP ít,10.000+,12%,Có (ít),https://content.pancake.vn/web-media-264//a-w:750-h:750.jpg,¥4.66,23.000đ,69.000đ,23/12/2026,2026/01,https://detail.1688.com/offer/123.html | shop',
  '',
  ',100,10%,Không,,¥1,10.000đ,20.000đ,23/12/2026,2026/01,note',
  'SP chưa,100,10%,Không,,¥1,10.000đ,20.000đ,23/12/2026,2026/01,note',
].join('\r\n');
global.fetch = async (url) => {
  if (String(url).includes('format=xlsx')) return { ok:true, status:200, arrayBuffer: async()=>new TextEncoder().encode('not-zip').buffer, text: async()=>'' };
  return { ok:true, status:200, text: async()=>chinaCsv, arrayBuffer: async()=>new ArrayBuffer(0) };
};
await acheck('china Có (ít), blank-row diagnostics, missing image hidden from list, source parsed', async () => {
  const snap = await china.getChinaWinningProductsSnapshot({forceRefresh:true});
  assert.equal(snap.items.length, 2);
  assert.equal(snap.items[0].sold_in_vn, true);
  assert.equal(snap.items[0].sold_in_vn_level, 'low');
  assert.match(snap.items[0].thumbnail, /content\.pancake\.vn/);
  assert.equal(snap.items[0].source_1688, 'https://detail.1688.com/offer/123.html');
  assert.equal(snap.meta.diagnostics.source_rows, 3);
  assert.equal(snap.meta.diagnostics.blank_rows, 1);
  assert.equal(snap.meta.diagnostics.rejected_rows, 1);
  assert.equal(snap.meta.diagnostics.missing_thumbnail_rows, 1);
  const list = await china.getChinaWinningProductsList({vnStatus:'NOT_IN_VN'});
  assert.equal(list.items.length, 0); // SP chưa has no image: hidden entirely
  assert.equal(list.pagination.total, 0);
  assert.equal(list.stats.total, 1);
  assert.equal(list.stats.in_vn_count, 1);
  assert.equal(list.stats.in_vn_low_count, 1);
  assert.equal(list.stats.not_in_vn_count, 0);
  assert.deepEqual(list.meta.image_filter, {
    hidden_no_image: 1,
    total_before_image_filter: 2,
    total_visible: 1,
    reasons: { 'image_recovery_failed:image_recovery_not_configured': 1 },
  });
  const teaser = await china.getChinaWinningProductsList({page:1, limit:1});
  assert.equal(teaser.items[0].title, 'SP ít');
});

// Timeout helper
await acheck('fetchWithTimeout aborts slow sheet fetch', async () => {
  const originalFetch = global.fetch;
  global.fetch = (_url, init) => new Promise((_resolve, reject) => {
    init.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), {name:'AbortError'})));
  });
  await assert.rejects(() => sync.fetchWithTimeout('https://example.test', {}, 10), /timed out/);
  global.fetch = originalFetch;
});


// Image recovery: dead Bing rows from Bryan screenshot.
await acheck('dead Bing thumbnail recovers backend R2 by ad ID; backend miss stays placeholder', async () => {
  recovery.clearWinningImageRecoveryCacheForTests();
  const calls = [];
  const mockFetch = async (url, init) => {
    calls.push(String(url));
    assert.equal(init.headers['x-fb-internal-token'], 'test-token');
    if (String(url).includes('/api/ads/detail/1721470405985570')) {
      return { status:200, json: async()=>({success:true,data:{ad_archive_id:'1721470405985570',page_name:'Nhím Xinh Shop',thumbnail_r2:'https://pub-0a8bd04b515a4259b608a0d2478ee892.r2.dev/thumbnails/6796a2465b675be2a0aba1800503db7e.jpg'}}) };
    }
    if (String(url).includes('/api/ads/detail/1489994902462624')) {
      return { status:404, json: async()=>({success:false}) };
    }
    if (String(url).includes('/api/ads/search')) {
      return { status:200, json: async()=>({success:true,data:[]}) };
    }
    throw new Error('unexpected '+url);
  };
  const items = [
    { title:'Áo dài Tết mẹ và bé gấm Thọ', page_name:'Váy đầm công chúa giá xưởng Thơ Lê', library_url:'https://www.facebook.com/ads/library/?id=1489994902462624', thumbnail:null, thumbnail_candidates:[] },
    { title:'Bộ len lông thỏ cho bé', page_name:'Nhím Xinh Shop', library_url:'https://www.facebook.com/ads/library/?id=1721470405985570', thumbnail:null, thumbnail_candidates:[] },
  ];
  const out = await recovery.recoverWinningProductImages(items, {fetchFn:mockFetch, baseUrl:'https://api.test', token:'test-token'});
  assert.equal(out.items[0].thumbnail, null);
  assert.equal(out.items[0].image_recovery_status, 'failed');
  assert.equal(out.items[0].image_recovery_reason, 'backend_search_not_found');
  assert.match(out.items[1].thumbnail_r2, /r2\.dev\/thumbnails\//);
  assert.equal(out.items[1].image_recovery_status, 'recovered');
  assert.equal(out.items[1].image_recovery_source, 'backend_detail');
  assert.deepEqual(out.summary, {attempted:2,recovered:1,failed:1,reasons:{backend_search_not_found:1}});
  const callCount = calls.length;
  const cached = await recovery.recoverWinningProductImages(items, {fetchFn:mockFetch, baseUrl:'https://api.test', token:'test-token'});
  assert.equal(calls.length, callCount);
  assert.equal(cached.summary.recovered, 1);
  const teaser = policy.redactWinningProductForTeaser({...out.items[1], landing_url:'https://landing.test', ads_spy_url:'https://spy.test', win_reason:'secret'});
  assert.equal(teaser.library_url, null);
  assert.equal(teaser.landing_url, null);
  assert.match(teaser.thumbnail_r2, /r2\.dev/);
});
await acheck('image recovery timeout is diagnostics, not thrown; parse ID from media link', async () => {
  recovery.clearWinningImageRecoveryCacheForTests();
  assert.equal(recovery.parseAdArchiveId('https://www.facebook.com/ads/library/?id=1489994902462624'), '1489994902462624');
  const slowFetch = (_url, init) => new Promise((_resolve, reject) => {
    init.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), {name:'AbortError'})));
  });
  const out = await recovery.recoverWinningProductImages([
    {title:'Slow', page_name:'Page', image_recovery_ad_id:'12345678', thumbnail:null, thumbnail_candidates:[]},
  ], {fetchFn:slowFetch, baseUrl:'https://api.test', token:'test-token', timeoutMs:10});
  assert.equal(out.items[0].image_recovery_status, 'failed');
  assert.match(out.items[0].image_recovery_reason, /timeout/);
});

// Server image validation: dead candidates, SSRF, cache/single-flight.
const publicResolver = async () => [{address:'93.184.216.34', family:4}];
const imageResponse = (status=200, type='image/jpeg', bytes=[0xff,0xd8,0xff,0xe0,0,16]) => ({
  status,
  headers:{get:(k)=>k.toLowerCase()==='content-type'?type:null},
  body:null,
  arrayBuffer: async()=>new Uint8Array(bytes).buffer,
});
await acheck('image validation classifies valid/dead/empty/html/timeout and SSRF blocks', async () => {
  validation.clearWinningImageValidationCacheForTests();
  const fetchFn = async (url, init) => {
    const u = String(url);
    if (u.includes('valid.jpg')) return imageResponse();
    if (u.includes('missing.jpg')) return imageResponse(404,'text/plain',[]);
    if (u.includes('forbidden.jpg')) return imageResponse(403,'text/plain',[]);
    if (u.includes('empty.jpg')) return imageResponse(200,'text/plain',[]);
    if (u.includes('html.jpg')) return imageResponse(200,'text/html',[60,104,116,109,108,62]);
    if (u.includes('slow.jpg')) return new Promise((_resolve,reject)=>init.signal.addEventListener('abort',()=>reject(Object.assign(new Error('aborted'),{name:'AbortError'}))));
    if (u.includes('redirect-private')) return {status:302,headers:{get:(k)=>k.toLowerCase()==='location'?'http://169.254.169.254/latest/meta-data/':null},body:null,arrayBuffer:async()=>new ArrayBuffer(0)};
    throw new Error('unexpected '+u);
  };
  const items = ['valid','missing','forbidden','empty','html','slow','redirect-private'].map((name)=>({
    title:name, thumbnail:`https://cdn.test/${name}.jpg`, thumbnail_candidates:[`https://cdn.test/${name}.jpg`],
  }));
  items.push({title:'private-dns',thumbnail:'https://private.test/a.jpg',thumbnail_candidates:['https://private.test/a.jpg']});
  items.push({title:'localhost',thumbnail:'http://localhost/a.jpg',thumbnail_candidates:['http://localhost/a.jpg']});
  const out = await validation.applyWinningImageValidation(items, {
    mode:'refresh', fetchFn, timeoutMs:10,
    resolver: async (host) => host==='private.test' ? [{address:'10.0.0.5',family:4}] : publicResolver(),
  });
  assert.deepEqual(out.items.map(i=>i.image_validation_status), ['valid','dead','dead','dead','dead','dead','dead','unknown','dead']);
  assert.equal(out.items[1].image_validation_reason,'http_404');
  assert.equal(out.items[2].image_validation_reason,'http_403');
  assert.equal(out.items[3].image_validation_reason,'empty_body');
  assert.equal(out.items[4].image_validation_reason,'html_body');
  assert.equal(out.items[5].image_validation_reason,'timeout');
  assert.equal(out.items[6].image_validation_reason,'blocked_private_ip');
  assert.equal(out.items[7].image_validation_reason,'blocked_private_dns');
  assert.equal(out.items[8].image_validation_reason,'blocked_host');
  assert.equal(out.summary.products_dead,7);
  assert.equal(out.summary.products_unknown,1);
});
await acheck('image validation cache + single-flight dedupes URL', async () => {
  validation.clearWinningImageValidationCacheForTests();
  let calls=0;
  const fetchFn=async()=>{calls++; await new Promise(r=>setTimeout(r,20)); return imageResponse();};
  const item={title:'Pancake',thumbnail:'https://content.pancake.vn/web-media-264/a-w:750-h:750.jpg',thumbnail_candidates:['https://content.pancake.vn/web-media-264/a-w:750-h:750.jpg']};
  const [a,b]=await Promise.all([
    validation.applyWinningImageValidation([item],{mode:'refresh',fetchFn,resolver:publicResolver}),
    validation.applyWinningImageValidation([item],{mode:'refresh',fetchFn,resolver:publicResolver}),
  ]);
  assert.equal(calls,1);
  assert.equal(a.items[0].image_validation_status,'valid');
  assert.equal(b.items[0].image_validation_status,'valid');
  const cached=await validation.applyWinningImageValidation([item],{mode:'cached',fetchFn,resolver:publicResolver});
  assert.equal(calls,1);
  assert.equal(cached.summary.urls_cached,1);
});
await acheck('dead candidate recovers or hides; first page becomes 24 loadable after refresh validation', async () => {
  validation.clearWinningImageValidationCacheForTests();
  recovery.clearWinningImageRecoveryCacheForTests();
  const items=[];
  for(let i=0;i<30;i++){
    const dead=[1,5,9].includes(i);
    items.push({
      title:`Product ${i}`, page_name:'Shop', library_url:`https://facebook.com/ads/library/?id=${10000000+i}`,
      thumbnail:`https://cdn.test/${dead?'dead':'valid'}-${i}.jpg`,
      thumbnail_candidates:[`https://cdn.test/${dead?'dead':'valid'}-${i}.jpg`],
    });
  }
  const fetchFn=async(url)=>{
    const u=String(url);
    if(u.includes('/api/ads/detail/10000001')) return {status:200,json:async()=>({data:{thumbnail_r2:'https://r2.test/recovered.jpg'}})};
    if(u.includes('/api/ads/')) return {status:404,json:async()=>({success:false})};
    if(u.includes('dead-')) return imageResponse(404,'text/plain',[]);
    return imageResponse();
  };
  const validated=await validation.applyWinningImageValidation(items,{mode:'refresh',fetchFn,resolver:publicResolver});
  assert.equal(validated.summary.products_dead,3);
  const recovered=await recovery.recoverWinningProductImages(validated.items,{fetchFn,baseUrl:'https://api.test',token:'test-token'});
  assert.equal(recovered.summary.attempted,3);
  assert.equal(recovered.summary.recovered,1);
  const recoveredValidated=await validation.applyWinningImageValidation(recovered.items,{
    mode:'refresh',fetchFn,resolver:publicResolver,
    validateItem:(item)=>item.image_recovery_status==='recovered',
  });
  const filtered=image.filterWinningProductsWithImages(recoveredValidated.items);
  assert.equal(filtered.items.length,28);
  assert.equal(filtered.summary.hidden_no_image,2);
  assert.match(Object.keys(filtered.summary.reasons).join(','),/image_validation_dead:http_404|image_recovery_failed/);
  const firstPage=filtered.items.slice(0,24);
  assert.equal(firstPage.length,24);
  assert.ok(firstPage.every(i=>i.image_validation_status==='valid' || i.image_recovery_status==='recovered'));
});
await acheck('china dead candidate title recovery or hide', async () => {
  validation.clearWinningImageValidationCacheForTests();
  recovery.clearWinningImageRecoveryCacheForTests();
  const items=[
    {title:'China dead recover',thumbnail:'https://cbu01.alicdn.com/dead.jpg',thumbnail_candidates:['https://cbu01.alicdn.com/dead.jpg']},
    {title:'China dead hide',thumbnail:'https://cbu01.alicdn.com/dead2.jpg',thumbnail_candidates:['https://cbu01.alicdn.com/dead2.jpg']},
  ];
  const fetchFn=async(url)=>{
    const u=String(url);
    if(u.includes('/api/ads/search')) return {status:200,json:async()=>({data:[{headline:'China dead recover',thumbnail_r2:'https://r2.test/china.jpg'}]})};
    if(u.includes('dead')) return imageResponse(404,'text/plain',[]);
    return imageResponse();
  };
  const validated=await validation.applyWinningImageValidation(items,{mode:'refresh',fetchFn,resolver:publicResolver});
  const recovered=await recovery.recoverWinningProductImages(validated.items,{fetchFn,baseUrl:'https://api.test',token:'test-token'});
  const recoveredValidated=await validation.applyWinningImageValidation(recovered.items,{
    mode:'refresh',fetchFn,resolver:publicResolver,
    validateItem:(item)=>item.image_recovery_status==='recovered',
  });
  const filtered=image.filterWinningProductsWithImages(recoveredValidated.items);
  assert.deepEqual(filtered.items.map(i=>i.title),['China dead recover']);
});


console.log(`\n${passed} checks passed`);

// Materialized catalog P1
check('materialized migration is service-role only with atomic publish + lock', () => {
  const sql = fs.readFileSync('database/winning-catalog-materialized.sql','utf8');
  assert.match(sql, /publish_winning_catalog_snapshot/);
  assert.match(sql, /winning_catalog_current/);
  assert.match(sql, /claim_winning_catalog_sync/);
  assert.match(sql, /revoke all on public\.winning_catalog_snapshots from anon, authenticated, public/);
  assert.match(sql, /winning_image_validation_cache/);
  assert.match(sql, /winning_image_recovery_cache/);
});
check('cron endpoint + daily Vercel fallback and API exposes Server-Timing', () => {
  const vercel = JSON.parse(fs.readFileSync('vercel.json','utf8'));
  assert.equal(vercel.crons[0].path, '/api/cron/winning-catalog');
  assert.equal(vercel.crons[0].schedule, '0 0 * * *'); // Hobby daily; external cron hits endpoint every 10m
  assert.match(fs.readFileSync('app/api/products/search/route.ts','utf8'), /Server-Timing/);
  assert.match(fs.readFileSync('app/api/products/china/route.ts','utf8'), /syncMaterializedWinningCatalog\("china"/);
  assert.match(fs.readFileSync('app/api/cron/winning-catalog/route.ts','utf8'), /CRON_SECRET/);
});
check('client keeps old data: skeleton only when empty', () => {
  const page = fs.readFileSync('app/winning-products/page.tsx','utf8');
  assert.match(page, /loading && products\.length === 0/);
  assert.match(page, /chinaLoading && chinaProducts\.length === 0/);
  assert.match(page, /hasProductsRef/);
});
check('persistent validation/recovery prime-export roundtrip', () => {
  validation.clearWinningImageValidationCacheForTests();
  const future = new Date(Date.now()+3600000).toISOString();
  validation.primeWinningImageValidationCache([{url:'https://img.test/persist.jpg',url_hash:'x',status:'valid',reason:'image_magic',checked_at:new Date().toISOString(),expires_at:future}]);
  const exported = validation.exportWinningImageValidationCache(['https://img.test/persist.jpg']);
  assert.equal(exported[0].status, 'valid');
  recovery.clearWinningImageRecoveryCacheForTests();
  recovery.primeWinningImageRecoveryCache([{cache_key:'12345678',ad_id:'12345678',candidates:['https://r2.test/a.jpg'],source:'backend_detail',reason:null,checked_at:new Date().toISOString(),expires_at:future}]);
  const rec = recovery.exportWinningImageRecoveryCache([{id:'p1',title:'A',image_recovery_ad_id:'12345678'}]);
  assert.deepEqual(rec[0].candidates, ['https://r2.test/a.jpg']);
});

// Materialized readfix 2026-12-25: single join, 3s budget, short null memo, read_error
const store = require('../.tmp-winning-tests/lib/services/winning-catalog-store.js');
const joinRow = (snapshot) => ({
  catalog: 'china', version: 1, source_hash: 'hash1', updated_at: '2026-12-25T08:39:00.000Z',
  snapshot,
});
const snapObj = {
  version: 1, source_hash: 'hash1', generated_at: '2026-12-25T08:39:00.000Z',
  payload: { items: [{ id: 'p1', title: 'A' }] }, stats: { total: 1 }, meta: { synced_at: null },
};
const fakeAdmin = (handler, calls) => ({
  from(table) {
    return {
      select(sel) {
        calls.push({ table, sel });
        return { eq: () => ({ maybeSingle: () => handler() }) };
      },
    };
  },
});
check('materialized read: 3s budget, null memo 5s, positive memo 60s, single FK join select', () => {
  assert.equal(store.MATERIALIZED_READ_TIMEOUT_MS, 3000);
  assert.equal(store.MATERIALIZED_NULL_MEMO_TTL_MS, 5000);
  assert.equal(store.MATERIALIZED_MEMO_TTL_MS, 60000);
  assert.equal(store.materializedMemoTtlMs(null), 5000);
  assert.match(store.MATERIALIZED_CURRENT_SELECT, /winning_catalog_snapshots!snapshot_id\(/);
});
check('materialized join parsing: object + array snapshot, no_snapshot, invalid_payload', () => {
  const nowMs = Date.parse('2026-12-25T08:40:00.000Z');
  const a = store.parseMaterializedJoinRow('china', joinRow(snapObj), nowMs);
  assert.equal(a.read_error, null); assert.equal(a.catalog.version, 1);
  assert.equal(a.catalog.items[0].id, 'p1');
  assert.equal(a.catalog.meta.materialized.fallback, false);
  assert.equal(a.catalog.meta.materialized.read_error, null);
  const b = store.parseMaterializedJoinRow('china', joinRow([snapObj]), nowMs);
  assert.equal(b.catalog.version, 1);
  assert.equal(store.parseMaterializedJoinRow('china', null, nowMs).read_error, 'no_snapshot');
  assert.equal(store.parseMaterializedJoinRow('china', joinRow(null), nowMs).read_error, 'no_snapshot');
  assert.equal(
    store.parseMaterializedJoinRow('china', joinRow({ ...snapObj, payload: { items: 'x' } }), nowMs).read_error,
    'invalid_payload'
  );
});
await acheck('materialized timeout: read_error=timeout, null memo expires after 5s and self-heals', async () => {
  store.clearMaterializedCatalogMemoForTests();
  let fakeNow = Date.parse('2026-12-25T11:54:00.000Z');
  const calls = [];
  let attempt = 0;
  const admin = fakeAdmin(() => {
    attempt++;
    if (attempt === 1) return new Promise((r) => setTimeout(() => r({ data: joinRow(snapObj), error: null }), 200));
    return Promise.resolve({ data: joinRow(snapObj), error: null });
  }, calls);
  const opts = { adminClient: admin, timeoutMs: 20, now: () => fakeNow };
  const first = await store.readMaterializedWinningCatalogWithReason('china', opts);
  assert.equal(first.catalog, null); assert.equal(first.read_error, 'timeout');
  assert.equal(calls.length, 1); assert.equal(calls[0].table, 'winning_catalog_current');
  // Within 5s: memoized null, no new query.
  fakeNow += 4000;
  const memoed = await store.readMaterializedWinningCatalogWithReason('china', opts);
  assert.equal(memoed.read_error, 'timeout'); assert.equal(calls.length, 1);
  // After 5s (old code pinned this for 60s): retries and succeeds.
  fakeNow += 2000;
  const healed = await store.readMaterializedWinningCatalogWithReason('china', opts);
  assert.equal(healed.read_error, null); assert.equal(healed.catalog.version, 1);
  assert.equal(calls.length, 2);
});
await acheck('materialized read_error codes: supabase_error / no_snapshot / no_admin_client', async () => {
  store.clearMaterializedCatalogMemoForTests();
  const errAdmin = fakeAdmin(() => Promise.resolve({ data: null, error: { message: 'boom secret-ish detail' } }), []);
  const e = await store.readMaterializedWinningCatalogWithReason('main', { adminClient: errAdmin });
  assert.equal(e.catalog, null); assert.equal(e.read_error, 'supabase_error');
  store.clearMaterializedCatalogMemoForTests();
  const emptyAdmin = fakeAdmin(() => Promise.resolve({ data: null, error: null }), []);
  assert.equal((await store.readMaterializedWinningCatalogWithReason('main', { adminClient: emptyAdmin })).read_error, 'no_snapshot');
  store.clearMaterializedCatalogMemoForTests();
  assert.equal((await store.readMaterializedWinningCatalogWithReason('main', { adminClient: null })).read_error, 'no_admin_client');
  store.clearMaterializedCatalogMemoForTests();
});
check('fallback meta surfaces read_error in both main and china services (static)', () => {
  for (const f of ['lib/services/winning-products-sheet.ts', 'lib/services/china-winning-products-sheet.ts']) {
    const src = fs.readFileSync(f, 'utf8');
    assert.match(src, /readMaterializedWinningCatalogWithReason/);
    assert.match(src, /read_error: materializedReadError/);
  }
});

console.log(`\n${passed} winning critical checks passed (materialized appended)`);
