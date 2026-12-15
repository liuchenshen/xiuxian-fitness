// 阶段 2：第一日功课 —— 添薪 ×4、辅修、半课/换课、主修结算、不熄与圆满
const L = require('./e2e_lib');

async function runToResult(c, startSel, label) {
  await L.click(c, startSel);
  await L.sleep(250);
  if (!(await L.exists(c, '.session'))) {
    throw new Error(label + '：未进入跟练界面');
  }
  const sp = await L.exists(c, '#sessionSpeedBtn');
  if (sp) { await L.click(c, '[data-act="session-speed"]'); }
  await L.waitSessionDone(c, 200000);
  await L.sleep(350);
}
async function closeResult(c) {
  if (await L.exists(c, '[data-act="result-close"]')) { await L.click(c, '[data-act="result-close"]'); await L.sleep(250); }
}

(async () => {
  const c = await L.open();
  await L.seed(c, { name: '陈守一', sitHours: '9+', workStart: '09:00', workEnd: '18:00', hardTime: '上午', sore: ['knee'], safety: [], intensity: 'tanxin' });
  let s = await L.state(c);
  await L.assert(c, s && s.profile.name === '陈守一' && s.xp === 30 && s.today.tianXin === 0, '初始存档就绪：陈守一 / 引火一重 / 修为 30 / 今日未做功课');

  // ---------- 添薪 ×4 ----------
  for (let i = 1; i <= 4; i++) {
    const xp0 = (await L.state(c)).xp;
    await runToResult(c, '[data-act="quick-tianxin"]', '添薪#' + i);
    const kick = await L.txt(c, '.result-kicker');
    const xpTxt = await L.txt(c, '.result-xp');
    await L.assert(c, kick.includes('添薪已成'), '第 ' + i + ' 次添薪弹出结算（' + kick + '，' + xpTxt.replace(/\s+/g, '') + '）');
    if (i === 1) await L.shot(c, '10-result-tianxin');
    await L.assert(c, (await L.state(c)).today.tianXin === i, '今日添薪计数 = ' + i);
    await L.assert(c, (await L.state(c)).xp === xp0 + 6, '第 ' + i + ' 次添薪修为 +6');
    await closeResult(c);
  }
  s = await L.state(c);
  await L.assert(c, s.today.tianXin === 4 && s.xp === 54, '4 次添薪完成：修为 30 → 54');
  await L.assert(c, s.today.unxi === false, '仅完成 1 项，尚未「不熄」');
  await L.assert(c, (await L.txt(c, '.day-status')).includes('1 / 3'), '洞府状态条显示「今日已行 1 / 3 项」');
  await L.assert(c, await L.exists(c, '.quest.done .stamp'), '添薪任务卡盖上「已成」');

  // ---------- 辅修 ----------
  await runToResult(c, '[data-act="start-fu"]', '辅修');
  await L.assert(c, (await L.txt(c, '.result-kicker')).includes('辅修已成'), '辅修结算出现');
  await L.assert(c, await L.exists(c, '.result-events .evt'), '辅修结算里出现「炉火不熄」事件');
  const evtTxt = await L.txt(c, '.result-events');
  await L.assert(c, evtTxt.includes('炉火不熄') && evtTxt.includes('薪 +10'), '完成第 2 项触发「不熄」：' + evtTxt.replace(/\s+/g, ' ').slice(0, 60));
  await L.shot(c, '11-result-fuxiu-unxi');
  s = await L.state(c);
  await L.assert(c, s.today.fuXiu === true && s.today.unxi === true, '辅修完成且今日「不熄」已达成');
  await L.assert(c, s.today.xpEarned >= 30 && s.coins >= 20 + 10, '当日修为/薪记录正确（xpEarned=' + s.today.xpEarned + '，薪=' + s.coins + '）');
  await closeResult(c);

  await L.assert(c, (await L.txt(c, '.day-status')).includes('炉火不熄'), '完成 2 项后洞府状态条显示「炉火不熄」');

  // ---------- 功课页：换课 / 半课 ----------
  await L.click(c, '.tab-btn[data-tab="gongke"]');
  await L.sleep(200);
  await L.assert(c, await L.exists(c, '.page-gongke'), '切换到「功课」页');
  await L.assert(c, (await L.count(c, '.quest-card')) === 3, '功课页显示主修 / 辅修 / 添薪三张功课卡');
  await L.assert(c, (await L.count(c, '.schedule tbody tr')) === 7, '周天排课表 7 行');
  await L.assert(c, (await L.count(c, '.tx-chip')) === 8, '添薪八式可单独选择');
  await L.shot(c, '12a-gongke', true);
  const mainId0 = (await L.state(c)).today.mainId;
  await L.click(c, '[data-act="switch-main"]');
  const mainId1 = (await L.state(c)).today.mainId;
  await L.assert(c, mainId1 !== mainId0, '换课生效：' + mainId0 + ' → ' + mainId1);
  for (let i = 0; i < 8 && (await L.state(c)).today.mainId !== mainId0; i++) await L.click(c, '[data-act="switch-main"]');
  await L.assert(c, (await L.state(c)).today.mainId === mainId0, '多次换课可循环回原课');
  await L.click(c, '[data-act="switch-fu"]');
  const fuId1 = (await L.state(c)).today.fuId;
  await L.assert(c, fuId1 !== 'fx_tm', '辅修换课生效：fx_tm → ' + fuId1);
  for (let i = 0; i < 5 && (await L.state(c)).today.fuId !== 'fx_tm'; i++) await L.click(c, '[data-act="switch-fu"]');
  await L.assert(c, (await L.state(c)).today.fuId === 'fx_tm', '辅修换课可循环回原课');
  await L.click(c, '[data-act="toggle-half"]');
  s = await L.state(c);
  await L.assert(c, s.today.mainHalf === true, '切换为半课');
  const halfTxt = await L.txt(c, '.quest-card');
  await L.assert(c, halfTxt.includes('半课') && halfTxt.includes('6 分钟'), '主修功课卡显示「调息 · 半课 6 分钟」：' + halfTxt.replace(/\s+/g, ' ').slice(0, 80));
  await L.shot(c, '12-dongfu-half', true);
  await L.click(c, '[data-act="start-main"]');

  // ---------- 主修跟练 → 火力结算 ----------
  await L.sleep(250);
  await L.assert(c, (await L.txt(c, '.session-kicker')).includes('半课'), '主修进入半课跟练');
  await L.click(c, '[data-act="session-speed"]');
  await L.sleep(1500);
  await L.assert(c, await L.exists(c, '.session-tip'), '主修跟练显示提示');
  await L.shot(c, '13-main-session');
  await L.waitSessionDone(c, 120000);
  await L.sleep(400);
  await L.assert(c, await L.exists(c, '.intensity-grid'), '主修跟练结束后弹出火力/体感结算窗');
  await L.shot(c, '14-intensity-modal');
  const before = (await L.state(c)).xp;
  // 选择旺火 + 有些吃力
  await L.click(c, '[data-act="intensity-pick"][data-k="wang"]');
  await L.assert(c, await L.exists(c, '.intensity-opt.active[data-k="wang"]'), '火力选择「旺火」高亮');
  const prevTxt = await L.txt(c, '.dt-note');
  await L.click(c, '[data-act="feedback-pick"][data-k="tired"]');
  await L.assert(c, await L.exists(c, '.fb-chip.active[data-k="tired"]'), '体感选择「有些吃力」高亮');
  await L.click(c, '[data-act="intensity-confirm"]');
  await L.sleep(350);
  s = await L.state(c);
  await L.assert(c, await L.exists(c, '.result-title'), '确认结算后弹出正课结算');
  const rk = await L.txt(c, '.result-kicker');
  await L.assert(c, rk.includes('半课已成'), '结算标题为「半课已成」：' + rk.replace(/\s+/g, ' '));
  await L.assert(c, s.today.zuoXiu === true && s.today.yuanman === true, '三项全成且灰 < 6 → 今日「三灶圆满」');
  const rEvt = await L.txt(c, '.result-events');
  await L.assert(c, rEvt.includes('三灶圆满'), '结算中出现「三灶圆满」事件');
  await L.shot(c, '15-result-zuoxiu-yuanman');
  await closeResult(c);
  await L.sleep(250);
  await L.assert(c, (await L.txt(c, '.day-status')).includes('三灶圆满'), '洞府状态条显示「三灶圆满」');
  const lr = await L.state(c);
  L.log('  当前：修为 ' + lr.xp + '，炉温 ' + Math.round(lr.temp) + '，坐灰 ' + lr.ash + '，薪 ' + lr.coins + '，境界 ' + JSON.stringify(await c.eval('(function(){var r=CM.getRealmInfo(__CM.getState());return [r.realm.name,r.layerName,r.xpToNext,r.phase]})()')));

  // ---------- 收功（回到洞府） ----------
  await L.click(c, '.tab-btn[data-tab="dongfu"]');
  await L.sleep(200);
  await runToResult(c, '[data-act="quick-shougong"]', '收功');
  await L.assert(c, (await L.txt(c, '.result-kicker')).includes('收功已成'), '收功结算出现（固定 +8 修为）');
  await closeResult(c);
  await L.assert(c, (await L.state(c)).today.shouGong === true, '今日收功标记为已完成');
  await L.shot(c, '16-dongfu-finished-full', true);

  // 刷新校验
  await c.eval('location.reload(); 1'); await L.sleep(1000);
  s = await L.state(c);
  await L.assert(c, s.today.tianXin === 4 && s.today.fuXiu && s.today.zuoXiu && s.today.yuanman, '刷新后当日功课与圆满状态保留');
  await L.assert(c, (await L.txt(c, '.day-status')).includes('三灶圆满'), '刷新后界面仍显示「三灶圆满」');
  L.dumpErrors(c);
  console.log('阶段2 完成');
  await L.closeTarget(c);
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
