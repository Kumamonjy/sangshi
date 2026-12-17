/* V401 背包列表行排版：装备描述单独一行，右侧按钮固定不被长文本挤走
   （修复：描述与名称同处一行时把「穿戴」顶出屏幕；以及 V400 的 nowrap 只应在弹窗内生效） */
const { setup, assert } = require('./_helper.js');
const { Game, UI, DATA, elems, html } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

// ===== T1 CSS 约束 =====
const css = html.slice(html.indexOf('.loot-line {'), html.indexOf('.eq-desc')+160);
assert(/\.loot-line > button \{[^}]*flex:0 0 auto/.test(css), 'T1a 行内按钮固定宽度，不被文本挤压');
assert(/\.modal \.loot-line > span \{[^}]*white-space:nowrap/.test(css), 'T1b 标签 nowrap 仅限弹窗内（不影响背包列表换行）');
assert(/\.eq-title \{[^}]*flex-wrap:wrap/.test(css), 'T1c 装备标题行允许换行');
assert(/\.eq-desc \{[^}]*word-break:break-word/.test(css), 'T1d 描述长文本可断行');

// ===== T2 背包行：名称/标签 → 描述 → 按钮 三段式 =====
g.bagInst = [];
Game.addEquip('stick', 1, 0);
Game.addEquip('shotgun', 1, 0);
UI.renderInv();
const h = elems['inv-list'].innerHTML;
assert(h.includes('class="loot-line eq-row"'), 'T2a 背包装备使用 eq-row 两行布局');
assert(/<div class="eq-title">[^]*?<\/div><div class="eq-desc">[^]*?<\/div><\/div><button class="btn primary small"/.test(h), 'T2b 结构为 标题 → 描述 → 穿戴按钮');
assert(!/<span style="color:var\(--txt2\);font-size:12px">[^<]*攻击力/.test(h), 'T2c 描述不再塞进标题行 span 内');
const dang = DATA.EQUIPS.shotgun.desc;
assert(h.includes(dang), 'T2d 完整描述仍可见（未被截断）');

// ===== T3 已穿戴行同样是 eq-row（长名字 + 卸下按钮） =====
const c = g.chars[0];
const inst = g.bagInst.find(e=>e.id==='stick');
Game.equipChar(c.id, 'weapon', inst.uid);
UI.renderInv();
const h2 = elems['inv-list'].innerHTML;
assert(h2.includes('穿戴') && !h2.includes('穿戴中') && /<div class="loot-line eq-row">[^]*?卸下<\/button>/.test(h2), 'T3 已穿戴行：标签与「卸下」按钮同一行且按钮可见');

console.log('--- done ---');
process.exit(0);
