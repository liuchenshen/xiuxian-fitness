// 阶段 3：守火钟与提醒气泡（L2/L3/L4）、离开暂停、闭关出关、封炉/启炉、休沐、疼痛走火 → 温养解除
const L = require('./e2e_lib');
const PROFILE = { name: '陈守一', sitHours: '9+', workStart: '09:00', workEnd: '18:00', hardTime: '上午', sore: [], safety: [], intensity: 'tanxin' };

(async () => {
  const c = await L.open();
  await c.send('Emulation.setFocusEmulationEnabled', { enabled: true });

  // ============ A. 轻提醒（坐满 45 分钟） ============
  await L.seed(c, PROFILE, 's.sitting.continuousSec=46*60; s.sitting.ashAwarded=0; s.temp=80; s.ash=0;');
  await c.waitFor('!!document.querySelector("#petBubble:not(.hidden)")', 8000, '提醒气泡');
  await L.assert(c, (await L.txt(c, '#petBubble .pb-kicker')).includes('炉温微凉'), '坐满 45 分钟弹出轻提醒气泡：' + (await L.txt(c, '#petBubble .pb-kicker')));
  await L.assert(c, (await L.txt(c, '#petBubble .pb-title')).includes('起身'), '气泡标题为「起身，续一把火？」');
  await L.assert(c, await L.exists(c, '[data-act="bubble-tianxin"]'), '气泡提供「添薪 2 分钟」按钮');
  await L.shot(c, '20-remind-light');
  await L.assert(c, (await L.txt(c, '#clockState')) === '该起身了', '洞府守火钟状态变为「该起身了」');
  await L.assert(c, (await c.eval('document.querySelector("#pet").className')).includes('is-dim'), '命火图标进入「微暗」状态');
  await L.click(c, '[data-act="bubble-snooze"]');
  await L.assert(c, await c.eval('document.querySelector("#petBubble").classList.contains("hidden")'), '点「5 分钟后」关闭气泡');
  const nn = await c.eval('window.__CM.getRuntime().nextNudgeAt - Date.now()');
  await L.assert(c, nn > 4 * 60000 && nn <= 5 * 60000, '稍后提醒时间延后约 5 分钟');

  // ============ B. 强提醒（坐满 60 分钟） ============
  await L.seed(c, PROFILE, 's.sitting.continuousSec=61*60; s.sitting.ashAwarded=1; s.temp=70; s.ash=1;');
  await c.waitFor('!!document.querySelector("#petBubble:not(.hidden)")', 8000, '强提醒气泡');
  await L.assert(c, (await L.txt(c, '#petBubble .pb-kicker')).includes('火苗告急'), '坐满 60 分钟弹出强提醒：' + (await L.txt(c, '#petBubble .pb-kicker')));
  await L.assert(c, await c.eval('document.querySelector("#petBubble").classList.contains("strong")'), '强提醒气泡带 strong 样式');
  await L.shot(c, '21-remind-strong');
  const tBefore = (await L.state(c)).temp;
  await L.sleep(10000);
  const sB = await L.state(c);
  const drop = tBefore - sB.temp;
  await L.assert(c, drop > 0.09 && drop < 0.22, '超过 60 分钟后炉温按 0.8/分 加速下降（10 秒降 ' + drop.toFixed(3) + '，理论 0.133）');

  // ============ C. 冷炉（坐满 90 分钟） ============
  await L.seed(c, PROFILE, 's.sitting.continuousSec=91*60; s.sitting.ashAwarded=3; s.temp=30; s.ash=3;');
  await c.waitFor('!!document.querySelector("#petBubble:not(.hidden)")', 8000, '冷炉气泡');
  await L.assert(c, (await L.txt(c, '#petBubble .pb-kicker')).includes('冷炉'), '坐满 90 分钟弹出冷炉提醒：' + (await L.txt(c, '#petBubble .pb-kicker')));
  await L.assert(c, await c.eval('document.querySelector("#petBubble").classList.contains("cold")'), '冷炉气泡带 cold 样式');
  const coldTxt = await L.txt(c, '#petBubble .pb-text');
  await L.assert(c, coldTxt.includes('已坐 9') && /灰 \+\d+ 层/.test(coldTxt), '冷炉文案包含已坐分钟数与积灰层数：' + coldTxt);
  await L.shot(c, '22-remind-cold');
  await L.assert(c, (await L.txt(c, '.hero-stats')).includes('坐灰'), '洞府炉温面板存在');
  const ashEl = await L.txt(c, '#heroAsh');
  await L.assert(c, ashEl.startsWith(String((await L.state(c)).ash)), '炉温/坐灰数值随状态更新（坐灰 ' + ashEl.replace(/\s+/g, '') + '）');

  // ============ D. 命火菜单：离开暂停 / 我回来了 ============
  await L.click(c, '#petWidget');
  await L.assert(c, await L.exists(c, '#petMenu:not(.hidden)'), '点击右下角命火打开菜单');
  await L.assert(c, (await L.count(c, '#petMenu button')) >= 6, '命火菜单包含添薪/收功/闭关/离开/封炉/打开洞府');
  await L.shot(c, '23-pet-menu');
  await L.click(c, '[data-act="manual-away"]');
  await L.sleep(1300);
  const sAway1 = await L.state(c);
  await L.sleep(2300);
  const sAway2 = await L.state(c);
  await L.assert(c, sAway2.sitting.continuousSec === sAway1.sitting.continuousSec, '「我离开一下」后静坐计时暂停（' + sAway1.sitting.continuousSec + ' 秒不变）');
  await L.assert(c, (await L.txt(c, '#petTime')).includes('离开中'), '命火显示「离开中 · 计时暂停」');
  await L.assert(c, await c.eval('document.querySelector("#petBubble").classList.contains("hidden")'), '暂停期间不弹提醒气泡');
  await L.click(c, '#petWidget');
  await L.click(c, '[data-act="pet-back"]');
  await L.sleep(2300);
  const sAway3 = await L.state(c);
  await L.assert(c, sAway3.sitting.continuousSec > sAway2.sitting.continuousSec, '点「我回来了」后计时恢复（' + sAway2.sitting.continuousSec + ' → ' + sAway3.sitting.continuousSec + ' 秒）');

  // ============ E. 闭关 → 出关气泡 → 收功 ============
  await L.click(c, '#petWidget');
  await L.click(c, '[data-act="retreat"]');
  await L.assert(c, await L.exists(c, '[data-act="retreat-set"]'), '点「闭关…」弹出时长选择');
  await L.shot(c, '24-retreat-modal');
  await L.click(c, '[data-act="retreat-set"][data-min="15"]');
  const rt1 = await c.eval('JSON.stringify({until: window.__CM.getRuntime().retreatUntil, now: Date.now()})');
  const rtObj = JSON.parse(rt1);
  await L.assert(c, Math.abs((rtObj.until - rtObj.now) - 15 * 60000) < 3000, '闭关 15 分钟已生效');
  await L.assert(c, (await L.txt(c, '#petTime')).includes('闭关'), '命火显示闭关倒计时：' + (await L.txt(c, '#petTime')));
  const secR1 = (await L.state(c)).sitting.continuousSec;
  await L.sleep(2200);
  await L.assert(c, (await L.state(c)).sitting.continuousSec === secR1, '闭关期间不计久坐');
  // 模拟闭关时间到
  await c.eval('window.__CM.getRuntime().retreatUntil = Date.now() - 500; 1');
  await c.waitFor('!!document.querySelector("#petBubble:not(.hidden)") && document.querySelector("#petBubble").classList.contains("done")', 6000, '出关气泡');
  await L.assert(c, (await L.txt(c, '#petBubble .pb-kicker')).includes('出关'), '闭关结束弹出「出关，先松松肩颈」气泡');
  await L.shot(c, '25-retreat-end');
  await L.click(c, '[data-act="bubble-shougong"]');
  await L.sleep(300);
  await L.assert(c, await L.exists(c, '.session'), '出关气泡的「收功 · 归元式 4 分钟」直接进入跟练');
  await L.click(c, '[data-act="session-speed"]');
  await L.waitSessionDone(c, 60000);
  await L.sleep(350);
  await L.assert(c, (await L.txt(c, '.result-kicker')).includes('收功已成'), '出关收功结算为「收功已成」（+8 修为）');
  await L.click(c, '[data-act="result-close"]');
  await L.assert(c, (await L.state(c)).today.shouGong === true, '收功记录已写入今日功课');

  // ============ F. 封炉 / 重新启炉 ============
  await L.seed(c, PROFILE, 's.ash=4; s.temp=40;');
  await L.click(c, '[data-act="quick-fenglu"]');
  await L.assert(c, await L.exists(c, '.modal'), '点「封炉」先弹出确认窗');
  const fgTxt = await L.txt(c, '.modal');
  L.log('    封炉确认文案：' + fgTxt.replace(/\s+/g, ' ').slice(0, 80));
  await L.shot(c, '26-fenglu-confirm');
  await L.click(c, '[data-act="fenglu-confirm"]');
  await L.sleep(250);
  let sF = await L.state(c);
  await L.assert(c, sF.today.fenglu === true && sF.ash === 0 && sF.attrs.shen === 2, '封炉后：已封炉 / 坐灰清零 / 神 +1（当前神 ' + sF.attrs.shen + '）');
  await L.assert(c, (await L.txt(c, '#petTime')).includes('已封炉'), '命火显示「已封炉」');
  await L.assert(c, (await L.txt(c, '.day-status')).includes('已封炉'), '洞府状态条出现「已封炉」');
  await L.assert(c, (await L.txt(c, '.hero-actions')).includes('重新启炉'), '洞府主按钮变为「重新启炉」');
  await L.shot(c, '27-fenglu-dongfu-full', true);
  await L.sleep(2200);
  const secF1 = (await L.state(c)).sitting.continuousSec;
  await L.assert(c, secF1 === 0, '封炉后守火钟休眠，不再累计静坐');
  await L.click(c, '[data-act="quick-fenglu"]');
  await L.sleep(200);
  sF = await L.state(c);
  await L.assert(c, sF.today.fenglu === false, '点「重新启炉」立即恢复守火');
  await L.assert(c, (await L.txt(c, '.hero-actions')).includes('封炉'), '主按钮恢复为「封炉」');

  // ============ G. 休沐牌 ============
  await L.seed(c, PROFILE, '');
  await L.click(c, '.tab-btn[data-tab="gongke"]');
  await L.sleep(200);
  await L.assert(c, (await L.txt(c, '[data-act="rest-day"]')).includes('1 枚'), '初始有 1 枚休沐牌');
  await L.click(c, '[data-act="rest-day"]');
  await L.sleep(200);
  const sR = await L.state(c);
  await L.assert(c, sR.today.rest === true && sR.today.unxi === true && sR.restTokens === 0, '使用休沐牌：今日休沐、仍算「不熄」、令牌归零');
  await L.assert(c, (await L.txt(c, '.page-head')).includes('今日休沐'), '功课页状态显示「今日休沐」');
  await L.assert(c, await c.eval('document.querySelector("[data-act=\\"rest-day\\"]").disabled'), '休沐后按钮置灰');
  await L.click(c, '.tab-btn[data-tab="dongfu"]');
  await L.sleep(200);
  await L.click(c, '.tab-btn[data-tab="xingji"]');
  await L.sleep(250);
  await L.assert(c, await L.exists(c, '.page-xingji'), '行迹页可打开');
  await L.shot(c, '28-xingji', true);

  // ============ H. 疼痛申报 → 走火 → 温养解除 ============
  await L.seed(c, PROFILE, '');
  await L.click(c, '[data-act="start-main"]');
  await L.sleep(1200);
  await L.assert(c, await L.exists(c, '[data-act="session-pain"]'), '正课跟练中出现「这里疼 / 不适」按钮');
  await L.shot(c, '29-main-pain-btn');
  await L.click(c, '[data-act="session-pain"]');
  await L.sleep(300);
  let sZ = await L.state(c);
  await L.assert(c, sZ.zouhuoUntil > Date.now() + 23 * 3600000, '疼痛申报立即进入走火（24 小时）');
  await L.assert(c, (await L.txt(c, '.modal-title')).includes('护住它'), '弹出「走火 · 先停一下」照护弹窗');
  await L.shot(c, '30-zouhuo-care');
  await L.click(c, '[data-act="modal-close"]');
  await L.sleep(200);
  await L.assert(c, (await L.txt(c, '.day-status')).includes('走火'), '洞府状态条出现「走火 · 宜温养」');
  await L.assert(c, (await L.txt(c, '.hero-actions')).includes('温养课'), '洞府主操作区出现「温养课 · 解除走火」按钮');
  await L.shot(c, '31-zouhuo-dongfu');
  await L.click(c, '[data-act="start-wenyang"]');
  await L.sleep(300);
  await L.assert(c, await L.exists(c, '.session'), '温养课进入跟练');
  await L.click(c, '[data-act="session-speed"]');
  await L.waitSessionDone(c, 60000);
  await L.sleep(350);
  await L.assert(c, (await L.txt(c, '.result-kicker')).includes('温养已成'), '温养课结算出现');
  const wTxt = await L.txt(c, '.result');
  await L.assert(c, wTxt.includes('走火已解除') || wTxt.includes('解除走火'), '温养结算注明走火已解除');
  await L.shot(c, '32-wenyang-result');
  sZ = await L.state(c);
  await L.assert(c, sZ.zouhuoUntil === 0, '温养完成后走火解除（zouhuoUntil = 0）');
  await L.click(c, '[data-act="result-close"]');
  await L.assert(c, !(await L.txt(c, '.day-status')).includes('走火'), '洞府状态条不再显示走火');
  await L.sleep(1200);

  // ============ I. 刷新持久化 ============
  await L.seed(c, PROFILE, '');
  await L.click(c, '[data-act="start-main"]');
  await L.sleep(1500);
  await c.eval('location.reload(); 1');
  await L.sleep(1000);
  const sAfter = await L.state(c);
  await L.assert(c, sAfter && sAfter.today.zuoXiu === false, '跟练中途刷新：本次不计修为，日课未被误记');
  await L.assert(c, !(await L.exists(c, '.session')), '刷新后不残留跟练弹窗');
  await L.assert(c, await L.exists(c, '.page-dongfu'), '刷新后回到洞府界面');
  L.dumpErrors(c);
  console.log('阶段3 完成');
  await L.closeTarget(c);
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
