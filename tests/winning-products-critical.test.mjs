import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const policy = require('../.tmp-winning-tests/lib/winning-products-policy.js');
const sync = require('../.tmp-winning-tests/lib/services/winning-products-sync.js');
const china = require('../.tmp-winning-tests/lib/services/china-winning-products-sheet.js');
const main = require('../.tmp-winning-tests/lib/services/winning-products-sheet.js');
const image = require('../.tmp-winning-tests/lib/winning-product-image.js');
const recovery = require('../.tmp-winning-tests/lib/services/winning-image-recovery.js');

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
  'SP ít,10.000+,12%,Có (ít),,¥4.66,23.000đ,69.000đ,23/12/2026,2026/01,https://detail.1688.com/offer/123.html | shop',
  '',
  ',100,10%,Không,,¥1,10.000đ,20.000đ,23/12/2026,2026/01,note',
  'SP chưa,100,10%,Không,,¥1,10.000đ,20.000đ,23/12/2026,2026/01,note',
].join('\r\n');
global.fetch = async (url) => {
  if (String(url).includes('format=xlsx')) return { ok:true, status:200, arrayBuffer: async()=>new TextEncoder().encode('not-zip').buffer, text: async()=>'' };
  return { ok:true, status:200, text: async()=>chinaCsv, arrayBuffer: async()=>new ArrayBuffer(0) };
};
await acheck('china Có (ít), blank-row diagnostics, missing image accepted, source parsed', async () => {
  const snap = await china.getChinaWinningProductsSnapshot({forceRefresh:true});
  assert.equal(snap.items.length, 2);
  assert.equal(snap.items[0].sold_in_vn, true);
  assert.equal(snap.items[0].sold_in_vn_level, 'low');
  assert.equal(snap.items[0].thumbnail, null);
  assert.equal(snap.items[0].source_1688, 'https://detail.1688.com/offer/123.html');
  assert.equal(snap.meta.diagnostics.source_rows, 3);
  assert.equal(snap.meta.diagnostics.blank_rows, 1);
  assert.equal(snap.meta.diagnostics.rejected_rows, 1);
  assert.equal(snap.meta.diagnostics.missing_thumbnail_rows, 2);
  const list = await china.getChinaWinningProductsList({vnStatus:'NOT_IN_VN'});
  assert.equal(list.items.length, 1);
  assert.equal(list.stats.in_vn_count, 1);
  assert.equal(list.stats.in_vn_low_count, 1);
  assert.equal(list.stats.not_in_vn_count, 1);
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

console.log(`\n${passed} checks passed`);
