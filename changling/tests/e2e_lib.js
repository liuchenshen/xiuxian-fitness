// E2E 测试公共工具
const fs = require('fs');
const path = require('path');
const { CDP, newTarget, sleep } = require('./cdp');

const PAGE = 'file:///C:/Users/liuch/WorkBuddy/spaces/2026_12_15_14-24-53/changling/index.html';
const SHOTS = path.join(__dirname, 'shots');
const PORT = 9333;

async function open(viewport) {
  // 先关闭本游戏遗留的旧标签页，避免旧页面定时器回写存档干扰测试
  try {
    const list = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
    for (const x of list) { if (x.type === 'page' && x.url.indexOf('changling/index.html') >= 0) await fetch('http://127.0.0.1:' + PORT + '/json/close/' + x.id); }
  } catch (e) { /* ignore */ }
  const t = await newTarget(PORT, PAGE);
  const c = await new CDP(t.webSocketDebuggerUrl).open();
  c.targetId = t.id;
  if (viewport) {
    await c.send('Emulation.setDeviceMetricsOverride', { width: viewport.w, height: viewport.h, deviceScaleFactor: 1, mobile: false });
  }
  await sleep(700);
  return c;
}
function log(...a) { console.log(...a); }

// 在页面里找元素并点击；支持 data-act 精确匹配与 CSS 选择器
async function click(c, sel) {
  const r = await c.eval(`(function(){
    var e=null;
    var s=${JSON.stringify(sel)};
    if(s.indexOf('[')===0 && s.indexOf(']')===s.length-1 && s.indexOf(' ')<0){
      // 形如 [data-act="x"]，可能多个，取可见的第一个
      var list=document.querySelectorAll(s);
      for(var i=0;i<list.length;i++){ var b=list[i]; var r=b.getBoundingClientRect(); if(r.width>0&&r.height>0){ e=b; break; } }
      if(!e) e=list[0];
    } else { e=document.querySelector(s); }
    if(!e) return 'NO_EL';
    var rect=e.getBoundingClientRect();
    if(rect.width===0||rect.height===0) return 'INVISIBLE';
    if(e.disabled) return 'DISABLED';
    e.click();
    return 'ok';
  })()`);
  if (r !== 'ok') throw new Error('click 失败(' + r + '): ' + sel);
  await sleep(110);
  return r;
}
// 点击指定 data-act 且带额外属性过滤（如 data-id / data-k / data-tab）
async function act(c, a, attr, val) {
  const q = '[data-act="' + a + '"]' + (attr ? '[' + attr + '="' + val + '"]' : '');
  return click(c, q);
}
async function exists(c, sel) { return await c.eval('!!document.querySelector(' + JSON.stringify(sel) + ')'); }
async function count(c, sel) { return await c.eval('document.querySelectorAll(' + JSON.stringify(sel) + ').length'); }
async function txt(c, sel) {
  return await c.eval('(function(){var e=document.querySelector(' + JSON.stringify(sel) + ');return e?e.innerText.replace(/\\s+/g," ").trim():null;})()');
}
async function state(c) { return await c.eval('JSON.parse(JSON.stringify(window.__CM.getState()))'); }
async function waitState(c, fnBody, timeout, label) {
  const t0 = Date.now();
  while (Date.now() - t0 < (timeout || 8000)) {
    const v = await c.eval('(function(s){' + fnBody + '})(window.__CM.getState())');
    if (v) return v;
    await sleep(120);
  }
  throw new Error('waitState 超时: ' + (label || fnBody).slice(0, 80));
}
async function waitSessionDone(c, timeout) {
  const t0 = Date.now();
  while (Date.now() - t0 < (timeout || 120000)) {
    const s = await c.eval('window.__CM.getSession() ? 1 : 0');
    if (!s) return;
    await sleep(250);
  }
  throw new Error('会话超时未结束');
}
async function shot(c, name, full) {
  fs.mkdirSync(SHOTS, { recursive: true });
  const file = path.join(SHOTS, name + '.png');
  if (!full) {
    const r = await c.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
  } else {
    const m = await c.send('Page.getLayoutMetrics');
    const cs = m.cssContentSize || m.contentSize;
    const h = Math.min(Math.max(cs.height, 900), 4000);
    const r = await c.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: cs.width, height: h, scale: 1 } });
    fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
  }
  return file;
}
async function assert(c, cond, msg) {
  if (!cond) throw new Error('断言失败: ' + msg);
  log('  ✓ ' + msg);
}
function dumpErrors(c, label) {
  if (c.errors.length) { log('  ✗ ' + (label || '') + ' 页面错误:'); c.errors.forEach(e => log('    ' + e)); return false; }
  log('  ✓ ' + (label || '') + ' 无页面报错');
  return true;
}
async function seed(c, profile, mutateBody) {
  // 说明：页面 pagehide 时会把内存里的 state 写回 localStorage，
  // 因此这里直接原地改写 __CM.getState() 返回的对象，再刷新让页面自行保存。
  await c.eval(`(function(){
    var s=CM.createInitialState(${JSON.stringify(profile)}, Date.now());
    s.xp=30; s.today.xpEarned=10;
    ${mutateBody || ''}
    CM.pushLog(s,'intro','引火第一课完成：命火点亮，修为 +10。',Date.now());
    CM.syncHistory(s, Date.now());
    var target=window.__CM.getState();
    if(target){ for(var k in target){ if(Object.prototype.hasOwnProperty.call(target,k)) delete target[k]; } Object.assign(target,s); }
    else { localStorage.setItem('changming_save_v2', JSON.stringify(s)); }
    return 1;
  })()`);
  await c.eval('location.reload(); 1');
  await sleep(1100);
}
async function closeTarget(c) {
  try { await fetch('http://127.0.0.1:' + PORT + '/json/close/' + c.targetId); } catch (e) { /* ignore */ }
  c.close();
}
module.exports = { open, seed, closeTarget, click, act, exists, count, txt, state, waitState, waitSessionDone, shot, assert, dumpErrors, sleep, log, PAGE };
