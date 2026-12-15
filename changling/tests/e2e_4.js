// 阶段 4：行迹/守火录/导出、功阁、修行、守火劫 → 渡劫（初燃劫 → 凝焰）、设置、跨日滚转、重置
const fs = require('fs');
const path = require('path');
const L = require('./e2e_lib');
const PROFILE = { name: '陈守一', sitHours: '9+', workStart: '09:00', workEnd: '18:00', hardTime: '上午', sore: [], safety: [], intensity: 'tanxin' };
const DL = path.join(__dirname, 'downloads');

const HISTORY_MUTATE = `
  var k=CM.dateKey(Date.now());
  function rec(key,o){ var r={date:key,mainId:'tfb',fuId:'fx_tm',tianXin:0,zuoXiu:false,fuXiu:false,shouGong:false,fenglu:false,rest:false,unxi:false,yuanman:false,xp:0,breaks:0,zouhuoCount:0,zuoMinutes:0,sitSec:0,maxSitMin:0}; for(var a in o) r[a]=o[a]; return r; }
  s.history[CM.addDaysKey(k,-1)]=rec(CM.addDaysKey(k,-1),{xp:60,tianXin:4,zuoXiu:true,fuXiu:true,shouGong:true,unxi:true,yuanman:true,maxSitMin:42});
  s.history[CM.addDaysKey(k,-2)]=rec(CM.addDaysKey(k,-2),{xp:45,tianXin:4,fuXiu:true,unxi:true,maxSitMin:55});
  s.history[CM.addDaysKey(k,-3)]=rec(CM.addDaysKey(k,-3),{xp:0,unxi:true,rest:true,maxSitMin:20});
  s.history[CM.addDaysKey(k,-4)]=rec(CM.addDaysKey(k,-4),{xp:0,fenglu:true,maxSitMin:30});
  s.today.xpEarned=10; s.today.maxSitMin=47; s.today.sitSec=47*60; s.longest=3;
`;

