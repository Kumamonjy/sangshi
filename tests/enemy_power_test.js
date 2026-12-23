/* V453 敌人战力（展示值，不参与战斗）+ 图鉴排序
   面板 = 生命×1 + 攻击×5 + 防御×5 + 射程×50 + 移速×50 + 暴击率×10 + (暴伤−100)×2
   技能修正（每类一次）：群体 +50 / 冲锋 +30 / 召唤 +100 / 治疗 +60 / 自爆 +70 / 控制 +30 / 自身强化 +20 / 偷取 +20 */
const { setup, assert } = require('./_helper.js');
const { Game, UI, DATA, elems } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;

const P = id => UI.enemyPower(DATA.ZOMBIES[id]);
const wikiHtml = () => (elems['wiki-content']||{}).innerHTML || '';

// ===== T1 纯面板（无技能敌人 = 公式直算） =====
assert(P('raider_mug').base===870 && P('raider_mug').bonus===0 && P('raider_mug').total===870, `T1a 劫匪无技能：220+50×5+10×5+1×50+3×50+5×10+50×2=870（${P('raider_mug').base}）`);
assert(P('behemoth').base===1510 && P('behemoth').total===1510, `T1b 暴君：510+100×5+20×5+2×50+3×50+5×10+50×2=1510（${P('behemoth').base}）`);

// ===== T2 技能修正 =====
assert(P('shrieker').base===775 && P('shrieker').bonus===100 && P('shrieker').total===875, `T2a 尖啸者：召唤 +100（${P('shrieker').base}+${P('shrieker').bonus}）`);
assert(P('acidspitter').base===1120 && P('acidspitter').bonus===80 && P('acidspitter').total===1200, `T2b 腐蚀喷吐者：直线 +50 / 中毒 +30（${P('acidspitter').total}）`);
assert(P('raider_axe').base===1445 && P('raider_axe').bonus===50 && P('raider_axe').total===1495, `T2c 斧王：sweep2 群体 +50（${P('raider_axe').total}）`);
assert(P('walker').bonus===30 && P('walker').total===705, `T2d 游荡丧尸：流血 +30（${P('walker').total}）`);
assert(P('bull').bonus>=60, `T2e 蛮牛：冲锋 +30 + 眩晕 +30（+${P('bull').bonus}）`);
assert(P('witch').bonus===60, `T2f 腐化医者：治疗 +60（+${P('witch').bonus}）`);
assert(P('bomber').bonus===70, `T2g 自爆丧尸：自爆 +70（+${P('bomber').bonus}）`);
assert(P('raider_pickpocket').bonus===20, `T2h 扒手：偷取 +20（+${P('raider_pickpocket').bonus}）`);
assert(Object.keys(DATA.ZOMBIES).every(k=>{ const r=P(k); return r.total>0 && r.total===r.base+r.bonus; }), 'T2i 全敌人战力 = 面板 + 技能');

// ===== T3 百科展示 =====
UI.wikiTab = 'enemy'; UI.zomSort = null; UI.openWiki();
let html = wikiHtml();
assert(html.includes('战力') && html.includes('×50') && html.includes('召唤 +100'), 'T3a 图鉴含战力列与公式说明');
assert(html.includes(`title="面板 ${P('raider_axe').base} + 技能 ${P('raider_axe').bonus}"`), 'T3b 战力悬停显示「面板 + 技能」拆分');
assert(html.includes('横扫千军'), 'T3c 技能列正常渲染');

// ===== T4 排序：战力 / 星级 =====
UI.zomSort = 'power-desc'; UI.openWiki();
html = wikiHtml();
assert(html.includes('战力 ▼'), 'T4a 战力降序表头标记 ▼');
assert(!html.includes('<th>分类</th>') && !html.includes('<th>特性</th>'), 'T4b 表格已删除分类列与特性列');
assert(html.indexOf('🪓 斧王') < html.indexOf('🧟 游荡丧尸') && html.indexOf('🔫 劫掠机枪手') < html.indexOf('📢 尖啸者'), 'T4c 战力降序：斧王排在游荡丧尸前、机枪手排在尖啸者前');
assert(html.indexOf('🪓 斧王') < html.indexOf('🔭 劫掠步枪手'), 'T4d 战力降序：斧王 1495 > 步枪手');

UI.zomSort = 'power-asc'; UI.openWiki();
html = wikiHtml();
assert(html.includes('战力 ▲') && html.indexOf('🐀 丧尸老鼠') < html.indexOf('🪓 斧王'), 'T4e 战力升序：丧尸老鼠排在最前');

UI.zomSort = 'star-desc'; UI.openWiki();
html = wikiHtml();
assert(html.includes('星级 ▼') && html.indexOf('👑 匪首') < html.indexOf('🪓 斧王') && html.indexOf('🪓 斧王') < html.indexOf('🧟 游荡丧尸'), 'T4f 星级降序：BOSS → 4★ → … → 1★');

UI.sortZom('power');   // 从 star-desc 点战力 → 战力降序
assert(UI.zomSort==='power-desc', `T4g 表头点击切换（${UI.zomSort}）`);
UI.sortZom('power');
assert(UI.zomSort==='power-asc', 'T4h 再次点击反向');
UI.zomSort = null; UI.openWiki();
html = wikiHtml();
assert(html.indexOf('🧟 游荡丧尸') < html.indexOf('🪓 斧王'), 'T4i 取消排序后回到定义顺序（丧尸 → 劫掠者）');

// ===== T5 分类筛选（全部 / 丧尸 / 劫掠者） =====
assert(html.includes("UI.setZomFilter('all')") && html.includes("UI.setZomFilter('zombie')") && html.includes("UI.setZomFilter('raider')"), 'T5a 顶部三个筛选项');
UI.zomFilter = 'zombie'; UI.openWiki();
html = wikiHtml();
assert(html.includes('🧟 游荡丧尸</b>') && !html.includes('🪓 斧王</b>'), 'T5b 只看丧尸：表格不含劫掠者');
UI.zomFilter = 'raider'; UI.openWiki();
html = wikiHtml();
assert(html.includes('🪓 斧王</b>') && !html.includes('🧟 游荡丧尸</b>'), 'T5c 只看劫掠者：表格不含丧尸');
UI.zomFilter = 'all'; UI.zomSort = 'power-desc'; UI.openWiki();
html = wikiHtml();
assert(html.includes('战力 ▼') && html.includes('🪓 斧王') && html.includes('🧟 游荡丧尸'), 'T5d 筛选与排序可叠加');
UI.zomFilter = 'all'; UI.zomSort = null; UI.openWiki();

console.log('--- done ---');
process.exit(0);
