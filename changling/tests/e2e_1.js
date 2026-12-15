// 阶段 1：立契 5 步 → 引火第一课（加速）→ 欢迎弹窗 → 洞府
const L = require('./e2e_lib');
(async () => {
  const c = await L.open();
  // 清空存档，确保从立契开始
  // 清空存档并刷新（置 resetting 标记，避免页面 pagehide 时把内存进度又写回去）
  await c.eval('(function(){ var r=window.__CM && window.__CM.getRuntime(); if(r) r.resetting = true; localStorage.removeItem("changming_save_v2"); location.reload(); })()');
  await L.sleep(900);
  await L.assert(c, await L.exists(c, '.onboard-card'), '首次进入显示立契弹窗');
  await L.assert(c, await L.exists(c, '#topbar.hidden, #topbar[class*="hidden"]'), '立契时隐藏主界面顶栏');
  await L.shot(c, '01-onboard');

  // ---- 第 1 步：立号 ----
  await c.eval(`(function(){var e=document.querySelector('#obName'); e.value='陈守一'; e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  await L.click(c, '[data-act="ob-next"]');
  await L.assert(c, (await L.txt(c, '.ob-step-title')).includes('坐多久'), '第 2 步「问坐」');
  await L.assert(c, (await L.txt(c, '.ob-step-k')).includes('第 2 步'), '步骤指示为第 2 步');

  // ---- 第 2 步：问坐 ----
  await L.click(c, '[data-act="ob-choice"][data-group="sitHours"][data-val="9+"]');
  await L.assert(c, await L.exists(c, '.opt.active[data-val="9+"]'), '久坐时长选择生效（9 小时以上）');
  await L.click(c, '[data-act="ob-choice"][data-group="hardTime"][data-val="上午"]');
  await L.assert(c, await L.exists(c, '.pick.active[data-val="上午"]'), '易忘时段选择生效（上午）');
  await L.shot(c, '02-onboard-step2');
  await L.click(c, '[data-act="ob-next"]');

  // ---- 第 3 步：照身 ----
  await L.assert(c, (await L.txt(c, '.ob-step-title')).includes('照一照'), '第 3 步「照身」');
  await L.click(c, '[data-act="ob-sore"][data-val="knee"]');
  await L.assert(c, await L.exists(c, '.info-note'), '选「膝」后出现替换说明');
  await L.assert(c, await L.exists(c, '.pick.sore.active[data-val="knee"]'), '膝部不适被选中');
  // 安全项勾选 → 警告出现 → 取消勾选
  await L.click(c, '.safe-check input');
  await L.assert(c, await L.exists(c, '.warn-note'), '勾选安全项后出现提醒');
  await L.click(c, '.safe-check input');
  await L.assert(c, !(await L.exists(c, '.warn-note')), '取消勾选后提醒消失');
  await L.shot(c, '03-onboard-step3');
  await L.click(c, '[data-act="ob-next"]');

  // ---- 第 4 步：择薪 ----
  await L.assert(c, (await L.txt(c, '.ob-step-title')).includes('择一条薪路'), '第 4 步「择薪」');
  await L.click(c, '[data-act="ob-choice"][data-group="intensity"][data-val="tanxin"]');
  await L.assert(c, await L.exists(c, '.opt.active[data-val="tanxin"]'), '择薪「添薪」被选中');
  await L.click(c, '[data-act="ob-next"]');

  // ---- 第 5 步：引火 ----
  await L.assert(c, (await L.txt(c, '.ob-step-title')).includes('点燃命火'), '第 5 步「引火」');
  const sum = await L.txt(c, '.ob-summary');
  await L.assert(c, sum.includes('陈守一') && sum.includes('9+') && sum.includes('膝') && sum.includes('添薪'), '立契摘要汇总了道号/久坐/旧伤/择薪：' + sum.replace(/\n/g, ' ').slice(0, 90));
  await L.shot(c, '04-onboard-step5');
  await L.click(c, '[data-act="ob-go"]');

  // ---- 引火第一课 ----
  await L.sleep(300);
  await L.assert(c, await L.exists(c, '.session'), '进入引火第一课跟练界面');
  await L.assert(c, (await L.txt(c, '.session-name')).includes('引火'), '跟练标题为「引火」');
  await L.shot(c, '05-intro-session');
  // 尚未完成时刷新，不应写入存档
  const before = await L.state(c);
  await L.assert(c, before === null, '立契完成前未写入存档');
  // 暂停 / 继续
  await L.sleep(200);
  const e0 = await c.eval('window.__CM.getSession().elapsed');
  await L.click(c, '[data-act="session-pause"]');
  await L.assert(c, await L.exists(c, '#sessionPaused:not(.hidden)'), '暂停后显示「已暂停」');
  await L.sleep(1500);
  const e1 = await c.eval('window.__CM.getSession().elapsed');
  await L.assert(c, e1 === e0, '暂停期间计时不走（暂停于 ' + e0 + ' 秒，1.5 秒后仍为 ' + e1 + ' 秒）');
  await L.click(c, '[data-act="session-pause"]');
  // 加速 ×6
  await L.click(c, '[data-act="session-speed"]');
  await L.assert(c, (await c.eval('window.__CM.getSession().speed')) === 6, '跟练中可开启加速 ×6');
  await L.assert(c, (await L.txt(c, '#sessionSpeedBtn')).includes('恢复'), '加速按钮文案切换为「恢复正常速度」');
  await L.sleep(2500);
  const el = await c.eval('window.__CM.getSession() ? window.__CM.getSession().elapsed : -1');
  await L.assert(c, el >= 12, '加速后计时按 6 倍推进（2.5 秒后 elapsed=' + el + '）');
  await L.shot(c, '06-intro-session-speed');
  // 等第一课结束
  await L.waitSessionDone(c, 60000);
  await L.sleep(400);
  await L.assert(c, await L.exists(c, '.result-title'), '跟练结束后弹出立契完成欢迎页');
  await L.assert(c, (await L.txt(c, '.result-kicker')).includes('立契已成'), '欢迎页显示「立契已成 · 引火一重」');
  const s1 = await L.state(c);
  await L.assert(c, s1 && s1.profile.name === '陈守一' && s1.majorIdx === 0 && s1.xp === 30, '存档已写入：道号陈守一 / 引火境 / 修为 30');
  await L.assert(c, s1.profile.sore.indexOf('knee') >= 0 && s1.profile.sitHours === '9+' && s1.profile.hardTime === '上午' && s1.profile.intensity === 'tanxin', '存档保留了立契中的久坐/时段/旧伤/择薪');
  await L.shot(c, '07-welcome');
  await L.click(c, '[data-act="welcome-close"]');
  await L.sleep(300);
  await L.assert(c, !(await L.exists(c, '.onboard')), '点击「进入洞府」后关闭立契层');
  await L.assert(c, !(await c.eval('document.querySelector("#topbar").classList.contains("hidden")')), '主界面顶栏显示');
  await L.assert(c, await L.exists(c, '#pet'), '右下角守火钟出现');
  await L.shot(c, '08-dongfu-day1');
  await L.shot(c, '08-dongfu-day1-full', true);

  // 刷新页面：进度保留
  await c.eval('location.reload(); 1');
  await L.sleep(1000);
  const s2 = await L.state(c);
  await L.assert(c, s2 && s2.profile.name === '陈守一' && s2.xp === 30, '刷新页面后存档与进度保留（不走立契）');
  await L.assert(c, !(await L.exists(c, '.onboard')), '刷新后不再出现立契弹窗');

  L.dumpErrors(c);
  console.log('阶段1 完成');
  c.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
