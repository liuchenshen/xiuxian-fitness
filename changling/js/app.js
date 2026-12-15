/* 长明 · 人间守火录 —— 界面与交互 */
(function () {
  'use strict';
  const CM = window.CM;
  const LS_KEY = 'changming_save_v2';
  const $ = function (s, r) { return (r || document).querySelector(s); };
  const $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  const ATTRS = ['jing', 'qi', 'xing', 'shen'];
  const LAYER_NAMES = ['', '一重', '二重', '三重'];
  const WD = ['日', '一', '二', '三', '四', '五', '六'];
  const TIER_LABEL = { fan: '凡火', ming: '明火', zhen: '真火' };
  const TYPE_LABEL = { tianxin: '添薪', zuoxiu: '正课', fuxiu: '辅修', shougong: '收功' };
  const INTENSITY_ORDER = ['wei', 'wen', 'wang', 'meng'];

  let state = null;
  let pendingProfile = null;
  const ui = { tab: 'dongfu', gfFilter: 'all', session: null, intensityFor: null, lastResult: null };
  const rt = {
    lastInputAt: Date.now(), hidden: false, away: false, awayPinned: false, wasAway: false,
    nextNudgeAt: 0, retreatUntil: 0, bubble: null, nudgeShown: {}, saveTick: 0, ob: null, sui: null, booted: false, resetting: false
  };

  /* ================= 工具 ================= */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function tsOf(key) { const p = key.split('-'); return new Date(+p[0], +p[1] - 1, +p[2], 12).getTime(); }
  function wdOf(key) { return new Date(tsOf(key)).getDay(); }
  function dateLabel(ts) { const d = new Date(ts); return (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日 · 周' + WD[d.getDay()]; }
  function fmtDur(sec) { sec = Math.max(0, Math.floor(sec)); const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60; const p = function (n) { return n < 10 ? '0' + n : '' + n; }; return h > 0 ? h + ':' + p(m) + ':' + p(s) : p(m) + ':' + p(s); }
  function fmtClock(sec) { sec = Math.max(0, Math.ceil(sec)); const m = Math.floor(sec / 60), s = sec % 60; return (m < 10 ? '0' + m : m) + ':' + (s < 10 ? '0' + s : s); }
  function fmtHM(ts) { const d = new Date(ts); const p = function (n) { return n < 10 ? '0' + n : '' + n; }; return p(d.getHours()) + ':' + p(d.getMinutes()); }
  function tempTier(t) { t = Math.round(t); return t >= 80 ? '炽盛' : t >= 50 ? '温养' : t >= 25 ? '微凉' : '将熄'; }
  function tempTierClass(t) { t = Math.round(t); return t >= 80 ? 'gold' : t >= 50 ? 'jade' : t >= 25 ? 'dark' : 'red'; }
  function attrName(k) { return CM.ATTR_META[k].name; }
  function attrClass(a) { return 'attr-' + (a || 'none'); }
  function attrDot(k) { return '<i style="display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--c-' + k + ');flex:none"></i>'; }
  function attrChip(k, suffix) { return '<span class="chip">' + attrDot(k) + attrName(k) + (suffix || '') + '</span>'; }
  function gongfaAttrChips(g) {
    let h = attrChip(g.attr, ' · 主');
    (g.sub || []).forEach(function (s) { h += attrChip(s, ' · 副'); });
    return h;
  }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function myPick(arr) { return arr[Math.min(arr.length - 1, Math.floor(Math.random() * arr.length))]; }

  function flameSvg() {
    return '<svg class="flame-svg" viewBox="0 0 200 240" aria-hidden="true">' +
      '<circle cx="100" cy="162" r="98" fill="url(#gGlow)"/>' +
      '<g class="flame-outer"><path d="M104 10 C 112 52 150 78 158 126 C 166 178 138 222 100 222 C 62 222 34 184 40 138 C 44 106 66 92 74 62 C 82 80 90 86 96 76 C 92 52 96 28 104 10 Z" fill="url(#gFlameOuter)" opacity=".92"/></g>' +
      '<g class="flame-mid"><path d="M102 70 C 118 100 140 118 142 150 C 144 186 124 210 100 210 C 76 210 56 186 58 154 C 60 128 80 116 86 92 C 92 102 98 106 102 70 Z" fill="url(#gFlameMid)" opacity=".95"/></g>' +
      '<path class="flame-core" d="M100 132 C 112 150 122 162 120 180 C 118 198 110 206 100 206 C 90 206 80 198 80 182 C 80 164 90 154 100 132 Z" fill="url(#gCore)"/>' +
      '<ellipse cx="100" cy="224" rx="34" ry="4" fill="#ffb347" opacity=".35"/></svg>';
  }

  /* ================= 持久化 ================= */
  function save() {
    if (!state) return;
    try { state.lastSeenAt = Date.now(); localStorage.setItem(LS_KEY, JSON.stringify(state)); }
    catch (e) { console.warn('保存失败', e); }
  }
  function load() {
    try {
      const raw = localStorage.getItem(LS_KEY); if (!raw) return null;
      const s = JSON.parse(raw); if (!s || !s.today || !s.profile) return null;
      s.settings = Object.assign({ remindMin: 45, demoSpeed: false }, s.settings || {});
      s.stats = Object.assign({ totalTianxin: 0, totalZuo: 0, totalBreakthroughs: 0, totalZouhuo: 0 }, s.stats || {});
      if (typeof s.majorIdx !== 'number') s.majorIdx = 0;
      if (!s.sitting) s.sitting = { continuousSec: 0, ashAwarded: 0 };
      return s;
    } catch (e) { return null; }
  }

  /* ================= Toast / Modal ================= */
  function toast(text, cls) {
    const root = $('#toastRoot'); if (!root) return;
    const div = document.createElement('div'); div.className = 'toast' + (cls ? ' ' + cls : ''); div.textContent = text;
    root.appendChild(div);
    setTimeout(function () { if (div.parentNode) div.parentNode.removeChild(div); }, 3300);
  }
  function closeModal() { $('#modalRoot').innerHTML = ''; ui.intensityFor = null; }
  function maskWrap(inner, dismiss) {
    return '<div class="modal-mask" ' + (dismiss === false ? '' : 'data-dismiss="1"') + '>' + inner + '</div>';
  }

  /* ================= 顶部 / 导航 ================= */
  function nextLabelOf(ri) {
    if (ri.isEnd) return '三重圆满 · 薪尽火传';
    if (ri.layer < 3) return '距 ' + ri.realm.name + ' · ' + LAYER_NAMES[ri.layer + 1];
    return '距 圆满';
  }
  function renderTop() {
    if (!state) return;
    const ri = CM.getRealmInfo(state);
    $('#topRealm').innerHTML = '<b>' + ri.realm.name + '</b><span>' + ri.layerName + '</span>';
    const needTxt = ri.isEnd ? '已至无尽' : ('还需 ' + ri.xpToNext);
    $('#topXp').innerHTML = '<div class="top-xp-row"><span>修为 ' + needTxt + '</span><span><b>' + state.xp + '</b></span></div>' +
      '<div class="bar"><i style="width:' + Math.round(ri.progress * 100) + '%"></i></div>';
    $('#topCoins').textContent = '薪 ' + state.coins;
    $('#topDate').textContent = dateLabel(Date.now());
  }
  function renderTabs() {
    $$('.tab-btn').forEach(function (b) { b.classList.toggle('active', b.dataset.tab === ui.tab); });
  }
  function switchTab(tab) {
    ui.tab = tab; renderTabs(); renderPage(); try { window.scrollTo(0, 0); } catch (e) { /* ignore */ }
  }
  function showChrome(show) {
    ['topbar', 'tabs', 'footer', 'pet'].forEach(function (id) { const el = document.getElementById(id); if (el) el.classList.toggle('hidden', !show); });
  }

  /* ================= 结算与展示辅助 ================= */
  function suiFor(kind) { const arr = CM.SUI[kind] || CM.SUI.morning; return pick(arr); }
  function trialPhaseText(st) {
    return { ready: '火候已足', attr: '四维未稳', active: '试炼中', done: '劫已圆满', expired: '劫未成', none: '修行中', endless: '无尽长明' }[st.phase] || '';
  }
  function condValText(c) {
    if (c.flag) return c.done ? '未触发' : '已触发';
    return c.cur + '/' + c.target + (c.unit ? ' ' + c.unit : '');
  }
  function trialBanner(st) {
    if (!st || st.phase === 'none' || st.phase === 'endless') return '';
    const next = st.next;
    let cls = '', label = '', desc = '', act = '';
    if (st.phase === 'ready') {
      cls = 'ready'; label = '火候已足 · 可开守火劫';
      desc = next.trial.name + ' · 窗口 ' + next.trial.days + ' 天 · ' + next.trial.desc;
      act = '<button class="btn gold sm" type="button" data-act="open-trial">开守火劫</button>';
    } else if (st.phase === 'attr') {
      cls = ''; label = '火候已足 · 四维尚差';
      const miss = ATTRS.filter(function (k) { return state.attrs[k] < next.attrReq; }).map(function (k) { return attrName(k) + ' ' + state.attrs[k] + '/' + next.attrReq; }).join(' · ');
      desc = '炉基未稳：' + miss;
      act = '<button class="btn-line on-dark sm" type="button" data-act="goto-xiuxing">查看四维</button>';
    } else if (st.phase === 'active') {
      label = next.trial.name + ' · 进行中' + (st.blocked ? '（已废）' : '');
      desc = '余 ' + st.daysLeft + ' 天 · 守火劫在「功课」页同步进度' + (st.blocked ? ' · 本次因走火作废，需重开' : '');
      act = '<button class="btn-line on-dark sm" type="button" data-act="goto-gongke">查看试炼</button>';
    } else if (st.phase === 'done') {
      cls = 'done'; label = next.trial.name + ' · 已圆满';
      desc = '劫云已散，可渡劫入「' + next.name + '」境。';
      act = '<button class="btn gold sm" type="button" data-act="breakthrough">渡劫</button>';
    } else if (st.phase === 'expired') {
      label = next.trial.name + ' · 未成';
      desc = '窗口已过，火还在。歇口气，可以重开。';
      act = '<button class="btn-line on-dark sm" type="button" data-act="open-trial">重开守火劫</button>';
    }
    return '<div class="trial-banner ' + cls + '"><div class="tb-seal">劫</div><div class="tb-body"><div class="tb-title">' + label + '</div><div class="tb-desc">' + desc + '</div></div>' + act + '</div>';
  }

  function trialCardHtml(st, compact) {
    if (!st || st.phase === 'none' || st.phase === 'endless') return '';
    const next = st.next, tr = st.next.trial;
    const isRed = st.phase === 'active' && st.blocked;
    const kick = { ready: '守火劫 · 可开', attr: '守火劫 · 四维未稳', active: '守火劫 · 进行中', done: '守火劫 · 已圆满', expired: '守火劫 · 未成' }[st.phase];
    let badge = '';
    if (st.phase === 'active') badge = '余 ' + st.daysLeft + ' 天';
    else if (st.phase === 'done') badge = '四象俱足';
    else if (st.phase === 'expired') badge = '窗口已过';
    else if (st.phase === 'ready') badge = '修为圆满';
    else badge = '均 ≥ ' + next.attrReq;

    let conds = '';
    (st.conditions || []).forEach(function (c) {
      const pct = c.target ? Math.min(100, Math.round((c.cur / c.target) * 100)) : 0;
      conds += '<div class="cond ' + (c.done ? 'done' : '') + '"><div class="cond-head"><span class="cond-label"><span class="cond-flag">✓</span>' + c.label + '</span>' +
        '<span class="cond-val">' + condValText(c) + '</span></div><div class="cond-bar"><i style="width:' + pct + '%"></i></div></div>';
    });

    let attrBlock = '';
    if (st.phase === 'attr' || st.phase === 'ready') {
      const rows = ATTRS.map(function (k) {
        const ok = state.attrs[k] >= next.attrReq;
        return '<span class="chip ' + (ok ? 'jade' : 'red') + '">' + attrDot(k) + attrName(k) + ' ' + state.attrs[k] + ' / ' + next.attrReq + '</span>';
      }).join('');
      attrBlock = '<div class="trial-note">四维门槛（入' + next.name + '境需四维均 ≥ ' + next.attrReq + '）：</div><div class="dt-kv" style="margin-top:6px">' + rows + '</div>';
    }

    let note = '', actions = '';
    if (st.phase === 'ready') {
      note = '开劫后进入 ' + tr.days + ' 天试炼窗口；期间修为照常累积为「余焰」。劫未成不扣修为、不降境。';
      actions = '<button class="btn gold" type="button" data-act="open-trial">开守火劫</button>';
    } else if (st.phase === 'attr') {
      note = '修为已经圆满，但四维里还有短板。炉基要稳，补齐再开劫。';
      actions = '<button class="btn-line" type="button" data-act="goto-gongke">去补功课</button>';
    } else if (st.phase === 'active') {
      note = st.blocked ? '本次守火劫因「走火」已废。火还在，重开一次即可——这次别硬撑。' : '试炼进行中：完成下列全部条件，即可渡劫。注意：窗口内一旦「走火」，本次守火劫作废。';
      actions = st.blocked
        ? '<button class="btn red" type="button" data-act="open-trial">重开守火劫</button>'
        : '<button class="btn ink" type="button" disabled>条件未满 · 继续守火</button>';
    } else if (st.phase === 'done') {
      note = '四象俱足，劫云已散。此刻可渡劫。';
      actions = '<button class="btn red big" type="button" data-act="breakthrough">渡劫 · 入「' + next.name + '」</button>';
    } else if (st.phase === 'expired') {
      note = '这次窗口过了，条件没凑齐。不扣修为、不降境；歇口气，随时可以重开。';
      actions = '<button class="btn ink" type="button" data-act="open-trial">重开守火劫</button>';
    }
    if (compact) conds = '';

    return '<div class="trial-card ' + (isRed ? 'red' : '') + '">' +
      '<div class="trial-head"><div><div class="trial-kicker">' + kick + ' · 入「' + next.name + '」境</div><div class="trial-name">' + tr.name + '</div>' +
      '<div class="trial-desc">' + tr.desc + '（窗口 ' + tr.days + ' 天）</div></div><div class="trial-count">' + badge + '</div></div>' +
      attrBlock + '<div class="cond-list">' + conds + '</div><div class="trial-note">' + note + '</div>' +
      '<div class="trial-actions">' + actions + '</div></div>';
  }

  /* ================= 洞府 ================= */
  function attrPanelHtml(compact) {
    const max = (function () { let m = 0; ATTRS.forEach(function (k) { m = Math.max(m, state.attrs[k]); }); return Math.max(100, m * 1.15); })();
    let h = '<div class="attr-block">';
    ATTRS.forEach(function (k) {
      const v = state.attrs[k], meta = CM.ATTR_META[k];
      const pct = Math.min(100, Math.round((v / max) * 100));
      h += '<div class="attr-row"><span class="an an-' + k + '"><i></i>' + meta.name + '</span>' +
        '<div class="bar" style="height:9px"><span class="attr-fill af-' + k + '" style="width:' + pct + '%"></span></div>' +
        '<span class="av">' + v + '</span></div>';
    });
    h += '</div>';
    if (!compact) {
      const low = ATTRS.slice().sort(function (a, b) { return state.attrs[a] - state.attrs[b]; })[0];
      h += '<div class="attr-tip">四维对应炉之四基：精（力量根基）· 气（心肺循环）· 形（柔韧体态）· 神（专注睡眠）。当前最薄的是「' + attrName(low) + '」——辅修与换课会优先替它补一点。</div>';
    }
    return h;
  }

  function questRowHtml(kind) {
    const t = state.today;
    if (kind === 'main') {
      const q = CM.getMainQuest(state); const g = q.gongfa;
      return '<div class="quest ' + (t.zuoXiu ? 'done' : '') + '"><span class="quest-glyph ' + attrClass(g.attr) + '">' + g.glyph + '</span>' +
        '<div class="quest-body"><div class="quest-name">' + g.name + (q.half ? '<span class="chip gold">半课</span>' : '') + (t.zuoXiu ? '<span class="stamp">已成</span>' : '') + '</div>' +
        '<div class="quest-desc">主修 · ' + g.real + ' · ' + q.minutes + ' 分钟</div>' +
        '<div class="quest-meta">' + gongfaAttrChips(g) + '<span class="chip">' + (q.half ? '半课 ' + q.minutes + ' 分钟' : q.minutes + ' 分钟') + '</span></div></div>' +
        '<div class="quest-side"><button class="btn ' + (t.zuoXiu ? 'btn-line' : 'ink') + ' sm" type="button" data-act="start-main">' + (t.zuoXiu ? '再练一次' : '开始修炼') + '</button></div></div>';
    }
    if (kind === 'fu') {
      const q = CM.getFuQuest(state); const g = q.gongfa;
      return '<div class="quest ' + (t.fuXiu ? 'done' : '') + '"><span class="quest-glyph ' + attrClass(g.attr) + '">' + g.glyph + '</span>' +
        '<div class="quest-body"><div class="quest-name">' + g.name + (t.fuXiu ? '<span class="stamp">已成</span>' : '') + '</div>' +
        '<div class="quest-desc">辅修 · ' + g.real + ' · ' + g.minutes + ' 分钟</div>' +
        '<div class="quest-meta">' + gongfaAttrChips(g) + '</div></div>' +
        '<div class="quest-side"><button class="btn ' + (t.fuXiu ? 'btn-line' : 'ink') + ' sm" type="button" data-act="start-fu">' + (t.fuXiu ? '再练一次' : '开始辅修') + '</button></div></div>';
    }
    const tg = CM.nextTianxin(state); const done = t.tianXin >= 4;
    let pips = ''; for (let i = 0; i < 4; i++) pips += '<span class="pip ' + (i < t.tianXin ? 'on' : '') + '"></span>';
    return '<div class="quest ' + (done ? 'done' : '') + '"><span class="quest-glyph ' + attrClass(tg.attr) + '">' + tg.glyph + '</span>' +
      '<div class="quest-body"><div class="quest-name">添薪 · ' + tg.name + (done ? '<span class="stamp">已成</span>' : '') + '</div>' +
      '<div class="quest-desc">微修炼 2 分钟 · 今日已添 ' + t.tianXin + ' 次（前 6 次全额 6 修为）</div>' +
      '<div class="quest-meta"><span class="pips">' + pips + '</span><span class="chip">灰 −1 · 炉温 +12</span></div></div>' +
      '<div class="quest-side"><button class="btn ' + (done ? 'btn-line' : 'gold') + ' sm" type="button" data-act="quick-tianxin">立即添薪</button></div></div>';
  }

  /* 历史记录里修为字段叫 xp，今日记录里叫 xpEarned；统一读取 */
  function recXp(r) { return r ? (typeof r.xpEarned === 'number' ? r.xpEarned : (r.xp || 0)) : 0; }
  function weekStripHtml() {
    const todayKey = state.today.date;
    const dow = (wdOf(todayKey) + 6) % 7;
    const monday = CM.addDaysKey(todayKey, -dow);
    let h = '<div class="week-strip">';
    for (let i = 0; i < 7; i++) {
      const key = CM.addDaysKey(monday, i);
      const rec = key === todayKey ? state.today : state.history[key];
      const isFuture = key > todayKey;
      let cls = '';
      if (rec) {
        if (rec.yuanman) cls += ' yuanman'; else if (rec.rest) cls += ' rest'; else if (rec.unxi) cls += ' unxi';
        if (rec.unxi && !rec.yuanman && !rec.rest) cls += ''; else if (!rec.unxi && (recXp(rec) > 0 || rec.tianxin > 0 || rec.breaks > 0)) cls += ' partial';
      }
      if (key === todayKey) cls += ' today';
      if (isFuture) cls += ' future';
      h += '<div class="wk"><span class="wk-name">周' + WD[(i + 1) % 7] + '</span><span class="wk-seal' + cls + '" title="' + key + '">' + parseInt(key.slice(-2), 10) + '</span></div>';
    }
    return h + '</div>';
  }

  function renderDongfu() {
    const now = Date.now();
    const ri = CM.getRealmInfo(state), st = CM.trialStatus(state, now), streak = CM.getStreak(state, now);
    const H = CM.weightH(state, now), t = state.today;
    const temp = Math.round(state.temp);
    if (!rt.sui) rt.sui = myPick(CM.SUI.morning);
    const xpMaxTxt = ri.isEnd ? '∞' : ri.nextThreshold;
    const flameClass = ri.realm.fireClass;

    const hero = '<div class="hero ' + flameClass + '" data-wm="' + ri.realm.name.charAt(0) + '">' +
      '<svg class="hero-mountains" viewBox="0 0 1440 160" preserveAspectRatio="none" aria-hidden="true">' +
      '<path d="M0 120 C160 96 260 130 420 104 C560 80 640 120 780 100 L920 60 L1060 110 L1180 86 L1300 120 L1440 104 L1440 160 L0 160 Z" fill="#0c0906" opacity=".55"/>' +
      '<path d="M0 140 C180 124 300 150 460 132 C620 114 720 146 880 130 C1020 116 1120 148 1280 134 L1440 142 L1440 160 L0 160 Z" fill="#090604" opacity=".7"/></svg>' +
      '<div class="hero-info">' +
      '<div class="hero-kicker">守火人 · ' + esc(state.profile.name) + ' · ' + ri.realm.scene + '</div>' +
      '<div class="hero-realm"><span class="realm-name">' + ri.realm.name + '</span><span class="realm-layer">' + ri.layerName + '</span></div>' +
      '<div class="hero-sub">' + ri.realm.subtitle + ' —— ' + ri.realm.line + '</div>' +
      '<div class="hero-xp"><div class="hero-xp-row"><span>修为</span><b>' + state.xp + '</b><span class="xp-need">/ ' + xpMaxTxt + ' · ' + nextLabelOf(ri) + (ri.isEnd ? '' : ' 还需 ' + ri.xpToNext) + '</span></div>' +
      '<div class="bar on-dark"><i style="width:' + Math.round(ri.progress * 100) + '%"></i></div>' +
      '<div class="hero-xp-foot">' + (ri.capReached && !ri.isEnd && !state.trial ? '修为已满，火候待劫。' : '火候系数 ×' + H.toFixed(2) + ' · 炉温系数 ×' + CM.weightW(state, now).toFixed(2)) + '</div></div>' +
      '<div class="sui-line"><span class="sui-tag">燧</span><span>' + rt.sui + '</span></div>' +
      '<div class="hero-actions">' +
      '<button class="btn gold big" type="button" data-act="quick-tianxin">起身添薪 · 2 分钟</button>' +
      (CM.isZouhuo(state, now) ? '<button class="btn red" type="button" data-act="start-wenyang">温养课 · 解除走火</button>' : '') +
      '<button class="btn ghost-light" type="button" data-act="quick-shougong"' + (t.shouGong ? ' disabled' : '') + '>' + (t.shouGong ? '今日已收功' : '收功') + '</button>' +
      (t.fenglu ? '<button class="btn ghost-light" type="button" data-act="quick-fenglu">重新启炉</button>' : '<button class="btn ghost-light" type="button" data-act="quick-fenglu">封炉</button>') +
      '</div></div>' +
      '<div class="hero-side"><div class="hero-flame">' + flameSvg() + '<div class="flame-caption">' + ri.realm.name + ' · ' + ri.layerName + ' · ' + ri.realm.scene + '</div></div>' +
      '<div class="hero-stats">' +
      '<div class="hstat"><span>炉温</span><b id="heroTemp">' + temp + '<small>' + tempTier(state.temp) + '</small></b></div>' +
      '<div class="hstat"><span>坐灰</span><b id="heroAsh">' + state.ash + '<small>层</small></b></div>' +
      '<div class="hstat"><span>火候</span><b id="heroH">×' + H.toFixed(2) + '</b></div>' +
      '<div class="hstat"><span>守火</span><b id="heroStreak">' + streak.cur + '<small>日 · 最长 ' + streak.longest + '</small></b></div>' +
      '</div></div></div>';

    const questsPanel = '<section class="panel"><div class="panel-title"><h3>今日功课</h3><span class="pt-sub">完成任意 2 项即「不熄」· 三项全成「圆满」</span></div>' +
      questRowHtml('main') + questRowHtml('fu') + questRowHtml('tianxin') +
      '<div style="margin-top:12px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
      dayStatusChips() + '<button class="link" type="button" data-act="goto-gongke">查看周天排课与守火劫 →</button></div></section>';

    const attrBlock = '<section class="panel"><div class="panel-title"><h3>四维炉盘</h3><span class="pt-sub">精 · 气 · 形 · 神</span></div>' + attrPanelHtml(false) + '</section>';

    const cs = clockStatus(now);
    const clockPanel = '<section class="panel"><div class="panel-title"><h3>守火钟</h3><span class="chip ' + cs.cls + '" id="clockState">' + cs.text + '</span></div>' +
      '<div class="clock-now"><b id="clockNow">' + fmtDur(t.fenglu ? 0 : state.sitting.continuousSec) + '</b><span id="clockLabel">' + (t.fenglu ? '今日已封炉' : '连续静坐') + '</span></div>' +
      '<div class="bar clock-bar"><i id="clockFill" style="width:' + clockFillPct() + '%"></i></div>' +
      '<div class="clock-meta"><span>提醒 ' + state.settings.remindMin + ' 分钟 · 强提醒 ' + (state.settings.remindMin + 15) + ' 分钟</span><span id="clockNext">' + clockNextText(now) + '</span></div>' +
      '<div class="clock-actions">' +
      (t.fenglu ? '<button class="btn ink sm" type="button" data-act="quick-fenglu">重新启炉</button>' : '<button class="btn-line" type="button" data-act="retreat">闭关…</button>') +
      (rt.awayPinned ? '<button class="btn-line" type="button" data-act="pet-back">我回来了</button>' : '<button class="btn-line" type="button" data-act="manual-away">我离开一下</button>') +
      '</div><div class="attr-tip" style="margin-top:10px">以键鼠活动判断「在座」：离开 5 分钟自动暂停计时；锁屏与隐藏页面不计时。</div></section>';

    const weekPanel = '<section class="panel"><div class="panel-title"><h3>本周守火</h3><span class="pt-sub">' + (state.restTokens > 0 ? '休沐牌 ×' + state.restTokens : '休沐牌已用尽') + '</span></div>' + weekStripHtml() +
      '<div class="attr-tip" style="margin-top:10px">朱印 = 不熄 · 金印 = 圆满 · 青印 = 休沐。本周已守火 ' + weekUnxiCount() + ' 天。</div></section>';

    const logs = todaysLogs();
    const logPanel = '<section class="panel"><div class="panel-title"><h3>今日行迹</h3><button class="link" type="button" data-act="goto-xingji">全部记录 →</button></div>' +
      (logs.length ? '<div class="log-list">' + logs.slice(0, 4).map(logItemHtml).join('') + '</div>' : '<div class="attr-tip">今日尚无记录。先起身添一把薪吧。</div>') + '</section>';

    $('#app').innerHTML = '<section class="page page-dongfu">' + hero +
      '<div class="dongfu-grid"><div class="col-main">' + trialBanner(st) + questsPanel + attrBlock + '</div>' +
      '<div class="col-side">' + clockPanel + weekPanel + logPanel + '</div></div></section>';
  }

  function dayStatusChips() {
    const t = state.today;
    const items = CM.questCount(state);
    let h = '<span class="day-status">';
    if (t.rest) h += '<span class="chip jade">今日休沐</span>';
    if (t.yuanman) h += '<span class="chip gold">三灶圆满</span>';
    else if (t.unxi) h += '<span class="chip red">炉火不熄</span>';
    else h += '<span class="chip">今日已行 ' + items + ' / 3 项</span>';
    if (t.fenglu) h += '<span class="chip dark">已封炉</span>';
    if (CM.isZouhuo(state, Date.now())) h += '<span class="chip red">走火 · 宜温养</span>';
    if (state.ash >= 6) h += '<span class="chip red">重灰 ' + state.ash + ' 层</span>';
    h += '</span>';
    return h;
  }
  function weekUnxiCount() {
    const todayKey = state.today.date, dow = (wdOf(todayKey) + 6) % 7, monday = CM.addDaysKey(todayKey, -dow);
    let n = 0; for (let i = 0; i < 7; i++) { const k = CM.addDaysKey(monday, i); const r = k === todayKey ? state.today : state.history[k]; if (r && r.unxi) n++; }
    return n;
  }
  function sitLevel(sec) {
    const m = Math.floor(sec / 60), remind = state.settings.remindMin || 45;
    if (m >= 90) return 4;
    if (m >= remind + 15) return 3;
    if (m >= remind) return 2;
    if (m >= Math.max(10, remind - 10)) return 1;
    return 0;
  }
  function clockStatus(now) {
    const t = state.today, remind = state.settings.remindMin || 45;
    if (t.fenglu) return { text: '已封炉', cls: 'dark' };
    if (rt.awayPinned) return { text: '离开中', cls: 'gold' };
    if (rt.retreatUntil > now) return { text: '闭关 ' + fmtDur((rt.retreatUntil - now) / 1000), cls: 'jade' };
    if (ui.session) return { text: '修炼中', cls: 'jade' };
    if (CM.isZouhuo(state, now)) return { text: '走火 · 宜温养', cls: 'red' };
    const lv = sitLevel(state.sitting.continuousSec);
    if (lv >= 3) return { text: '炉火告急', cls: 'red' };
    if (lv === 2) return { text: '该起身了', cls: 'red' };
    if (lv === 1) return { text: '火苗微晃', cls: 'gold' };
    return { text: '守火中', cls: 'jade' };
  }
  function clockFillPct() {
    const remind = state.settings.remindMin || 45;
    return Math.min(100, Math.round((state.sitting.continuousSec / (remind * 60)) * 100));
  }
  function clockNextText(now) {
    const t = state.today, remind = state.settings.remindMin || 45;
    if (t.fenglu) return '守火钟休眠中';
    if (rt.awayPinned) return '已暂停';
    if (rt.retreatUntil > now) return '出关后提醒舒展';
    const lv = sitLevel(state.sitting.continuousSec);
    if (lv >= 2) return rt.nextNudgeAt > now ? '稍后再提醒' : '该添薪了';
    const left = remind * 60 - state.sitting.continuousSec;
    return left > 0 ? '距提醒 ' + fmtDur(left) : '该添薪了';
  }
  function todaysLogs() {
    const key = state.today.date;
    return (state.logs || []).filter(function (l) { return CM.dateKey(l.ts) === key; });
  }
  function logItemHtml(l) {
    return '<div class="log-item t-' + (l.type || 'note') + '"><span class="log-time">' + fmtHM(l.ts) + '</span><span><span class="log-dot"></span>' + esc(l.text) + '</span></div>';
  }

  /* ================= 功课 ================= */
  function renderGongke() {
    const now = Date.now(), t = state.today, st = CM.trialStatus(state, now);
    const mainQ = CM.getMainQuest(state), mainG = mainQ.gongfa;
    const fuQ = CM.getFuQuest(state), fuG = fuQ.gongfa;
    const H = CM.weightH(state, now);

    const head = '<div class="page-head"><div><h2>今日功课</h2><p>' + dateLabel(now) + ' · ' + CM.getRealmInfo(state).realm.name + ' · ' + CM.getRealmInfo(state).layerName + ' · 火候 ×' + H.toFixed(2) + ' · 炉温系数 ×' + CM.weightW(state, now).toFixed(2) + '</p></div>' +
      '<div class="head-actions">' + dayStatusChips() + '</div></div>';

    const trialTop = trialCardHtml(st, false);

    const mainCard = '<div class="quest-card ' + (t.zuoXiu ? 'done' : '') + '">' +
      '<span class="qc-glyph ' + attrClass(mainG.attr) + '">' + mainG.glyph + '</span>' +
      '<div class="qc-main"><div class="qc-head"><span class="qc-kind">主修</span><span class="qc-name">' + mainG.name + '</span>' +
      (mainQ.half ? '<span class="chip gold">调息 · 半课 ' + mainQ.minutes + ' 分钟</span>' : '<span class="chip">整课 ' + mainQ.minutes + ' 分钟</span>') +
      (t.zuoXiu ? '<span class="stamp">已成</span>' : '') + '</div>' +
      '<div class="qc-real">' + mainG.real + (mainG.sets ? ' · ' + mainG.sets : '') + '</div>' +
      '<div class="qc-meta">' + gongfaAttrChips(mainG) + '<span class="chip">' + mainG.scene + '</span><span class="chip">品阶 ' + TIER_LABEL[mainG.tier] + '</span></div>' +
      '<div class="qc-benefits">' + mainG.benefits.map(function (b) { return '<span>' + b + '</span>'; }).join('') + '</div>' +
      '<div class="qc-actions"><button class="btn ' + (t.zuoXiu ? 'btn-line' : 'gold') + '" type="button" data-act="start-main">' + (t.zuoXiu ? '再练一次' : '开始修炼 · ' + mainQ.minutes + ' 分钟') + '</button>' +
      '<button class="btn-line" type="button" data-act="toggle-half">' + (t.mainHalf ? '恢复整课' : '调息 · 换半课') + '</button>' +
      '<button class="btn-line" type="button" data-act="switch-main">换一门</button></div>' +
      '<div class="qc-text-actions"><span class="mini-note">今日主修：' + mainG.minutes + ' 分钟整课（主属性 +4，副属性各 +1）；半课 ' + CM.halfMinutes(mainG) + ' 分钟（主 +3，副各 +1）。换课只换同属性功法，整课时长以该功法为准。</span></div></div></div>';

    const fuCard = '<div class="quest-card ' + (t.fuXiu ? 'done' : '') + '">' +
      '<span class="qc-glyph ' + attrClass(fuG.attr) + '">' + fuG.glyph + '</span>' +
      '<div class="qc-main"><div class="qc-head"><span class="qc-kind jade">辅修</span><span class="qc-name">' + fuG.name + '</span><span class="chip">' + fuG.minutes + ' 分钟</span>' + (t.fuXiu ? '<span class="stamp">已成</span>' : '') + '</div>' +
      '<div class="qc-real">' + fuG.real + '</div>' +
      '<div class="qc-meta">' + gongfaAttrChips(fuG) + '<span class="chip">' + fuG.scene + '</span></div>' +
      '<div class="qc-benefits">' + fuG.benefits.map(function (b) { return '<span>' + b + '</span>'; }).join('') + '</div>' +
      '<div class="qc-actions"><button class="btn ' + (t.fuXiu ? 'btn-line' : 'ink') + '" type="button" data-act="start-fu">' + (t.fuXiu ? '再练一次' : '开始辅修 · ' + fuG.minutes + ' 分钟') + '</button>' +
      '<button class="btn-line" type="button" data-act="switch-fu">换一门</button></div></div></div>';

    const tg = CM.nextTianxin(state);
    let pips = ''; for (let i = 0; i < 4; i++) pips += '<span class="pip ' + (i < t.tianXin ? 'on' : '') + '"></span>';
    let chipsHtml = '';
    CM.TIANXIN_ORDER.forEach(function (id) {
      const g = CM.GONGFA[id];
      chipsHtml += '<button class="tx-chip" type="button" data-act="tx-start" data-id="' + id + '"><i class="' + attrClass(g.attr) + '">' + g.glyph + '</i><span>' + g.name + '</span><small>' + attrName(g.attr) + ' +1</small></button>';
    });
    const tianxinCard = '<div class="quest-card ' + (t.tianXin >= 4 ? 'done' : '') + '">' +
      '<span class="qc-glyph ' + attrClass(tg.attr) + '">' + tg.glyph + '</span>' +
      '<div class="qc-main"><div class="qc-head"><span class="qc-kind gold">添薪</span><span class="qc-name">' + tg.name + '</span>' +
      '<span class="pips">' + pips + '</span><span class="chip">今日第 ' + t.tianXin + ' 次</span>' + (t.tianXin >= 4 ? '<span class="stamp">已成</span>' : '') + '</div>' +
      '<div class="qc-real">两分钟微修炼 · 每次固定 +6 修为、主属性 +1、灰 −1、炉温 +12，并重置静坐计时。今日前 6 次全额，第 7–10 次每次 3 修为，之后只清灰回温。</div>' +
      '<div class="qc-meta"><span class="chip">按轮值：' + tg.name + '（下一位）</span><span class="chip">灰 −1</span><span class="chip">炉温 +12</span></div>' +
      '<div class="qc-actions"><button class="btn gold" type="button" data-act="quick-tianxin">按轮值添薪 · 2 分钟</button></div>' +
      '<div class="mini-note" style="margin-top:10px">想自己挑一式？点下面的功法直接开始 2 分钟添薪：</div>' +
      '<div class="tx-chips">' + chipsHtml + '</div></div></div>';

    /* 周天排课 */
    const todayKey = t.date, dow = (wdOf(todayKey) + 6) % 7, monday = CM.addDaysKey(todayKey, -dow);
    let rows = '';
    for (let i = 0; i < 7; i++) {
      const key = CM.addDaysKey(monday, i);
      const isToday = key === todayKey;
      const rec = isToday ? t : state.history[key];
      let mainName, fuName, statusHtml;
      if (isToday) { mainName = mainG.name + (t.mainHalf ? '（半课）' : ''); fuName = fuG.name; }
      else { mainName = CM.GONGFA[CM.pickMain(state, key)].name; fuName = CM.GONGFA[CM.pickFu(key)].name; }
      if (key > todayKey) statusHtml = '<span class="chip">待修</span>';
      else if (rec && rec.yuanman) statusHtml = '<span class="chip gold">圆满</span>';
      else if (rec && rec.rest) statusHtml = '<span class="chip jade">休沐</span>';
      else if (rec && rec.unxi) statusHtml = '<span class="chip red">不熄</span>';
      else if (rec && rec.fenglu) statusHtml = '<span class="chip dark">封炉</span>';
      else if (rec && (recXp(rec) > 0 || rec.tianxin > 0 || rec.breaks > 0)) statusHtml = '<span class="chip">未达</span>';
      else statusHtml = '<span class="chip">—</span>';
      rows += '<tr class="' + (isToday ? 'today' : '') + '"><td><span class="wk-tag">周' + WD[(i + 1) % 7] + '</span> <span class="muted" style="font-size:11.5px">' + (parseInt(key.slice(5, 7), 10)) + '/' + parseInt(key.slice(8, 10), 10) + '</span></td>' +
        '<td><span class="sch-name">' + mainName + '</span></td><td><span class="sch-name" style="font-size:15px">' + fuName + '</span></td><td class="sch-status">' + statusHtml + '</td></tr>';
    }
    const schedulePanel = '<section class="panel"><div class="panel-title"><h3>周天排课</h3><span class="pt-sub">一四炼精 · 二五行气 · 三松形 · 六户外 · 日温养</span></div>' +
      '<div class="table-wrap"><table class="schedule"><thead><tr><th>日</th><th>主修</th><th>辅修</th><th>状态</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<div class="attr-tip" style="margin-top:10px">未来几天的课程会随境界解锁与旧伤设置自动调整：周六「山河行」在赤金境后解锁；膝部不适时深蹲、静蹲、开合跳、爬楼、慢跑会自动换成对膝友好的替代式。</div></section>';

    const toolPanel = '<section class="panel"><div class="panel-title"><h3>调息 · 休沐 · 封炉</h3><span class="pt-sub">让「今天不行」变成合法选项</span></div>' +
      '<div class="btn-row">' +
      '<button class="btn-line" type="button" data-act="rest-day"' + (t.rest || state.restTokens <= 0 ? ' disabled' : '') + '>用休沐牌休沐（余 ' + state.restTokens + ' 枚）</button>' +
      (t.fenglu ? '<button class="btn ink" type="button" data-act="quick-fenglu">重新启炉</button>' : '<button class="btn-line" type="button" data-act="quick-fenglu">封炉 · 今日到此为止</button>') +
      '<button class="btn-line" type="button" data-act="retreat">闭关（会议 / 专注）…</button>' +
      '</div>' +
      '<div class="attr-tip" style="margin-top:10px">不熄 = 主修 / 辅修 / 添薪 4 次中任意 2 项（+10 修为、+10 薪）；圆满 = 三项全成且坐灰 &lt; 6 层（再 +10 修为、+5 薪）。走火期间修为收益减半、不能拿圆满。休沐牌每周一自动补 1 枚，最多存 3 枚。</div></section>';

    $('#app').innerHTML = '<section class="page page-gongke"><div class="stack">' + head + trialTop +
      '<div class="stack">' + mainCard + fuCard + tianxinCard + '</div>' + schedulePanel + toolPanel + '</div></section>';
  }

  /* ================= 功阁 ================= */
  function gfCardHtml(g) {
    const locked = !CM.canUnlock(g, state);
    return '<button class="gf-card ' + (locked ? 'locked' : '') + '" type="button" data-act="gf-detail" data-id="' + g.id + '"' + (locked ? ' style="padding-bottom:36px"' : '') + '>' +
      '<div class="gf-top"><span class="gf-glyph ' + attrClass(g.attr) + '">' + g.glyph + '</span><span class="gf-tier ' + g.tier + '">' + TIER_LABEL[g.tier] + '</span></div>' +
      '<div class="gf-name">' + g.name + '</div><div class="gf-real">' + g.real + '</div>' +
      '<div class="gf-foot"><span>' + attrName(g.attr) + (g.sub && g.sub.length ? ' / ' + g.sub.map(attrName).join(' / ') : '') + ' · ' + g.minutes + ' 分钟</span><span>' + TYPE_LABEL[g.type] + '</span></div>' +
      (locked ? '<div class="gf-lock">' + CM.unlockRealmName(g) + '境后可得 · 点开可先看</div>' : '') + '</button>';
  }
  function renderGongge() {
    const filters = [['all', '全部'], ['jing', '精 · 力与根基'], ['qi', '气 · 心肺循环'], ['xing', '形 · 柔韧体态'], ['shen', '神 · 专注睡眠']];
    let fh = ''; filters.forEach(function (f) { fh += '<button class="filter-btn ' + (ui.gfFilter === f[0] ? 'active' : '') + '" type="button" data-act="gf-filter" data-f="' + f[0] + '">' + f[1] + '</button>'; });
    const list = CM.GONGFA_LIST.filter(function (g) { return ui.gfFilter === 'all' || g.attr === ui.gfFilter; });
    const unlockedCount = CM.GONGFA_LIST.filter(function (g) { return CM.canUnlock(g, state); }).length;
    $('#app').innerHTML = '<section class="page page-gongge">' +
      '<div class="page-head"><div><h2>功阁</h2><p>修仙功法 = 现实动作。已得 ' + unlockedCount + ' / ' + CM.GONGFA_LIST.length + ' 门；功法以熟生巧，不靠硬撑。</p></div>' +
      '<div class="head-actions"><span class="chip gold">真火功法：纯青境得负山 / 踏浪，赤金境得固元</span></div></div>' +
      '<div class="filters">' + fh + '</div><div class="gf-grid">' + list.map(gfCardHtml).join('') + '</div></section>';
  }
  function openGfDetail(id) {
    const g = CM.GONGFA[id]; if (!g) return;
    const locked = !CM.canUnlock(g, state);
    const startAble = !locked;
    const btn = locked
      ? '<button class="btn-line" type="button" disabled>到达「' + CM.unlockRealmName(g) + '」境后解锁</button>'
      : '<button class="btn gold" type="button" data-act="gf-start" data-id="' + g.id + '">开始' + (TYPE_LABEL[g.type] || '修炼') + ' · ' + g.minutes + ' 分钟</button>';
    const html = maskWrap('<div class="modal wide">' +
      '<div class="modal-head"><div><div class="modal-kicker">' + TIER_LABEL[g.tier] + ' · ' + (TYPE_LABEL[g.type] || '') + '</div>' +
      '<div class="gf-detail-top"><span class="gf-glyph ' + attrClass(g.attr) + '">' + g.glyph + '</span><div><div class="modal-title">' + g.name + '</div><div class="dt-real">' + g.real + '</div></div></div></div>' +
      '<button class="modal-close" type="button" data-act="modal-close">×</button></div>' +
      '<div class="dt-kv">' + gongfaAttrChips(g) + '<span class="chip">' + g.minutes + ' 分钟</span>' + (g.sets ? '<span class="chip">' + g.sets + '</span>' : '') + '<span class="chip">' + g.scene + '</span>' + (g.unlock > 0 ? '<span class="chip gold">' + CM.unlockRealmName(g) + '境解锁</span>' : '<span class="chip jade">创角即得</span>') + '</div>' +
      '<div class="dt-section"><h4>为何值得做</h4><ul>' + g.benefits.map(function (b) { return '<li>' + b + '</li>'; }).join('') + '</ul></div>' +
      '<div class="dt-section"><h4>动作要点</h4><ul>' + g.cues.map(function (c) { return '<li>' + c + '</li>'; }).join('') + '</ul></div>' +
      '<div class="dt-section"><div class="dt-note ' + (g.kneeRisk || g.wristRisk ? 'red' : '') + '"><b>注意：</b>' + g.avoid + (g.kneeRisk ? '（已勾选膝部不适时，排课会自动避开或替换本功法）' : '') + (g.wristRisk ? '（腕部不适时自动替换）' : '') + '</div></div>' +
      '<div class="modal-foot"><button class="btn-line" type="button" data-act="modal-close">关闭</button>' + btn + '</div></div>', true);
    $('#modalRoot').innerHTML = html;
  }

  /* ================= 行迹 ================= */
  function calCell(key, todayKey) {
    const rec = key === todayKey ? state.today : state.history[key];
    const future = key > todayKey;
    let cls = 'c-none', sm = '';
    if (rec) {
      if (rec.yuanman) { cls = 'c-yuanman'; sm = '圆'; }
      else if (rec.rest) { cls = 'c-rest'; sm = '休'; }
      else if (rec.unxi) { cls = 'c-unxi'; sm = '熄'; }
      else if (rec.fenglu) { cls = 'c-fenglu'; sm = '封'; }
      else if (recXp(rec) > 0 || (rec.tianxin || 0) > 0 || (rec.breaks || 0) > 0) { cls = 'c-partial'; sm = '修'; }
    }
    const tip = key + (rec ? ' · 修为 ' + recXp(rec) + ' · 添薪 ' + (rec.tianxin || 0) + ' 次' + (rec.maxSitMin ? ' · 最长静坐 ' + rec.maxSitMin + ' 分钟' : '') + (rec.fenglu ? ' · 已封炉' : '') : ' · 无记录');
    return '<div class="cal-cell ' + cls + (key === todayKey ? ' is-today' : '') + (future ? ' is-future' : '') + '" title="' + tip + '">' + parseInt(key.slice(-2), 10) + (sm ? '<small>' + sm + '</small>' : '') + '</div>';
  }
  function renderXingji() {
    const now = Date.now(), todayKey = state.today.date, t = state.today;
    const keys7 = []; for (let i = 6; i >= 0; i--) keys7.push(CM.addDaysKey(todayKey, -i));
    const recOf = function (k) { return k === todayKey ? state.today : state.history[k]; };

    const totalXp = state.xp;
    let maxSitAll = 0; Object.keys(state.history).forEach(function (k) { maxSitAll = Math.max(maxSitAll, state.history[k].maxSitMin || 0); }); maxSitAll = Math.max(maxSitAll, t.maxSitMin || 0);
    const totalDays = Object.keys(state.history).length;
    const stat = function (v, unit, label) { return '<div class="stat-card"><div class="stat-val">' + v + (unit ? '<small>' + unit + '</small>' : '') + '</div><div class="stat-label">' + label + '</div></div>'; };
    const stats = '<div class="stat-grid">' + stat(totalXp, '', '累计修为') + stat(state.longest || 0, '日', '最长守火') +
      stat(state.stats.totalTianxin || 0, '次', '累计添薪') + stat(state.stats.totalZuo || 0, '次', '累计正课') +
      stat(maxSitAll, '分', '最长连续静坐') + stat(state.stats.totalZouhuo || 0, '次', '走火记录') + '</div>';

    /* 日历：28 天，从三周前的周一开始 */
    const dow = (wdOf(todayKey) + 6) % 7, start = CM.addDaysKey(todayKey, -dow - 21);
    let cal = '';
    ['一', '二', '三', '四', '五', '六', '日'].forEach(function (w) { cal += '<div class="cal-head">' + w + '</div>'; });
    for (let i = 0; i < 28; i++) cal += calCell(CM.addDaysKey(start, i), todayKey);
    const calendarPanel = '<section class="panel"><div class="panel-title"><h3>炉温日历</h3><span class="pt-sub">近四周</span></div><div class="cal">' + cal + '</div>' +
      '<div class="cal-legend"><span><i class="lg-dot lg-yuanman"></i>圆满</span><span><i class="lg-dot lg-unxi"></i>不熄</span><span><i class="lg-dot lg-rest"></i>休沐</span><span><i class="lg-dot lg-fenglu"></i>封炉</span><span><i class="lg-dot lg-partial"></i>已修未达</span><span><i class="lg-dot lg-none"></i>未修</span></div></section>';

    /* 七日修为柱状 */
    const vals = keys7.map(function (k) { return recXp(recOf(k)); });
    const maxV = Math.max(10, Math.max.apply(null, vals));
    let bars = '';
    keys7.forEach(function (k, i) {
      const v = vals[i]; const hpct = Math.max(4, Math.round((v / maxV) * 100));
      bars += '<div class="bar-col ' + (k === todayKey ? 'today' : '') + (v === 0 ? ' zero' : '') + '" title="' + k + ' · 修为 ' + v + '"><span class="bar-val">' + (v || '') + '</span><span class="bar-fill" style="height:' + (v === 0 ? 4 : hpct) + '%"></span><span class="bar-day">' + (k === todayKey ? '今日' : '周' + WD[wdOf(k)]) + '</span></div>';
    });
    const chartPanel = '<section class="panel"><div class="panel-title"><h3>七日修为</h3><span class="pt-sub">含日课奖励</span></div><div class="bars">' + bars + '</div>' +
      '<div class="attr-tip" style="margin-top:8px">今日修为 +' + t.xpEarned + ' · 七日合计 +' + vals.reduce(function (a, b) { return a + b; }, 0) + '</div></section>';

    const logs = todaysLogs();
    const logPanel = '<section class="panel"><div class="panel-title"><h3>今日时间线</h3><span class="pt-sub">' + dateLabel(now) + '</span></div>' +
      (logs.length ? '<div class="log-list">' + logs.slice(0, 14).map(logItemHtml).join('') + '</div>' : '<div class="attr-tip">今日尚无记录。</div>') + '</section>';

    /* 七日记录表 */
    let rows = '';
    keys7.slice().reverse().forEach(function (k) {
      const r = recOf(k); if (!r) { rows += '<tr><td>' + k.slice(5) + ' 周' + WD[wdOf(k)] + '</td><td class="num">—</td><td colspan="6" class="muted">无记录</td><td class="muted">—</td></tr>'; return; }
      const mk = function (on, extra) { return '<i class="mini-mark ' + (on ? 'on ' + (extra || '') : '') + '">✓</i>'; };
      let status = r.yuanman ? '<span class="chip gold">圆满</span>' : r.rest ? '<span class="chip jade">休沐</span>' : r.unxi ? '<span class="chip red">不熄</span>' : r.fenglu ? '<span class="chip dark">封炉</span>' : '<span class="chip">未达</span>';
      rows += '<tr><td>' + k.slice(5) + ' 周' + WD[wdOf(k)] + '</td><td class="num">' + recXp(r) + '</td><td class="num">' + (r.tianxin || 0) + '</td><td>' + (r.rest ? '<i class="mini-mark rest">休</i>' : mk(r.zuoXiu)) + '</td><td>' + mk(r.fuXiu) + '</td><td>' + mk(r.shouGong) + '</td><td>' + (r.fenglu ? '是' : '—') + '</td><td class="num">' + (r.maxSitMin || 0) + ' 分</td><td>' + status + '</td></tr>';
    });
    const histPanel = '<section class="panel"><div class="panel-title"><h3>每日记录</h3><span class="pt-sub">近七日 · 已保存 ' + totalDays + ' 天历史</span></div>' +
      '<div class="table-wrap"><table class="hist-table"><thead><tr><th>日期</th><th>修为</th><th>添薪</th><th>主修</th><th>辅修</th><th>收功</th><th>封炉</th><th>最长静坐</th><th>状态</th></tr></thead><tbody>' + rows + '</tbody></table></div></section>';

    $('#app').innerHTML = '<section class="page page-xingji">' +
      '<div class="page-head"><div><h2>行迹</h2><p>数据只保存在这台设备上。它们不是考核，是你守火的痕迹。</p></div>' +
      '<div class="head-actions"><button class="btn-line" type="button" data-act="report-open">守火录 · 近七日</button><button class="btn-line" type="button" data-act="export-data">导出数据</button></div></div>' +
      '<div class="stack">' + stats + '<div class="xj-grid">' + calendarPanel + chartPanel + '</div>' + histPanel + logPanel + '</div></section>';
  }
  function buildReport() {
    const now = Date.now(), todayKey = CM.dateKey(now), ri = CM.getRealmInfo(state);
    const keys = []; for (let i = 6; i >= 0; i--) keys.push(CM.addDaysKey(todayKey, -i));
    let unxi = 0, yuanman = 0, xp = 0, tianxin = 0, maxSit = 0, fenglu = 0;
    keys.forEach(function (k) {
      const r = k === todayKey ? state.today : state.history[k]; if (!r) return;
      if (r.unxi) unxi++; if (r.yuanman) yuanman++; xp += recXp(r); tianxin += r.tianxin || 0; if (r.fenglu) fenglu++;
      maxSit = Math.max(maxSit, r.maxSitMin || 0);
    });
    const streak = CM.getStreak(state, now);
    const a = state.attrs;
    let advice;
    if (maxSit >= 60) advice = '单日最长静坐到了 ' + maxSit + ' 分钟。下一次，试着在 45 分钟时就起身——添一把薪，比硬扛着坐完更划算。';
    else if (unxi >= 5) advice = '火已经稳了。别急着加量，把「按时封炉」也一起守住，火色会自己亮起来。';
    else if (unxi >= 2) advice = '不错，火没灭。下周挑一天试试主修整课，让炉膛真正热一次。';
    else advice = '这周火有点弱。没关系，先从每天 2 次添薪开始，把炉温养回来，再谈其他。';
    const text = ['【守火录 · 近七日】',
      '守火人：' + state.profile.name + '　境界：' + ri.realm.name + ' · ' + ri.layerName + '　修为：' + state.xp,
      '· 炉火不熄 ' + unxi + ' 天，其中三灶圆满 ' + yuanman + ' 天',
      '· 七日修为 +' + xp + '，添薪 ' + tianxin + ' 次，封炉 ' + fenglu + ' 天',
      '· 单日最长静坐 ' + maxSit + ' 分钟；当前守火 ' + streak.cur + ' 日（最长 ' + streak.longest + ' 日）',
      '· 四维：精 ' + a.jing + ' · 气 ' + a.qi + ' · 形 ' + a.xing + ' · 神 ' + a.shen + '　本周火候 ×' + CM.weightH(state, now).toFixed(2),
      '燧说：' + advice].join('\n');
    return { text: text, advice: advice, unxi: unxi, yuanman: yuanman, xp: xp, tianxin: tianxin, maxSit: maxSit, fenglu: fenglu };
  }
  function openReportModal() {
    const r = buildReport();
    const html = maskWrap('<div class="modal wide"><div class="modal-head"><div><div class="modal-kicker">守火录 · 近七日</div><div class="modal-title">这一周，火守得怎么样</div></div><button class="modal-close" type="button" data-act="modal-close">×</button></div>' +
      '<div class="cal-legend" style="margin:2px 0 10px"><span class="chip red">不熄 ' + r.unxi + ' 天</span><span class="chip gold">圆满 ' + r.yuanman + ' 天</span><span class="chip">修为 +' + r.xp + '</span><span class="chip">添薪 ' + r.tianxin + ' 次</span><span class="chip">封炉 ' + r.fenglu + ' 天</span><span class="chip">最长静坐 ' + r.maxSit + ' 分钟</span></div>' +
      '<div class="dt-note"><b>燧说：</b>' + r.advice + '</div>' +
      '<div class="modal-body" style="margin-top:12px;white-space:pre-line;font-size:12.5px;color:var(--ink-3);line-height:1.8" id="reportText">' + esc(r.text) + '</div>' +
      '<div class="modal-foot"><button class="btn-line" type="button" data-act="modal-close">关闭</button><button class="btn gold" type="button" data-act="copy-report">复制守火录</button></div></div>', true);
    $('#modalRoot').innerHTML = html; ui.lastReport = r.text;
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast('已复制到剪贴板。', 'gold'); }, function () { fallbackCopy(text); });
    } else fallbackCopy(text);
  }
  function fallbackCopy(text) {
    try {
      const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta); toast('已复制到剪贴板。', 'gold');
    } catch (e) { toast('复制失败，请手动选择文本复制。'); }
  }
  function exportData() {
    try {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob); const a = document.createElement('a');
      a.href = url; a.download = 'changming-backup-' + state.today.date + '.json'; document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
      toast('已导出数据文件。', 'gold');
    } catch (e) { toast('导出失败：' + e.message); }
  }

  /* ================= 修行 ================= */
  function renderXiuxing() {
    const now = Date.now(), ri = CM.getRealmInfo(state), st = CM.trialStatus(state, now);
    const head = '<div class="page-head"><div><h2>修行</h2><p>' + state.profile.name + ' · ' + ri.realm.scene + ' · 守火 ' + CM.getStreak(state, now).cur + ' 日</p></div>' +
      '<div class="head-actions"><span class="chip gold">当前：' + ri.realm.name + ' · ' + ri.layerName + '</span><span class="chip">修为 ' + state.xp + (ri.isEnd ? ' · 无尽' : ri.capReached ? ' / ' + ri.realm.cap + ' · 已圆满' : ' · 距' + (ri.layer < 3 ? ri.realm.name + '·' + LAYER_NAMES[ri.layer + 1] : '圆满') + '还需 ' + ri.xpToNext) + '</span></div></div>';

    const trialTop = st.phase === 'none' || st.phase === 'endless'
      ? (st.phase === 'endless'
        ? '<div class="trial-card"><div class="trial-head"><div><div class="trial-kicker">长明 · 三重圆满</div><div class="trial-name">薪尽火传</div><div class="trial-desc">不假外薪，命火长明。你的火已经能自己烧下去，也可以分给别人了。</div></div><div class="trial-count">无尽阶段</div></div><div class="trial-note">继续守火，或去做一次「传火」：把你的守火录分享给一位朋友，帮他点燃第一簇火。</div><div class="trial-actions"><button class="btn gold" type="button" data-act="mark-chuanhuo">传火 · 复制守火录</button></div></div>'
        : '<div class="trial-card"><div class="trial-head"><div><div class="trial-kicker">下一境 · ' + st.next.name + '</div><div class="trial-name">' + st.next.trial.name + '</div><div class="trial-desc">' + st.next.trial.desc + ' 需修为圆满（' + ri.realm.cap + '），且四维均 ≥ ' + st.next.attrReq + '。</div></div><div class="trial-count">还需 ' + Math.max(0, ri.realm.cap - state.xp) + ' 修为</div></div>' +
          '<div class="trial-note">当前修为进度：' + state.xp + ' / ' + ri.realm.cap + '</div><div class="bar" style="margin-top:6px"><i style="width:' + Math.min(100, Math.round(state.xp / ri.realm.cap * 100)) + '%"></i></div>' +
          '<div class="trial-note">修行条件（正式开劫后按窗口重新计数）：</div><div class="cond-list">' + st.conditions.map(function (c) { return '<div class="cond"><div class="cond-head"><span class="cond-label"><span class="cond-flag">✓</span>' + c.label + '</span><span class="cond-val">需 ' + c.target + (c.unit ? ' ' + c.unit : '') + '</span></div></div>'; }).join('') + '</div></div>')
      : trialCardHtml(st, false);

    /* 境界阶梯 */
    let ladder = '';
    CM.REALMS.forEach(function (r, i) {
      const isCur = i === ri.majorIdx, passed = i < ri.majorIdx;
      let dots = '';
      for (let k = 1; k <= 3; k++) { const on = passed || (isCur && ri.layer >= k); dots += '<span class="rr-dot ' + (on ? 'on' : '') + '"></span>'; }
      let side;
      if (passed) side = '<span class="rr-state">已过</span><b>' + r.layers[0] + ' +</b>';
      else if (isCur) side = '<span class="rr-state">当前 · ' + ri.layerName + '</span><b>' + state.xp + ' 修为</b>' + (r.cap != null && !ri.isEnd ? '圆满 ' + r.cap : '');
      else side = '<span>未至</span><b>需 ' + r.layers[0] + ' 修为</b>四维均 ≥ ' + r.attrReq;
      ladder += '<div class="realm-row ' + (passed ? 'passed' : isCur ? 'current' : 'future') + '"><div><div class="rr-name">' + r.name + '</div><div class="rr-layers">' + dots + '</div></div>' +
        '<div><div class="rr-sub">' + r.subtitle + ' —— ' + r.line + '</div><div class="rr-unlocks">解锁：' + r.unlocks.join(' · ') + '</div></div><div class="rr-side">' + side + '</div></div>';
    });
    const ladderPanel = '<section class="panel"><div class="panel-title"><h3>境界阶梯</h3><span class="pt-sub">七大境 · 每境三重 · 大境需渡守火劫</span></div><div class="ladder">' + ladder + '</div></section>';

    const attrPanel = '<section class="panel"><div class="panel-title"><h3>四维炉盘</h3><span class="pt-sub">渡劫门槛：均 ≥ ' + ((st.next && st.next.attrReq) || '—') + '</span></div>' + attrPanelHtml(false) + '</section>';

    let titleSeals = '';
    const allTitles = ['初燃者', '祛灰人', '炼形士', '周天人', '定神者', '传火人', '立地桩', '听息人', '四平炉', '通明炉'];
    allTitles.forEach(function (t) { const has = state.titles.indexOf(t) >= 0; titleSeals += '<span class="title-seal ' + (has ? '' : 'locked') + '">' + t + '</span>'; });
    const titlesPanel = '<section class="panel"><div class="panel-title"><h3>称号墙</h3><span class="pt-sub">已得 ' + state.titles.length + ' 枚</span></div><div class="title-wall">' + titleSeals + '</div>' +
      '<div class="attr-tip" style="margin-top:10px">称号只作纪念，不加数值。渡劫给名，属性到了 100 / 250 也给名。</div></section>';

    let storyCards = '';
    CM.REALMS.forEach(function (r) {
      const has = state.story.indexOf(r.key) >= 0; const s = CM.STORIES[r.key];
      storyCards += '<div class="story-card ' + (has ? '' : 'locked') + '" ' + (has ? 'data-act="story-open" data-key="' + r.key + '"' : '') + '><div class="sc-k">' + (has ? '已阅' : '未解锁') + '</div><div class="sc-t">' + s.title + '</div><div class="sc-x">' + (has ? s.text.slice(0, 26) + '…' : '到达「' + r.name + '」境后解锁') + '</div></div>';
    });
    const storyPanel = '<section class="panel"><div class="panel-title"><h3>守火人旧事</h3><span class="pt-sub">已解锁 ' + state.story.length + ' / ' + CM.REALMS.length + ' 篇</span></div><div class="story-grid">' + storyCards + '</div></section>';

    $('#app').innerHTML = '<section class="page page-xiuxing"><div class="stack">' + head + trialTop +
      '<div class="xj-grid">' + ladderPanel + '<div class="stack">' + attrPanel + titlesPanel + storyPanel + '</div></div></div></section>';
  }
  function openStoryModal(key) {
    const r = CM.REALMS.filter(function (x) { return x.key === key; })[0]; const s = CM.STORIES[key];
    if (!r || !s) return;
    const html = '<div class="bt-mask" id="storyMask" style="background:radial-gradient(circle at 50% 40%, #33261a 0%, #1b150f 60%, #0c0906 100%)">' +
      '<div class="bt-stage" style="max-width:600px;text-align:left;background:rgba(30,24,17,.72);border:1px solid rgba(216,165,87,.28);border-radius:20px;padding:26px 28px;animation:riseIn .35s ease">' +
      '<div class="modal-kicker" style="color:#d8a557">守火人旧事 · ' + r.name + '</div>' +
      '<div class="modal-title" style="color:#f4e9d2;font-size:30px;margin:4px 0 8px">' + s.title + '</div>' +
      '<div class="dt-kv" style="margin-bottom:12px"><span class="chip gold">' + r.name + ' · 一重</span><span class="chip dark" style="border-color:rgba(216,165,87,.4)">' + r.subtitle + '</span></div>' +
      '<div style="font-size:14.5px;line-height:2;color:#e9dcc4;text-align:justify">' + s.text + '</div>' +
      '<div style="margin-top:12px;color:#d8a557;font-family:var(--font-title);letter-spacing:2px">—— 燧，于炉边</div>' +
      '<div style="display:flex;justify-content:flex-end;margin-top:16px"><button class="btn gold" type="button" data-act="story-close">合上旧事</button></div></div></div>';
    document.body.insertAdjacentHTML('beforeend', html);
    document.body.classList.add('no-scroll');
  }
  function closeStoryModal() {
    const m = document.getElementById('storyMask'); if (m) m.parentNode.removeChild(m);
    document.body.classList.remove('no-scroll');
  }

  /* ================= 桌面命火 ================= */
  function renderPet(now) {
    const pet = $('#pet'); if (!pet) return;
    if (!state) { pet.classList.add('hidden'); return; }
    pet.classList.remove('hidden');
    now = now || Date.now();
    const t = state.today;
    const closed = !!t.fenglu, retreat = rt.retreatUntil > now, away = rt.awayPinned || rt.away || rt.hidden || rt.away;
    const zou = CM.isZouhuo(state, now);
    const lv = sitLevel(state.sitting.continuousSec);
    pet.className = 'pet' + (closed ? ' is-closed' : '') + (retreat && !closed ? ' is-retreat' : '') + (away && !closed ? ' is-away' : '') + (zou && !closed ? ' is-zouhuo' : '') + (lv >= 1 && !closed && !retreat && !away ? ' is-dim' : '');
    const flameEl = $('#petFlame'); if (flameEl && !flameEl.firstChild) flameEl.innerHTML = flameSvg();
    const timeEl = $('#petTime'), stateEl = $('#petState');
    if (closed) { timeEl.textContent = '已封炉'; stateEl.textContent = '炉盖合上'; }
    else if (retreat) { timeEl.textContent = '闭关 ' + fmtDur((rt.retreatUntil - now) / 1000); stateEl.textContent = '勿扰'; }
    else if (away) { timeEl.textContent = '离开中'; stateEl.textContent = '计时暂停'; }
    else { timeEl.textContent = '已坐 ' + fmtDur(state.sitting.continuousSec); stateEl.textContent = zou ? '走火 · 宜温养' : ('炉温 ' + Math.round(state.temp) + ' · ' + tempTier(state.temp)); }
  }
  function setBubble(b) { rt.bubble = b; renderBubble(); renderPet(); }
  function renderBubble() {
    const el = $('#petBubble'); if (!el) return;
    const b = rt.bubble;
    if (!b || !state) { el.classList.add('hidden'); el.innerHTML = ''; return; }
    el.classList.remove('hidden');
    el.className = 'pet-bubble' + (b.cls ? ' ' + b.cls : '');
    el.innerHTML = '<div class="pb-kicker">' + b.kicker + '</div><div class="pb-title">' + b.title + '</div><div class="pb-text">' + b.text + '</div><div class="pb-actions">' + b.actions + '</div>';
  }
  function showReminder(level, now) {
    const m = Math.floor(state.sitting.continuousSec / 60);
    const remind = state.settings.remindMin || 45;
    let title, kicker, text, cls = '';
    if (level === 2) { kicker = '守火钟 · 炉温微凉'; title = '起身，续一把火？'; text = pick(CM.SUI.remind); }
    else if (level === 3) { kicker = '守火钟 · 火苗告急'; title = '两分钟，就两分钟'; text = pick(CM.SUI.strong) + ' 已坐 ' + m + ' 分钟。'; cls = 'strong'; }
    else { kicker = '守火钟 · 冷炉'; title = '炉膛积灰了'; text = pick(CM.SUI.cold) + ' 已坐 ' + m + ' 分钟，灰 +' + state.ash + ' 层。'; cls = 'cold'; }
    const tg = CM.nextTianxin(state);
    setBubble({ kind: 'remind', level: level, cls: cls, kicker: kicker, title: title, text: text,
      actions: '<button class="btn gold sm" type="button" data-act="bubble-tianxin">添薪 2 分钟 · ' + tg.name + '</button>' +
        '<button class="btn-line" type="button" data-act="bubble-snooze">5 分钟后</button>' +
        '<button class="btn-line" type="button" data-act="bubble-retreat">闭关…</button>' });
    rt.nextNudgeAt = now + 5 * 60000;
  }
  function tickReminders(now) {
    if (!state || ui.session) return;
    const t = state.today;
    if (rt.retreatUntil && now >= rt.retreatUntil) {
      rt.retreatUntil = 0; rt.nextNudgeAt = 0;
      setBubble({ kind: 'retreatEnd', cls: 'done', kicker: '守火钟 · 出关', title: '出关，先松松肩颈', text: pick(CM.SUI.retreatEnd),
        actions: '<button class="btn gold sm" type="button" data-act="bubble-shougong">收功 · 归元式 4 分钟</button><button class="btn-line" type="button" data-act="bubble-close">先忙</button>' });
      return;
    }
    if (t.fenglu || rt.awayPinned || rt.away || rt.hidden || rt.retreatUntil > now) {
      if (rt.bubble && rt.bubble.kind === 'remind') setBubble(null);
      return;
    }
    const lv = sitLevel(state.sitting.continuousSec);
    if (lv >= 2) {
      if (rt.bubble && rt.bubble.kind === 'remind') {
        if (lv > rt.bubble.level) showReminder(lv, now);
      } else if (rt.bubble && rt.bubble.kind !== 'remind') {
        /* 保留出关提示，不打断 */
      } else if (now >= rt.nextNudgeAt) {
        showReminder(lv, now);
      }
    } else if (rt.bubble && rt.bubble.kind === 'remind') {
      setBubble(null);
    }
    if (lv === 0) { rt.nextNudgeAt = 0; }
  }
  function togglePetMenu(force) {
    const menu = $('#petMenu'); if (!menu) return;
    const show = typeof force === 'boolean' ? force : menu.classList.contains('hidden');
    if (!show || !state) { menu.classList.add('hidden'); return; }
    const t = state.today;
    menu.innerHTML =
      '<button type="button" data-act="bubble-tianxin"><span>立即添薪</span><small>2 分钟</small></button>' +
      '<button type="button" data-act="quick-shougong"' + (t.shouGong ? ' disabled' : '') + '><span>收功</span><small>' + (t.shouGong ? '已收功' : '4 分钟') + '</small></button>' +
      '<button type="button" data-act="retreat"><span>闭关…</span><small>会议 / 专注</small></button>' +
      '<div class="pm-sep"></div>' +
      '<button type="button" data-act="' + (rt.awayPinned ? 'pet-back' : 'manual-away') + '"><span>' + (rt.awayPinned ? '我回来了' : '我离开一下') + '</span><small>暂停计时</small></button>' +
      '<button type="button" data-act="quick-fenglu"><span>' + (t.fenglu ? '重新启炉' : '封炉') + '</span><small>' + (t.fenglu ? '继续守火' : '今日到此') + '</small></button>' +
      '<div class="pm-sep"></div>' +
      '<button type="button" data-act="goto-dongfu"><span>打开洞府</span><small>→</small></button>';
    menu.classList.remove('hidden');
  }
  function closePetMenu() { const m = $('#petMenu'); if (m) m.classList.add('hidden'); }

  function updateLiveHud(now) {
    if (!state) return;
    now = now || Date.now();
    const tempEl = document.getElementById('heroTemp');
    if (tempEl) tempEl.innerHTML = Math.round(state.temp) + '<small>' + tempTier(state.temp) + '</small>';
    const ashEl = document.getElementById('heroAsh'); if (ashEl) ashEl.innerHTML = state.ash + '<small>层</small>';
    const hEl = document.getElementById('heroH'); if (hEl) hEl.textContent = '×' + CM.weightH(state, now).toFixed(2);
    const sEl = document.getElementById('heroStreak'); if (sEl) { const st = CM.getStreak(state, now); sEl.innerHTML = st.cur + '<small>日 · 最长 ' + st.longest + '</small>'; }
    const clockNow = document.getElementById('clockNow');
    if (clockNow) {
      const t = state.today;
      clockNow.textContent = fmtDur(t.fenglu ? 0 : state.sitting.continuousSec);
      const cs = clockStatus(now); const csEl = document.getElementById('clockState');
      if (csEl) { csEl.textContent = cs.text; csEl.className = 'chip ' + cs.cls; }
      const fill = document.getElementById('clockFill'); if (fill) fill.style.width = clockFillPct() + '%';
      const nx = document.getElementById('clockNext'); if (nx) nx.textContent = clockNextText(now);
      const lb = document.getElementById('clockLabel'); if (lb) lb.textContent = t.fenglu ? '今日已封炉' : rt.retreatUntil > now ? '闭关中' : rt.awayPinned ? '计时已暂停' : '连续静坐';
    }
    renderPet(now);
  }

  /* ================= 修炼进行中 ================= */
  function startSession(opts) {
    if (!opts.intro && !state) return;
    const g = opts.intro ? null : CM.GONGFA[opts.gongfaId];
    if (!opts.intro && !g) { toast('没有找到这门功法。'); return; }
    const speed = state && state.settings.demoSpeed ? 6 : 1;
    const before = state ? (function () { const ri = CM.getRealmInfo(state); return { major: ri.majorIdx, layer: ri.layer, trialPhase: CM.trialStatus(state, Date.now()).phase }; })() : null;
    ui.session = { kind: opts.kind, gongfaId: opts.gongfaId, minutes: opts.minutes, half: !!opts.half, totalSec: Math.round(opts.minutes * 60), elapsed: 0, paused: false, speed: speed, intro: !!opts.intro, before: before, lastCue: -1 };
    closeModal(); closePetMenu();
    if (rt.bubble) setBubble(null);
    openSessionModal();
    if (state) updateLiveHud();
  }
  function sessionMeta(s) {
    if (s.intro) return {
      kicker: '立契 · 第五步', name: '引火', real: '引火第一课：坐息、抬手、松颈、起身',
      cues: ['坐稳，双脚踩实，手放腹部，做 3 次深长呼吸', '吸气时双臂缓缓上举过头，呼气时慢慢落下，做 4 次', '缓慢做颈肩绕环，再耸肩、沉肩，各 4 次', '最后：站起来，伸一个长长的懒腰 —— 命火点燃'],
      tip: '第一课只有 3 分钟。底部可开「加速 ×6」体验。', allowPain: false
    };
    const g = CM.GONGFA[s.gongfaId];
    const map = {
      tianxin: ['添薪 · 凡火', '添薪', '动作以舒服为度，办公室不用换衣服。底部可开「加速 ×6」体验。', false],
      zuoxiu: ['正课 · ' + TIER_LABEL[g.tier] + (s.half ? ' · 半课' : ' · 整课'), s.half ? '半课' : '正课', '动作以舒适为度；出现锐痛请点「这里疼 / 不适」。结束后选火力并结算。', true],
      fuxiu: ['辅修 · 明火', '辅修', '3–6 分钟短课，把短板补一点。', false],
      shougong: ['收功 · 明火', '收功', '收功是把火拢回来，不是训练。跟着呼吸慢下来。', false],
      wenyang: ['温养 · 解走火', '温养', '不追求强度，只求把炉子护住。完成后解除走火。', false]
    };
    const m = map[s.kind] || map.tianxin;
    return { kicker: m[0], name: s.kind === 'shougong' || s.kind === 'wenyang' ? '归元式' : g.name, real: g.real + (g.sets ? ' · ' + g.sets : ''), cues: g.cues, tip: m[2], allowPain: m[3] };
  }
  function openSessionModal() {
    const s = ui.session; if (!s) return;
    const meta = sessionMeta(s);
    const C = 2 * Math.PI * 92;
    const cuesHtml = meta.cues.map(function (c, i) { return '<div class="cue" data-cue="' + i + '"><span class="cue-index">' + (i + 1) + '</span><span>' + c + '</span></div>'; }).join('');
    const html = '<div class="modal-mask" id="sessionMask" style="z-index:100"><div class="session">' +
      '<div class="session-top"><div><div class="session-kicker">' + meta.kicker + '</div><div class="session-name">' + meta.name + '</div><div class="session-real">' + meta.real + '</div></div>' +
      '<button class="session-x" type="button" data-act="session-quit" title="放弃本次">×</button></div>' +
      '<div class="session-body"><div class="timer-wrap"><svg viewBox="0 0 228 228" aria-hidden="true"><defs><linearGradient id="gTimer" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f6cf85"/><stop offset="100%" stop-color="#e8843a"/></linearGradient></defs>' +
      '<circle cx="114" cy="114" r="92" fill="none" stroke="rgba(244,233,210,.11)" stroke-width="10"/>' +
      '<circle id="sessionRing" cx="114" cy="114" r="92" fill="none" stroke="url(#gTimer)" stroke-width="10" stroke-linecap="round" stroke-dasharray="' + C.toFixed(2) + '" stroke-dashoffset="0"/></svg>' +
      '<div class="timer-center"><div class="timer-num" id="sessionNum">' + fmtClock(s.totalSec) + '</div><div class="timer-sub" id="sessionSub">' + s.minutes + ' 分钟 · ' + meta.name + '</div><div class="timer-paused hidden" id="sessionPaused">已暂停</div></div></div>' +
      '<div class="cue-list" id="cueList">' + cuesHtml + '</div></div>' +
      '<div class="session-foot"><div class="session-tip">' + meta.tip + '</div><div class="session-ctrls">' +
      (meta.allowPain ? '<button class="btn-line on-dark" type="button" data-act="session-pain" style="border-color:rgba(224,120,95,.6);color:#ffb59e">这里疼 / 不适</button>' : '') +
      '<button class="btn-line on-dark" type="button" data-act="session-speed" id="sessionSpeedBtn">' + (s.speed === 6 ? '恢复正常速度' : '加速 ×6（体验）') + '</button>' +
      '<button class="btn-line on-dark" type="button" data-act="session-pause" id="sessionPauseBtn">暂停</button></div></div></div></div>';
    $('#modalRoot').innerHTML = html;
    updateSessionDom();
  }
  function updateSessionDom() {
    const s = ui.session; if (!s) return;
    const ring = document.getElementById('sessionRing'), num = document.getElementById('sessionNum');
    if (!ring || !num) return;
    const meta = sessionMeta(s);
    const remain = Math.max(0, s.totalSec - s.elapsed);
    const C = 2 * Math.PI * 92;
    const frac = Math.min(1, s.elapsed / s.totalSec);
    ring.style.strokeDashoffset = (C * frac).toFixed(2);
    num.textContent = fmtClock(remain);
    const paused = document.getElementById('sessionPaused'); if (paused) paused.classList.toggle('hidden', !s.paused);
    const pb = document.getElementById('sessionPauseBtn'); if (pb) pb.textContent = s.paused ? '继续' : '暂停';
    const sb = document.getElementById('sessionSpeedBtn'); if (sb) sb.textContent = s.speed === 6 ? '恢复正常速度' : '加速 ×6（体验）';
    const sub = document.getElementById('sessionSub'); if (sub) sub.textContent = s.minutes + ' 分钟 · ' + (s.paused ? '已暂停' : '进行中');
    const n = meta.cues.length;
    const idx = Math.min(n - 1, Math.floor(frac * n));
    if (idx !== s.lastCue) {
      s.lastCue = idx;
      $$('#cueList .cue').forEach(function (el, i) { el.classList.toggle('active', i === idx); el.classList.toggle('done', i < idx); });
    }
  }
  function tickSession() {
    const s = ui.session; if (!s || s.paused) return;
    s.elapsed += 1 * s.speed;
    if (s.elapsed >= s.totalSec) { s.elapsed = s.totalSec; updateSessionDom(); finishSession(); return; }
    updateSessionDom();
  }
  function abandonSession() {
    ui.session = null; closeModal(); renderAll();
    toast('已放弃本次修炼，不计修为。');
  }
  function finishSession() {
    const s = ui.session; ui.session = null;
    if (s.intro) { completeOnboarding(); return; }
    if (s.kind === 'zuoxiu') { openIntensityModal(s); return; }
    const now = Date.now(); let res = null;
    if (s.kind === 'tianxin') res = CM.completeTianxin(state, s.gongfaId, now);
    else if (s.kind === 'fuxiu') res = CM.completeFuXiu(state, s.gongfaId, now);
    else if (s.kind === 'shougong') res = CM.completeShouGong(state, now);
    else if (s.kind === 'wenyang') res = CM.completeWenYang(state, now);
    rt.nextNudgeAt = 0;
    save();
    if (!res || !res.ok) { renderAll(); toast((res && res.reason) || '这件事今天已经做过了。'); return; }
    renderAll();
    showResult(res, { before: s.before });
  }
  function openIntensityModal(s) {
    ui.lastBefore = s.before;
    ui.intensityFor = { session: s, intensity: 'wen', feedback: 'ok' };
    renderIntensityModal();
  }
  function renderIntensityModal() {
    const im = ui.intensityFor; if (!im) return;
    const s = im.session, g = CM.GONGFA[s.gongfaId];
    const W = CM.weightW(state, Date.now()), H = CM.weightH(state, Date.now());
    const opts = INTENSITY_ORDER.map(function (k) {
      const it = CM.INTENSITY[k];
      return '<button class="intensity-opt ' + (im.intensity === k ? 'active' : '') + '" type="button" data-act="intensity-pick" data-k="' + k + '"><div class="io-name">' + it.name + '<span class="io-rpe">' + it.rpe + ' · 系数 ×' + it.s.toFixed(1) + '</span></div><div class="io-desc">' + it.desc + '</div></button>';
    }).join('');
    const fbs = [['ok', '无不适', ''], ['tired', '有些吃力', ''], ['pain', '疼痛 / 明显不适', 'danger']].map(function (f) {
      return '<button class="fb-chip ' + f[2] + ' ' + (im.feedback === f[0] ? 'active' : '') + '" type="button" data-act="feedback-pick" data-k="' + f[0] + '">' + f[1] + '</button>';
    }).join('');
    const S = CM.INTENSITY[im.intensity].s, G = g.tier === 'zhen' ? 1.1 : 1.0;
    const preview = Math.round(s.minutes * 2.0 * S * G * W * H);
    const html = maskWrap('<div class="modal">' +
      '<div class="modal-head"><div><div class="modal-kicker">正课收势 · ' + g.name + '</div><div class="modal-title">这一课，烧得怎么样？</div></div></div>' +
      '<div class="modal-body"><p>' + s.minutes + ' 分钟已练完。选一个最接近你体感的火力（诚实比逞强多拿不到修为，但能护住火）。</p>' +
      '<div class="intensity-grid">' + opts + '</div>' +
      '<div style="font-size:12px;color:var(--ink-3);letter-spacing:1px;margin-top:6px">练后体感</div><div class="fb-row">' + fbs + '</div>' +
      '<div class="dt-note" style="margin-top:10px">按此选择预计：<b>' + preview + ' 修为</b>　（' + s.minutes + ' 分钟 × 2.0 × 火力 ' + S.toFixed(1) + ' × 品阶 ' + G.toFixed(1) + ' × 炉温 ' + W.toFixed(1) + ' × 火候 ' + H.toFixed(2) + '；日上限或走火会另行调整）' +
      (im.intensity === 'meng' ? '<br><b>猛火提示：</b>今日第二次猛火会触发走火（24 小时修为减半）；试炼期内走火会让守火劫作废。' : '') +
      (im.feedback === 'pain' ? '<br><b>已选疼痛：</b>结算将按「走火」处理并停止本次正课，不做修为结算。' : '') + '</div></div>' +
      '<div class="modal-foot"><button class="btn-line" type="button" data-act="intensity-cancel">放弃本次</button><button class="btn gold" type="button" data-act="intensity-confirm">' + (im.feedback === 'pain' ? '停止并转入温养' : '确认结算') + '</button></div></div>', false);
    $('#modalRoot').innerHTML = html;
  }
  function confirmIntensity() {
    const im = ui.intensityFor; if (!im) return;
    const s = im.session; ui.intensityFor = null;
    const now = Date.now();
    if (im.feedback === 'pain') {
      CM.activateZouhuo(state, now, '疼痛申报', null);
      save(); renderAll(); openCareModal();
      return;
    }
    const res = CM.completeZuoXiu(state, { gongfaId: s.gongfaId, minutes: s.minutes, half: s.half, intensity: im.intensity }, now);
    rt.nextNudgeAt = 0; save(); renderAll();
    if (!res.ok) { toast(res.reason || '结算失败'); return; }
    showResult(res, { before: s.before });
  }
  function openCareModal() {
    const inTrial = !!state.trial;
    const html = maskWrap('<div class="modal"><div class="modal-head"><div><div class="modal-kicker">走火 · 先停一下</div><div class="modal-title">炉子过热了，先护住它</div></div><button class="modal-close" type="button" data-act="modal-close">×</button></div>' +
      '<div class="modal-body"><p>已按「走火」处理：24 小时内修为收益减半，今日不再拿「圆满」。这不是惩罚，是炉子在提醒你歇一口气。</p>' +
      (inTrial ? '<div class="dt-note red" style="margin-top:8px">本次守火劫也因此作废，记得在「修行」页重开——不扣修为、不降境。</div>' : '') +
      '<div class="dt-note" style="margin-top:10px">接下来：做一次 4 分钟的温养课（归元式），走火立即解除；今天剩下的时间，只做听息法与添薪就好。</div></div>' +
      '<div class="modal-foot"><button class="btn-line" type="button" data-act="modal-close">知道了</button><button class="btn gold" type="button" data-act="start-wenyang">做温养课 · 4 分钟</button></div></div>', true);
    $('#modalRoot').innerHTML = html;
  }

  /* ================= 结算弹窗 ================= */
  function attrGainChips(gain) {
    if (!gain) return '';
    return ATTRS.filter(function (k) { return gain[k]; }).map(function (k) { return '<span class="chip">' + attrDot(k) + attrName(k) + ' +' + gain[k] + '</span>'; }).join('');
  }
  function showResult(res, ctx) {
    ui.lastResult = { res: res, ctx: ctx || {} };
    const kind = res.kind;
    const titles = { tianxin: ['添薪已成', '添薪'], zuoxiu: [res.half ? '半课已成' : '正课已成', '正课'], fuxiu: ['辅修已成', '辅修'], shougong: ['收功已成', '收功'], wenyang: ['温养已成', '温养'] };
    const g = res.gongfa;
    let formula = '';
    if (kind === 'zuoxiu') {
      formula = res.minutes + ' 分钟 × 2.0 × 火力 ' + res.S.toFixed(1) + ' × 品阶 ' + res.G.toFixed(1) + ' × 炉温 ' + res.W.toFixed(1) + ' × 火候 ' + res.H.toFixed(2);
      if (res.effMin < res.minutes) formula += '（超出日上限部分已折半/不计，等效 ' + res.effMin + ' 分钟）';
      if (g.attr === 'jing' && res.minutes >= 18) formula += ' · 力量整课';
    } else if (kind === 'tianxin') {
      formula = '今日第 ' + res.count + ' 次添薪 · 基准 ' + res.base + ' 修为' + (res.capped ? '（今日添薪修为已满，本次只清灰回温）' : '');
      if (res.base > 0 && res.xp !== res.base) formula += '（走火期间折半）';
    } else if (kind === 'fuxiu') formula = '4 分钟 × 2.0 × 炉温 ' + res.W.toFixed(1) + ' × 火候 ' + res.H.toFixed(2);
    else if (kind === 'shougong') formula = '归元式收功 · 每日首次固定 8 修为';
    else if (kind === 'wenyang') formula = '温养课 · 解除走火并固定 6 修为' + (res.clearedZouhuo ? '（走火已解除）' : '');

    let evts = '';
    (res.events || []).forEach(function (e) {
      const cls = e.type === 'zouhuo' ? ' zouhuo' : (e.type === 'warn' ? ' warn' : (e.type === 'title' ? ' title' : ''));
      let extra = '';
      if (e.xp || e.coins) extra = '<div>' + (e.xp ? '修为 +' + e.xp : '') + (e.xp && e.coins ? ' · ' : '') + (e.coins ? '薪 +' + e.coins : '') + '</div>';
      evts += '<div class="evt' + cls + '"><div><b>' + e.title + '</b>' + e.text + extra + '</div></div>';
    });
    let key = kind; const evTypes = (res.events || []).map(function (e) { return e.type; });
    if (evTypes.indexOf('yuanman') >= 0) key = 'yuanman'; else if (evTypes.indexOf('unxi') >= 0 && kind !== 'zuoxiu') key = 'unxi';
    if (!CM.SUI[key]) key = kind;
    const suiLine = pick(CM.SUI[key] || CM.SUI.morning);

    const html = '<div class="modal-mask" data-dismiss="0"><div class="modal result">' +
      '<div class="result-glyph ' + attrClass(g ? g.attr : 'shen') + '">' + (g ? g.glyph : '火') + '</div>' +
      '<div class="result-kicker">' + titles[kind][0] + (g ? ' · ' + g.name : '') + '</div>' +
      '<div class="result-title">' + (res.half ? '半课亦算数' : '这一把薪，烧得踏实') + '</div>' +
      '<div class="result-xp">+' + res.xp + '<small>修为</small></div>' +
      '<div class="result-formula">' + formula + '</div>' +
      '<div class="result-chips">' + attrGainChips(res.attrGain) + '<span class="chip jade">灰 −' + Math.min(res.ash, 12) + '</span><span class="chip gold">炉温 +' + res.temp + '</span>' + (res.coins ? '<span class="chip gold">薪 +' + res.coins + '</span>' : '') + '</div>' +
      (evts ? '<div class="result-events">' + evts + '</div>' : '') +
      '<div class="result-sui">燧：「' + suiLine + '」</div>' +
      (res.zouhuo ? '<div class="dt-note red" style="margin-bottom:10px">你正在「走火」：24 小时内修为收益减半。做一次温养课可以提前解除。</div>' : '') +
      '<button class="btn gold big" type="button" data-act="result-close">收下</button>' +
      '</div></div>';
    $('#modalRoot').innerHTML = html;
  }
  function afterResultClose() {
    const lr = ui.lastResult; ui.lastResult = null; if (!lr) return;
    const before = lr.ctx && lr.ctx.before;
    if (state && before && lr.res.kind !== 'wenyang') {
      const ri = CM.getRealmInfo(state);
      if (ri.majorIdx === before.major && ri.layer > before.layer) {
        toast('火候更旺：' + ri.realm.name + ' · ' + ri.layerName, 'gold');
      }
    }
    if (!state) return;
    const st = CM.trialStatus(state, Date.now());
    if (st.phase === 'ready' && st.next && !rt.nudgeShown[st.next.key]) {
      rt.nudgeShown[st.next.key] = true;
      openNudgeModal(st);
    }
  }
  function openNudgeModal(st) {
    const next = st.next, tr = next.trial;
    const conds = (st.conditions || []).map(function (c) { return '<li>' + c.label + '：' + (c.flag ? '不触发走火' : c.target + (c.unit ? ' ' + c.unit : '')) + '</li>'; }).join('');
    const html = maskWrap('<div class="modal"><div class="modal-head"><div><div class="modal-kicker">守火劫 · 火候已足</div><div class="modal-title">' + tr.name + '，可以开了</div></div><button class="modal-close" type="button" data-act="modal-close">×</button></div>' +
      '<div class="modal-body"><p>你的修为已经圆满，四维也稳了。' + tr.desc + '</p>' +
      '<div class="dt-note" style="margin-top:8px"><b>' + tr.name + '</b>（窗口 ' + tr.days + ' 天）：' + tr.days + ' 天内完成下列条件即可渡劫入「' + next.name + '」境；劫未成不扣修为、不降境。</div>' +
      '<div class="dt-section"><h4>试炼条件</h4><ul>' + conds + '<li>无走火（窗口内一旦走火，本次守火劫作废）</li></ul></div></div>' +
      '<div class="modal-foot"><button class="btn-line" type="button" data-act="modal-close">稍后再说</button><button class="btn gold" type="button" data-act="nudge-open-trial">去修行 · 开守火劫</button></div></div>', true);
    $('#modalRoot').innerHTML = html;
  }

  /* ================= 渡劫演出 ================= */
  function playBreakthrough(res) {
    const ri = CM.getRealmInfo(state);
    let sparks = '';
    for (let i = 0; i < 16; i++) {
      const dx = (Math.random() * 2 - 1) * 280, dy = -30 - Math.random() * 240, delay = 0.55 + Math.random() * 0.8;
      sparks += '<span class="bt-spark" style="--dx:' + dx.toFixed(0) + 'px;--dy:' + dy.toFixed(0) + 'px;animation-delay:' + delay.toFixed(2) + 's"></span>';
    }
    const html = '<div class="bt-mask" id="btMask">' +
      '<button class="bt-skip" type="button" data-act="bt-close">跳过</button>' +
      '<span class="bt-ink"></span><span class="bt-ink i2"></span><span class="bt-ink i3"></span>' + sparks +
      '<div class="bt-stage"><div class="bt-flame">' + flameSvg() + '</div>' +
      '<div class="bt-kicker">守火劫 · 破境</div>' +
      '<div class="bt-realm">' + res.realm.name + '</div>' +
      '<div class="bt-layer">' + (ri.layerName || '一重') + ' · ' + res.realm.subtitle + '</div>' +
      '<div class="bt-sub">' + res.realm.line + '<br>「' + res.realm.name + '」境已开：' + res.realm.scene + '。劫云散去，薪 +' + res.coins + '。</div>' +
      '<div class="bt-unlocks">' + res.unlocks.map(function (u) { return '<span class="bt-unlock">' + u + '</span>'; }).join('') + '</div>' +
      '<div class="bt-actions"><button class="btn gold big" type="button" data-act="bt-close">踏入「' + res.realm.name + '」</button></div>' +
      '</div></div>';
    document.body.insertAdjacentHTML('beforeend', html);
    document.body.classList.add('no-scroll');
    ui.pendingStory = res.realm.key;
  }
  function closeBreakthrough() {
    const m = document.getElementById('btMask'); if (m) m.parentNode.removeChild(m);
    const mm = document.getElementById('storyMask'); if (mm) mm.parentNode.removeChild(mm);
    document.body.classList.remove('no-scroll');
    const key = ui.pendingStory; ui.pendingStory = null;
    if (key && state && state.story.indexOf(key) >= 0) openStoryModal(key);
  }
  function doBreakthrough() {
    if (!state) return;
    const res = CM.breakthrough(state, Date.now());
    if (!res.ok) { toast(res.reason || '守火劫尚未圆满。'); return; }
    rt.sui = null; save(); closePetMenu(); renderAll();
    playBreakthrough(res);
  }
  function openTrialFlow() {
    const o = CM.openTrial(state, Date.now());
    if (!o.ok) { toast(o.reason || '现在还不能开劫。'); return; }
    rt.nudgeShown[o.next.key] = true; save(); renderAll();
    if (ui.tab === 'xiuxing' || ui.tab === 'dongfu') switchTab('gongke');
    toast('守火劫「' + o.next.trial.name + '」已开启：' + o.next.trial.days + ' 天窗口。', 'gold');
  }

  /* ================= 其它弹窗 ================= */
  function openRetreatModal() {
    const opts = [15, 30, 45, 60].map(function (m) { return '<button class="intensity-opt" type="button" data-act="retreat-set" data-min="' + m + '"><div class="io-name">' + m + ' 分钟</div><div class="io-desc">' + (m === 15 ? '短会、站会' : m === 30 ? '一场普通会议' : m === 45 ? '长会 / 深度专注' : '评审、汇报、闭关码字') + '</div></button>'; }).join('');
    const html = maskWrap('<div class="modal"><div class="modal-head"><div><div class="modal-kicker">守火钟 · 闭关</div><div class="modal-title">开会或专注时，把钟罩起来</div></div><button class="modal-close" type="button" data-act="modal-close">×</button></div>' +
      '<div class="modal-body"><p>闭关期间不弹提醒、不计坐灰；出关后会递上一张「出关舒展」卡，提醒你松一松肩颈。</p><div class="intensity-grid">' + opts + '</div>' +
      '<div class="dt-note">小提示：每日闭关累计上限 3 小时，别把它当成久坐的免死金牌。</div></div>' +
      '<div class="modal-foot"><button class="btn-line" type="button" data-act="modal-close">取消</button></div></div>', true);
    $('#modalRoot').innerHTML = html;
    closePetMenu();
  }
  function setRetreat(min) {
    const now = Date.now(); rt.retreatUntil = now + min * 60000; rt.nextNudgeAt = rt.retreatUntil; closeModal();
    if (rt.bubble && rt.bubble.kind === 'remind') setBubble(null);
    save(); renderAll(); toast('已闭关 ' + min + ' 分钟。出关后提醒你舒展。', 'gold');
  }
  function openFengluConfirm() {
    const t = state.today;
    const done = [t.zuoXiu ? '主修' : '', t.fuXiu ? '辅修' : '', t.tianXin >= 4 ? '添薪' : ''].filter(Boolean).join('、') || '还没有';
    const html = maskWrap('<div class="modal"><div class="modal-head"><div><div class="modal-kicker">封炉 · 今日到此为止</div><div class="modal-title">把炉盖合上？</div></div><button class="modal-close" type="button" data-act="modal-close">×</button></div>' +
      '<div class="modal-body"><p>封炉 = 今天的工作与修炼到此收工：坐灰清零、守火钟休眠，若保持到当日结束，明日炉温 +10。神 +1。</p>' +
      '<div class="dt-note" style="margin-top:8px">今日进度：已完成 ' + done + '；今日修为 +' + t.xpEarned + '。' + (t.unxi ? '已达成「' + (t.yuanman ? '圆满' : '不熄') + '」。' : '注意：尚未达成「不熄」，封炉后仍可继续练，但守火钟不再提醒；若想保留「重新启炉」也可以。') + '</div></div>' +
      '<div class="modal-foot"><button class="btn-line" type="button" data-act="modal-close">再守一会儿</button><button class="btn ink" type="button" data-act="fenglu-confirm">封炉</button></div></div>', true);
    $('#modalRoot').innerHTML = html;
  }
  function openSettingsModal() {
    const s = state.settings;
    const remOpts = [30, 35, 40, 45, 50, 55, 60].map(function (m) { return '<option value="' + m + '"' + (s.remindMin === m ? ' selected' : '') + '>' + m + ' 分钟（轻提醒 ' + Math.max(10, m - 10) + ' · 强提醒 ' + (m + 15) + ' · 冷炉 90）</option>'; }).join('');
    const ints = ['shoulu', 'tanxin', 'ranxin'].map(function (k) { const p = CM.PROFILE_INTENSITY[k]; return '<button class="opt ' + (state.profile.intensity === k ? 'active' : '') + '" type="button" data-act="set-intensity" data-k="' + k + '" style="padding:9px 11px"><b style="font-size:17px">' + p.name + '</b><small>' + p.minutes + ' · 每日正课计入上限 ' + p.cap + ' 分钟</small></button>'; }).join('');
    const html = maskWrap('<div class="modal wide"><div class="modal-head"><div><div class="modal-kicker">设置</div><div class="modal-title">守火人的一把椅子</div></div><button class="modal-close" type="button" data-act="modal-close">×</button></div>' +
      '<div class="dt-section"><h4>守火钟提醒阈值</h4><select class="inp" id="setRemind">' + remOpts + '</select><div class="attr-tip" style="margin-top:6px">太久不提醒会伤身，太频繁会烦人。找到你自己的节奏。</div></div>' +
      '<div class="dt-section"><h4>择薪方式（随时可改，下调不罚）</h4><div class="opt-grid">' + ints + '</div></div>' +
      '<div class="dt-section"><h4>体验</h4><div class="btn-row"><button class="btn-line" type="button" data-act="toggle-demo">' + (s.demoSpeed ? '体验加速：已开启 ×6' : '体验加速：关闭（点击开启 ×6）') + '</button>' +
      '<button class="btn-line" type="button" data-act="export-data">导出数据</button><button class="btn-line" type="button" data-act="copy-summary">复制守火录</button></div>' +
      '<div class="attr-tip" style="margin-top:6px">「体验加速」只加快跟练计时，方便先体验突破与解锁；正式使用时建议关闭。</div></div>' +
      '<div class="dt-section"><h4>关于你的身体</h4><div class="dt-note">道号：' + esc(state.profile.name) + ' · 旧伤/不适：' + ((state.profile.sore || []).length ? state.profile.sore.map(function (k) { const x = CM.SORE_AREAS.filter(function (a) { return a.key === k; })[0]; return x ? x.name : k; }).join('、') : '暂无') + '。本产品不提供医疗诊断；如有持续疼痛、眩晕、胸闷等，请先停止运动并咨询医生。</div></div>' +
      '<div class="dt-section"><h4>数据与重置</h4><div class="btn-row"><button class="btn-line" type="button" data-act="reset-game" style="color:var(--red);border-color:#d8ad9e">重置游戏（清空本机存档）</button></div></div>' +
      '<div class="modal-foot"><button class="btn gold" type="button" data-act="modal-close">好</button></div></div>', true);
    $('#modalRoot').innerHTML = html;
  }

  /* ================= 立契（onboarding） ================= */
  function ensureOb() {
    if (!rt.ob) rt.ob = { step: 1, profile: { name: '', sitHours: '6-9', workStart: '09:00', workEnd: '18:00', hardTime: '午后', sore: [], safety: [], intensity: 'tanxin' } };
  }
  function renderOnboarding() {
    ensureOb();
    showChrome(false); closeModal();
    const p = rt.ob.profile, step = rt.ob.step;
    const steps = ['立号', '问坐', '照身', '择薪', '引火'];
    let dots = ''; for (let i = 1; i <= 5; i++) dots += '<span class="ob-dot ' + (i === step ? 'on' : i < step ? 'done' : '') + '"></span>';
    let body = '', title = '', sub = '', nextBtn = '';
    if (step === 1) {
      title = '先立一个道号'; sub = '行不更名，坐不改姓。名字只是让你在炉边认得自己——不填也行，就叫「无名守火人」。';
      body = '<div class="field"><label>道号 / 称呼</label><input class="inp" id="obName" maxlength="12" placeholder="例如：陈守一" value="' + esc(p.name) + '" autocomplete="off"></div>' +
        '<div class="info-note">你是格子间里的守火人。白天照常上班、开会、敲键盘——只是从此多了一件事：在火要熄的时候，起身添一把薪。</div>';
    } else if (step === 2) {
      title = '你一天坐多久？'; sub = '这决定了守火钟最该在什么时候拉你一把。';
      const sits = [['4-6', '4–6 小时', '走动还算多，主要想养成规律'], ['6-9', '6–9 小时', '典型办公族：上午三小时、下午四小时'], ['9+', '9 小时以上', '长时间盯屏，颈肩腰最先抗议']];
      body = '<div class="field"><label>工作日大约坐着多久</label><div class="opt-grid">' + sits.map(function (s) { return '<button class="opt ' + (p.sitHours === s[0] ? 'active' : '') + '" type="button" data-act="ob-choice" data-group="sitHours" data-val="' + s[0] + '"><b>' + s[1] + '</b><small>' + s[2] + '</small></button>'; }).join('') + '</div></div>' +
        '<div class="field"><label>工作时段（守火钟只在这段时间值班）</label><div class="inp-row"><input class="inp" type="time" id="obStart" value="' + p.workStart + '"><input class="inp" type="time" id="obEnd" value="' + p.workEnd + '"></div></div>' +
        '<div class="field"><label>最容易忘记起身的时段</label><div class="pick-chips">' + ['上午', '午后', '傍晚', '晚上'].map(function (x) { return '<button class="pick ' + (p.hardTime === x ? 'active' : '') + '" type="button" data-act="ob-choice" data-group="hardTime" data-val="' + x + '">' + x + '</button>'; }).join('') + '</div></div>';
    } else if (step === 3) {
      title = '照一照身子'; sub = '不是体检，只是让排课知道哪里需要绕开。选「暂无不适」也可以。';
      const soreChips = CM.SORE_AREAS.map(function (a) { return '<button class="pick sore ' + (p.sore.indexOf(a.key) >= 0 ? 'active' : '') + '" type="button" data-act="ob-sore" data-val="' + a.key + '">' + a.name + '</button>'; }).join('');
      body = '<div class="field"><label>久坐后容易不适的部位（可多选）</label><div class="pick-chips">' + soreChips + '<button class="pick ' + (p.sore.length === 0 ? 'active' : '') + '" type="button" data-act="ob-sore" data-val="none">暂无不适</button></div>' +
        (p.sore.indexOf('knee') >= 0 ? '<div class="info-note" style="margin-top:8px">已记下「膝」：深蹲、静蹲、开合跳、爬楼、慢跑会自动替换成对膝更友好的功法。</div>' : '') + '</div>' +
        '<div class="field"><label>以下情况请如实勾选（只用于安全提示）</label><div class="safe-list">' +
        CM.SAFETY_FLAGS.map(function (f) { return '<label class="safe-check"><input type="checkbox" data-ob-safe="' + f.key + '" ' + (p.safety.indexOf(f.key) >= 0 ? 'checked' : '') + '><span>' + f.name + '</span></label>'; }).join('') + '</div>' +
        (p.safety.length ? '<div class="warn-note">你勾选了需要留意的情况：建议先咨询医生或康复治疗师，再从「守炉」档开始，只做温和课程；练中任何不适请立即停止。本游戏不提供医疗诊断。</div>' : '') + '</div>';
    } else if (step === 4) {
      title = '择一条薪路'; sub = '三档只是节奏不同，不是高低。随时可改；往下调永远不罚。';
      body = '<div class="opt-grid">' + ['shoulu', 'tanxin', 'ranxin'].map(function (k) {
        const it = CM.PROFILE_INTENSITY[k];
        return '<button class="opt ' + (p.intensity === k ? 'active' : '') + '" type="button" data-act="ob-choice" data-group="intensity" data-val="' + k + '"><b>' + it.name + '</b><em>' + it.minutes + '</em><small>' + it.desc + '</small></button>';
      }).join('') + '</div>' +
        '<div class="info-note" style="margin-top:12px">参考节奏：守炉约 13 个月入「长明」；添薪约 7–8 个月；燃薪约 5 个月。第一次大突破（引火 → 凝焰）通常发生在第 2–4 天——先尝到甜头，再谈长远。</div>';
    } else {
      title = '点燃命火'; sub = '最后一步：用 3 分钟上完「引火第一课」。做完了，你就是引火一重的守火人。';
      const soreTxt = p.sore.length ? p.sore.map(function (k) { const x = CM.SORE_AREAS.filter(function (a) { return a.key === k; })[0]; return x ? x.name : k; }).join('、') : '暂无不适';
      const pi = CM.PROFILE_INTENSITY[p.intensity];
      body = '<div class="ob-summary">' +
        '<div class="ob-sum-row"><span>道号</span><b>' + esc(p.name || '无名守火人') + '</b></div>' +
        '<div class="ob-sum-row"><span>久坐与时段</span><b>' + p.sitHours + ' 小时 / 日 · ' + p.workStart + '–' + p.workEnd + ' · 最易忘 ' + p.hardTime + '</b></div>' +
        '<div class="ob-sum-row"><span>照身</span><b>' + soreTxt + (p.safety.length ? ' · 有需留意项，以温和课程为主' : '') + '</b></div>' +
        '<div class="ob-sum-row"><span>择薪</span><b>' + pi.name + ' · ' + pi.minutes + '</b></div>' +
        '<div class="ob-sum-row"><span>引火第一课</span><b>3 分钟 · 坐息 / 抬手 / 松颈 / 起身</b></div></div>' +
        '<div class="info-note" style="margin-top:12px">点击后会进入 3 分钟跟练；跟练中点底部「加速 ×6」可先体验完整流程。完成后才会写入存档——刷新页面不会丢进度。</div>';
      nextBtn = '<button class="btn gold big" type="button" data-act="ob-go">点燃命火 · 开始第一课</button>';
    }
    const footRight = step < 5 ? '<button class="btn gold" type="button" data-act="ob-next">下一步</button>' : nextBtn;
    const html = '<div class="onboard"><div class="onboard-card">' +
      '<aside class="onboard-art"><div class="seal seal-lg oa-seal"><span>长</span><span>明</span></div><div class="oa-title">长明</div>' +
      '<div class="oa-tag">人间守火录<br>久坐火将熄，起身续长明。</div>' +
      '<ol class="oa-steps">' + steps.map(function (s, i) { return '<li class="' + (i + 1 === step ? 'on' : i + 1 < step ? 'done' : '') + '"><i>' + (i + 1 < step ? '✓' : i + 1) + '</i>' + s + '</li>'; }).join('') + '</ol>' +
      '<div class="oa-art-foot">你的身体是一尊炉，命火燃在脐下三寸。<br>不必辞职上山——把工位当炉，把起身当添薪。</div>' +
      '<div class="oa-flame">' + flameSvg() + '</div></aside>' +
      '<div class="onboard-main"><div class="ob-dots">' + dots + '</div><div class="ob-step-k">立契 · 第 ' + step + ' 步 / 共 5 步</div><div class="ob-step-title">' + title + '</div><div class="ob-step-sub">' + sub + '</div>' +
      '<div class="ob-body">' + body + '</div>' +
      '<div class="ob-foot">' + (step > 1 ? '<button class="btn-line" type="button" data-act="ob-prev">上一步</button>' : '<span></span>') + '<span class="ob-hint">进度仅存本机</span>' + footRight + '</div>' +
      '</div></div></div>';
    $('#modalRoot').innerHTML = html;
  }
  function syncObInputs() {
    if (!rt.ob) return;
    const n = document.getElementById('obName'); if (n) rt.ob.profile.name = n.value;
    const s = document.getElementById('obStart'); if (s) rt.ob.profile.workStart = s.value || '09:00';
    const e = document.getElementById('obEnd'); if (e) rt.ob.profile.workEnd = e.value || '18:00';
  }
  function obNext() {
    syncObInputs();
    if (rt.ob.step < 5) { rt.ob.step += 1; renderOnboarding(); }
  }
  function obPrev() { syncObInputs(); if (rt.ob.step > 1) { rt.ob.step -= 1; renderOnboarding(); } }
  function obGo() {
    syncObInputs();
    const p = rt.ob.profile;
    pendingProfile = {
      name: (p.name || '').trim().slice(0, 12) || '无名守火人', sitHours: p.sitHours, workStart: p.workStart, workEnd: p.workEnd,
      hardTime: p.hardTime, sore: p.sore.slice(), safety: p.safety.slice(), intensity: p.intensity
    };
    startSession({ kind: 'intro', intro: true, gongfaId: 'txf', minutes: 3 });
  }
  function completeOnboarding() {
    const now = Date.now();
    state = CM.createInitialState(pendingProfile || {}, now);
    pendingProfile = null;
    state.xp = 30; state.today.xpEarned = 10;
    CM.pushLog(state, 'intro', '引火第一课完成：命火点亮，修为 +10。', now);
    CM.syncHistory(state, now);
    rt.sui = null; rt.lastInputAt = now; rt.hidden = false; rt.away = false; rt.awayPinned = false; rt.retreatUntil = 0; rt.nextNudgeAt = 0; rt.bubble = null;
    state.lastSeenAt = now; save(); rt.ob = null; ui.tab = 'dongfu'; ui.session = null; closeModal();
    renderAll();
    showWelcomeModal();
  }
  function showWelcomeModal() {
    const html = maskWrap('<div class="modal result"><div class="result-glyph attr-shen" style="background:radial-gradient(circle at 35% 30%,#e6b568,#b2823a)">火</div>' +
      '<div class="result-kicker">立契已成 · 引火一重</div><div class="result-title">命火已燃，' + esc(state.profile.name) + '</div>' +
      '<div class="result-sui" style="margin-top:8px">「火不大，但够照亮你的工位了。以后每天，我会在火要熄的时候敲敲你。」</div>' +
      '<div class="result-events" style="text-align:left"><div class="evt"><div><b>守火钟已在右下角值班</b>连续静坐 45 分钟会提醒你起身添薪；点那簇小火苗可以打开菜单。</div></div>' +
      '<div class="evt"><div><b>今日功课只有三件事</b>主修（按周排课）、辅修（3–6 分钟短课）、添薪 4 次（每次 2 分钟）。任意完成 2 项即「不熄」。</div></div>' +
      '<div class="evt"><div><b>火候已足就可以开劫</b>修为满 160 且四维达标后，去「修行」开守火劫；渡劫后会解锁新功法与洞府场景。</div></div></div>' +
      '<button class="btn gold big" type="button" data-act="welcome-close">进入洞府</button></div>', false);
    $('#modalRoot').innerHTML = html;
  }

  /* ================= 页面总渲染 ================= */
  function renderPage() {
    if (!state) return;
    if (ui.tab === 'dongfu') renderDongfu();
    else if (ui.tab === 'gongke') renderGongke();
    else if (ui.tab === 'gongge') renderGongge();
    else if (ui.tab === 'xingji') renderXingji();
    else if (ui.tab === 'xiuxing') renderXiuxing();
    else renderDongfu();
  }
  function renderAll() {
    if (!state) return;
    showChrome(true);
    renderTop(); renderTabs(); renderPage(); renderPet(); renderBubble();
  }

  /* ================= 交互动作 ================= */
  function startTianxin(id) {
    const g = id ? CM.GONGFA[id] : CM.nextTianxin(state);
    if (!g || g.type !== 'tianxin') { toast('没有这门添薪功法。'); return; }
    startSession({ kind: 'tianxin', gongfaId: g.id, minutes: 2 });
  }
  function startMain() {
    const q = CM.getMainQuest(state);
    startSession({ kind: 'zuoxiu', gongfaId: q.gongfa.id, minutes: q.minutes, half: q.half });
  }
  function startFu() {
    const q = CM.getFuQuest(state);
    startSession({ kind: 'fuxiu', gongfaId: q.gongfa.id, minutes: q.gongfa.minutes });
  }
  function startShouGong() {
    if (state.today.shouGong) { toast('今日已收功，明日再来。'); closePetMenu(); return; }
    startSession({ kind: 'shougong', gongfaId: 'gys', minutes: 4 });
  }
  function startWenYang() {
    closeModal();
    startSession({ kind: 'wenyang', gongfaId: 'gys', minutes: 4 });
  }
  function startGfById(id) {
    const g = CM.GONGFA[id]; if (!g) return;
    if (!CM.canUnlock(g, state)) { toast(CM.unlockRealmName(g) + '境后可得。'); return; }
    closeModal();
    if (g.type === 'tianxin') startSession({ kind: 'tianxin', gongfaId: id, minutes: 2 });
    else if (g.type === 'zuoxiu') startSession({ kind: 'zuoxiu', gongfaId: id, minutes: g.minutes, half: false });
    else if (g.type === 'fuxiu') startSession({ kind: 'fuxiu', gongfaId: id, minutes: 4 });
    else if (g.type === 'shougong') { if (state.today.shouGong) { toast('今日已收功，明日再来。'); return; } startSession({ kind: 'shougong', gongfaId: id, minutes: 4 }); }
  }
  function quickFenglu() {
    if (state.today.fenglu) {
      const r = CM.reopenDay(state, Date.now());
      if (r.ok) { save(); renderAll(); toast('已重新启炉，守火钟继续值班。'); }
      return;
    }
    openFengluConfirm();
  }
  function doFenglu() {
    const r = CM.fenglu(state, Date.now());
    closeModal(); closePetMenu();
    if (!r.ok) { toast(r.reason || '今日已封炉。'); return; }
    if (rt.bubble) setBubble(null);
    rt.retreatUntil = 0; save(); renderAll();
    toast('已封炉：灰已清零，明日炉温 +10。', 'gold');
  }
  function doRestDay() {
    const r = CM.useRestDay(state, Date.now());
    if (!r.ok) { toast(r.reason || '现在不能休沐。'); return; }
    save(); renderAll();
    toast('休沐牌已用：今日只需安心休息，仍算「不熄」。', 'gold');
  }
  function doOpenTrialFromNudge() { closeModal(); openTrialFlow(); }

  function handleAction(act, btn) {
    const now = Date.now();
    switch (act) {
      case 'modal-close': closeModal(); break;
      case 'quick-tianxin': case 'bubble-tianxin': startTianxin(); break;
      case 'tx-start': startTianxin(btn.dataset.id); break;
      case 'start-main': startMain(); break;
      case 'start-fu': startFu(); break;
      case 'quick-shougong': case 'bubble-shougong': startShouGong(); break;
      case 'quick-fenglu': closeModal(); closePetMenu(); quickFenglu(); break;
      case 'fenglu-confirm': doFenglu(); break;
      case 'start-wenyang': startWenYang(); break;
      case 'toggle-half': { const r = CM.toggleHalf(state, now); save(); renderAll(); if (r.ok) toast(r.half ? '已换成半课（' + r.minutes + ' 分钟）。' : '已恢复整课（' + r.minutes + ' 分钟）。'); break; }
      case 'switch-main': { const r = CM.switchMain(state, now); if (!r.ok) { toast(r.reason); break; } save(); renderAll(); toast('已换课：' + r.gongfa.name + '（' + r.gongfa.minutes + ' 分钟）。'); break; }
      case 'switch-fu': { const r = CM.switchFu(state, now); if (!r.ok) { toast(r.reason); break; } save(); renderAll(); toast('辅修已换：' + r.gongfa.name + '。'); break; }
      case 'rest-day': doRestDay(); break;
      case 'open-trial': openTrialFlow(); break;
      case 'breakthrough': doBreakthrough(); break;
      case 'goto-xiuxing': switchTab('xiuxing'); break;
      case 'goto-gongke': switchTab('gongke'); break;
      case 'goto-xingji': switchTab('xingji'); break;
      case 'goto-dongfu': closePetMenu(); switchTab('dongfu'); break;
      case 'nudge-open-trial': doOpenTrialFromNudge(); break;
      case 'retreat': openRetreatModal(); break;
      case 'retreat-set': setRetreat(parseInt(btn.dataset.min, 10)); break;
      case 'manual-away': rt.awayPinned = true; rt.lastInputAt = 0; closePetMenu(); renderPet(); updateLiveHud(); renderPage(); toast('守火钟已暂停。点命火菜单里的「我回来了」继续。'); break;
      case 'pet-back': rt.awayPinned = false; rt.lastInputAt = now; rt.wasAway = false; closePetMenu(); renderPet(); updateLiveHud(); renderPage(); toast('欢迎回来，计时继续。'); break;
      case 'bubble-snooze': rt.bubble = null; rt.nextNudgeAt = now + 5 * 60000; renderBubble(); renderPet(); toast('好，5 分钟后再叫你。'); break;
      case 'bubble-close': rt.bubble = null; rt.nextNudgeAt = now + 5 * 60000; renderBubble(); break;
      case 'bubble-retreat': openRetreatModal(); break;
      case 'gf-filter': ui.gfFilter = btn.dataset.f; renderGongge(); break;
      case 'gf-detail': openGfDetail(btn.dataset.id); break;
      case 'gf-start': startGfById(btn.dataset.id); break;
      case 'report-open': openReportModal(); break;
      case 'copy-report': copyText(ui.lastReport || buildReport().text); break;
      case 'copy-summary': copyText(buildReport().text); break;
      case 'export-data': exportData(); break;
      case 'story-open': openStoryModal(btn.dataset.key); break;
      case 'story-close': closeStoryModal(); break;
      case 'welcome-close': closeModal(); renderAll(); break;
      case 'session-pause': if (ui.session) { ui.session.paused = !ui.session.paused; updateSessionDom(); } break;
      case 'session-quit': closeModalAskQuit(); break;
      case 'session-speed': if (ui.session) { ui.session.speed = ui.session.speed === 6 ? 1 : 6; updateSessionDom(); if (ui.session.speed === 6) toast('体验加速 ×6：仅加快跟练计时。'); } break;
      case 'session-pain': sessionPain(); break;
      case 'intensity-pick': if (ui.intensityFor) { ui.intensityFor.intensity = btn.dataset.k; renderIntensityModal(); } break;
      case 'feedback-pick': if (ui.intensityFor) { ui.intensityFor.feedback = btn.dataset.k; renderIntensityModal(); } break;
      case 'intensity-cancel': ui.intensityFor = null; closeModal(); renderAll(); toast('已放弃本次结算，不计修为。'); break;
      case 'intensity-confirm': confirmIntensity(); break;
      case 'result-close': closeModal(); renderAll(); afterResultClose(); break;
      case 'bt-close': closeBreakthrough(); break;
      case 'toggle-demo': state.settings.demoSpeed = !state.settings.demoSpeed; save(); openSettingsModal(); toast(state.settings.demoSpeed ? '体验加速已开启（×6）。' : '体验加速已关闭。'); break;
      case 'set-intensity': state.profile.intensity = btn.dataset.k; save(); openSettingsModal(); renderAll(); toast('择薪方式已改为「' + CM.PROFILE_INTENSITY[btn.dataset.k].name + '」。'); break;
      case 'reset-game': openResetConfirm(); break;
      case 'reset-confirm': rt.resetting = true; try { localStorage.removeItem(LS_KEY); } catch (e) { /* ignore */ } location.reload(); break;
      case 'mark-chuanhuo': { const r = CM.markChuanhuo(state, now); save(); renderAll(); copyText(buildReport().text); if (r.ok) toast('传火已成：守火录已复制，发给一位朋友吧。', 'gold'); break; }
      /* onboarding */
      case 'ob-next': obNext(); break;
      case 'ob-prev': obPrev(); break;
      case 'ob-go': obGo(); break;
      case 'ob-choice': if (rt.ob) { rt.ob.profile[btn.dataset.group] = btn.dataset.val; renderOnboarding(); } break;
      case 'ob-sore': if (rt.ob) {
        const v = btn.dataset.val, p = rt.ob.profile;
        if (v === 'none') p.sore = [];
        else { const i = p.sore.indexOf(v); if (i >= 0) p.sore.splice(i, 1); else p.sore.push(v); }
        renderOnboarding();
      } break;
      default: break;
    }
  }
  function closeModalAskQuit() {
    /* 放弃本次修炼：直接放弃（不弹二次确认，避免打断） */
    abandonSession();
  }
  function sessionPain() {
    if (!ui.session) return;
    ui.session = null; closeModal();
    CM.activateZouhuo(state, Date.now(), '疼痛申报', null);
    rt.nextNudgeAt = 0; save(); renderAll(); openCareModal();
  }
  function openResetConfirm() {
    const html = maskWrap('<div class="modal"><div class="modal-head"><div><div class="modal-kicker">重置</div><div class="modal-title">清空本机存档？</div></div><button class="modal-close" type="button" data-act="modal-close">×</button></div>' +
      '<div class="modal-body"><p>这会删除你的守火人档案、修为、历史记录与所有解锁，回到「立契」之前。这个操作不能撤销。</p>' +
      '<div class="dt-note red" style="margin-top:8px">如果只是想换个节奏，不需要重置：可以在设置里改择薪方式、提醒阈值，或直接封炉歇几天。</div></div>' +
      '<div class="modal-foot"><button class="btn-line" type="button" data-act="modal-close">我再想想</button><button class="btn red" type="button" data-act="reset-confirm">确认清空</button></div></div>', true);
    $('#modalRoot').innerHTML = html;
  }

  /* ================= 主循环 ================= */
  function tick() {
    const now = Date.now();
    if (ui.session) { tickSession(); return; }
    if (!state) return;
    const rolled = CM.ensureDay(state, now);
    if (rolled) {
      rt.nextNudgeAt = 0; rt.retreatUntil = 0; rt.wasAway = false; rt.bubble = null; rt.lastInputAt = now;
      rt.away = false; rt.awayPinned = false;
      save(); renderAll();
      toast('新的一日：炉温回到 ' + Math.round(state.temp) + '，坐灰清零。', 'gold');
      return;
    }
    const idle = now - rt.lastInputAt;
    rt.away = rt.hidden || (!rt.awayPinned && idle > 5 * 60 * 1000) || rt.awayPinned;
    const inRetreat = rt.retreatUntil > now;
    const t = state.today;
    if (!rt.away && !inRetreat && !t.fenglu) {
      CM.tickSitting(state, 1, now);
    } else if (rt.away && !t.fenglu) {
      if (!rt.wasAway) { state.sitting.continuousSec = Math.max(0, state.sitting.continuousSec - 60); rt.wasAway = true; }
    }
    if (!rt.away) rt.wasAway = false;
    tickReminders(now);
    updateLiveHud(now);
    rt.saveTick += 1;
    if (rt.saveTick % 5 === 0) { state.lastSeenAt = now; save(); }
  }

  /* ================= 事件 ================= */
  function bindEvents() {
    document.addEventListener('click', function (e) {
      const tabBtn = e.target.closest ? e.target.closest('.tab-btn') : null;
      if (tabBtn) { switchTab(tabBtn.dataset.tab); return; }
      const pet = e.target.closest ? e.target.closest('#pet') : null;
      const petWidget = e.target.closest ? e.target.closest('#petWidget') : null;
      if (petWidget) { togglePetMenu(); return; }
      if (!pet) closePetMenu();
      const btn = e.target.closest ? e.target.closest('[data-act]') : null;
      if (btn) {
        if (btn.disabled) return;
        const act = btn.dataset.act;
        if (act === 'ob-choice' || act === 'ob-sore') { e.preventDefault(); }
        handleAction(act, btn);
        if (btn.closest('#petMenu') && act !== 'manual-away' && act !== 'pet-back') { /* menu item handled */ }
        return;
      }
      const mask = e.target.closest ? e.target.closest('.modal-mask') : null;
      if (mask && e.target === mask && mask.dataset.dismiss === '1') { closeModal(); return; }
      const btMask = e.target.closest ? e.target.closest('#btMask') : null;
      if (btMask && e.target === btMask) { /* 不因误触关闭渡劫演出 */ }
    });
    $('#btnSettings').addEventListener('click', function () { if (state) openSettingsModal(); });
    document.addEventListener('input', function (e) {
      const id = e.target && e.target.id;
      if (id === 'obName' || id === 'obStart' || id === 'obEnd') syncObInputs();
    });
    document.addEventListener('change', function (e) {
      const t = e.target; if (!t) return;
      if (t.id === 'setRemind') { state.settings.remindMin = parseInt(t.value, 10) || 45; save(); renderAll(); toast('提醒阈值已改为 ' + state.settings.remindMin + ' 分钟。', 'gold'); }
      if (t.dataset && t.dataset.obSafe && rt.ob) {
        const key = t.dataset.obSafe, arr = rt.ob.profile.safety, i = arr.indexOf(key);
        if (t.checked && i < 0) arr.push(key); if (!t.checked && i >= 0) arr.splice(i, 1);
        syncObInputs(); renderOnboarding();
      }
    });
    const onInput = function () { if (rt.awayPinned) return; rt.lastInputAt = Date.now(); };
    ['pointerdown', 'keydown', 'mousemove', 'wheel', 'touchstart'].forEach(function (ev) { window.addEventListener(ev, onInput, { passive: true }); });
    document.addEventListener('visibilitychange', function () {
      rt.hidden = !!document.hidden;
      if (!document.hidden) { rt.lastInputAt = Date.now() - 6 * 60 * 1000; }
    });
    window.addEventListener('pagehide', function () { if (state && !rt.resetting) { state.lastSeenAt = Date.now(); save(); } });
    window.addEventListener('beforeunload', function () { if (state && !rt.resetting) { state.lastSeenAt = Date.now(); save(); } });
    window.addEventListener('storage', function (e) { /* 多标签页时不做自动同步，避免互相覆盖 */ });
  }

  /* ================= 启动 ================= */
  function init() {
    bindEvents();
    state = load();
    if (state) {
      const now = Date.now();
      CM.ensureDay(state, now);
      rt.lastInputAt = now;
      showChrome(true);
      renderAll();
    } else {
      state = null;
      rt.ob = null; rt.ob = { step: 1, profile: { name: '', sitHours: '6-9', workStart: '09:00', workEnd: '18:00', hardTime: '午后', sore: [], safety: [], intensity: 'tanxin' } };
      renderOnboarding();
    }
    setInterval(tick, 1000);
    rt.booted = true;
  }

  /* 调试钩子（仅控制台/自动化测试使用） */
  window.__CM = {
    getState: function () { return state; },
    getSession: function () { return ui.session; },
    getRuntime: function () { return rt; },
    reloadAll: function () { renderAll(); },
    actions: { openTrialFlow: openTrialFlow, doBreakthrough: doBreakthrough, startSession: startSession }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
