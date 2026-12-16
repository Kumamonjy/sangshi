/* V385 物资仓库：部位筛选（全部/武器/头盔/衣服/鞋子/饰品/道具）+ 排序（默认/强度/等级/名称）+ 强度标签 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

Game.addEquip('stick', 1, 0);
Game.addEquip('pistol', 1, 2);
Game.addEquip('cloth', 1, 0);
Game.addEquip('sneakers', 1, 1);
const invHtml = () => elems['inv-list'].innerHTML;

// ===== T1 默认视图：全部背包装备 + 筛选/排序控件 =====
UI.invFilter = 'all'; UI.invSort = 'default'; UI.renderInv();
let h = invHtml();
assert(h.includes('🧳 <b>背包装备（'), 'T1a 默认渲染背包装备分区');
assert(h.includes("UI.invFilter='weapon'") && h.includes("UI.invSort='power'"), 'T1b 渲染部位筛选与排序按钮');
assert(h.includes('⚖'), 'T1c 背包行显示强度分标签');
assert(h.indexOf('手枪') < h.indexOf('木棍') && h.indexOf('木棍') < h.indexOf('布衣') && h.indexOf('布衣') < h.indexOf('运动鞋'),
  'T1d 默认按部位聚合：武器 → 衣服 → 鞋子');

// ===== T2 强度排序 =====
UI.invSort = 'power'; UI.renderInv(); h = invHtml();
assert(h.indexOf('手枪') < h.indexOf('木棍'), 'T2a 强度排序：手枪排在木棍前');
assert(UI.equipPower({id:'pistol', lv:2}) > UI.equipPower({id:'sneakers', lv:1}) &&
       UI.equipPower({id:'sneakers', lv:1}) > UI.equipPower({id:'stick', lv:0}), 'T2b 强度分数与属性一致');

// ===== T3 等级排序 =====
UI.invSort = 'lv'; UI.renderInv(); h = invHtml();
assert(h.indexOf('手枪') < h.indexOf('运动鞋') && h.indexOf('运动鞋') < h.indexOf('木棍'), 'T3 等级排序：+2 → +1 → +0');

// ===== T4 部位筛选 =====
UI.invFilter = 'weapon'; UI.invSort = 'default'; UI.renderInv(); h = invHtml();
assert(h.includes('背包装备 · 武器（2）'), 'T4a 武器筛选后计数同步');
assert(!h.includes('布衣') && !h.includes('运动鞋'), 'T4b 武器筛选隐藏其它部位');
assert(!h.includes('<b>已穿戴'), 'T4c 无穿戴该部位时不显示已穿戴列表');

// ===== T5 道具筛选 =====
UI.invFilter = 'item'; UI.renderInv(); h = invHtml();
assert(!h.includes('手枪') && !h.includes('背包装备（'), 'T5a 道具筛选只保留道具区');
assert(h.includes('背包道具') || h.includes('携带中道具'), 'T5b 道具筛选仍显示道具分区');

// ===== T6 空部位提示 =====
UI.invFilter = 'acc'; UI.renderInv(); h = invHtml();
assert(h.includes('该部位的背包里暂时没有'), 'T6 空部位给出提示而非空白');

// ===== T7 切回全部：状态互不污染 =====
UI.invFilter = 'all'; UI.invSort = 'default'; UI.renderInv(); h = invHtml();
assert(h.includes('手枪') && h.includes('布衣') && h.includes('运动鞋'), 'T7 切回全部后所有装备重新出现');

console.log('--- done ---');
process.exit(0);
