/* 长明 · 人间守火录 —— 核心规则（纯逻辑，可在浏览器与 Node 中运行） */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CM = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MIN = 60000, HOUR = 3600000, DAY = 86400000;
  const ATTR_KEYS = ['jing', 'qi', 'xing', 'shen'];
  const ATTR_META = {
    jing: { name: '精', sub: '炉薪 · 力与根基', desc: '力量、骨骼肌、下肢与核心' },
    qi: { name: '气', sub: '炉风 · 心肺与循环', desc: '心肺耐力、循环、代谢' },
    xing: { name: '形', sub: '炉壁 · 柔韧与体态', desc: '柔韧、关节活动度、体态' },
    shen: { name: '神', sub: '焰光 · 专注与睡眠', desc: '专注、睡眠、情绪调节' }
  };
  const INTENSITY = {
    wei: { key: 'wei', name: '微火', rpe: 'RPE 1–3', desc: '轻松，像散步；疲惫时选它', s: 0.8 },
    wen: { key: 'wen', name: '温火', rpe: 'RPE 4–6', desc: '能正常说话，不能唱歌', s: 1.0 },
    wang: { key: 'wang', name: '旺火', rpe: 'RPE 7–8', desc: '有点吃力，但还能坚持', s: 1.2 },
    meng: { key: 'meng', name: '猛火', rpe: 'RPE ≥ 9', desc: '接近极限；不鼓励，易走火', s: 1.2 }
  };
  const PROFILE_INTENSITY = {
    shoulu: { key: 'shoulu', name: '守炉', minutes: '8–10 分钟 / 日', desc: '每天添薪 2 次 + 一门半课。给最忙的日子留一条缝。', cap: 30 },
    tanxin: { key: 'tanxin', name: '添薪', minutes: '18–22 分钟 / 日', desc: '添薪 4 次 + 主修整课 + 辅修。细水长流的正路。', cap: 45 },
    ranxin: { key: 'ranxin', name: '燃薪', minutes: '30–35 分钟 / 日', desc: '添薪 6 次 + 20 分钟以上整课 + 辅修与收功。', cap: 60 }
  };
  const SORE_AREAS = [
    { key: 'neck', name: '颈' }, { key: 'shoulder', name: '肩' }, { key: 'waist', name: '腰' },
    { key: 'knee', name: '膝' }, { key: 'wrist', name: '腕' }, { key: 'eye', name: '眼' }
  ];
  const SAFETY_FLAGS = [
    { key: 'heart', name: '心血管疾病或未控制的高血压' },
    { key: 'pregnant', name: '孕期或产后早期' },
    { key: 'surgery', name: '近期做过手术' },
    { key: 'dizzy', name: '容易眩晕或平衡障碍' }
  ];

  /* ---------------- 境界 ---------------- */
  const REALMS = [
    { key: 'yinhuo', name: '引火', layers: [0, 40, 100], cap: 160, attrReq: 0, fireClass: 'r0',
      subtitle: '豆火初燃', line: '火种认主，知道自己是炉。', scene: '陋室 · 旧油灯', trial: null,
      unlocks: ['添薪八式', '明火正课', '守火钟', '每日日课', '行迹 · 简'] },
    { key: 'ningyan', name: '凝焰', layers: [160, 280, 420], cap: 700, attrReq: 5, fireClass: 'r1',
      subtitle: '焰聚成形，风火初通', line: '火稳了，能持续烧下去。', scene: '石室 · 炉台',
      trial: { name: '初燃劫', days: 3, desc: '证明你能让火连续烧起来。' },
      unlocks: ['周天排课 · 换课', '守火录周报', '休沐牌', '调息半课', '坐灰详情'] },
    { key: 'chunqing', name: '纯青', layers: [700, 1050, 1550], cap: 2200, attrReq: 18, fireClass: 'r2',
      subtitle: '炉火纯青，寒暑不侵', line: '火色转青，能控火候了。', scene: '竹舍 · 药圃',
      trial: { name: '祛灰劫', days: 5, desc: '证明你开始主动打断久坐。' },
      unlocks: ['合炉 · 封炉系统', '真火功法 · 负山式 / 踏浪诀', '同修火塘', '应季章节'] },
    { key: 'chijin', name: '赤金', layers: [2200, 3100, 4200], cap: 5000, attrReq: 55, fireClass: 'r3',
      subtitle: '火色转金，筋骨如锻', line: '火能炼体，力量成形。', scene: '山腰 · 锻台',
      trial: { name: '炼形劫', days: 7, desc: '证明力量成了习惯。' },
      unlocks: ['炼形计划 · 真火固元桩', '山河行 · 长课', '守火劫 · 进阶试炼', '分享长卷'] },
    { key: 'liuhuo', name: '流火', layers: [5000, 6800, 8800], cap: 10000, attrReq: 120, fireClass: 'r4',
      subtitle: '火随血行，周流不息', line: '火走全身，心肺循环成了底子。', scene: '山居 · 流泉',
      trial: { name: '周天劫', days: 10, desc: '证明心肺和作息都转起来了。' },
      unlocks: ['行迹长卷 · 趋势洞察', '自选长课', '赛季章节', '自定义音景'] },
    { key: 'yaoling', name: '曜灵', layers: [10000, 13000, 16500], cap: 17500, attrReq: 250, fireClass: 'r5',
      subtitle: '火照神庭，神清目朗', line: '火不只照亮身，也照亮神。', scene: '峰顶 · 观日台',
      trial: { name: '定神劫', days: 10, desc: '证明你管得住「神」和睡眠。' },
      unlocks: ['传火 · 收徒', '火塘小队', '自编功法', '日轮命火'] },
    { key: 'changming', name: '长明', layers: [17500, 25000, 34000], cap: null, attrReq: 430, fireClass: 'r6',
      subtitle: '不假外薪，命火长明', line: '不靠意志硬撑，火自己会烧。', scene: '长明台',
      trial: { name: '传火劫', days: 14, desc: '证明火已能自持，且能分给别人。' },
      unlocks: ['无尽长明', '创作工坊', '传火殿堂', '星屑命火'] }
  ];
  const BREAK_TITLES = {
    ningyan: '初燃者', chunqing: '祛灰人', chijin: '炼形士', liuhuo: '周天人', yaoling: '定神者', changming: '传火人'
  };

  /* ---------------- 功法 ---------------- */
  const GONGFA_LIST = [
    /* 凡火 · 添薪 8 式 */
    { id: 'hxs', name: '鹤项式', real: '颈部四向活动 + 收下巴', glyph: '鹤', tier: 'fan', type: 'tianxin', attr: 'xing', sub: ['shen'], minutes: 2, unlock: 0,
      short: '松颈，去头前伸', scene: '工位坐姿', benefits: ['放松颈后与肩颈紧张', '缓解久坐后的颈部僵硬感'], avoid: '眩晕或急性颈痛时不绕颈，只做缓慢前屈后伸与收下巴',
      cues: ['端坐，下巴微收，呼气时缓缓低头', '抬头回到正中，再慢慢向左侧倾，保持呼吸', '换右侧，耳朵找肩膀，肩膀下沉', '最后收下巴，像把后脑勺轻轻往后推'] },
    { id: 'xss', name: '卸山式', real: '耸肩沉肩 + 肩胛后缩 + 肩前拉伸', glyph: '山', tier: 'fan', type: 'tianxin', attr: 'xing', sub: ['shen'], minutes: 2, unlock: 0,
      short: '松肩，展开圆肩', scene: '工位坐姿', benefits: ['活动肩胛，缓解圆肩含胸', '松开敲键盘后紧绷的肩颈'], avoid: '肩部急性拉伤时只做轻微沉肩',
      cues: ['吸气耸肩靠近耳朵，呼气时重重放下', '双手交握向前推，感受上背打开', '肩胛向后向下夹，像夹住一支笔', '最后缓慢绕肩向后，配合深长呼气'] },
    { id: 'khs', name: '开阖式', real: '扩胸 + 坐姿转体', glyph: '阖', tier: 'fan', type: 'tianxin', attr: 'xing', sub: ['qi'], minutes: 2, unlock: 0,
      short: '开胸椎，松含胸', scene: '工位坐姿', benefits: ['活动胸椎与胸廓', '改善久坐含胸与呼吸变浅'], avoid: '腰椎急性疼痛时减小转体幅度',
      cues: ['双手在身后交扣，吸气时轻轻扩胸', '呼气回正，右手扶椅背向左转体', '吸气回中，换左侧转体', '最后双臂上举伸个懒腰，慢慢落下'] },
    { id: 'yqb', name: '涌泉步', real: '踝泵 + 提踵 + 原地踏步', glyph: '泉', tier: 'fan', type: 'tianxin', attr: 'qi', sub: ['xing'], minutes: 2, unlock: 0,
      short: '促下肢回流，腿不胀', scene: '接水 / 如厕途中', benefits: ['小腿肌肉泵促进下肢静脉回流', '久坐后唤醒发沉的双腿'], avoid: '踝关节急性扭伤时只做脚趾活动',
      cues: ['站起，脚尖用力向上勾，再向下踩', '扶稳桌沿，慢慢踮起脚跟，再轻轻落下', '原地踏步，手臂自然摆动', '最后抖一抖小腿，放松'] },
    { id: 'kks', name: '开胯式', real: '站姿弓步髋屈肌拉伸（左右各 30 秒 ×2）', glyph: '胯', tier: 'fan', type: 'tianxin', attr: 'xing', sub: ['jing'], minutes: 2, unlock: 0,
      short: '松髋，给久坐的腰减压', scene: '工位旁，需站起', benefits: ['拉伸久坐缩短的髋屈肌', '减轻久坐带来的腰部紧张'], avoid: '膝前痛时前脚再往前放、减小弓步深度',
      cues: ['站起，双脚前后分开一大步', '后脚脚跟抬起，骨盆轻轻向前送', '感受后腿髋前侧拉伸，保持均匀呼吸', '换另一侧，膝盖不要超过脚尖太多'] },
    { id: 'hws', name: '活腕诀', real: '腕关节环绕 + 前臂屈伸拉伸', glyph: '腕', tier: 'fan', type: 'tianxin', attr: 'xing', sub: [], minutes: 2, unlock: 0,
      short: '松腕，缓解鼠标手', scene: '工位坐姿', benefits: ['活动腕关节与前臂肌群', '缓解长时间敲键盘、握鼠标后的手腕酸胀'], avoid: '腕部麻木持续或夜间刺痛时减少活动并咨询医生',
      cues: ['双手轻轻握拳，顺时针缓慢绕腕', '逆时针再绕一圈，幅度不用大', '右手伸直，左手轻拉手指向下，换边', '最后十指张开再握拳，重复几次'] },
    { id: 'myj', name: '明眸诀', real: '20-20-20 远眺 + 眼周放松 + 有意识眨眼', glyph: '眸', tier: 'fan', type: 'tianxin', attr: 'shen', sub: [], minutes: 2, unlock: 0,
      short: '给盯屏的眼睛放个假', scene: '工位看屏间隙', benefits: ['远眺放松睫状肌', '有意识眨眼，缓解干涩'], avoid: '眼部急性炎症或术后恢复期请遵医嘱',
      cues: ['抬头看向 6 米外的窗外或远处', '慢慢转动目光，上、下、左、右', '双手搓热，轻敷在闭着的眼睛上', '有意识完整眨眼 10 次，再慢慢睁开'] },
    { id: 'txf', name: '听息法', real: '4 秒吸 / 6 秒呼 腹式呼吸', glyph: '息', tier: 'fan', type: 'tianxin', attr: 'shen', sub: ['qi'], minutes: 2, unlock: 0,
      short: '稳住焦火，心不慌', scene: '工位 / 会前 / 睡前', benefits: ['延长呼气，帮助身体从紧张切换到放松', '把注意力放回呼吸，缓解焦虑内耗'], avoid: '若头晕请恢复自然呼吸，不必勉强屏息',
      cues: ['一只手轻放腹部，嘴角放松', '吸气 4 秒，感受腹部轻轻隆起', '呼气 6 秒，腹部缓缓回落', '走神了就回到呼吸，不必责怪自己'] },
    /* 明火 · 正课 */
    { id: 'tss', name: '托山式', real: '自重深蹲（椅子辅助 / 半蹲可选）', glyph: '托', tier: 'ming', type: 'zuoxiu', attr: 'jing', sub: ['qi'], minutes: 15, unlock: 0,
      sets: '3 组 × 10–15 次', kneeRisk: true, kneeAlt: 'gqg', short: '下肢力量，站稳下盘', scene: '工位旁 / 居家', benefits: ['练臀腿与下肢力量，对抗久坐后的下肢无力', '起身更有力，爬楼更轻松'], avoid: '膝部不适：改做坐立式（椅子起坐）或小角度靠墙静蹲',
      cues: ['双脚与肩同宽，脚尖微微外展', '像坐椅子一样向后下蹲，膝盖对准脚尖', '起身时脚跟发力，站直后轻轻收臀', '全程呼吸：下蹲吸气，起身呼气'] },
    { id: 'cts', name: '撑天式', real: '靠墙俯卧撑 → 上斜 → 跪姿 → 标准', glyph: '撑', tier: 'ming', type: 'zuoxiu', attr: 'jing', sub: ['xing'], minutes: 12, unlock: 0,
      sets: '3 组 × 8–12 次', wristRisk: true, wristAlt: 'gqg', short: '上肢推力，撑起门面', scene: '墙边 / 桌边', benefits: ['练胸肩与手臂推力', '从最低门槛的靠墙撑开始，久坐族也能做'], avoid: '手腕不适：改握拳撑墙或用桌沿做上斜撑',
      cues: ['双手撑墙略宽于肩，身体从头到脚一条线', '屈肘让胸口靠近墙，肘部斜向后 45°', '推回起始位，呼气发力，不塌腰', '最后一组放慢速度，感受胸肩发力'] },
    { id: 'gqg', name: '拱桥功', real: '臀桥（双腿 / 单腿）', glyph: '桥', tier: 'ming', type: 'zuoxiu', attr: 'jing', sub: ['xing'], minutes: 10, unlock: 0,
      sets: '3 组 × 12–15 次', short: '唤醒臀肌，给腰减负', scene: '垫子 / 床边', benefits: ['激活久坐后「沉睡」的臀肌', '对下背友好，适合腰易酸的人'], avoid: '腰部急性疼痛时减小幅度或暂停',
      cues: ['仰卧屈膝，双脚踩实，手臂放体侧', '脚跟发力抬起臀部，肩、髋、膝成一条线', '顶点停 2 秒，感受臀部收紧，不要塌腰', '缓慢落回，重复，保持呼吸'] },
    { id: 'lzg', name: '立桩功', real: '靠墙静蹲', glyph: '桩', tier: 'ming', type: 'zuoxiu', attr: 'jing', sub: ['qi'], minutes: 12, unlock: 0,
      sets: '3 组 × 30–60 秒', kneeRisk: true, kneeAlt: 'gqg', short: '下肢耐力，稳如老树', scene: '墙边', benefits: ['练大腿与膝周稳定性', '静态发力，提高下肢耐力'], avoid: '膝前痛：减小下蹲角度（微屈即可）或改做臀桥',
      cues: ['背靠墙，双脚向前半步，与肩同宽', '顺墙慢慢下滑，膝屈到不痛的舒适角度', '膝盖对准脚尖，腰背贴墙，正常呼吸', '坚持到时间，起身前先慢慢站直'] },
    { id: 'psz', name: '磐石桩', real: '平板支撑 / 死虫', glyph: '磐', tier: 'ming', type: 'zuoxiu', attr: 'jing', sub: ['xing'], minutes: 10, unlock: 0,
      sets: '3 组 × 20–40 秒', short: '核心稳固，腰不代偿', scene: '垫子 / 地毯', benefits: ['练核心抗伸展与躯干稳定', '久坐腰酸的底层保险'], avoid: '腰不适优先选「死虫」：仰卧，手脚交替下放',
      cues: ['俯撑，肘在肩正下方，收紧腹部', '从头到脚一条线，不塌腰不撅臀', '正常呼吸，别憋气；宁可缩短时间也不塌腰', '腰不适就换成仰卧死虫，慢速交替'] },
    { id: 'tfb', name: '踏风步', real: '原地快走 / 低冲击高抬腿', glyph: '风', tier: 'ming', type: 'zuoxiu', attr: 'qi', sub: ['jing'], minutes: 12, unlock: 0,
      sets: '连续 12 分钟', short: '心肺起风，赶走倦意', scene: '工位旁 / 走廊', benefits: ['中等强度有氧，提升心肺与循环', '午后犯困时比咖啡更管用的「起风」'], avoid: '膝踝不适只用原地快走，不抬腿过高',
      cues: ['原地摆臂快走，找到「能说话、不能唱歌」的节奏', '每 2 分钟穿插 20 秒稍快的高抬腿（或只加快摆臂）', '肩膀放松，别耸肩，呼吸跟脚步配合', '最后一分钟慢慢降速，别立刻坐下'] },
    { id: 'khj', name: '开合印', real: '开合跳（低冲击版：左右点地开合）', glyph: '合', tier: 'ming', type: 'zuoxiu', attr: 'qi', sub: ['jing'], minutes: 10, unlock: 0,
      sets: '30 秒动 + 30 秒歇 × 10', kneeRisk: true, kneeAlt: 'tfb', short: '心肺点火，全身热起来', scene: '居家 / 楼梯间空处', benefits: ['短时间内把心率拉起来', '提升心肺耐力与协调'], avoid: '膝踝不适、体重基数较大：改做左右点地开合（不跳）',
      cues: ['双脚并拢，双臂自然垂放', '跳开或左右点地，同时双臂侧平举', '回落，手臂放回体侧，落地轻一点', '若选择跳跃，前脚掌着地，膝盖微屈缓冲'] },
    { id: 'dyt', name: '登云梯', real: '爬楼 / 台阶上下', glyph: '梯', tier: 'ming', type: 'zuoxiu', attr: 'qi', sub: ['jing'], minutes: 12, unlock: 0,
      sets: '连续 10–12 分钟', kneeRisk: true, kneeAlt: 'tfb', short: '最现成的心肺道场', scene: '办公楼 / 住宅楼梯', benefits: ['用现成的楼梯做中高强度有氧', '顺带练下肢与臀肌'], avoid: '下楼膝痛：只上楼，下楼坐电梯；膝痛明显改走平路',
      cues: ['选一段安全的楼梯，手可扶栏杆', '两步一呼、两步一吸，匀速上楼', '到顶后慢走或电梯下楼，别跑着下楼', '若在室内，可用 2 级台阶做上下踏步'] },
    { id: 'shs', name: '松鹤式', real: '颈肩胸椎 8 分钟舒展流', glyph: '松', tier: 'ming', type: 'zuoxiu', attr: 'xing', sub: ['shen'], minutes: 8, unlock: 0,
      sets: '8 分钟舒展流', short: '给久坐的颈肩胸椎松绑', scene: '工位旁 / 居家', benefits: ['一口气松开颈、肩、胸椎', '长会或长途通勤后最解乏'], avoid: '任何动作出现锐痛立即停止并减小幅度',
      cues: ['鹤项式：低头、抬头、侧倾，慢慢来', '卸山式：耸肩、沉肩，肩胛后缩', '开阖式：扩胸 + 坐姿转体，左右各停 3 个呼吸', '门框扩胸或墙天使，打开胸口，最后深呼吸收势'] },
    { id: 'zls', name: '折柳式', real: '站姿体前屈 + 腘绳肌 / 小腿拉伸 + 髋绕环', glyph: '柳', tier: 'ming', type: 'zuoxiu', attr: 'xing', sub: ['jing'], minutes: 8, unlock: 0,
      sets: '8 分钟拉伸', short: '把久坐坐短的后侧链拉回来', scene: '工位旁 / 居家', benefits: ['拉伸大腿后侧与小腿', '活动髋关节，缓解腰背紧绷'], avoid: '腰不适改仰卧抱腿；体前屈时屈膝、不弓腰硬够',
      cues: ['站立，双脚一前一后，后腿伸直脚跟踩地', '身体从髋部向前折，手扶大腿，背部延展', '换边；最后双脚微开，缓慢绕髋画圈', '配合长呼气，每次拉伸停 20–30 秒'] },
    { id: 'gys', name: '归元式', real: '收功：小腿 / 臀 / 背 / 髋拉伸 + 渐进放松', glyph: '元', tier: 'ming', type: 'shougong', attr: 'shen', sub: ['xing'], minutes: 4, unlock: 0,
      sets: '4 分钟', short: '收功，把火拢回来', scene: '工位 / 睡前', benefits: ['把训练后的紧张慢慢放下', '给一天的久坐画个体面的句号'], avoid: '疼痛动作不硬拉，保持舒适范围',
      cues: ['小腿：弓步推墙，后脚跟踩地，左右各 20 秒', '臀部：坐姿翘二郎腿，身体前倾，左右各 20 秒', '背部：抱膝或猫牛式，缓慢呼吸', '最后闭眼，从脚到头顶依次放松，长呼气 3 次'] },
    { id: 'gymain', name: '归元式 · 整课', real: '周末温养：小腿 / 臀 / 背 / 髋拉伸 + 渐进放松', glyph: '元', tier: 'ming', type: 'zuoxiu', attr: 'shen', sub: ['xing'], minutes: 8, unlock: 0,
      sets: '8 分钟温养', short: '周末温养，修神养形', scene: '居家 / 睡前', benefits: ['用一整节课的时间把身体慢下来', '配合规律封炉，养护「神」'], avoid: '以舒适为度，不追求疼痛感',
      cues: ['小腿与大腿后侧拉伸，左右各 30 秒', '臀部与髋屈肌拉伸，左右各 30 秒', '背部：猫牛式 + 婴儿式，跟呼吸走', '最后 2 分钟躺平或坐稳，渐进放松，长呼气'] },
    /* 真火 */
    { id: 'fss', name: '负山式', real: '弹力带划船 / 负重深蹲 / 单腿臀桥 / 俯卧撑进阶', glyph: '负', tier: 'zhen', type: 'zuoxiu', attr: 'jing', sub: ['xing'], minutes: 15, unlock: 2,
      sets: '3–4 组 × 8–12 次', kneeRisk: true, kneeAlt: 'gqg', short: '给力量加一点「负山」的分量', scene: '居家 / 健身房', benefits: ['进阶力量刺激，突破自重瓶颈', '提升骨密度与肌肉量的长期基础'], avoid: '膝痛避开负重深蹲，改单腿臀桥或弹力带划船',
      cues: ['选一个进阶动作：弹力带划船、单腿臀桥或负重深蹲', '动作放慢，下放 2 秒、发力 1 秒', '最后 2 次留一点余力，不练到力竭', '组间休息 45–60 秒，保持呼吸'] },
    { id: 'tlj', name: '踏浪诀', real: '快走-慢跑间歇 / 低冲击循环', glyph: '浪', tier: 'zhen', type: 'zuoxiu', attr: 'qi', sub: ['jing'], minutes: 16, unlock: 2,
      sets: '16 分钟间歇', kneeRisk: true, kneeAlt: 'tfb', short: '让心肺翻起浪来', scene: '跑步机 / 户外 / 楼梯间', benefits: ['间歇有氧，高效提升心肺', '让「气」更足，爬楼不喘'], avoid: '膝踝不适改为快走间歇，不跑跳',
      cues: ['热身后，快走 2 分钟（或慢跑）', '稍快 1 分钟，感受「旺火」的吃力但能坚持', '慢下来 1 分钟，循环 4–5 轮', '最后 2 分钟慢走降心率，别马上坐下'] },
    { id: 'gyz', name: '固元桩', real: '单腿站立 / 侧卧髋外展 / 单腿提踵 / 农夫行走', glyph: '固', tier: 'zhen', type: 'zuoxiu', attr: 'jing', sub: ['xing', 'qi'], minutes: 12, unlock: 3,
      sets: '3 组', short: '固住根基，走路更稳', scene: '居家 / 楼梯间', benefits: ['练单腿稳定与髋外侧肌群', '提升平衡与踝膝稳定性'], avoid: '平衡不稳时扶墙完成',
      cues: ['扶墙单腿站立 20–30 秒，保持骨盆水平', '侧卧抬腿，脚尖朝前，慢慢上下', '单腿提踵，扶墙保持平衡，左右各 10–12 次', '最后提两袋重物（或背包）走 30 秒农夫行走'] },
    { id: 'shx', name: '山河行', real: '户外长走 / 爬楼登高 / 骑行', glyph: '行', tier: 'ming', type: 'zuoxiu', attr: 'qi', sub: ['shen'], minutes: 30, unlock: 3,
      sets: '连续 30 分钟', short: '出门走走，见山河', scene: '公园 / 山路 / 城市绿道', benefits: ['中等强度长时间有氧，打底心肺', '自然光照与户外行走，对情绪与睡眠都好'], avoid: '雾霾、极端天气改室内快走',
      cues: ['走出门，选一条熟悉、安全的路线', '先慢走 3 分钟热身，再进入「能说话不能唱歌」的节奏', '看一眼远处的树和天，把呼吸放长', '最后 3 分钟慢走收尾，补一点水'] },
    /* 辅修 3 门 */
    { id: 'fx_song', name: '松鹤式 · 短', real: '颈肩胸椎 4 分钟舒展', glyph: '松', tier: 'ming', type: 'fuxiu', attr: 'xing', sub: ['shen'], minutes: 4, unlock: 0,
      sets: '4 分钟', short: '长会后的快速松绑', scene: '工位旁', benefits: ['快速松开颈、肩、胸椎', '长会、长文档后的救急课'], avoid: '锐痛立即停止',
      cues: ['鹤项式 1 分钟：缓慢四向活动颈部', '卸山式 1 分钟：耸肩沉肩，肩胛后缩', '开阖式 1 分钟：扩胸与转体', '门框扩胸 1 分钟，最后深呼吸收势'] },
    { id: 'fx_tm', name: '听息明眸', real: '腹式呼吸 + 20-20-20 远眺', glyph: '息', tier: 'ming', type: 'fuxiu', attr: 'shen', sub: ['xing'], minutes: 4, unlock: 0,
      sets: '4 分钟', short: '稳住神，眼睛也歇一歇', scene: '工位', benefits: ['延长呼气，缓解紧绷', '远眺放松眼睛'], avoid: '头晕时恢复自然呼吸',
      cues: ['闭眼或垂目，做 1 分钟 4-6 腹式呼吸', '抬头远眺 20 秒，再看近处 20 秒，重复 4 次', '搓热双手敷眼 20 秒，完整眨眼 10 次', '最后慢慢转一圈颈部与肩膀，深呼吸收势'] },
    { id: 'fx_zhe', name: '折柳式 · 短', real: '站姿体前屈 + 髋绕环', glyph: '柳', tier: 'ming', type: 'fuxiu', attr: 'xing', sub: ['jing'], minutes: 4, unlock: 0,
      sets: '4 分钟', short: '起身，把后侧链拉开', scene: '工位旁', benefits: ['拉伸腿后侧与小腿', '活动髋部，缓解腰背紧绷'], avoid: '腰不适改仰卧抱腿，不弓腰硬够',
      cues: ['双脚一前一后，后脚跟踩地，身体从髋部前折', '左右各停 25 秒，屈膝不弓腰', '双脚微开，缓慢绕髋画圈 6 次', '最后双手上举伸个懒腰，长呼气落下'] }
  ];
  const GONGFA = {};
  GONGFA_LIST.forEach(function (g) { GONGFA[g.id] = g; });

  const TIANXIN_ORDER = ['hxs', 'xss', 'khs', 'yqb', 'kks', 'hws', 'myj', 'txf'];
  const FUXIU_IDS = ['fx_song', 'fx_tm', 'fx_zhe'];
  const PLAN_MAIN = ['gymain', 'tss', 'tfb', 'shs', 'cts', 'khj', 'shx']; /* 周日 .. 周六 */
  const PLAN_FU = ['fx_tm', 'fx_song', 'fx_tm', 'fx_zhe', 'fx_song', 'fx_zhe', 'fx_tm'];

  /* ---------------- 故事与燧的台词 ---------------- */
  const STORIES = {
    yinhuo: { title: '守火人旧事 · 豆火', text: '很久以前，火不是用来的，是守来的。那时的人日出而作，日入而息，走路、担水、劈柴，每一件事都在给身子添一把薪。后来屋子越盖越高，人坐得越来越久，火就开始矮了。第一位守火人没有上山，他只是在自己的位子上站了起来，伸了个懒腰。那一夜，他的火没有灭。' },
    ningyan: { title: '守火人旧事 · 凝焰', text: '火最难的不是点着，是稳住。老一辈守火人说，第一年别求旺，只求不断：今天添一把，明天添一把，火舌就会慢慢聚成焰心。聚成形的那一刻，风从窗缝里进来，火不再东倒西歪——它开始会借风了。' },
    chunqing: { title: '守火人旧事 · 纯青', text: '炉火纯青，说的不是火有多旺，而是火有多听话。青色的焰心最安静，也最热。守火人到了这一步，已经不再和坐较劲：他知道自己什么时候会坐太久，也知道哪两分钟能把自己捞回来。' },
    chijin: { title: '守火人旧事 · 赤金', text: '火色转金的那一天，炉膛里会传出很轻的响声，像有人在里面敲门。那是骨头在应声。守火人开始搬得动更重的东西，也终于明白：力量不是用来逞强的，是用来把日子过稳的。' },
    liuhuo: { title: '守火人旧事 · 流火', text: '以前，火只在炉膛里烧；到了流火这一境，火会顺着血走。走快了，是心跳；走远了，是爬完六层楼还能把话说完。守火人不再需要时时盯着火，风箱自己会动。' },
    yaoling: { title: '守火人旧事 · 曜灵', text: '火照进神庭的那晚，守火人第一次听清了子时的声音。原来睡意不是敌人，是炉盖合上的声音。从那以后，他不再拿夜里的时间去换白天，也不再拿明天的精神去填今天的坑。' },
    changming: { title: '守火人旧事 · 长明', text: '最后一位守火人在长明台上坐了很久。他的火已经不摇不晃，不靠意志，也不靠薪。有人问他飞升的诀窍，他指了指楼下便利店的台阶，又指了指办公室的茶水间：就在这里，每天两分钟，几十年。' }
  };
  const SUI = {
    morning: ['炉子还温着。今天也慢慢来。', '早。先给自己添一把薪吧。', '火在，人在。开工。'],
    tianxin: ['灰薄了一层。', '骨头松了一点。', '回来就好。', '两分钟，火就认你。'],
    unxi: ['今日炉火不熄。', '火没灭，就算数。', '不熄，就是好日子。'],
    yuanman: ['三灶圆满。火色都亮了一分。', '今天这炉，烧得漂亮。', '三件事都做了。去歇着吧。'],
    zuoxiu: ['火吃到薪了，稳。', '不错，炉膛热起来了。', '这一步，算数。'],
    fuxiu: ['松一松，不丢人。', '把边角也照料到了。'],
    shougong: ['收功。把火拢回来。', '一天到这儿，刚刚好。'],
    fenglu: ['封炉。明天见。', '炉盖合上，火还在。'],
    ready: ['火候已足。要不要开劫？', '可以开劫了。劫不是罚，是把火再提纯一遍。'],
    remind: ['炉温微凉，起身续一把火？', '坐了有一阵了，动一动？'],
    strong: ['火苗矮下去了。两分钟，就两分钟。', '起来走两步，把灰抖掉。'],
    cold: ['炉膛积灰了，先起身清一清。', '火要熄了，别坐着了。'],
    retreatEnd: ['出关。肩颈先松一松？', '出关。先别急着看屏幕。'],
    zouhuo: ['火太猛了。停一停，先把炉子护住。', '别硬撑。温养课走一遍。'],
    comeback: ['余烬未冷。三分钟，把火重新吹起来。', '回来就好。慢慢来。'],
    expired: ['劫未成，火还在。歇口气，再开一次。', '差一点。不丢人，再来。'],
    pest: ['今天的劫过了。', '火又亮了一层。'],
    story: ['有些旧事，到了境界才听得懂。']
  };

  /* ---------------- 工具 ---------------- */
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function dateKey(ts) { const d = new Date(ts); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function parseKey(key) { const p = key.split('-'); return new Date(+p[0], +p[1] - 1, +p[2], 12, 0, 0, 0); }
  function addDaysKey(key, n) { const p = key.split('-'); const d = new Date(+p[0], +p[1] - 1, +p[2] + n, 12, 0, 0, 0); return dateKey(d.getTime()); }
  function weekdayOfKey(key) { return parseKey(key).getDay(); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rand(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function zeroCounters() {
    return { tianxin: 0, mainSessions: 0, strength: 0, cardioSessions: 0, cardioMinutes: 0, xingCourses: 0,
      shenCourses: 0, upgradeDone: 0, longCourses: 0, chuanhuo: 0, zouhuo: false };
  }

  /* ---------------- 境界与属性查询 ---------------- */
  function getRealmInfo(state) {
    const xp = state.xp;
    /* 大境界只能由「渡劫」推进；修为在试炼期间超出上限的部分记为余焰，不自动跳境 */
    const majorIdx = Math.max(0, Math.min(REALMS.length - 1, state.majorIdx || 0));
    const realm = REALMS[majorIdx];
    const layers = realm.layers;
    let layer = 1;
    if (xp >= layers[2]) layer = 3; else if (xp >= layers[1]) layer = 2;
    const layerThreshold = layers[layer - 1];
    let nextThreshold = null;
    if (layer < 3) nextThreshold = layers[layer];
    else nextThreshold = realm.cap; /* 长明三重：cap 为 34000，圆满后为 null 由 UI 判断 */
    const isMaxLayer = (layer === 3);
    const isEnd = (majorIdx === REALMS.length - 1 && xp >= realm.cap);
    let progress = 1;
    if (!isEnd && nextThreshold != null) progress = clamp((xp - layerThreshold) / (nextThreshold - layerThreshold), 0, 1);
    return {
      majorIdx: majorIdx, realm: realm, layer: layer, layerName: ['一重', '二重', '三重'][layer - 1],
      layerThreshold: layerThreshold, nextThreshold: nextThreshold, isMaxLayer: isMaxLayer, isEnd: isEnd,
      progress: progress, xpToNext: (isEnd || nextThreshold == null) ? 0 : Math.max(0, nextThreshold - xp),
      capReached: realm.cap != null && xp >= realm.cap
    };
  }
  function attrOK(state, req) { return ATTR_KEYS.every(function (k) { return (state.attrs[k] || 0) >= req; }); }

  function isZouhuo(state, now) { return !!(state.zouhuoUntil && now < state.zouhuoUntil); }
  function weightW(state, now) {
    if (isZouhuo(state, now)) return 0.5;
    const t = state.temp;
    if (t >= 80) return 1.1; if (t >= 50) return 1.0; if (t >= 25) return 0.9; return 0.8;
  }
  function weightH(state, now) {
    let cnt = 0;
    const today = dateKey(now);
    for (let i = 1; i <= 7; i++) { const r = state.history[addDaysKey(today, -i)]; if (r && r.unxi) cnt++; }
    if (cnt >= 6) return 1.10; if (cnt >= 4) return 1.05; return 1.0;
  }

  /* ---------------- 日切与日课初始化 ---------------- */
  function pickMain(state, key) {
    const wd = weekdayOfKey(key);
    const majorIdx = getRealmInfo(state).majorIdx;
    const unlocked = function (id) { return (GONGFA[id].unlock || 0) <= majorIdx; };
    const sore = (state.profile && state.profile.sore) || [];
    let id = PLAN_MAIN[wd];
    if (id === 'shx' && !unlocked('shx')) id = 'tfb';
    if (sore.indexOf('knee') >= 0 && GONGFA[id].kneeRisk && GONGFA[id].kneeAlt) id = GONGFA[id].kneeAlt;
    if (sore.indexOf('wrist') >= 0 && GONGFA[id].wristRisk && GONGFA[id].wristAlt) id = GONGFA[id].wristAlt;
    if (!unlocked(id)) id = 'tfb';
    return id;
  }
  function pickFu(key) { return PLAN_FU[weekdayOfKey(key)]; }
  function makeToday(state, key) {
    return {
      date: key, mainId: pickMain(state, key), mainHalf: false, fuId: pickFu(key),
      tianXin: 0, zuoXiu: false, fuXiu: false, shouGong: false, fenglu: false, fengluBonus: false,
      rest: false, unxi: false, yuanman: false, xpEarned: 0, coinsEarned: 0, breaks: 0,
      zouhuoCount: 0, zuoMinutes: 0, sitSec: 0, maxSitMin: 0
    };
  }
  function tempCap(state) { return 100 - state.ash * 2 - (state.ash >= 6 ? 10 : 0); }
  function clampTemp(state) { const c = tempCap(state); if (state.temp > c) state.temp = c; if (state.temp < 0) state.temp = 0; return state.temp; }

  function createInitialState(profile, now) {
    now = now || Date.now();
    const key = dateKey(now);
    const p = Object.assign({ name: '无名守火人', sitHours: '6-9', workStart: '09:00', workEnd: '18:00', hardTime: '午後', sore: [], safety: [], intensity: 'tanxin', goal: '缓解久坐' }, profile || {});
    const state = {
      version: 1, createdAt: now, lastSeenAt: now,
      profile: p,
      majorIdx: 0, xp: 20, attrs: { jing: 1, qi: 1, xing: 1, shen: 1 },
      temp: 72, ash: 0, coins: 20,
      zouhuoUntil: 0,
      restTokens: 1, longest: 0, titles: [],
      trial: null,
      today: null,
      sitting: { continuousSec: 0, ashAwarded: 0 },
      history: {}, logs: [], story: ['yinhuo'],
      settings: { remindMin: 45, demoSpeed: false },
      stats: { totalTianxin: 0, totalZuo: 0, totalBreakthroughs: 0, totalZouhuo: 0, totalDays: 0 }
    };
    state.today = makeToday(state, key);
    state.history = {};
    pushLog(state, 'start', '命火点亮，立契为守火人。', now);
    syncHistory(state, now);
    return state;
  }

  function pushLog(state, type, text, now) {
    state.logs = state.logs || [];
    state.logs.unshift({ ts: now || Date.now(), type: type, text: text });
    if (state.logs.length > 80) state.logs.length = 80;
  }

  function syncHistory(state, now) {
    const t = state.today; if (!t) return;
    state.history[t.date] = {
      date: t.date, xp: Math.round(t.xpEarned), tianxin: t.tianXin, breaks: t.breaks,
      zuoXiu: t.zuoXiu, fuXiu: t.fuXiu, shouGong: t.shouGong, fenglu: t.fenglu, rest: t.rest,
      unxi: t.unxi, yuanman: t.yuanman, maxSitMin: t.maxSitMin, sitMin: Math.floor(t.sitSec / 60),
      temp: Math.round(state.temp), minutes: t.zuoMinutes
    };
  }

  function ensureDay(state, now) {
    now = now || Date.now();
    const key = dateKey(now);
    if (!state.today) { state.today = makeToday(state, key); syncHistory(state, now); return true; }
    if (state.today.date === key) return false;
    syncHistory(state, state.lastSeenAt || now);
    const prevFenglu = !!state.today.fenglu;
    state.ash = 0;
    state.temp = 60 + (prevFenglu ? 10 : 0);
    state.sitting = { continuousSec: 0, ashAwarded: 0 };
    state.today = makeToday(state, key);
    if (weekdayOfKey(key) === 1) state.restTokens = Math.min(3, (state.restTokens || 0) + 1);
    if (state.trial && state.trial.target) {
      /* 试炼跨日自动延续，无额外处理 */
    }
    state.lastSeenAt = now;
    clampTemp(state);
    syncHistory(state, now);
    return true;
  }

  /* ---------------- 日课状态与奖励 ---------------- */
  function questCount(state) {
    const t = state.today;
    return (t.zuoXiu ? 1 : 0) + (t.fuXiu ? 1 : 0) + (t.tianXin >= 4 ? 1 : 0);
  }

  function refreshTitles(state, now) {
    const a = state.attrs; const got = [];
    function add(title) { if (state.titles.indexOf(title) < 0) { state.titles.push(title); got.push(title); pushLog(state, 'title', '获得称号「' + title + '」。', now); } }
    if (a.jing >= 100) add('立地桩');
    if (a.shen >= 100) add('听息人');
    if (ATTR_KEYS.every(function (k) { return a[k] >= 100; })) add('四平炉');
    if (ATTR_KEYS.every(function (k) { return a[k] >= 250; })) add('通明炉');
    return got;
  }

  function evaluateDay(state, now) {
    const t = state.today; const events = [];
    const items = questCount(state);
    if (!t.unxi) {
      let ok = false;
      if (t.rest) ok = true; else if (items >= 2) ok = true;
      if (ok) {
        t.unxi = true; state.xp += 10; t.xpEarned += 10; state.coins += 10; t.coinsEarned += 10;
        pushLog(state, 'unxi', '今日炉火不熄：修为 +10，薪 +10。', now);
        events.push({ type: 'unxi', title: '炉火不熄', text: t.rest ? '休沐亦守火。' : '今日炉火不熄。', xp: 10, coins: 10 });
      }
    }
    if (!t.yuanman && !t.rest && items === 3 && state.ash < 6) {
      t.yuanman = true; state.xp += 10; t.xpEarned += 10; state.coins += 5; t.coinsEarned += 5;
      pushLog(state, 'yuanman', '三灶圆满：修为 +10，薪 +5。', now);
      events.push({ type: 'yuanman', title: '三灶圆满', text: '主修、辅修、添薪皆成。', xp: 10, coins: 5 });
    }
    const st = getStreak(state, now);
    if (st.cur > (state.longest || 0)) state.longest = st.cur;
    const newTitles = refreshTitles(state, now);
    newTitles.forEach(function (ti) { events.push({ type: 'title', title: '称号 · ' + ti, text: '炉火记住了你。' }); });
    return events;
  }

  function getStreak(state, now) {
    now = now || Date.now();
    const todayKey = dateKey(now);
    let cur = 0;
    let recToday = (state.today && state.today.date === todayKey) ? state.today : (state.history[todayKey] || null);
    let offset = 0;
    if (!(recToday && recToday.unxi)) offset = 1;
    let i = offset;
    while (i < 400) {
      const r = (i === 0) ? state.today : state.history[addDaysKey(todayKey, -i)];
      if (r && r.unxi) { cur++; i++; } else break;
    }
    return { cur: cur, longest: state.longest || 0, hasEmber: cur === 0 && (state.longest || 0) > 0 };
  }

  /* ---------------- 久坐与炉温 ---------------- */
  function resetSitting(state) { state.sitting.continuousSec = 0; state.sitting.ashAwarded = 0; }

  function tickSitting(state, sec, now) {
    now = now || Date.now();
    ensureDay(state, now);
    const s = state.sitting, t = state.today;
    s.continuousSec += sec;
    t.sitSec += sec;
    const m = s.continuousSec / 60;
    const minInt = Math.floor(m);
    if (minInt > t.maxSitMin) t.maxSitMin = minInt;
    if (m > 30) {
      const ratePerSec = (m <= 60 ? 0.4 : 0.8) / 60;
      state.temp = Math.max(0, state.temp - ratePerSec * sec);
    }
    if (m > 45) {
      const target = Math.min(3, Math.floor((m - 45) / 10));
      if (target > s.ashAwarded) {
        const delta = target - s.ashAwarded;
        s.ashAwarded = target;
        state.ash = Math.min(12, state.ash + delta);
        clampTemp(state);
      }
    }
  }

  function healTemp(state, amount) { state.temp = clampTemp(state); state.temp = Math.max(0, Math.min(tempCap(state), state.temp + amount)); }
  function healAsh(state, amount) { state.ash = Math.max(0, state.ash - amount); clampTemp(state); }

  /* ---------------- 动作结算 ---------------- */
  function addXp(state, xp) { state.xp += xp; state.today.xpEarned += xp; }
  function addAttr(state, attr, n) { state.attrs[attr] = (state.attrs[attr] || 0) + n; }
  function addAttrsByGongfa(state, g, primary, subEach, gain) {
    addAttr(state, g.attr, primary); gain[g.attr] = (gain[g.attr] || 0) + primary;
    (g.sub || []).forEach(function (s, i) {
      const v = Array.isArray(subEach) ? (subEach[Math.min(i, subEach.length - 1)] || 0) : subEach;
      if (v) { addAttr(state, s, v); gain[s] = (gain[s] || 0) + v; }
    });
  }
  function halfMinutes(g) { return Math.min(10, Math.max(6, Math.round(g.minutes / 2))); }
  function getMainQuest(state) {
    const t = state.today; const g = GONGFA[t.mainId] || GONGFA.tfb;
    return { gongfa: g, minutes: t.mainHalf ? halfMinutes(g) : g.minutes, half: !!t.mainHalf };
  }
  function getFuQuest(state) {
    const t = state.today; const g = GONGFA[t.fuId] || GONGFA.fx_song;
    return { gongfa: g, minutes: g.minutes };
  }

  function updateTrialCounters(state, kind, g, payload) {
    const tr = state.trial; if (!tr) return;
    const c = tr.counters;
    if (kind === 'tianxin') { c.tianxin++; return; }
    if (kind === 'zuoxiu') {
      const minutes = payload.minutes;
      if (minutes >= 10) c.mainSessions++;
      if (g.attr === 'jing') c.strength++;
      if (g.attr === 'qi' && minutes >= 18 && (payload.intensity === 'wen' || payload.intensity === 'wang' || payload.intensity === 'meng')) {
        c.cardioSessions++; c.cardioMinutes += minutes;
      }
      if (g.attr === 'xing') c.xingCourses++;
      if (g.attr === 'shen') c.shenCourses++;
      if (!payload.half && minutes >= 15) c.upgradeDone++;
      if (minutes >= 30) c.longCourses++;
      return;
    }
    if (kind === 'fuxiu') {
      if (g.attr === 'xing') c.xingCourses++;
      if (g.attr === 'shen') c.shenCourses++;
      return;
    }
    if (kind === 'shougong') { c.shenCourses++; return; }
  }

  function completeTianxin(state, gongfaId, now) {
    now = now || Date.now(); ensureDay(state, now);
    const g = GONGFA[gongfaId]; const t = state.today;
    if (!g || g.type !== 'tianxin') return { ok: false, reason: '这不是添薪功法' };
    t.tianXin += 1; t.breaks += 1;
    const n = t.tianXin;
    let base = 0; if (n <= 6) base = 6; else if (n <= 10) base = 3;
    const zou = isZouhuo(state, now);
    const xp = Math.round(base * (zou ? 0.5 : 1));
    if (xp) addXp(state, xp);
    addAttr(state, g.attr, 1);
    healAsh(state, 1); healTemp(state, 12); resetSitting(state);
    state.stats.totalTianxin = (state.stats.totalTianxin || 0) + 1;
    updateTrialCounters(state, 'tianxin', g, {});
    pushLog(state, 'tianxin', '添薪 · ' + g.name + '：修为 +' + xp + '，灰 -1，炉温 +12。', now);
    const events = evaluateDay(state, now);
    syncHistory(state, now);
    return { ok: true, kind: 'tianxin', xp: xp, base: base, attrGain: (function () { const o = {}; o[g.attr] = 1; return o; })(), ash: 1, temp: 12, events: events, gongfa: g, count: n, capped: base === 0 };
  }

  function completeZuoXiu(state, payload, now) {
    now = now || Date.now(); ensureDay(state, now);
    const g = GONGFA[payload.gongfaId]; const t = state.today;
    if (!g || g.type !== 'zuoxiu') return { ok: false, reason: '这不是正课功法' };
    const intensityKey = INTENSITY[payload.intensity] ? payload.intensity : 'wen';
    const half = !!payload.half;
    const minutes = half ? halfMinutes(g) : g.minutes;
    const events = [];
    /* 猛火警戒 */
    if (intensityKey === 'meng') {
      t.zouhuoCount += 1;
      if (t.zouhuoCount >= 2 && !isZouhuo(state, now)) {
        activateZouhuo(state, now, '猛火连用', events);
      } else if (!isZouhuo(state, now)) {
        events.push({ type: 'warn', title: '猛火警戒', text: '今日已是第一次猛火。再来一次将触发走火，修为收益减半。' });
      }
    }
    const S = INTENSITY[intensityKey].s;
    const G = g.tier === 'zhen' ? 1.1 : 1.0;
    const W = weightW(state, now), H = weightH(state, now);
    const capM = (PROFILE_INTENSITY[state.profile.intensity] || PROFILE_INTENSITY.tanxin).cap;
    const before = t.zuoMinutes || 0;
    const fullMin = Math.max(0, Math.min(minutes, capM - before));
    const halfMin = Math.max(0, Math.min(minutes - fullMin, Math.max(0, capM + 15 - Math.max(before, capM))));
    const effMin = fullMin + 0.5 * halfMin;
    const xp = Math.round(effMin * 2.0 * S * G * W * H);
    t.zuoMinutes = before + minutes;
    addXp(state, xp);
    const attrGain = {};
    if (half) addAttrsByGongfa(state, g, 3, [1, 1], attrGain);
    else if (g.tier === 'zhen') addAttrsByGongfa(state, g, 5, [2, 1], attrGain);
    else addAttrsByGongfa(state, g, 4, [1, 1], attrGain);
    t.zuoXiu = true; t.breaks += 1;
    state.stats.totalZuo = (state.stats.totalZuo || 0) + 1;
    healAsh(state, 3); healTemp(state, minutes); resetSitting(state);
    updateTrialCounters(state, 'zuoxiu', g, { minutes: minutes, intensity: intensityKey, half: half });
    pushLog(state, 'zuoxiu', '正课 · ' + g.name + '：' + minutes + ' 分钟，修为 +' + xp + '。', now);
    events.push.apply(events, evaluateDay(state, now));
    syncHistory(state, now);
    return {
      ok: true, kind: 'zuoxiu', gongfa: g, minutes: minutes, half: half, intensity: intensityKey,
      xp: xp, effMin: effMin, S: S, G: G, W: W, H: H, attrGain: attrGain,
      ash: 3, temp: minutes, events: events, zouhuo: isZouhuo(state, now), cappedOut: minutes - fullMin - halfMin > 0
    };
  }

  function completeFuXiu(state, gongfaId, now) {
    now = now || Date.now(); ensureDay(state, now);
    const g = GONGFA[gongfaId]; const t = state.today;
    if (!g || g.type !== 'fuxiu') return { ok: false, reason: '这不是辅修功法' };
    const W = weightW(state, now), H = weightH(state, now);
    const xp = Math.round(4 * 2.0 * W * H);
    addXp(state, xp);
    const attrGain = {};
    addAttrsByGongfa(state, g, 2, [1], attrGain);
    t.fuXiu = true; t.breaks += 1;
    healAsh(state, 1); healTemp(state, 5); resetSitting(state);
    updateTrialCounters(state, 'fuxiu', g, {});
    pushLog(state, 'fuxiu', '辅修 · ' + g.name + '：修为 +' + xp + '，灰 -1。', now);
    const events = evaluateDay(state, now);
    syncHistory(state, now);
    return { ok: true, kind: 'fuxiu', gongfa: g, xp: xp, W: W, H: H, attrGain: attrGain, ash: 1, temp: 5, events: events };
  }

  function completeShouGong(state, a, b) {
    /* 兼容 (state, now) 与 (state, gongfaId, now) 两种调用 */
    const now = (typeof a === 'number' ? a : (typeof b === 'number' ? b : Date.now())); ensureDay(state, now);
    const t = state.today;
    if (t.shouGong) return { ok: false, reason: '今日已收功，明日再来。' };
    const g = GONGFA.gys;
    const xp = 8;
    addXp(state, xp);
    addAttr(state, 'shen', 1); addAttr(state, 'xing', 1);
    t.shouGong = true; t.breaks += 1;
    healAsh(state, 1); healTemp(state, 6); resetSitting(state);
    updateTrialCounters(state, 'shougong', g, {});
    pushLog(state, 'shougong', '收功 · 归元式：修为 +8，神 +1，形 +1。', now);
    const events = evaluateDay(state, now);
    syncHistory(state, now);
    return { ok: true, kind: 'shougong', gongfa: g, xp: xp, attrGain: { shen: 1, xing: 1 }, ash: 1, temp: 6, events: events };
  }

  function activateZouhuo(state, now, reason, events) {
    state.zouhuoUntil = now + 24 * HOUR;
    state.stats.totalZouhuo = (state.stats.totalZouhuo || 0) + 1;
    if (state.trial) state.trial.counters.zouhuo = true;
    pushLog(state, 'zouhuo', '走火（' + reason + '）：24 小时内修为收益减半，宜做温养课。', now);
    if (events) events.push({ type: 'zouhuo', title: '走火', text: '火太猛了。24 小时内修为收益减半，先做一次温养课把炉子护住。' });
    syncHistory(state, now);
  }

  function completeWenYang(state, now) {
    now = now || Date.now(); ensureDay(state, now);
    const had = isZouhuo(state, now);
    state.zouhuoUntil = 0;
    const xp = 6; addXp(state, xp);
    addAttr(state, 'shen', 1); addAttr(state, 'xing', 1);
    healAsh(state, 1); healTemp(state, 6); resetSitting(state);
    state.today.breaks += 1;
    pushLog(state, 'wenyang', '温养 · 归元式：解除走火，修为 +6。', now);
    const events = evaluateDay(state, now);
    syncHistory(state, now);
    return { ok: true, kind: 'wenyang', gongfa: GONGFA.gys, xp: xp, attrGain: { shen: 1, xing: 1 }, ash: 1, temp: 6, events: events, clearedZouhuo: had };
  }

  function fenglu(state, now) {
    now = now || Date.now(); ensureDay(state, now);
    const t = state.today;
    if (t.fenglu) return { ok: false, reason: '今日已封炉。' };
    t.fenglu = true;
    const events = [];
    if (!t.fengluBonus) { t.fengluBonus = true; addAttr(state, 'shen', 1); events.push({ type: 'attr', title: '封炉', text: '神 +1。明日炉温 +10。' }); }
    healAsh(state, 12); resetSitting(state);
    pushLog(state, 'fenglu', '封炉：坐灰清零，明日炉温 +10。', now);
    refreshTitles(state, now);
    syncHistory(state, now);
    return { ok: true, events: events, attrGain: { shen: 1 } };
  }
  function reopenDay(state, now) {
    now = now || Date.now(); ensureDay(state, now);
    if (!state.today.fenglu) return { ok: false };
    state.today.fenglu = false;
    pushLog(state, 'fenglu', '重新启炉，继续守火。', now);
    syncHistory(state, now);
    return { ok: true };
  }

  function useRestDay(state, now) {
    now = now || Date.now(); ensureDay(state, now);
    const t = state.today;
    if (t.rest) return { ok: false, reason: '今日已是休沐。' };
    if ((state.restTokens || 0) <= 0) return { ok: false, reason: '休沐牌不足（每周一自动补 1 枚，最多存 3 枚）。' };
    state.restTokens -= 1; t.rest = true;
    const events = evaluateDay(state, now);
    pushLog(state, 'rest', '使用休沐牌：今日只须安心休息。', now);
    syncHistory(state, now);
    return { ok: true, events: events };
  }

  function toggleHalf(state, now) {
    now = now || Date.now(); ensureDay(state, now);
    const t = state.today; t.mainHalf = !t.mainHalf; syncHistory(state, now);
    return { ok: true, half: t.mainHalf, minutes: getMainQuest(state).minutes, gongfa: GONGFA[t.mainId] };
  }
  function switchMain(state, now) {
    now = now || Date.now(); ensureDay(state, now);
    const t = state.today; const cur = GONGFA[t.mainId];
    const majorIdx = getRealmInfo(state).majorIdx;
    const cands = GONGFA_LIST.filter(function (g) {
      return g.type === 'zuoxiu' && g.attr === cur.attr && g.id !== cur.id && g.id !== 'shx' && (g.unlock || 0) <= majorIdx;
    }).map(function (g) { return g.id; });
    if (!cands.length) return { ok: false, reason: '此属性暂时没有别的功法可换。' };
    const idx = cands.indexOf(cur.id);
    t.mainId = cands[(idx + 1) % cands.length];
    syncHistory(state, now);
    return { ok: true, gongfa: GONGFA[t.mainId] };
  }
  function switchFu(state, now) {
    now = now || Date.now(); ensureDay(state, now);
    const t = state.today; const idx = FUXIU_IDS.indexOf(t.fuId);
    t.fuId = FUXIU_IDS[(idx + 1) % FUXIU_IDS.length];
    syncHistory(state, now);
    return { ok: true, gongfa: GONGFA[t.fuId] };
  }

  /* ---------------- 守火劫 ---------------- */
  function nextRealmOf(state) {
    const info = getRealmInfo(state);
    return info.majorIdx + 1 < REALMS.length ? REALMS[info.majorIdx + 1] : null;
  }
  function windowKeys(state, now) {
    const todayKey = dateKey(now);
    const tr = state.trial;
    const startKey = tr ? tr.startDate : todayKey;
    const keys = [];
    let k = startKey; let guard = 0;
    while (k <= todayKey && guard < 60) { keys.push(k); k = addDaysKey(k, 1); guard++; }
    if (!keys.length) keys.push(todayKey);
    return keys;
  }
  function windowStats(state, now) {
    const keys = windowKeys(state, now);
    let unxi = 0, fenglu = 0, calm = 0;
    const arr = keys.map(function (k) {
      if (state.today && state.today.date === k) return state.today;
      return state.history[k] || null;
    });
    arr.forEach(function (r) { if (!r) return; if (r.unxi) unxi++; if (r.fenglu) fenglu++; if (r.maxSitMin > 0 && r.maxSitMin <= 50) calm++; });
    let end = arr.length - 1;
    if (end >= 0 && !(arr[end] && arr[end].shouGong)) end--;
    let sg = 0; while (end >= 0 && arr[end] && arr[end].shouGong) { sg++; end--; }
    return { unxi: unxi, fenglu: fenglu, calm: calm, shouGongConsec: sg, days: keys.length, arr: arr };
  }
  function cond(label, cur, target, unit) {
    return { label: label, cur: Math.min(cur, target), raw: cur, target: target, unit: unit || '', done: cur >= target };
  }
  function buildConditions(state, targetRealm, trial, now) {
    const c = trial ? trial.counters : zeroCounters();
    const ws = windowStats(state, now);
    const noZ = { label: '无走火', cur: c.zouhuo ? 0 : 1, raw: c.zouhuo ? 0 : 1, target: 1, unit: '', done: !c.zouhuo, flag: true };
    switch (targetRealm.key) {
      case 'ningyan': return [
        cond('守火不熄', ws.unxi, 2, '天'), cond('添薪', c.tianxin, 8, '次'),
        cond('完成 ≥10 分钟主修', c.mainSessions, 1, '次'), noZ];
      case 'chunqing': return [
        cond('守火不熄', ws.unxi, 3, '天'), cond('添薪', c.tianxin, 12, '次'),
        cond('最长静坐 ≤50 分钟的天数', ws.calm, 2, '天'), noZ];
      case 'chijin': return [
        cond('力量类整课', c.strength, 5, '次'), cond('升阶 / 整课 ≥15 分钟', c.upgradeDone, 1, '次'),
        cond('形类主修或辅修', c.xingCourses, 2, '次'), noZ];
      case 'liuhuo': return [
        cond('中高强度有氧课（≥18 分钟）', c.cardioSessions, 4, '次'), cond('有氧累计', c.cardioMinutes, 100, '分钟'),
        cond('封炉（23:30 前收工）', ws.fenglu, 6, '天'), noZ];
      case 'yaoling': return [
        cond('连续完成收功', ws.shouGongConsec, 7, '天'), cond('封炉', ws.fenglu, 8, '天'),
        cond('≥30 分钟长课 / 户外行走', c.longCourses, 1, '次'), cond('神类功法', c.shenCourses, 4, '次'), noZ];
      case 'changming': return [
        cond('守火不熄（14 天内 ≥11 天）', ws.unxi, 11, '天'), cond('≥30 分钟长课', c.longCourses, 2, '次'),
        cond('传火行动', c.chuanhuo, 1, '次'), noZ];
      default: return [];
    }
  }
  function trialStatus(state, now) {
    now = now || Date.now();
    const info = getRealmInfo(state);
    const next = nextRealmOf(state);
    if (!next || !next.trial) {
      return { phase: info.isEnd ? 'endless' : 'none', target: null, next: null, conditions: [], canBreak: false, daysLeft: 0, daysElapsed: 0, windowDays: 0 };
    }
    const tr = state.trial;
    if (tr && tr.target === next.key) {
      const conds = buildConditions(state, next, tr, now);
      const allDone = conds.every(function (c) { return c.done; });
      const totalDays = next.trial.days;
      const elapsed = Math.min(totalDays, Math.max(1, Math.floor((now - tr.startedAt) / DAY) + 1));
      const base = { target: next, next: next, conditions: conds, windowDays: totalDays, daysElapsed: elapsed, trial: tr,
        daysLeft: Math.max(0, Math.ceil((tr.endsAt - now) / DAY)), allDone: allDone, blocked: !!tr.counters.zouhuo };
      if (allDone) { base.phase = 'done'; base.canBreak = true; return base; }
      if (now > tr.endsAt) { base.phase = 'expired'; base.canBreak = false; return base; }
      base.phase = 'active'; base.canBreak = false; return base;
    }
    if (info.capReached) {
      const conds = buildConditions(state, next, null, now);
      const ok = attrOK(state, next.attrReq);
      return { phase: ok ? 'ready' : 'attr', target: next, next: next, conditions: conds, canBreak: false, daysLeft: 0, daysElapsed: 0, windowDays: next.trial.days };
    }
    return { phase: 'none', target: next, next: next, conditions: buildConditions(state, next, null, now), canBreak: false, daysLeft: 0, daysElapsed: 0, windowDays: next.trial.days };
  }
  function openTrial(state, now) {
    now = now || Date.now(); ensureDay(state, now);
    const st = trialStatus(state, now);
    if (st.phase !== 'ready') return { ok: false, reason: st.phase === 'attr' ? '四维尚差，炉基未稳。' : '火候未足，无法开劫。' };
    const next = st.next;
    state.trial = { target: next.key, startDate: dateKey(now), startedAt: now, endsAt: now + next.trial.days * DAY, counters: zeroCounters() };
    pushLog(state, 'trial', '开启守火劫「' + next.trial.name + '」，窗口 ' + next.trial.days + ' 天。', now);
    syncHistory(state, now);
    return { ok: true, trial: state.trial, next: next };
  }
  function markChuanhuo(state, now) {
    now = now || Date.now(); ensureDay(state, now);
    if (state.trial) state.trial.counters.chuanhuo = 1;
    pushLog(state, 'trial', '传火：把守火录分享给了一位朋友。', now);
    syncHistory(state, now);
    return { ok: true };
  }
  function breakthrough(state, now) {
    now = now || Date.now(); ensureDay(state, now);
    const st = trialStatus(state, now);
    if (!st.canBreak) return { ok: false, reason: '守火劫尚未圆满。' };
    const info = getRealmInfo(state);
    const nr = st.next;
    state.majorIdx = info.majorIdx + 1;
    state.xp = Math.max(state.xp, nr.layers[0]);
    state.trial = null;
    state.coins += 150;
    state.today.coinsEarned += 150;
    state.stats.totalBreakthroughs = (state.stats.totalBreakthroughs || 0) + 1;
    const title = BREAK_TITLES[nr.key];
    if (title && state.titles.indexOf(title) < 0) state.titles.push(title);
    if (state.story.indexOf(nr.key) < 0) state.story.push(nr.key);
    pushLog(state, 'breakthrough', '破境成功，踏入「' + nr.name + '」境（余焰一并计入）。', now);
    refreshTitles(state, now);
    syncHistory(state, now);
    return { ok: true, realm: nr, majorIdx: info.majorIdx + 1, unlocks: nr.unlocks, title: title, story: STORIES[nr.key], coins: 150 };
  }

  /* ---------------- 其它 ---------------- */
  function findTianxinById(id) { return GONGFA[id] && GONGFA[id].type === 'tianxin' ? GONGFA[id] : null; }
  function nextTianxin(state) {
    const n = state.today ? state.today.tianXin : 0;
    return GONGFA[TIANXIN_ORDER[n % TIANXIN_ORDER.length]];
  }
  function canUnlock(g, state) { return (g.unlock || 0) <= getRealmInfo(state).majorIdx; }
  function unlockRealmName(g) { return REALMS[g.unlock || 0].name; }

  return {
    MIN: MIN, HOUR: HOUR, DAY: DAY, ATTR_KEYS: ATTR_KEYS, ATTR_META: ATTR_META, INTENSITY: INTENSITY,
    PROFILE_INTENSITY: PROFILE_INTENSITY, SORE_AREAS: SORE_AREAS, SAFETY_FLAGS: SAFETY_FLAGS,
    REALMS: REALMS, BREAK_TITLES: BREAK_TITLES, GONGFA: GONGFA, GONGFA_LIST: GONGFA_LIST,
    TIANXIN_ORDER: TIANXIN_ORDER, FUXIU_IDS: FUXIU_IDS, PLAN_MAIN: PLAN_MAIN, PLAN_FU: PLAN_FU,
    STORIES: STORIES, SUI: SUI,
    dateKey: dateKey, addDaysKey: addDaysKey, weekdayOfKey: weekdayOfKey, clamp: clamp, rand: rand,
    getRealmInfo: getRealmInfo, attrOK: attrOK, isZouhuo: isZouhuo, weightW: weightW, weightH: weightH,
    pickMain: pickMain, pickFu: pickFu, tempCap: tempCap, clampTemp: clampTemp,
    createInitialState: createInitialState, ensureDay: ensureDay, syncHistory: syncHistory, pushLog: pushLog,
    evaluateDay: evaluateDay, getStreak: getStreak, questCount: questCount, resetSitting: resetSitting,
    tickSitting: tickSitting, halfMinutes: halfMinutes, getMainQuest: getMainQuest, getFuQuest: getFuQuest,
    completeTianxin: completeTianxin, completeZuoXiu: completeZuoXiu, completeFuXiu: completeFuXiu,
    completeShouGong: completeShouGong, completeWenYang: completeWenYang, activateZouhuo: activateZouhuo,
    fenglu: fenglu, reopenDay: reopenDay, useRestDay: useRestDay, toggleHalf: toggleHalf,
    switchMain: switchMain, switchFu: switchFu,
    trialStatus: trialStatus, openTrial: openTrial, markChuanhuo: markChuanhuo, breakthrough: breakthrough,
    windowStats: windowStats, nextRealmOf: nextRealmOf,
    nextTianxin: nextTianxin, canUnlock: canUnlock, unlockRealmName: unlockRealmName, findTianxinById: findTianxinById
  };
});
