/* 规则层自测：node tests/logic.test.js */
const assert = require('assert');
const CM = require('../js/game.js');

const T0 = new Date(2026, 11, 15, 10, 0, 0).getTime(); // 周二 10:00（本地时间）
const DAY = CM.DAY;
let pass = 0, fail = 0;
function ok(name, fn) { try { fn(); pass++; console.log('  ✓ ' + name); } catch (e) { fail++; console.error('  ✗ ' + name + '\n    ' + (e && e.message)); } }

console.log('== 引火 · 首日（周二） ==');
let s = CM.createInitialState({ name: '测试道友', intensity: 'tanxin', sore: [] }, T0);
ok('初始：引火一重，修为 20，四维皆 1，周二默认排课踏风步 + 听息明眸', () => {
  const ri = CM.getRealmInfo(s);
  assert.strictEqual(ri.realm.key, 'yinhuo'); assert.strictEqual(ri.layer, 1); assert.strictEqual(s.xp, 20);
  assert.deepStrictEqual(s.attrs, { jing: 1, qi: 1, xing: 1, shen: 1 });
  assert.strictEqual(s.today.mainId, 'tfb'); assert.strictEqual(s.today.fuId, 'fx_tm');
});

ok('添薪 ×4：+24 修为、引火二重、灰与炉温正常', () => {
  for (let i = 0; i < 4; i++) CM.completeTianxin(s, 'hxs', T0 + i * 1000);
  assert.strictEqual(s.xp, 44); assert.strictEqual(s.today.tianXin, 4);
  assert.strictEqual(CM.getRealmInfo(s).layer, 2); // 40 → 二重
  assert.strictEqual(s.today.unxi, false);
  assert.strictEqual(s.ash, 0); assert.strictEqual(Math.round(s.temp), 100);
});

ok('辅修：炉温 1.1 倍得 9 修为，神+2 形+1，触发「不熄」+10', () => {
  const r = CM.completeFuXiu(s, 'fx_tm', T0 + 6000);
  assert.strictEqual(r.xp, 9);
  assert.strictEqual(s.attrs.shen, 3); assert.strictEqual(s.attrs.xing, 6);
  assert.strictEqual(s.today.fuXiu, true);
  assert.ok(r.events.some(e => e.type === 'unxi'));
  assert.strictEqual(s.xp, 20 + 24 + 9 + 10);
});

ok('正课：12 分钟踏风步得 26 修为，气+4 精+1，触发「圆满」+10 与薪奖励', () => {
  const r = CM.completeZuoXiu(s, { gongfaId: 'tfb', intensity: 'wen', half: false }, T0 + 7000);
  assert.strictEqual(r.xp, 26);
  assert.strictEqual(s.attrs.qi, 5); assert.strictEqual(s.attrs.jing, 2);
  assert.ok(r.events.some(e => e.type === 'yuanman'));
  assert.strictEqual(s.today.yuanman, true);
  assert.strictEqual(s.coins, 20 + 10 + 5);
});

ok('再添薪 ×2：修为 111 → 引火三重；今日打工薪 91', () => {
  CM.completeTianxin(s, 'xss', T0 + 8000); CM.completeTianxin(s, 'khs', T0 + 9000);
  assert.strictEqual(s.xp, 111);
  assert.strictEqual(CM.getRealmInfo(s).layer, 3);
  assert.strictEqual(s.today.tianXin, 6);
  assert.strictEqual(s.history['2026-12-15'].xp, 91);
});

