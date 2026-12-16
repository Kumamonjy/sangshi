/* V385 存档可见性：槽位摘要（天数/存活+平均等级/重伤/资源/装备件数/时间）+ 按槽导出 + 复制 + 导入往返 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, store } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

// 造一个可辨识的进度
g.day = 7; g.res.gold = 321; g.res.food = 88; g.res.med = 5; g.res.metal = 6; g.res.fabric = 7; g.res.wood = 9;
const c0 = g.chars[0]; c0.level = 4; c0.injured = true;
const c1 = g.chars[1]; if (c1) c1.level = 2;
Game.addEquip('pistol', 1, 0);
Game.equipChar(c0.id, 'weapon', (g.bagInst.find(e=>e.id==='pistol')||{}).uid);
Game.saveToSlot(1, true);

// ===== T1 槽位摘要 =====
UI.renderSaves();
const h = elems['save-list'].innerHTML;
assert(h.includes('第 <b style="color:var(--txt)">7</b> 天'), 'T1a 摘要显示天数');
assert(h.includes('平均 Lv.'), 'T1b 摘要显示平均等级');
assert(h.includes('重伤 1'), 'T1c 摘要显示重伤人数');
assert(h.includes('💰321') && h.includes('🍞88') && h.includes('💊5'), 'T1d 摘要显示资源明细');
assert(h.includes('🧰装备 ') && h.includes('件'), 'T1e 摘要显示装备总件数');
assert(h.includes('保存于'), 'T1f 摘要显示保存时间');
assert(h.includes('UI.doExportSlot(1)'), 'T1g 槽位卡提供「导出」按钮');
assert(h.includes('复制存档码'), 'T1h 提供「复制存档码」按钮');
assert(h.includes('清理浏览器数据'), 'T1i 文案提示浏览器清理会丢档');

// ===== T2 按槽导出存档码 =====
UI.doExportSlot(1);
const code = elems['save-code'].value;
assert(code && code.length > 50, 'T2a 生成非空存档码');
assert(elems['save-code-tip'].innerHTML.includes('存档槽 1'), 'T2b 提示文案指向该槽位');
const back = Game.importCode(code);
assert(back && back.state.day===7 && back.state.res.gold===321, 'T2c 存档码可被 importCode 回读');

// ===== T3 空槽导出 =====
UI.doExportSlot(3);
assert(elems['save-code'].value === code, 'T3 空槽导出不覆盖已有存档码');

// ===== T4 导入往返恢复 =====
g.day = 99; g.res.gold = 1;
Game.applySave(back, 2);
assert(Game.g.day===7 && Game.g.res.gold===321, 'T4a 导入后恢复天数与金币');
assert(Game.currentSlot===2, 'T4b 导入后切换存档槽');

// ===== T5 重新渲染：槽 2 标记为当前 =====
Game.saveToSlot(2, true);
UI.renderSaves();
const h2 = elems['save-list'].innerHTML;
assert(h2.includes('存档槽 2 <span class="tag">当前</span>'), 'T5 槽 2 标记为当前存档');

console.log('--- done ---');
process.exit(0);
