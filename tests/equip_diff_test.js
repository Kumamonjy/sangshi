/* V385 装备对比：Game.itemStats 单件加成 / UI.equipPower 强度分 / UI.equipDiff 属性增减 / 穿戴与更换弹窗展示 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

// ===== T1 itemStats：等级缩放与 eqStats 同源 =====
let s = Game.itemStats('cloth', 0);
assert(s.hp===40 && s.def===10, 'T1a 布衣 +0：生命 40 / 防御 10');
s = Game.itemStats('cloth', 2);
assert(s.hp===60 && s.def===15, 'T1b 布衣 +2：防御类每级 +25%（40→60 / 10→15）');
s = Game.itemStats('pistol', 5);
assert(s.atk===60 && s.critRate===6, 'T1c 手枪 +5：攻击类每级 +20%（30→60 / 3→6）');
assert(Object.keys(Game.itemStats('nope', 0)).length===0, 'T1d 未知装备返回空对象（不崩）');

// ===== T2 equipPower：强度分 =====
assert(UI.equipPower({id:'pistol', lv:0}) > UI.equipPower({id:'stick', lv:0}), 'T2a 强度：手枪 > 木棍');
assert(UI.equipPower({id:'pistol', lv:4}) > UI.equipPower({id:'pistol', lv:0}), 'T2b 强度随等级提升');
assert(UI.equipPower({id:'compoundbow', lv:0}) > UI.equipPower({id:'sneakers', lv:0}), 'T2c 高强度装备（复合弓）排序更靠前');

// ===== T3 equipDiff：属性增减 =====
let d = UI.equipDiff({id:'pistol', lv:0}, {id:'stick', lv:0});
assert(d.includes('攻击+25') && d.includes('暴击+3%') && d.includes('射程+2'), 'T3a 手枪 vs 木棍：攻击 +25 / 暴击 +3% / 射程 +2');
d = UI.equipDiff({id:'stick', lv:0}, {id:'pistol', lv:0});
assert(d.includes('攻击-25') && d.includes('暴击-3%') && d.includes('射程-2'), 'T3b 反向对比显示负数');
d = UI.equipDiff({id:'shotgun', lv:0}, {id:'pistol', lv:0});
assert(d.includes('－技能「火力压制」'), 'T3c 换成无技能武器时提示失去技能');
d = UI.equipDiff({id:'stick', lv:0}, null);
assert(d.includes('攻击+5') && d.includes('＋技能「棍棒打击」'), 'T3d 空槽显示新增属性与附带技能');
d = UI.equipDiff({id:'cloth', lv:0}, {id:'cloth', lv:0});
assert(d.includes('属性与当前相同'), 'T3e 同款对比提示属性相同');

// ===== T4 穿戴弹窗：逐角色显示对比 =====
const c = Game.createChar('civilian', '阿甲', false); g.chars.push(c);
Game.addEquip('stick', 1, 0);
const stickInst = g.bagInst.find(e=>e.id==='stick');
Game.equipChar(c.id, 'weapon', stickInst.uid);
Game.addEquip('pistol', 1, 0);
const pistolInst = g.bagInst.find(e=>e.id==='pistol');
UI.invPickChar(pistolInst.uid);
let m = elems['modal-body'].innerHTML;
assert(m.includes('攻击+30') && m.includes('当前：'), 'T4a 穿戴弹窗显示相对当前武器的属性变化');
assert(m.includes('⚖'), 'T4b 标题显示新装备强度分');

// ===== T5 更换装备弹窗：每个候选带对比 =====
UI.openEquipSlot(c.id, 'weapon');
m = elems['modal-body'].innerHTML;
assert(m.includes('手枪') && m.includes('攻击+25'), 'T5a 更换弹窗内手枪候选显示攻击 +25（相对木棍 +5）');
assert(m.includes('⚖'), 'T5b 更换弹窗候选显示强度分');

// ===== T6 对比与实际穿戴结果一致 =====
const atkBefore = Game.effAtk(c);
Game.equipChar(c.id, 'weapon', pistolInst.uid);
assert(Game.effAtk(c) - atkBefore === 25, 'T6 实际攻击力提升与对比提示一致（+25）');

console.log('--- done ---');
process.exit(0);