console.log('== 次日（周三）· 四维门槛与开劫 ==');
const T1 = T0 + DAY;
s.lastSeenAt = T0 + 3 * 3600000;
ok('跨日：炉温重置为 60、坐灰清零、历史保留昨日不熄', () => {
  assert.strictEqual(CM.ensureDay(s, T1), true);
  assert.strictEqual(s.temp, 60); assert.strictEqual(s.ash, 0);
  assert.strictEqual(s.history['2026-12-15'].unxi, true);
  assert.strictEqual(s.history['2026-12-15'].xp, 91);
  assert.strictEqual(CM.trialStatus(s, T1).phase, 'none');
});
ok('周三完成日课：修为过 160，但「精」不足 5 → 火候已足而四维未稳（phase=attr）', () => {
  for (let i = 0; i < 4; i++) CM.completeTianxin(s, 'hxs', T1 + i * 1000);
  CM.completeFuXiu(s, 'fx_tm', T1 + 5000);
  CM.completeZuoXiu(s, { gongfaId: 'shs', intensity: 'wen', half: false }, T1 + 6000);
  assert.ok(s.xp >= 160, 'xp=' + s.xp);
  assert.strictEqual(s.attrs.jing, 2);
  const st = CM.trialStatus(s, T1 + 7000);
  assert.strictEqual(st.phase, 'attr');
  assert.strictEqual(st.next.attrReq, 5);
  assert.strictEqual(CM.openTrial(s, T1 + 7000).ok, false);
});
ok('补一次托山式（精 +4）后四维达标 → phase=ready，可开劫', () => {
  const r = CM.completeZuoXiu(s, { gongfaId: 'tss', intensity: 'wen', half: false }, T1 + 8000);
  assert.strictEqual(r.ok, true);
  assert.strictEqual(s.attrs.jing, 6);
  const st = CM.trialStatus(s, T1 + 9000);
  assert.strictEqual(st.phase, 'ready');
  assert.strictEqual(st.conditions.length, 4);
});
ok('开劫：3 天窗口；开劫后的添薪才计数，余焰继续累积', () => {
  const xpBefore = s.xp;
  const o = CM.openTrial(s, T1 + 10000);
  assert.strictEqual(o.ok, true);
  const st0 = CM.trialStatus(s, T1 + 11000);
  assert.strictEqual(st0.phase, 'active'); assert.strictEqual(st0.daysLeft, 3);
  assert.strictEqual(st0.conditions.find(c => c.label === '添薪').cur, 0);
  for (let i = 0; i < 4; i++) CM.completeTianxin(s, 'yqb', T1 + 20000 + i);
  // 今日前 6 次添薪全额 6，第 7–10 次每次 3：本次 4 次共 6+6+3+3 = 18
  assert.strictEqual(s.xp, xpBefore + 18);
  const st = CM.trialStatus(s, T1 + 30000);
  assert.strictEqual(st.conditions.find(c => c.label === '添薪').cur, 4);
  assert.strictEqual(st.conditions.find(c => c.label === '守火不熄').cur, 1);
});
ok('试炼未满时不能渡劫', () => {
  assert.strictEqual(CM.breakthrough(s, T1 + 31000).ok, false);
});

console.log('== 第三日（周四）· 渡劫 ==');
const T2 = T0 + 2 * DAY;
ok('周四补满条件 → 可渡劫', () => {
  CM.ensureDay(s, T2 + 1000);
  assert.strictEqual(CM.trialStatus(s, T2 + 2000).phase, 'active');
  for (let i = 0; i < 4; i++) CM.completeTianxin(s, 'hws', T2 + 3000 + i);
  CM.completeFuXiu(s, 'fx_song', T2 + 4000);
  const rz = CM.completeZuoXiu(s, { gongfaId: 'cts', intensity: 'wen', half: false }, T2 + 5000);
  assert.strictEqual(s.today.unxi, true);
  assert.ok(rz.events.some(e => e.type === 'yuanman'));
  const st = CM.trialStatus(s, T2 + 6000);
  assert.strictEqual(st.phase, 'done'); assert.strictEqual(st.canBreak, true);
  assert.strictEqual(st.conditions.every(c => c.done), true);
  assert.strictEqual(st.conditions.find(c => c.label === '添薪').cur, 8);
  assert.strictEqual(st.conditions.find(c => c.label === '守火不熄').cur, 2);
});
ok('渡劫成功：凝焰一重、薪 +150、称号与旧事解锁', () => {
  const coinsBefore = s.coins;
  const b = CM.breakthrough(s, T2 + 7000);
  assert.strictEqual(b.ok, true);
  const ri = CM.getRealmInfo(s);
  assert.strictEqual(ri.realm.key, 'ningyan'); assert.ok(ri.layer >= 1);
  assert.strictEqual(s.trial, null);
  assert.ok(s.xp >= 160);
  assert.strictEqual(s.coins, coinsBefore + 150);
  assert.ok(s.titles.includes('初燃者'));
  assert.ok(s.story.includes('ningyan'));
});

