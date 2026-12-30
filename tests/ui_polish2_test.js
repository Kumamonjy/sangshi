/* V502 界面打磨第二批：百科搜索/回到顶部/深链、统一筛选排序 chips、规则数值单一来源、
   战斗信息栏「详情」按钮与敌方技能摘要、护理/急救排序与共用角色行、装备对比图标、广播站状态条 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, Recruit, DATA, elems, html } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;
let toast = '';
UI.toast = m => { toast = String(m); };
const wiki = () => elems['wiki-content'].innerHTML;
const body = id => (elems[id] || {}).innerHTML || '';

(async () => {
  /* ===== T1 规则数值单一来源 ===== */
  assert(DATA.RULES && DATA.RULES.deployStamina===15 && DATA.RULES.turnStamina===3 && DATA.RULES.teamMax===8, 'T1a DATA.RULES 提供出征 15⚡ / 回合×3 / 编队 8 人');
  assert(html.includes('DATA.RULES.deployStamina') && html.includes('DATA.RULES.turnStamina') && html.includes('DATA.RULES.teamMax'), 'T1b 代码读同一份规则（不再各处手写 15 / ×3 / 8）');
  const sol = Game.createChar('soldier'); g.chars.push(sol);
  sol.stamina = 15;
  assert(Game.canBattle(sol)===true, 'T1c 体力 15 可出战（默认规则）');
  DATA.RULES.deployStamina = 16;
  assert(Game.canBattle(sol)===false, 'T1d 改规则后出战门槛同步变化');
  DATA.RULES.deployStamina = 15;
  const oldMeal = DATA.RULES.mealSt;
  DATA.RULES.mealSt = 70;
  sol.stamina = 0; sol.hp = 1;
  Game.nextDay([sol.id]);
  assert(sol.stamina===70, 'T1e 过夜恢复量读 DATA.RULES.mealSt');
  DATA.RULES.mealSt = oldMeal;

  /* ===== T2 百科搜索（按名称/效果过滤当前页签） ===== */
  assert(html.includes('id="wiki-search"') && html.includes('UI.wikiQuery(this.value)'), 'T2a 百科顶部有搜索框');
  UI.wikiTab = 'enemy'; UI.wikiQuery('斧');
  assert(wiki().includes('搜索结果') && wiki().includes('🪓 斧王') && !wiki().includes('🧟 游荡丧尸'), 'T2b 关键词只命中当前页签条目');
  UI.wikiQuery('召唤');
  assert(wiki().includes('尖啸者'), 'T2c 可按效果文字搜索（技能描述）');
  UI.wikiQuery('');
  assert(!wiki().includes('搜索结果') && wiki().includes('敌人图鉴'), 'T2d 清空搜索恢复页签原内容');
  DATA.EQUIPS.zz_test = { id:'zz_test', name:'测试护符', slot:'acc', icon:'📿', stats:{def:3}, desc:'防御力 +3' };
  UI.wikiTab = 'equip'; UI.wikiQuery('测试护符');
  assert(wiki().includes('测试护符'), 'T2e 新增装备自动进入搜索索引');
  UI.wikiQuery(''); delete DATA.EQUIPS.zz_test;

  /* ===== T3 回到顶部 ===== */
  assert(html.includes('class="wiki-top" onclick="UI.wikiTop()"'), 'T3a 百科有「回到顶部」浮动按钮');
  elems['wiki-content'].scrollTop = 480;
  UI.wikiTop();
  assert(elems['wiki-content'].scrollTop===0, 'T3b 点击后内容区滚回顶部');

  /* ===== T4 百科深链 + 入口 ===== */
  UI.wikiTab = 'play'; UI.openWiki('map');
  assert(UI.wikiTab==='map' && wiki().includes('探险地图与敌情'), 'T4a openWiki(tab) 直接跳到指定页签');
  assert(html.includes('onclick="UI.openWiki(\'camp\')"'), 'T4b 建筑卡有「查看百科」入口');
  assert(html.includes('onclick="UI.openWiki(\'cls\')"'), 'T4c 人物页 topbar 有「查看百科」入口');

  /* ===== T5 统一筛选/排序 chips ===== */
  assert(typeof UI.chips==='function', 'T5a 公共 chips 渲染器存在');
  UI.zomFilter = 'all'; UI.zomSort = null; UI.wikiTab = 'enemy'; UI.openWiki();
  assert(wiki().includes("UI.setZomFilter('all')") && wiki().includes("UI.sortZom('power')"), 'T5b 敌人页筛选与排序 chips 同源');
  UI.wikiTab = 'equip'; UI.equipSort = null; UI.openWiki();
  assert(wiki().includes("UI.wikiEquipSlot='all'") && wiki().includes("UI.equipSort=UI.equipSort==='asc'"), 'T5c 装备页沿用同一 chips 渲染器');
  UI.wikiTab = 'map'; UI.mapFilter = 0; UI.mapSort = null; UI.openWiki();
  assert(wiki().includes('UI.setMapFilter(0)') && wiki().includes("UI.setMapSort('name')"), 'T5d 地图页新增筛选/排序 chips');
  UI.setMapFilter(4);
  assert(wiki().includes('🎖️ 军事基地') && !wiki().includes('🛒 废弃超市'), 'T5e 地图按危险度筛选');
  assert(!wiki().includes('🛡️ 基地防御'), 'T5f 筛选状态下不混入尸潮专用行');
  UI.setMapFilter(0);
  UI.setMapSort('name');
  assert(UI.mapSort==='name' && wiki().indexOf('🛒 废弃超市') < wiki().indexOf('🎖️ 军事基地'), 'T5g 地图按名称排序（废 fei < 军 jun）');
  UI.mapSort = null; UI.openWiki();

  /* ===== T6 战斗顶栏加速符号 ===== */
  assert(html.includes('加速 ×1'), 'T6a 战斗底栏显示「加速 ×1」');
  Battle.b = { units:[], speed:1 };
  Battle.toggleSpeed();
  assert(elems['btn-speed'].textContent==='加速 ×2', 'T6b 切换后为「加速 ×2」');
  Battle.toggleSpeed(); Battle.toggleSpeed();

  /* ===== T7 信息栏：独立「详情」按钮 + 敌方技能摘要 ===== */
  Battle.b = { units:[], terrain:[], ruins:{}, fire:{}, loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0},
    turn:1, phase:'player', weather:'sunny', stats:{}, log:[], over:false, speed:1, zone:DATA.ZONES[0], doubledReward:false };
  const z = Battle.mkZombie('shrieker', 0, 0, 3);
  Battle.b.units.push(z);
  Battle.infoOpen = false; Battle.renderInfo(z);
  const info = body('b-unitinfo');
  assert(info.includes('class="u-detail"') && info.includes('▸ 详情'), 'T7a 信息栏右侧有独立「详情」按钮');
  assert(elems['b-unitinfo'].onclick===null, 'T7b 信息栏不再整条可点（防误触）');
  assert(info.includes('✨ '+z.skills[0].name), 'T7c 敌方折叠态展示技能摘要');
  Battle.toggleInfo();
  assert(body('b-unitinfo').includes('▾ 收起') && elems['b-unitinfo'].classList.contains('open'), 'T7d 点按钮展开详情');
  Battle.toggleInfo();
  const ally = Game.createChar('soldier'); g.chars.push(ally);
  const ua = Battle.mkAlly(ally, 5, 5);
  Battle.renderInfo(ua);
  assert(!body('b-unitinfo').includes('u-sksum'), 'T7e 我方折叠态不显示敌方技能摘要');

  /* ===== T8 共用角色选择行 + 护理/急救排序 ===== */
  assert(typeof UI.pickRow==='function' && typeof UI.careTargets==='function', 'T8a 公共角色行与目标排序函数存在');
  g.hospitalLv = 1; g.res.med = 20;
  const doc = g.chars.find(c=>c.cls==='doctor') || (()=>{ const c=Game.createChar('doctor'); g.chars.push(c); return c; })();
  const bad = Game.createChar('civilian'); g.chars.push(bad); bad.name = '测试重伤甲';
  const low = Game.createChar('civilian'); g.chars.push(low); low.name = '测试低血乙';
  const fine = Game.createChar('civilian'); g.chars.push(fine); fine.name = '测试满血丙';
  doc.stamina = Game.effSt(doc); doc.injured = false;
  bad.injured = true; bad.hp = 0.8*Game.effHp(bad);
  low.injured = false; low.hp = 1;
  fine.hp = Game.effHp(fine);
  UI.nurseSel = doc.id; UI.nurseTarget = null;
  UI.openNurseModal();
  const mh = body('modal-body');
  assert(mh.includes('pick-row') && mh.includes('class="pick-right"'), 'T8b 护理弹窗使用公共角色选择行');
  const iBad = mh.indexOf(bad.name), iLow = mh.indexOf(low.name), iFine = mh.indexOf(fine.name);
  assert(iBad > -1 && iBad < iLow && iLow < iFine, 'T8c 被治疗者按「重伤 → 低血 → 其余」排序');
  UI.modal('');
  UIClean();

  /* ===== T9 装备对比图标 ===== */
  const d = UI.equipDiff({ id:'stick', lv:0 }, null);
  assert(d.includes('🗡️') && d.includes('攻击+5'), 'T9a 装备对比带属性图标');

  /* ===== T10 广播站状态 chips ===== */
  g.hireDay = g.day; g.hiredToday = 2;
  UI.renderRecruit();
  const rl = body('recruit-list');
  assert(rl.includes('今日已招 2 人'), 'T10a 顶部状态 chips 显示今日已招人数');
  assert(rl.includes(`🤝 佣兵 ${Game.mercTotal()}/${DATA.MERC_HIRE_MAX}`), 'T10b 顶部状态 chips 显示佣兵库存');
  assert(rl.includes(`📡 播报 ${DATA.RADIO.refreshCost}💰`), 'T10c 顶部状态 chips 显示播报费用');
  g.day++;
  UI.renderRecruit();
  assert(body('recruit-list').includes('今日已招 0 人'), 'T10d 跨天后今日已招归零');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack); process.exit(1); });

function UIClean(){ /* 清理弹窗占位（jsdom mock 无副作用） */ }
