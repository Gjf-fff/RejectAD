"use strict";
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../JS/xianyu_ad_filter.js'), 'utf8');
const plugin = fs.readFileSync(path.join(__dirname, '../Plugin/AdFilter.plugin'), 'utf8');

function run(url, response) {
  let done;
  vm.runInNewContext(source, {
    $request: { url },
    $response: response,
    $done: (r) => { done = r; },
    console: { log() {} },
  });
  return JSON.parse(JSON.stringify(done));
}

const ok = (body) => ({
  status: 200,
  headers: { 'Content-Type': 'application/json;charset=UTF-8' },
  body: JSON.stringify(body),
});

const SPLASH_SYNC = 'https://g-acs.m.goofish.com/gw/mtop.taobao.idlecommerce.splash.ads/2.0/?x=1';
const SPLASH_ASYNC = 'https://acs.m.goofish.com/gw/mtop.taobao.idlecommerce.splash.async.ads/1.0/';
const RESTORE = 'https://g-acs.m.goofish.com/gw/mtop.idle.idleadv.scene.restore/1.0/';
const WELCOME = 'https://acs.m.goofish.com/gw/mtop.taobao.idle.home.welcome/1.0/';

test('splash sync and async: clears adMap, cacheAdInfo, realTimeAd while keeping MTOP shell and requestId', () => {
  const input = {
    api: 'mtop.taobao.idlecommerce.splash.ads',
    v: '2.0',
    ret: ['SUCCESS::调用成功'],
    data: {
      requestId: 'req-123',
      hotStartInterval: 60,
      pageBlacklist: ['chat'],
      adMap: { '2026-12-14': [{ id: 'ad1' }] },
      cacheAdInfo: { fromDsp: 'mamaAd', id: 'c1' },
      realTimeAd: { showType: 'video', id: 'r1' },
    },
  };
  for (const url of [SPLASH_SYNC, SPLASH_ASYNC]) {
    const out = JSON.parse(run(url, ok(input)).body);
    assert.deepEqual(out, {
      api: input.api,
      v: input.v,
      ret: input.ret,
      data: {
        requestId: 'req-123',
        hotStartInterval: 60,
        pageBlacklist: ['chat'],
        adMap: {},
        cacheAdInfo: null,
        realTimeAd: null,
      },
    });
    assert.deepEqual(run(url, ok(out)), {}, 'idempotent on already-empty splash pool');
  }
});

test('scene.restore: flips string and boolean stageMatch to false while keeping other fields', () => {
  const strCase = {
    api: 'mtop.idle.idleadv.scene.restore',
    v: '1.0',
    ret: ['SUCCESS::调用成功'],
    data: { requestId: 'r1', trackParams: { stageMatch: 'true', scene: 'launch' } },
  };
  const outStr = JSON.parse(run(RESTORE, ok(strCase)).body);
  assert.deepEqual(outStr.data, { requestId: 'r1', trackParams: { stageMatch: 'false', scene: 'launch' } });
  assert.deepEqual(run(RESTORE, ok(outStr)), {}, 'idempotent');

  const boolCase = { data: { stageMatch: true, trackParams: { stageMatch: true } } };
  const outBool = JSON.parse(run(RESTORE, ok(boolCase)).body);
  assert.deepEqual(outBool.data, { stageMatch: false, trackParams: { stageMatch: false } });
  assert.deepEqual(run(RESTORE, ok(outBool)), {}, 'idempotent');
});

test('home.welcome: clears non-empty data and preserves MTOP shell', () => {
  const input = { api: 'mtop.taobao.idle.home.welcome', v: '1.0', ret: ['SUCCESS::调用成功'], data: { popup: { id: 1 } } };
  const out = JSON.parse(run(WELCOME, ok(input)).body);
  assert.deepEqual(out, { api: input.api, v: input.v, ret: input.ret, data: {} });
  assert.deepEqual(run(WELCOME, ok(out)), {}, 'idempotent on empty welcome data');
});

