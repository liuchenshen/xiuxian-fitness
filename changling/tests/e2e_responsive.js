// 响应式检查：手机 390×844 与平板 820×1180 下各页是否横向溢出，并留截图
const path = require('path');
const L = require('./e2e_lib');
const PROFILE = { name: '陈守一', sitHours: '9+', workStart: '09:00', workEnd: '18:00', hardTime: '上午', sore: ['knee'], safety: [], intensity: 'tanxin' };
const MUT = `
  var k=CM.dateKey(Date.now());
  function rec(key,o){ var r={date:key,mainId:'tfb',fuId:'fx_tm',tianXin:4,zuoXiu:true,fuXiu:true,shouGong:true,fenglu:false,rest:false,unxi:true,yuanman:false,breaks:0,zouhuoCount:0,zuoMinutes:12,sitSec:3600,maxSitMin:40,xp:50,coinsEarned:15}; for(var a in o) r[a]=o[a]; return r; }
  s.xp=150; s.attrs={jing:8,qi:7,xing:6,shen:5}; s.ash=2; s.temp=74; s.coins=120; s.longest=4;
  s.history[CM.addDaysKey(k,-1)]=rec(CM.addDaysKey(k,-1),{yuanman:true,xp:72});
  s.history[CM.addDaysKey(k,-2)]=rec(CM.addDaysKey(k,-2),{xp:48});
  s.history[CM.addDaysKey(k,-3)]=rec(CM.addDaysKey(k,-3),{xp:0,rest:true,zuoXiu:false,fuXiu:false,shouGong:false,tianXin:0});
  s.titles=['初燃者','祛灰人']; s.story=['yinhuo','ningyan'];
  s.trial=null;
  s.today.tianXin=1; s.today.xpEarned=16;
`;
(async () => {
  const c = await L.open();
  for (const vp of [{ w: 390, h: 844, n: 'm' }, { w: 820, h: 1180, n: 't' }, { w: 1440, h: 960, n: 'd' }]) {
    await c.send('Emulation.setDeviceMetricsOverride', { width: vp.w, height: vp.h, deviceScaleFactor: 1, mobile: vp.w < 500 });
    await L.seed(c, PROFILE, MUT);
    await L.sleep(400);
    for (const tab of ['dongfu', 'gongke', 'gongge', 'xingji', 'xiuxing']) {
      await c.eval(`(function(){var b=document.querySelector('.tab-btn[data-tab="${tab}"]'); if(b) b.click();})()`);
      await L.sleep(280);
      const m = await c.eval('JSON.stringify({sw:document.documentElement.scrollWidth, iw:innerWidth, sh:document.documentElement.scrollHeight})');
      const mm = JSON.parse(m);
      const over = mm.sw > mm.iw + 1;
      L.log('[' + vp.n + ' ' + vp.w + '] ' + tab + ' scrollW=' + mm.sw + ' innerW=' + mm.iw + (over ? '  ← 横向溢出!' : '  ok'));
      await L.shot(c, 'resp-' + vp.n + '-' + tab, true);
    }
    L.log('');
  }
  L.dumpErrors(c);
  await L.closeTarget(c);
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