console.log('== 久坐计时 · 坐灰 · 炉温 ==');
ok('静坐 56 分钟：灰 +1、30 分钟后炉温衰减、最长静坐 56', () => {
  s.temp = 60; s.ash = 0; s.sitting = { continuousSec: 0, ashAwarded: 0 };
  for (let i = 0; i < 56 * 60; i++) CM.tickSitting(s, 1, T2 + 8 * 3600000 + i * 1000);
  assert.strictEqual(s.ash, 1);
  assert.strictEqual(s.today.maxSitMin, 56);
  assert.ok(Math.abs(s.temp - 49.6) < 0.05, 'temp=' + s.temp);
});
ok('静坐 100 分钟：单段灰封顶 3 层，炉温进入将熄区', () => {
  for (let i = 0; i < 44 * 60; i++) CM.tickSitting(s, 1, T2 + 9 * 3600000 + i * 1000);
  assert.strictEqual(s.ash, 3);
  assert.ok(s.temp < 25, 'temp=' + s.temp);
  assert.strictEqual(CM.weightW(s, T2 + 10 * 3600000), 0.8);
});
ok('添薪清灰：灰 -1、炉温回升、静坐计时归零', () => {
  const aBefore = s.ash;
  CM.completeTianxin(s, 'hxs', T2 + 11 * 3600000);
  assert.strictEqual(s.ash, aBefore - 1);
  assert.strictEqual(s.sitting.continuousSec, 0);
  assert.ok(Math.abs(s.temp - 28) < 0.01, 'temp=' + s.temp); // 16 + 12
});

console.log('== 走火保护 ==');
ok('同一日两次猛火 → 走火：倍率降为 0.5；之后再练修为减半', () => {
  const tx = T2 + 12 * 3600000;
  const bad = CM.completeZuoXiu(s, { gongfaId: 'not-exist', intensity: 'meng', half: false }, tx);
  assert.strictEqual(bad.ok, false);
  CM.completeZuoXiu(s, { gongfaId: 'psz', intensity: 'meng', half: false }, tx + 1000);
  assert.strictEqual(CM.isZouhuo(s, tx + 1000), false);
  const r = CM.completeZuoXiu(s, { gongfaId: 'psz', intensity: 'meng', half: false }, tx + 2000);
  assert.strictEqual(CM.isZouhuo(s, tx + 2000), true);
  assert.strictEqual(CM.weightW(s, tx + 2000), 0.5);
  assert.strictEqual(r.W, 0.5);
});
let T3;
ok('温养课解除走火；封炉清灰，次日炉温 70', () => {
  const tx = T2 + 13 * 3600000;
  const w = CM.completeWenYang(s, tx);
  assert.strictEqual(w.ok, true); assert.strictEqual(CM.isZouhuo(s, tx), false);
  s.ash = 5;
  const f = CM.fenglu(s, tx + 1000);
  assert.strictEqual(f.ok, true); assert.strictEqual(s.ash, 0);
  assert.strictEqual(s.today.fenglu, true);
  T3 = T2 + DAY;
  s.lastSeenAt = tx + 2000;
  CM.ensureDay(s, T3 + 3600000);
  assert.strictEqual(s.temp, 70);
});