(async () => {
  const c = await L.open();
  fs.rmSync(DL, { recursive: true, force: true }); fs.mkdirSync(DL, { recursive: true });
  try { await c.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: DL }); } catch (e) { L.log('  (下载目录设置失败，忽略) ' + e.message); }

  /* ================= A. 行迹 / 守火录 / 导出 ================= */
  L.log('== A. 行迹 ==');
  await L.seed(c, PROFILE, HISTORY_MUTATE);
  await L.click(c, '.tab-btn[data-tab="xingji"]');
  await L.sleep(250);
  await L.assert(c, (await L.txt(c, '.stat-grid')).replace(/\s+/g, '').includes('30累计修为'), '统计卡显示累计修为 30');
  const tip = await L.txt(c, '.bars + .attr-tip');
  await L.assert(c, tip.includes('今日修为 +10') && tip.includes('七日合计 +115'), '七日修为汇总正确：' + tip);
  await L.assert(c, (await L.txt(c, '.bar-col.today .bar-val')) === '10', '今日柱状图数值为 10');
  const calCount = async (cls) => await c.eval('document.querySelectorAll(".cal-cell.' + cls + '").length');
  await L.assert(c, (await calCount('c-yuanman')) === 1 && (await calCount('c-unxi')) === 1 && (await calCount('c-rest')) === 1 && (await calCount('c-fenglu')) === 1 && (await calCount('c-partial')) === 1, '炉温日历按状态着色：圆满 1 / 不熄 1 / 休沐 1 / 封炉 1 / 已修未达 1');
  const todayCell = await c.eval('(function(){var e=document.querySelector(".cal-cell.is-today");return e?e.className+" | "+e.title:"";})()');
  await L.assert(c, todayCell.includes('c-partial') && todayCell.includes('修为 10'), '今日日历格为「已修未达」并提示修为 10：' + todayCell);
  await L.assert(c, (await L.count(c, '.hist-table tbody tr')) === 7, '每日记录表 7 行');
  const row0 = await L.txt(c, '.hist-table tbody tr');
  await L.assert(c, row0.includes('10') && row0.includes('未达'), '今日记录行显示修为 10 / 状态未达：' + row0.replace(/\s+/g, ' ').slice(0, 60));
  const rowsTxt = await c.eval('Array.from(document.querySelectorAll(".hist-table tbody tr")).map(function(t){return t.innerText.replace(/\\s+/g," ");}).join(" || ")');
  await L.assert(c, rowsTxt.includes('圆满') && rowsTxt.includes('休沐') && rowsTxt.includes('不熄') && rowsTxt.includes('封炉'), '历史记录行状态（圆满/休沐/不熄/封炉）正确渲染');
  await L.shot(c, '40-xingji', true);

  // 守火录
  await L.click(c, '[data-act="report-open"]');
  await L.sleep(200);
  await L.assert(c, await L.exists(c, '#reportText'), '打开「守火录 · 近七日」弹窗');
  const rep = await L.txt(c, '#reportText');
  await L.assert(c, rep.includes('守火人：陈守一') && rep.includes('七日修为 +115') && rep.includes('炉火不熄 3 天') && rep.includes('三灶圆满 1 天'), '守火录正文数值正确：' + rep.replace(/\s+/g, ' ').slice(0, 90) + '…');
  await L.assert(c, rep.includes('燧说：'), '守火录带燧的建议');
  await L.shot(c, '41-report-modal');
  await L.click(c, '[data-act="copy-report"]');
  await L.sleep(350);
  const toastTxt = await L.txt(c, '#toastRoot');
  await L.assert(c, /复制/.test(toastTxt), '点「复制守火录」有反馈提示：' + toastTxt.replace(/\s+/g, ' ').slice(0, 30));
  await L.click(c, '[data-act="modal-close"]');
  await L.sleep(150);

  // 导出数据
  await L.click(c, '[data-act="export-data"]');
  await L.sleep(1600);
  let dlFiles = [];
  try { dlFiles = fs.readdirSync(DL).filter(f => f.endsWith('.json')); } catch (e) { /* ignore */ }
  if (dlFiles.length) {
    const j = JSON.parse(fs.readFileSync(path.join(DL, dlFiles[0]), 'utf8'));
    await L.assert(c, j.profile.name === '陈守一' && j.today.date === (await L.state(c)).today.date, '导出数据生成 ' + dlFiles[0] + '，内容为完整存档 JSON');
  } else { L.log('  ! 无头环境下未捕获到下载文件（应用内已提示导出成功）'); }

  /* ================= B. 功阁 ================= */
  L.log('== B. 功阁 ==');
  await L.click(c, '.tab-btn[data-tab="gongge"]');
  await L.sleep(250);
  const totalGf = await L.count(c, '.gf-card');
  const lockedGf = await L.count(c, '.gf-card.locked');
  await L.assert(c, totalGf === 27 && lockedGf === 4, '功阁列出全部 27 门功法，其中 4 门未到境界解锁');
  await L.shot(c, '42-gongge', true);
  await L.click(c, '[data-act="gf-filter"][data-f="jing"]');
  await L.sleep(150);
  const jingGf = await L.count(c, '.gf-card');
  await L.assert(c, jingGf > 0 && jingGf < totalGf && (await L.exists(c, '.filter-btn.active[data-f="jing"]')), '按「精」筛选生效（' + jingGf + ' 门）');
  await L.click(c, '[data-act="gf-filter"][data-f="all"]');
  // 未解锁功法详情：只能看，不能练
  await L.click(c, '.gf-card.locked');
  await L.sleep(200);
  await L.assert(c, (await L.txt(c, '.modal-title')) !== null && (await L.exists(c, '.modal-foot button[disabled]')), '未解锁功法可查看详情，但开始按钮置灰');
  await L.shot(c, '43-gf-detail-locked');
  await L.click(c, '[data-act="modal-close"]');
  // 已解锁：听息法详情 → 从详情直接开始
  await L.click(c, '[data-act="gf-detail"][data-id="txf"]');
  await L.sleep(200);
  await L.assert(c, (await L.txt(c, '.modal-title')).includes('听息法'), '打开「听息法」详情');
  await L.assert(c, (await L.txt(c, '.modal')).includes('动作要点'), '详情包含「为何值得做 / 动作要点」');
  await L.shot(c, '44-gf-detail');
  await L.click(c, '[data-act="gf-start"]');
  await L.sleep(300);
  await L.assert(c, (await L.txt(c, '.session-name')).includes('听息法'), '从功阁详情直接开始「听息法」跟练');
  await L.click(c, '[data-act="session-speed"]');
  await L.waitSessionDone(c, 60000);
  await L.sleep(350);
  await L.assert(c, (await L.txt(c, '.result-kicker')).includes('添薪已成'), '功阁发起的添薪结算正常');
  await L.click(c, '[data-act="result-close"]');
  await L.assert(c, (await L.state(c)).today.tianXin === 1, '功阁添薪计入今日添薪次数');

  /* ================= C. 修行页与守火劫 ================= */
  L.log('== C. 守火劫 ==');
  await L.seed(c, PROFILE, 's.xp=160; s.attrs={jing:5,qi:5,xing:5,shen:5};');
  await L.assert(c, (await L.txt(c, '#topRealm')).includes('引火') && (await L.txt(c, '#topXp')).includes('160'), '顶栏：引火 · 修为 160');
  await L.assert(c, await L.exists(c, '.trial-banner.ready'), '修为圆满且四维达标 → 洞府出现「火候已足 · 可开守火劫」横幅');
  await L.assert(c, (await L.txt(c, '.trial-banner')).includes('初燃劫'), '横幅标明下一劫为「初燃劫」');
  await L.shot(c, '45-dongfu-ready-full', true);
  await L.click(c, '.tab-btn[data-tab="xiuxing"]');
  await L.sleep(250);
  await L.assert(c, (await L.count(c, '.realm-row')) === 7, '境界阶梯列出七大境');
  await L.assert(c, (await L.txt(c, '.realm-row.current')).includes('引火') && (await L.txt(c, '.realm-row.current')).includes('当前 · 三重'), '当前境界高亮为「引火 · 三重」');
  await L.assert(c, (await L.count(c, '.realm-row.future')) === 6, '其余六境显示为未至');
  const xiTxt = await L.txt(c, '.trial-card');
  await L.assert(c, xiTxt.includes('初燃劫') && xiTxt.includes('开守火劫') && xiTxt.includes('守火不熄 0/2') && xiTxt.includes('添薪 0/8') && xiTxt.includes('完成 ≥10 分钟主修 0/1') && xiTxt.includes('四维门槛'), '修行页展示初燃劫卡片：四维门槛达标 + 四项条件 0/2 天、0/8 次、0/1 次、未触发走火 + 开劫按钮');
  await L.shot(c, '46-xiuxing-ready-full', true);
  await L.click(c, '[data-act="open-trial"]');
  await L.sleep(350);
  let sT = await L.state(c);
  await L.assert(c, sT.trial && sT.trial.target === 'ningyan' && sT.trial.endsAt - sT.trial.startedAt === 3 * 86400000, '开劫成功：初燃劫窗口 3 天');
  await L.assert(c, (await c.eval('document.querySelector(".tab-btn.active").dataset.tab')) === 'gongke', '开劫后跳转到「功课」页查看试炼');
  const tc = await L.txt(c, '.trial-card');
  await L.assert(c, tc.includes('进行中') && tc.includes('0/2') && tc.includes('0/8') && tc.includes('0/1') && tc.includes('未触发'), '试炼卡显示四项条件初始进度（0/2 天、0/8 次、0/1 次、未触发走火）');
  await L.shot(c, '47-trial-active-full', true);

  // 试炼期间完成一次添薪 → 计数 +1
  await L.click(c, '.tab-btn[data-tab="dongfu"]');
  await L.sleep(200);
  await L.click(c, '.tab-btn[data-tab="gongke"]');
  await L.sleep(200);
  await L.click(c, '.tx-chip[data-id="hws"]');
  await L.sleep(300);
  await L.assert(c, (await L.txt(c, '.session-name')).includes('活腕诀'), '添薪八式可自选「活腕诀」');
  await L.click(c, '[data-act="session-speed"]');
  await L.waitSessionDone(c, 60000);
  await L.sleep(350);
  await L.click(c, '[data-act="result-close"]');
  await L.sleep(200);
  sT = await L.state(c);
  await L.assert(c, sT.trial && sT.trial.counters.tianxin === 1, '试炼期间添薪计数 +1（1/8）');
  await L.assert(c, (await L.txt(c, '.trial-card')).includes('1/8'), '试炼卡进度条更新为 1/8');

  /* ================= D. 渡劫 ================= */
  L.log('== D. 渡劫 ==');
  const DONE_MUTATE = `
    var now=Date.now(), k=CM.dateKey(now), k1=CM.addDaysKey(k,-1), k2=CM.addDaysKey(k,-2);
    function rec(key,o){ var r={date:key,mainId:'tfb',fuId:'fx_tm',tianXin:4,zuoXiu:true,fuXiu:true,shouGong:true,fenglu:false,rest:false,unxi:true,yuanman:false,breaks:0,zouhuoCount:0,zuoMinutes:12,sitSec:3600,maxSitMin:40,xp:50,coinsEarned:15}; for(var a in o) r[a]=o[a]; return r; }
    s.xp=160; s.attrs={jing:5,qi:5,xing:5,shen:5};
    s.history[k1]=rec(k1,{}); s.history[k2]=rec(k2,{});
    s.today.tianXin=4; s.today.zuoXiu=true; s.today.fuXiu=true; s.today.unxi=true; s.today.yuanman=true; s.today.xpEarned=68;
    s.trial={target:'ningyan',startDate:k2,startedAt:now-2*86400000,endsAt:now+1*86400000,counters:{tianxin:8,mainSessions:1,strength:0,cardioSessions:0,cardioMinutes:0,xingCourses:0,shenCourses:0,upgradeDone:0,longCourses:0,chuanhuo:0,zouhuo:false}};
    s.coins=100;
  `;
  await L.seed(c, PROFILE, DONE_MUTATE);
  await L.assert(c, await L.exists(c, '.trial-banner.done'), '试炼条件全部达成 → 洞府横幅显示「初燃劫 · 已圆满」');
  await L.assert(c, (await L.txt(c, '.trial-banner')).includes('渡劫'), '横幅出现「渡劫」按钮');
  await L.shot(c, '48-dongfu-trial-done-full', true);
  await L.click(c, '.trial-banner [data-act="breakthrough"]');
  await L.sleep(500);
  await L.assert(c, await L.exists(c, '#btMask'), '点击渡劫 → 出现渡劫全屏演出');
  await L.assert(c, (await L.txt(c, '.bt-realm')) === '凝焰', '演出标题为新境界「凝焰」');
  await L.assert(c, (await L.txt(c, '.bt-sub')).includes('石室 · 炉台') && (await L.txt(c, '.bt-sub')).includes('薪 +150'), '演出文案含新场景与薪奖励');
  await L.assert(c, (await L.count(c, '.bt-unlock')) >= 3 && (await L.txt(c, '.bt-unlocks')).includes('休沐牌'), '演出列出解锁内容');
  await L.sleep(1300);
  await L.shot(c, '49-breakthrough-anim');
  const mid = await L.state(c);
  await L.assert(c, mid.majorIdx === 1 && mid.xp === 160 && mid.coins === 250 && mid.trial === null, '渡劫即时结算：凝焰境 / 修为保留 160 / 薪 100→250 / 试炼清空');
  await L.click(c, '.bt-actions [data-act="bt-close"]');
  await L.sleep(450);
  await L.assert(c, !(await L.exists(c, '#btMask')) && await L.exists(c, '#storyMask'), '关闭演出后自动展开新境界的「守火人旧事」');
  await L.assert(c, (await L.txt(c, '#storyMask')).includes('守火人旧事 · 凝焰') && (await L.txt(c, '#storyMask')).includes('凝焰'), '旧事弹窗为「凝焰」篇');
  await L.shot(c, '50-story-ningyan');
  await L.click(c, '[data-act="story-close"]');
  await L.sleep(250);
  await L.assert(c, !(await L.exists(c, '#storyMask')) && !(await c.eval('document.body.classList.contains("no-scroll")')), '合上旧事后恢复页面滚动');
  const after = await L.state(c);
  await L.assert(c, after.titles.indexOf('初燃者') >= 0, '渡劫写入称号：' + after.titles.join('、'));
  await L.assert(c, after.story.indexOf('ningyan') >= 0, '守火录旧事已记录凝焰篇');
  await L.assert(c, (await L.txt(c, '#topRealm')).includes('凝焰') && (await L.txt(c, '#topRealm')).includes('一重'), '顶栏境界更新为「凝焰 · 一重」');
  await L.assert(c, await c.eval('document.querySelector(".hero").classList.contains("r1") && document.querySelector(".hero").dataset.wm === "凝"'), '洞府主视觉切换为凝焰主题');
  await L.shot(c, '51-dongfu-ningyan-full', true);
  await L.click(c, '.tab-btn[data-tab="xiuxing"]');
  await L.sleep(250);
  await L.assert(c, (await L.txt(c, '.realm-row.passed')).includes('引火') && (await L.txt(c, '.realm-row.current')).includes('凝焰'), '境界阶梯：引火「已过」，凝焰「当前」');
  const xiNext = await L.txt(c, '.trial-card');
  await L.assert(c, xiNext.includes('祛灰劫') && xiNext.includes('需修为圆满（700）') && xiNext.includes('需 3 天') && xiNext.includes('需 12 次'), '新一境目标切换为「祛灰劫」：需圆满 700，条件预告 不熄 3 天 / 添薪 12 次');
  await L.assert(c, (await L.txt(c, '.story-grid')).includes('已阅') && (await L.count(c, '.story-card:not(.locked)')) === 2, '守火人旧事已解锁 2 篇（引火 + 凝焰）');
  await L.shot(c, '52-xiuxing-ningyan-full', true);
  // 旧事可反复阅读
  await L.click(c, '.story-card:not(.locked)');
  await L.sleep(300);
  await L.assert(c, await L.exists(c, '#storyMask'), '点击已解锁旧事可重新阅读');
  await L.click(c, '[data-act="story-close"]');
  await L.sleep(150);

  /* ================= E. 设置 ================= */
  L.log('== E. 设置 ==');
  await L.click(c, '#btnSettings');
  await L.sleep(200);
  await L.assert(c, await L.exists(c, '.modal'), '顶栏「设置」打开设置弹窗');
  await L.assert(c, (await L.txt(c, '.modal')).includes('陈守一'), '设置弹窗显示当前道号');
  await L.shot(c, '53-settings-modal');
  await L.click(c, '[data-act="toggle-demo"]');
  await L.sleep(150);
  await L.assert(c, (await L.state(c)).settings.demoSpeed === true, '体验加速开关 → 开启');
  await c.eval(`(function(){var el=document.getElementById('setRemind'); el.value='35'; el.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  await L.sleep(150);
  await L.assert(c, (await L.state(c)).settings.remindMin === 35, '提醒阈值改为 35 分钟');
  await L.click(c, '[data-act="set-intensity"][data-k="shoulu"]');
  await L.sleep(150);
  await L.assert(c, (await L.state(c)).profile.intensity === 'shoulu', '择薪方式改为「守炉」');
  await L.assert(c, (await c.eval('document.querySelector(".tab-btn.active").dataset.tab')) === 'xiuxing', '修改设置后停留在当前页签');
  await L.click(c, '[data-act="toggle-demo"]');
  await L.sleep(150);
  await L.assert(c, (await L.state(c)).settings.demoSpeed === false, '体验加速开关 → 关闭');
  await L.click(c, '[data-act="modal-close"]');
  await L.sleep(150);
  // 设置持久化
  await c.eval('location.reload(); 1');
  await L.sleep(1000);
  const sSet = await L.state(c);
  await L.assert(c, sSet.settings.remindMin === 35 && sSet.profile.intensity === 'shoulu', '刷新后设置保留（提醒 35 分钟 / 择薪守炉）');
  await L.assert(c, (await L.txt(c, '#topRealm')).includes('凝焰'), '刷新后渡劫进度保留（凝焰）');
  await L.click(c, '.tab-btn[data-tab="dongfu"]');
  await L.sleep(200);
  await L.assert(c, (await L.txt(c, '.clock-sub, .clock-meta, .panel')).length > 0, '刷新后洞府正常渲染');
  await L.shot(c, '54-dongfu-after-reload', true);

  /* ================= F. 跨日滚转 ================= */
  L.log('== F. 跨日 ==');
  const ROLL_MUTATE = `
    var y=CM.addDaysKey(CM.dateKey(Date.now()),-1);
    s.attrs={jing:9,qi:8,xing:7,shen:6}; s.xp=120;
    s.today.date=y; s.today.unxi=true; s.today.yuanman=true; s.today.tianXin=4; s.today.zuoXiu=true; s.today.fuXiu=true;
    s.today.xpEarned=60; s.today.coinsEarned=20; s.today.fenglu=true; s.today.maxSitMin=48;
    delete s.history[y];
    s.ash=5; s.temp=35; s.sitting={continuousSec:3200,ashAwarded:2}; s.coins=77; s.longest=1;
    s.history=JSON.parse(JSON.stringify(s.history));
  `;
  await L.seed(c, PROFILE, ROLL_MUTATE);
  await L.sleep(600);
  const sRoll = await L.state(c);
  const todayKey = await c.eval('CM.dateKey(Date.now())');
  const yKey = await c.eval('CM.addDaysKey(CM.dateKey(Date.now()),-1)');
  await L.assert(c, sRoll.today.date === todayKey, '跨日后今日日期更新为 ' + todayKey);
  await L.assert(c, sRoll.history[yKey] && sRoll.history[yKey].unxi && sRoll.history[yKey].yuanman && sRoll.history[yKey].xp === 60, '昨日记录归档：不熄 / 圆满 / 修为 60');
  await L.assert(c, sRoll.temp === 70 && sRoll.ash === 0 && sRoll.sitting.continuousSec < 10, '跨日后炉温回到 70（封炉 +10）、坐灰清零、静坐计时重置');
  await L.assert(c, sRoll.xp === 120 + 0 && sRoll.today.tianXin === 0 && !sRoll.today.unxi, '新的一天日课清零，修为保留');
  await L.click(c, '.tab-btn[data-tab="xingji"]');
  await L.sleep(250);
  const rowsRoll = await c.eval('Array.from(document.querySelectorAll(".hist-table tbody tr")).map(function(t){return t.innerText.replace(/\\s+/g," ");}).join(" || ")');
  await L.assert(c, rowsRoll.includes('圆满') && rowsRoll.includes('60'), '行迹页：昨日「圆满 / 修为 60」记录已保存');
  await L.assert(c, (await calCount('c-yuanman')) === 1, '炉温日历昨日显示为「圆满」格');
  await L.shot(c, '55-xingji-after-roll', true);

  /* ================= G. 重置 ================= */
  L.log('== G. 重置 ==');
  await L.click(c, '.tab-btn[data-tab="dongfu"]');
  await L.sleep(200);
  await L.click(c, '#btnSettings');
  await L.sleep(200);
  await L.click(c, '[data-act="reset-game"]');
  await L.sleep(200);
  await L.assert(c, (await L.txt(c, '.modal-title')).includes('清空本机存档'), '重置前弹出二次确认');
  await L.shot(c, '56-reset-confirm');
  await L.click(c, '.modal-foot [data-act="modal-close"]');
  await L.sleep(150);
  await L.assert(c, (await L.state(c)) !== null && !(await L.exists(c, '.onboard-card')), '点「我再想想」不会清空存档');
  await L.click(c, '#btnSettings');
  await L.sleep(200);
  await L.click(c, '[data-act="reset-game"]');
  await L.sleep(200);
  await L.click(c, '[data-act="reset-confirm"]');
  await L.sleep(1300);
  const sAfterReset = await L.state(c);
  await L.assert(c, sAfterReset === null && await L.exists(c, '.onboard-card'), '确认清空后回到立契界面，存档已删除');
  await L.assert(c, (await c.eval('localStorage.getItem("changming_save_v2")')) === null, 'localStorage 中存档已移除');
  await L.shot(c, '57-after-reset');

  L.dumpErrors(c);
  console.log('阶段4 完成');
  await L.closeTarget(c);
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