test('boundaries and malformed responses pass through untouched', () => {
  const splashBody = { data: { adMap: { d: [1] } } };
  assert.deepEqual(run(SPLASH_SYNC, { status: 500, headers: {}, body: JSON.stringify(splashBody) }), {});
  assert.deepEqual(run(SPLASH_SYNC, { status: 200, headers: {}, body: '{"data":[' }), {});
  assert.deepEqual(run(SPLASH_SYNC, { status: 200, headers: {}, body: '' }), {});
  assert.deepEqual(run('https://g-acs.m.goofish.com/gw/mtop.taobao.idlecommerce.splash.config/1.0/', ok(splashBody)), {});
  assert.deepEqual(run('https://g-acs.m.goofish.com/gw/mtop.taobao.idlehome.home.nextfresh/4.0/', ok(splashBody)), {});
  assert.deepEqual(run('https://acs.m.taobao.com/gw/mtop.common.getTimestamp/*', ok(splashBody)), {});
});

test('AdFilter.plugin wires Xianyu AMDC, QUIC, splash scripts and preserves YouTube rules', () => {
  assert.ok(plugin.includes('AND,((DOMAIN-SUFFIX,goofish.com),(PROTOCOL,QUIC)),REJECT'));
  assert.ok(plugin.includes('AND,((URL-REGEX,^http://.+/amdc/mobileDispatch),(USER-AGENT,%E9%97%B2%E9%B1%BC*)),REJECT'));
  assert.ok(plugin.includes('DOMAIN,alimama.cloudvideocdn.taobao.com,REJECT'));
  assert.ok(plugin.includes('DOMAIN,mamasearchad.cloudvideocdn.taobao.com,REJECT'));
  assert.ok(plugin.includes('youtube_ad_filter.js?v=1.0.5'));

  const rewrites = plugin.split('[Rewrite]')[1].split('[Script]')[0].split('\n')
    .filter((l) => l.startsWith('^'))
    .map((l) => ({ re: new RegExp(l.split(/\s+/)[0]), act: l.split(/\s+/)[1] }));
  const action = (u) => (rewrites.find((r) => r.re.test(u)) || {}).act;

  // Xianyu AMDC (appkey=12431167) rejected, Taobao AMDC (appkey=21380790) untouched
  assert.equal(action('http://59.82.113.219/amdc/mobileDispatch?appkey=12431167&v=6.5&appVersion=7.29.50&cv=1'), 'reject');
  assert.equal(action('http://59.82.34.255:80/amdc/mobileDispatch?appkey=12431167&v=6.5&appVersion=7.29.50&cv=1'), 'reject');
  assert.equal(action('http://amdc.m.taobao.com/amdc/mobileDispatch?v=6.5&appkey=12431167'), 'reject');
  assert.equal(action('http://59.82.34.255:80/amdc/mobileDispatch?appkey=21380790&v=6.7&appVersion=10.70.0&cv=1'), undefined);
  assert.equal(action('https://g-acs.m.goofish.com/gw/mtop.idle.ad.expose/1.0/'), 'reject-200');
  assert.equal(action('https://df.tanx.com/spf3?e=abc'), 'reject-200');
  assert.equal(action('https://df.tanx.com/other'), undefined);

  // Script regexes match target endpoints and ignore unrelated endpoints
  const xyScripts = plugin.split('\n').filter((l) => l.includes('xianyu_ad_filter.js?v=1.0.0'));
  assert.equal(xyScripts.length, 3);
  const res = xyScripts.map((l) => new RegExp(l.split(' ')[1], 'i'));
  assert.ok(res.some((r) => r.test(SPLASH_SYNC)));
  assert.ok(res.some((r) => r.test(SPLASH_ASYNC)));
  assert.ok(res.some((r) => r.test(RESTORE)));
  assert.ok(res.some((r) => r.test(WELCOME)));
  for (const safeUrl of [
    'https://g-acs.m.goofish.com/gw/mtop.taobao.idlecommerce.splash.config/1.0/',
    'https://g-acs.m.goofish.com/gw/mtop.taobao.idlehome.home.nextfresh/4.0/',
    'https://acs.m.taobao.com/gw/mtop.common.getTimestamp/*',
  ]) {
    assert.ok(!res.some((r) => r.test(safeUrl)), `Unexpected match: ${safeUrl}`);
  }
});
