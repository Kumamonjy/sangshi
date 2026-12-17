/* V392 底部单位信息栏：变异敌人【词条】长名字不再把标签挤成竖排 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, DATA, elems, html } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;

// ===== T1 布局约束（CSS 断言：标签禁止收缩 + 名字可省略） =====
const css = html.slice(html.indexOf('.b-unitinfo .u-name'), html.indexOf('.b-unitinfo .u-stats'));
assert(/\.b-unitinfo \.u-name \{[^}]*min-width:0[^}]*overflow:hidden/.test(css), 'T1a .u-name 允许收缩并裁切（min-width:0 + overflow:hidden）');
assert(/\.b-unitinfo \.u-name b \{[^}]*flex:0 1 auto[^}]*text-overflow:ellipsis/.test(css), 'T1b 名字 b 超宽用省略号，不换行溢出');
assert(/\.b-unitinfo \.u-name \.tag \{[^}]*flex:0 0 auto[^}]*white-space:nowrap/.test(css), 'T1c 标签 flex:0 0 auto + nowrap（不收缩 = 不竖排）');

// ===== T2 词条渲染：名字加【词条】前缀、clsTag 追加词条名 =====
Battle.b = { units:[], selected:null, terrain:[], speed:1, log:[], loot:{}, phase:'player', turn:1 };
const z = Battle.mkZombie('walker', 1, 1, 1);
Battle.applyAffix(z, 'berserk');
assert(z.affix==='berserk', 'T2a 变异词条已挂载');
assert(z.name==='【狂暴】游荡丧尸', `T2b 名字带【词条】前缀（${z.name}）`);
assert(z.clsTag==='狂暴·丧尸', `T2c clsTag 追加词条名（${z.clsTag}）`);

// ===== T3 renderInfo 输出结构（名称 nowrap + 标签为独立 span，不会被当成同一文本块） =====
Battle.renderInfo(z);
const out = elems['b-unitinfo'].innerHTML;
assert(out.includes('【狂暴】游荡丧尸'), 'T3a 信息栏显示带词条前缀的完整名字');
assert(/<b style="white-space:nowrap">【狂暴】游荡丧尸<\/b>/.test(out), 'T3b 名字包在 nowrap 的 <b> 中');
assert(out.includes('class="tag red">狂暴·丧尸 Lv.1</span>'), 'T3c 词条+类型在同一枚独立标签内');
assert(/<span class="tag yellow">★<\/span>/.test(out), 'T3d 星级为独立标签（与名字同级）');

// ===== T4 4 星 + 长词条名同样安全（不再出现整段竖排挤压） =====
const z4 = Battle.mkZombie('raider_axe', 2, 2, 1);
Battle.applyAffix(z4, 'swift');
Battle.renderInfo(z4);
const out4 = elems['b-unitinfo'].innerHTML;
assert(out4.includes('【迅猛】斧王') && out4.includes('迅猛·匪徒 Lv.1'), 'T4a 4★ 变异敌人名字与标签均完整输出');
assert(/<span class="tag yellow">★★★★<\/span>/.test(out4), 'T4b 4 星标签渲染正确');

// ===== T5 普通（未变异）敌人不受影响 =====
const plain = Battle.mkZombie('walker', 3, 3, 1);
Battle.renderInfo(plain);
const outP = elems['b-unitinfo'].innerHTML;
assert(outP.includes('>游荡丧尸</b>') && outP.includes('class="tag red">丧尸 Lv.1</span>'), 'T5 未变异敌人名称/标签照旧');

console.log('--- done ---');
process.exit(0);