console.log('== 休沐 / 半课 / 换课 / 持久化 ==');
let T4, T5;
ok('休沐牌：消耗 1 枚并直接达成「不熄」，不可重复', () => {
  T4 = T3 + DAY;
  CM.ensureDay(s, T4 + 3600000);
  const tok = s.restTokens;
  const rr = CM.useRestDay(s, T4 + 3601000);
  assert.strictEqual(rr.ok, true); assert.strictEqual(s.restTokens, tok - 1);
  assert.strictEqual(s.today.unxi, true); assert.strictEqual(s.today.yuanman, false);
  assert.strictEqual(CM.useRestDay(s, T4 + 3602000).ok, false);
});
ok('半课：15 分钟托山式 → 8 分钟，主属性 +3', () => {
  T5 = T4 + DAY;
  CM.ensureDay(s, T5 + 3600000);
  s.today.mainId = 'tss';
  const h = CM.toggleHalf(s, T5 + 3601000);
  assert.strictEqual(h.minutes, 8);
  const before = s.attrs.jing;
  const rz = CM.completeZuoXiu(s, { gongfaId: 'tss', minutes: 8, half: true, intensity: 'wen' }, T5 + 3602000);
  assert.strictEqual(rz.ok, true); assert.strictEqual(rz.minutes, 8);
  assert.strictEqual(s.attrs.jing - before, 3);
});
ok('排课：膝部不适时周一「托山式」替换为「拱桥功」，周五「开合印」替换为「踏风步」', () => {
  const s2 = CM.createInitialState({ intensity: 'tanxin', sore: ['knee'] }, T0);
  assert.strictEqual(CM.pickMain(s2, '2026-12-21'), 'gqg'); // 周一
  assert.strictEqual(CM.pickMain(s2, '2026-12-18'), 'tfb'); // 周五
  assert.strictEqual(CM.pickMain(s2, '2026-12-16'), 'shs'); // 周三不受影响
});
ok('周六未达赤金时「山河行」回退为「踏风步」', () => {
  const s2 = CM.createInitialState({ intensity: 'tanxin', sore: [] }, T0);
  assert.strictEqual(CM.pickMain(s2, '2026-12-19'), 'tfb'); // 周六
});
ok('JSON 持久化往返后状态一致，可继续运行', () => {
  const clone = JSON.parse(JSON.stringify(s));
  assert.strictEqual(CM.ensureDay(clone, T5 + 3603000), false);
  assert.strictEqual(CM.getRealmInfo(clone).realm.key, 'ningyan');
  assert.strictEqual(clone.today.date, CM.dateKey(T5 + 3603000));
  assert.ok(CM.getStreak(clone, T5 + 3603000).cur >= 0);
});

ok('收功：(state, gongfaId, now) 三参调用不会把 gongfaId 误当时间而触发跨日重置', () => {
  const s3 = CM.createInitialState({ intensity: 'tanxin', sore: [] }, T0);
  const key = s3.today.date;
  const r = CM.completeShouGong(s3, 'gys', T0 + 5000);
  assert.strictEqual(r.ok, true); assert.strictEqual(r.xp, 8);
  assert.strictEqual(s3.today.date, key); assert.strictEqual(s3.today.shouGong, true);
  assert.strictEqual(CM.getStreak(s3, T0 + 6000).cur >= 0, true);
});
ok('收功：两参 (state, now) 调用同样正常，且当日只能收功一次', () => {
  const s3 = CM.createInitialState({ intensity: 'tanxin', sore: [] }, T0);
  const r1 = CM.completeShouGong(s3, T0 + 5000);
  assert.strictEqual(r1.ok, true);
  const r2 = CM.completeShouGong(s3, T0 + 9000);
  assert.strictEqual(r2.ok, false);
});

console.log('\n通过 ' + pass + ' 项，失败 ' + fail + ' 项');
if (fail) process.exit(1);
