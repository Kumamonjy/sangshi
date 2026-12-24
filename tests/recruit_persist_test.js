/* V171 广播站招募：候选名单随存档持久化，不随天数自动刷新；刷新唯一途径 = 20💰 播报 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, Recruit, DATA, elems, html, store } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
let g = Game.g;

(async () => {
  // ===== T1 新档首次进入：免费生成 3 名候选 =====
  assert(!g.recruitCandidates, 'T1a 新档尚无候选名单');
  UI.openRecruit();
  assert(g.recruitCandidates && g.recruitCandidates.length === 3, 'T1b 首次打开免费生成 3 名候选');
  const batch1 = g.recruitCandidates.map(c=>c.name).join(',');

  // ===== T2 跨天不刷新：过夜后名单原样保留 =====
  const day0 = g.day;
  Game.advanceDay();
  assert(g.day === day0+1, 'T2a 已过一夜');
  assert(g.recruitCandidates.map(c=>c.name).join(',') === batch1, 'T2b 招募候选不随天数自动刷新');

  // ===== T3 存档持久化：保存→重载（applySave）后名单保留，不给免费新批次 =====
  Game.saveToSlot(1, true);
  const saved = JSON.parse(store['doomcity_save_1'] || '{}');
  const g2keys = saved && saved.state ? Object.keys(saved.state) : [];
  assert(g2keys.includes('recruitCandidates'), 'T3a recruitCandidates 已写入存档');
  Game.applySave(saved, 1);
  g = Game.g;                             // applySave 已替换 g，刷新引用
  assert(Recruit.list().length === 3 && Recruit.list().map(c=>c.name).join(',') === batch1,
    'T3b 重载后名单与退出前一致（重开游戏不再白嫖新批次）');

  // ===== T4 招募全部候选后列表为空且不自动补充 =====
  g.res.gold = 5000;
  const n0 = g.chars.length;
  while (Recruit.list().length) Recruit.hire(0);
  assert(g.chars.length === n0+3, 'T4a 三名候选全部入队');
  assert(g.recruitCandidates.length === 0, 'T4b 招完列表为空');
  UI.openRecruit();                       // 重新打开页面也不自动补充
  assert(g.recruitCandidates.length === 0, 'T4c 空列表不自动补充（openRecruit 幂等）');
  const rl = elems['recruit-list'] ? elems['recruit-list'].innerHTML : '';
  assert(rl.includes('暂无候选者'), 'T4d 空列表提示去播报');

  // ===== T5 金币不足 20：播报失败，名单不变 =====
  g.res.gold = 10;
  Recruit.refreshCandidates();
  assert(g.res.gold === 10 && g.recruitCandidates.length === 0, 'T5 金币不足播报被拒');

  // ===== T6 唯一刷新途径：20💰 播报换新 3 名 =====
  g.res.gold = 100;
  Recruit.refreshCandidates();
  assert(g.res.gold === 80 && g.recruitCandidates.length === 3, 'T6a 扣 20 金播报出新 3 名');
  assert(g.recruitCandidates.map(c=>c.name).join(',') !== '', 'T6b 新名单已生成');

  // ===== T7 源码断言：两处免费自动补充已移除 =====
  assert(!/if \(!Recruit\.candidates\.length\) Recruit\.rollCandidates/.test(html), 'T7a 无「空列表自动补充」');
  assert(html.includes('g.recruitCandidates'), 'T7b 候选名单持久化到 g');

  // ===== T8 V476/V477 播报：随机播报 + 同行「定向播报」→ 弹窗选职业 =====
  assert(DATA.RADIO && DATA.RADIO.count===3 && DATA.RADIO.refreshCost===20 && DATA.RADIO.targetedCost===60, 'T8a 播报配置 3 人 / 20💰 / 定向 60💰');
  UI.openRecruit();
  assert(html.includes('📡 随机播报') && html.includes('🎯 定向播报') && html.includes('UI.openTargetedModal()'), 'T8b 两个播报按钮同处招募模块（随机播报 + 定向播报）');
  assert(html.includes('id="recruit-cost"') && html.includes('id="target-cost"'), 'T8c 两个按钮价格均由配置注入');
  assert(/幸存者招募[\s\S]*Recruit\.refreshCandidates\(\)[\s\S]*UI\.openTargetedModal\(\)/.test(html) && !/topbar[^\n]*Recruit\.refreshCandidates/.test(html), 'T8d 播报入口不再在顶栏');
  g.res.gold = 500;
  UI.openTargetedModal();
  const mh = elems['modal-body'].innerHTML;
  assert(Object.keys(DATA.CLASSES).every(id=>mh.includes(DATA.CLASSES[id].name)), 'T8e 定向播报弹窗列出全部职业');
  assert((mh.match(/60 💰<\/button>/g)||[]).length === Object.keys(DATA.CLASSES).length, 'T8f 每个职业都标价 60💰');
  assert(mh.includes("Recruit.targetedBroadcast('chef')") && mh.includes("Recruit.targetedBroadcast('gambler')"), 'T8g 点职业即发布（带关闭弹窗）');
  assert(mh.includes('关闭'), 'T8h 弹窗可关闭');
  Recruit.targetedBroadcast('chef');
  assert(g.res.gold === 440 && g.recruitCandidates.length === 3, 'T8i 定向播报扣 60💰 并刷新 3 名');
  assert(g.recruitCandidates.every(c=>c.cls==='chef'), 'T8j 三名候选者全为指定职业（厨师）');
  assert(new Set(g.recruitCandidates.map(c=>c.name)).size === 3, 'T8k 同批名字互不重复');
  Recruit.targetedBroadcast('soldier');
  assert(g.recruitCandidates.every(c=>c.cls==='soldier'), 'T8l 换职业定向播报会覆盖名单');
  // 入队价格仍按职业招募价，与定向播报价无关
  const gold1 = g.res.gold, n1 = g.chars.length;
  Recruit.hire(0);
  assert(g.chars.length === n1+1 && g.res.gold === gold1-DATA.CLASSES.soldier.price, 'T8m 招募入队按职业招募价结算');
  g.res.gold = 59;
  const before = g.recruitCandidates.map(c=>c.name).join(',');
  Recruit.targetedBroadcast('chef');
  assert(g.res.gold === 59 && g.recruitCandidates.map(c=>c.name).join(',') === before, 'T8n 金币不足 60 时拒绝且名单不变');
  UI.openTargetedModal();
  assert(elems['modal-body'].innerHTML.includes('金币不足') && /disabled/.test(elems['modal-body'].innerHTML), 'T8o 金币不足时弹窗标红并禁用职业按钮');
  UI.closeModal();

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack||e.message); process.exit(1); });
